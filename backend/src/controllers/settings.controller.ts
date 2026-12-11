import { Request, Response, NextFunction } from 'express';
import { getActiveSettingsRepository } from '../repositories/repository.factory.js';
import { getPrismaClient } from '../config/database.js';
import { ApiResponse } from '../utils/ApiResponse.js';

const VALID_TEMPLATES = ['editorial', 'bistro', 'modern'] as const;
type StoreTemplateId = (typeof VALID_TEMPLATES)[number];

let inMemoryTemplateState: { template: StoreTemplateId; locked: boolean } = {
  template: 'editorial',
  locked: false,
};

async function readTemplateState(): Promise<{ template: StoreTemplateId; locked: boolean }> {
  const prisma = getPrismaClient() as any;
  if (!prisma) return inMemoryTemplateState;

  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT storeTemplate, templateLocked FROM StoreSettings WHERE id = 'default-settings' LIMIT 1`
    );
    if (Array.isArray(rows) && rows[0]) {
      const tpl = String(rows[0].storeTemplate || 'editorial') as StoreTemplateId;
      return {
        template: VALID_TEMPLATES.includes(tpl) ? tpl : 'editorial',
        locked: Boolean(rows[0].templateLocked),
      };
    }
  } catch {
    // Fallback to in-memory state if columns are not yet present
  }
  return inMemoryTemplateState;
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
      }, 'Public store settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/settings/template
   * Public endpoint returning active storefront template and whether it is permanently locked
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
   * One-time permanent lock for the chosen storefront template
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
          `Storefront template is already permanently locked to "${current.template}" and cannot be changed.`,
          409
        );
        return;
      }

      const prisma = getPrismaClient() as any;
      if (prisma) {
        await getActiveSettingsRepository().getSettings();
        await prisma.$executeRawUnsafe(
          `UPDATE StoreSettings SET storeTemplate = ?, templateLocked = 1 WHERE id = 'default-settings'`,
          requested
        );
      }

      inMemoryTemplateState = { template: requested, locked: true };
      ApiResponse.success(res, inMemoryTemplateState, `Template "${requested}" has been permanently locked.`);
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
