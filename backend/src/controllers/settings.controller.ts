import { Request, Response, NextFunction } from 'express';
import { getActiveSettingsRepository } from '../repositories/repository.factory.js';
import { getRawPrismaClient } from '../config/database.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { saveBase64Image } from '../utils/image.util.js';
import {
  getCurrentTenantId,
  getCurrentTenantSlug,
  getSettingsIdForTenant,
} from '../utils/tenant-context.js';

const VALID_TEMPLATES = ['editorial', 'bistro', 'modern'] as const;
type StoreTemplateId = (typeof VALID_TEMPLATES)[number];

export interface StoreBranding {
  brandName: string;
  brandTagline: string;
  logoUrl: string;
  footerDescription: string;
  footerPhone: string;
  footerEmail: string;
  footerAddress: string;
  footerHours: string;
  footerCopyright: string;
}

const DEFAULT_BRANDING: StoreBranding = {
  brandName: 'RestroOS',
  brandTagline: 'Multi-Branch Restaurant Management & Ordering',
  logoUrl: 'images/brand-logo.svg',
  footerDescription: 'Multi-branch restaurant ordering, kitchen management, and delivery platform.',
  footerPhone: '+44 20 7946 0001',
  footerEmail: 'hello@restaurant.local',
  footerAddress: '100 Main Street, City Center',
  footerHours: '11:00 AM – 11:00 PM',
  footerCopyright: '',
};

interface TemplateStatePayload {
  tenantId: string;
  tenantSlug: string;
  template: StoreTemplateId;
  locked: boolean;
  branding: StoreBranding;
}

const inMemoryTemplateStates = new Map<string, TemplateStatePayload>();

function defaultStateFor(tenantId: string, tenantSlug: string): TemplateStatePayload {
  return (
    inMemoryTemplateStates.get(tenantId) ?? {
      tenantId,
      tenantSlug,
      template: 'editorial',
      locked: false,
      branding: { ...DEFAULT_BRANDING },
    }
  );
}

function cleanText(val: unknown, fallback: string, maxLen = 255): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function cleanOptionalText(val: unknown, maxLen = 255): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function normalizeBranding(raw?: Partial<Record<keyof StoreBranding, unknown>> | null): StoreBranding {
  if (!raw) return { ...DEFAULT_BRANDING };
  return {
    brandName: cleanText(raw.brandName, DEFAULT_BRANDING.brandName, 120),
    brandTagline: cleanText(raw.brandTagline, DEFAULT_BRANDING.brandTagline, 191),
    logoUrl: cleanText(raw.logoUrl, DEFAULT_BRANDING.logoUrl, 2000),
    footerDescription: cleanText(raw.footerDescription, DEFAULT_BRANDING.footerDescription, 500),
    footerPhone: cleanText(raw.footerPhone, DEFAULT_BRANDING.footerPhone, 64),
    footerEmail: cleanText(raw.footerEmail, DEFAULT_BRANDING.footerEmail, 120),
    footerAddress: cleanText(raw.footerAddress, DEFAULT_BRANDING.footerAddress, 255),
    footerHours: cleanText(raw.footerHours, DEFAULT_BRANDING.footerHours, 120),
    footerCopyright: cleanOptionalText(raw.footerCopyright, 191),
  };
}

let brandingColumnsEnsured = false;

async function ensureBrandingColumns(prisma: any): Promise<void> {
  if (brandingColumnsEnsured || !prisma) return;
  const alters = [
    "ALTER TABLE StoreSettings ADD COLUMN storeTemplate VARCHAR(32) NOT NULL DEFAULT 'editorial'",
    'ALTER TABLE StoreSettings ADD COLUMN templateLocked BOOLEAN NOT NULL DEFAULT false',
    "ALTER TABLE StoreSettings ADD COLUMN brandName VARCHAR(120) NULL DEFAULT 'RestroOS'",
    "ALTER TABLE StoreSettings ADD COLUMN brandTagline VARCHAR(191) NULL DEFAULT 'Multi-Branch Restaurant Management & Ordering'",
    'ALTER TABLE StoreSettings ADD COLUMN logoUrl TEXT NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerDescription TEXT NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerPhone VARCHAR(64) NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerEmail VARCHAR(120) NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerAddress VARCHAR(255) NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerHours VARCHAR(120) NULL',
    'ALTER TABLE StoreSettings ADD COLUMN footerCopyright VARCHAR(191) NULL',
    "ALTER TABLE StoreSettings ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'",
  ];
  for (const sql of alters) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch {
      // Column likely already exists
    }
  }
  brandingColumnsEnsured = true;
}

async function readTemplateState(): Promise<TemplateStatePayload> {
  const tenantId = getCurrentTenantId();
  const tenantSlug = getCurrentTenantSlug();
  const settingsId = getSettingsIdForTenant(tenantId);
  const prisma = getRawPrismaClient();
  if (!prisma) return defaultStateFor(tenantId, tenantSlug);

  try {
    await ensureBrandingColumns(prisma);
    const rows = await prisma.$queryRawUnsafe(
      `SELECT storeTemplate, templateLocked, brandName, brandTagline, logoUrl,
              footerDescription, footerPhone, footerEmail, footerAddress, footerHours, footerCopyright
       FROM StoreSettings WHERE tenantId = ? OR id = ? LIMIT 1`,
      tenantId,
      settingsId
    );
    if (Array.isArray(rows) && rows[0]) {
      const row = rows[0];
      const tpl = String(row.storeTemplate || 'editorial') as StoreTemplateId;
      return {
        tenantId,
        tenantSlug,
        template: VALID_TEMPLATES.includes(tpl) ? tpl : 'editorial',
        locked: Boolean(row.templateLocked),
        branding: normalizeBranding(row),
      };
    }
  } catch {
    // Fallback to in-memory state if query fails
  }
  return defaultStateFor(tenantId, tenantSlug);
}

