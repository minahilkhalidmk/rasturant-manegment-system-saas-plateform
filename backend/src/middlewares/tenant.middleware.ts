import { Request, Response, NextFunction } from 'express';
import { getRawPrismaClient } from '../config/database.js';
import { verifyAuthToken } from '../utils/admin-token.js';
import { isStaffRole } from '../utils/branch-scope.js';
import {
  DEFAULT_TENANT_ID,
  DEFAULT_TENANT_SLUG,
  runWithTenant,
  slugifyTenant,
} from '../utils/tenant-context.js';

export interface TenantRecord {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string;
  isActive: boolean;
}

const slugCache = new Map<string, { record: TenantRecord; expiresAt: number }>();
const idCache = new Map<string, { record: TenantRecord; expiresAt: number }>();
const CACHE_TTL_MS = 60_000;

export function cacheTenantRecord(record: TenantRecord): void {
  const entry = { record, expiresAt: Date.now() + CACHE_TTL_MS };
  slugCache.set(record.slug.toLowerCase(), entry);
  idCache.set(record.id, entry);
}

export function invalidateTenantCache(id?: string, slug?: string): void {
  if (id) idCache.delete(id);
  if (slug) slugCache.delete(slug.toLowerCase());
}

export async function findTenantBySlug(slug: string): Promise<TenantRecord | null> {
  const normalized = slugifyTenant(slug);
  if (!normalized || normalized === DEFAULT_TENANT_SLUG) {
    return {
      id: DEFAULT_TENANT_ID,
      name: 'RestroOS',
      slug: DEFAULT_TENANT_SLUG,
      ownerEmail: 'admin@restaurant.local',
      isActive: true,
    };
  }

  const cached = slugCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.record;
  }

  const prisma = getRawPrismaClient();
  if (!prisma) return null;

  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, name, slug, ownerEmail, isActive FROM Tenant WHERE slug = ? LIMIT 1`,
      normalized
    );
    if (Array.isArray(rows) && rows[0]) {
      const rec: TenantRecord = {
        id: String(rows[0].id),
        name: String(rows[0].name),
        slug: String(rows[0].slug),
        ownerEmail: String(rows[0].ownerEmail || ''),
        isActive: Boolean(rows[0].isActive),
      };
      cacheTenantRecord(rec);
      return rec;
    }
  } catch {
    // Tenant table might not be initialized yet
  }
  return null;
}

export async function findTenantById(id: string): Promise<TenantRecord | null> {
  const cleanId = String(id || '').trim();
  if (!cleanId || cleanId === DEFAULT_TENANT_ID) {
    return {
      id: DEFAULT_TENANT_ID,
      name: 'RestroOS',
      slug: DEFAULT_TENANT_SLUG,
      ownerEmail: 'admin@restaurant.local',
      isActive: true,
    };
  }

  const cached = idCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.record;
  }

  const prisma = getRawPrismaClient();
  if (!prisma) return null;

  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, name, slug, ownerEmail, isActive FROM Tenant WHERE id = ? LIMIT 1`,
      cleanId
    );
    if (Array.isArray(rows) && rows[0]) {
      const rec: TenantRecord = {
        id: String(rows[0].id),
        name: String(rows[0].name),
        slug: String(rows[0].slug),
        ownerEmail: String(rows[0].ownerEmail || ''),
        isActive: Boolean(rows[0].isActive),
      };
      cacheTenantRecord(rec);
      return rec;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function tenantContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  void (async () => {
    try {
      const url = String(req.originalUrl || req.url || '');
      if (/\/developer(?:\/|$)/.test(url)) {
        runWithTenant({ tenantId: DEFAULT_TENANT_ID, tenantSlug: DEFAULT_TENANT_SLUG, bypass: true }, () => {
          next();
        });
        return;
      }

      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const payload = token ? verifyAuthToken(token) : null;

      const isAdminEndpoint =
        /\/admin(?:\/|$)/.test(url) || /\/settings\/template\/lock(?:\/|$)/.test(url);

      let tenantId = DEFAULT_TENANT_ID;
      let tenantSlug = DEFAULT_TENANT_SLUG;

      // 1. Authenticated staff/admin requests on admin endpoints are ALWAYS locked to their token's tenant.
      if (isAdminEndpoint && payload && isStaffRole(payload.role)) {
        tenantId = payload.tenantId || DEFAULT_TENANT_ID;
        tenantSlug = payload.tenantSlug || DEFAULT_TENANT_SLUG;
        if (tenantId !== DEFAULT_TENANT_ID && tenantSlug === DEFAULT_TENANT_SLUG) {
          const found = await findTenantById(tenantId);
          if (found) tenantSlug = found.slug;
        }
      } else {
        // 2. Check explicit tenant slug / id from header or query param (for multi-tenant storefronts)
        const requestedSlug = String(
          req.headers['x-tenant-slug'] || req.query?.tenant || ''
        ).trim();
        const requestedId = String(req.headers['x-tenant-id'] || '').trim();

        if (requestedSlug) {
          const found = await findTenantBySlug(requestedSlug);
          if (found && found.isActive) {
            tenantId = found.id;
            tenantSlug = found.slug;
          } else {
            // Only return 404 on explicit tenant lookup; fall back safely on auth endpoints
            if (!/\/auth\/(login|register-restaurant)(?:\/|$)/.test(url)) {
              res.status(404).json({
                success: false,
                statusCode: 404,
                message: `Restaurant "${requestedSlug}" was not found.`,
                data: null,
              });
              return;
            }
          }
        } else if (requestedId) {
          const found = await findTenantById(requestedId);
          if (found && found.isActive) {
            tenantId = found.id;
            tenantSlug = found.slug;
          }
        } else if (payload?.tenantId) {
          tenantId = payload.tenantId;
          tenantSlug = payload.tenantSlug || DEFAULT_TENANT_SLUG;
        }
      }

      (req as any).tenantId = tenantId;
      (req as any).tenantSlug = tenantSlug;

      runWithTenant({ tenantId, tenantSlug }, () => {
        next();
      });
    } catch (err) {
      next(err);
    }
  })();
}