export class SettingsController {
  /**
   * GET /api/v1/settings
   * Public store settings endpoint (for customer cart & checkout)
   */
  async getPublicSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveSettingsRepository();
      const settings = await repo.getSettings();
      const tplState = await readTemplateState();
      ApiResponse.success(res, {
        deliveryFee: settings.deliveryFee,
        freeDeliveryThreshold: settings.freeDeliveryThreshold,
        currency: settings.currency,
        storeTemplate: tplState.template,
        templateLocked: tplState.locked,
        branding: tplState.branding,
      }, 'Public store settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/settings/template
   * Public endpoint returning active storefront template, branding, and lock state
   */
  async getTemplateState(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const state = await readTemplateState();
      ApiResponse.success(res, state, 'Storefront template state retrieved');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/settings/template/lock
   * One-time permanent lock for the chosen storefront template + brand name, logo & footer
   */
  async lockTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requested = String(req.body?.template || '').trim().toLowerCase() as StoreTemplateId;
      if (!VALID_TEMPLATES.includes(requested)) {
        ApiResponse.error(res, `Invalid template. Choose one of: ${VALID_TEMPLATES.join(', ')}`, 400);
        return;
      }

      const current = await readTemplateState();
      if (current.locked) {
        ApiResponse.error(
          res,
          `Storefront template and branding are already permanently locked to "${current.template}" and cannot be changed.`,
          409
        );
        return;
      }

      const rawBranding = (req.body?.branding && typeof req.body.branding === 'object')
        ? { ...req.body.branding }
        : {};

      if (typeof rawBranding.logoUrl === 'string' && rawBranding.logoUrl.trim().startsWith('data:')) {
        const savedUrl = await saveBase64Image(rawBranding.logoUrl, 'brand-logo');
        if (savedUrl) {
          rawBranding.logoUrl = savedUrl;
        }
      }

      const branding = normalizeBranding(rawBranding);

      const tenantId = getCurrentTenantId();
      const tenantSlug = getCurrentTenantSlug();
      const settingsId = getSettingsIdForTenant(tenantId);
      const prisma = getRawPrismaClient();
      if (prisma) {
        await ensureBrandingColumns(prisma);
        await getActiveSettingsRepository().getSettings();
        await prisma.$executeRawUnsafe(
          `UPDATE StoreSettings
           SET storeTemplate = ?, templateLocked = 1,
               brandName = ?, brandTagline = ?, logoUrl = ?,
               footerDescription = ?, footerPhone = ?, footerEmail = ?,
               footerAddress = ?, footerHours = ?, footerCopyright = ?
           WHERE tenantId = ? OR id = ?`,
          requested,
          branding.brandName,
          branding.brandTagline,
          branding.logoUrl,
          branding.footerDescription,
          branding.footerPhone,
          branding.footerEmail,
          branding.footerAddress,
          branding.footerHours,
          branding.footerCopyright,
          tenantId,
          settingsId
        );
      }

      const nextState: TemplateStatePayload = {
        tenantId,
        tenantSlug,
        template: requested,
        locked: true,
        branding,
      };
      inMemoryTemplateStates.set(tenantId, nextState);
      ApiResponse.success(
        res,
        nextState,
        `Template "${requested}" and branding for "${branding.brandName}" have been permanently locked.`
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/settings
   * Admin settings endpoint
   */
  async getAdminSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const repo = getActiveSettingsRepository();
      const settings = await repo.getSettings();
      ApiResponse.success(res, settings, 'Admin store settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/v1/admin/settings
   * Update Delivery Fee & Store Settings (Admin)
   */
  async updateAdminSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { deliveryFee, freeDeliveryThreshold, currency } = req.body;

      if (deliveryFee !== undefined) {
        const feeNum = Number(deliveryFee);
        if (isNaN(feeNum) || feeNum < 0) {
          ApiResponse.error(res, 'Delivery fee must be a zero or positive number', 400);
          return;
        }
      }

      if (freeDeliveryThreshold !== undefined) {
        const thresholdNum = Number(freeDeliveryThreshold);
        if (isNaN(thresholdNum) || thresholdNum < 0) {
          ApiResponse.error(res, 'Free delivery threshold must be a zero or positive number', 400);
          return;
        }
      }

      const repo = getActiveSettingsRepository();
      const updated = await repo.updateSettings({
        ...(deliveryFee !== undefined && { deliveryFee: Number(deliveryFee) }),
        ...(freeDeliveryThreshold !== undefined && { freeDeliveryThreshold: Number(freeDeliveryThreshold) }),
        ...(currency && { currency: String(currency) }),
      });

      ApiResponse.success(res, updated, 'Store delivery settings updated successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const settingsController = new SettingsController();
