import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { catchAsync } from '../controllers/base.controller.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requirePlatformAdmin } from '../middlewares/auth.middleware.js';
import { getRawPrismaClient } from '../config/database.js';
import { hashPassword } from '../utils/admin-token.js';
import {
  createCustomerUser,
  findCustomerByEmail,
  updateCustomerPassword,
} from '../utils/customer-register.js';
import {
  getSettingsIdForTenant,
  slugifyTenant,
} from '../utils/tenant-context.js';
import {
  cacheTenantRecord,
  findTenantBySlug,
  invalidateTenantCache,
} from '../middlewares/tenant.middleware.js';

const router = Router();

// Strictly restricted to the Developer (PLATFORM_ADMIN) role
router.use(requirePlatformAdmin);

const createRestaurantSchema = z.object({
  body: z.object({
    restaurantName: z.string().min(2, 'Restaurant name is required').max(100),
    slug: z.string().max(48).optional(),
    ownerName: z.string().min(2, 'Admin / Owner name is required').max(80),
    email: z.string().email('Valid admin email is required'),
    phone: z.string().min(7, 'Valid phone number is required').max(20),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    address: z.string().max(240).optional(),
    city: z.string().max(80).optional(),
  }),
});

const toggleStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean(),
  }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  }),
});

/**
 * GET /api/v1/developer/restaurants
 * List every isolated restaurant tenant on the platform with basic summary stats.
 */
router.get(
  '/restaurants',
  catchAsync(async (_req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) {
      return ApiResponse.success(res, [], 'Restaurants retrieved');
    }

    const tenants: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, name, slug, ownerEmail, isActive, createdAt, updatedAt
       FROM Tenant
       ORDER BY createdAt DESC`
    );

    const [settingsRows, adminRows, branchCounts, productCounts, orderCounts] = await Promise.all([
      prisma
        .$queryRawUnsafe(
          `SELECT tenantId, storeTemplate, templateLocked, brandName FROM StoreSettings`
        )
        .catch(() => []),
      prisma
        .$queryRawUnsafe(
          `SELECT tenantId, id, name, email, phone, role FROM \`User\` WHERE role IN ('SUPER_ADMIN', 'ADMIN')`
        )
        .catch(() => []),
      prisma
        .$queryRawUnsafe(`SELECT tenantId, COUNT(*) AS cnt FROM Branch GROUP BY tenantId`)
        .catch(() => []),
      prisma
        .$queryRawUnsafe(`SELECT tenantId, COUNT(*) AS cnt FROM Product GROUP BY tenantId`)
        .catch(() => []),
      prisma
        .$queryRawUnsafe(`SELECT tenantId, COUNT(*) AS cnt FROM \`Order\` GROUP BY tenantId`)
        .catch(() => []),
    ]);

    const settingsMap = new Map<string, any>();
    for (const s of settingsRows || []) settingsMap.set(String(s.tenantId), s);

    const adminMap = new Map<string, any>();
    for (const u of adminRows || []) {
      const tid = String(u.tenantId || 'tenant-default');
      if (!adminMap.has(tid)) adminMap.set(tid, u);
    }

    const toCountMap = (rows: any[]) => {
      const m = new Map<string, number>();
      for (const r of rows || []) m.set(String(r.tenantId), Number(r.cnt || 0));
      return m;
    };
    const bMap = toCountMap(branchCounts);
    const pMap = toCountMap(productCounts);
    const oMap = toCountMap(orderCounts);

    const list = (tenants || []).map((t: any) => {
      const tid = String(t.id);
      const settings = settingsMap.get(tid);
      const admin = adminMap.get(tid);
      return {
        id: tid,
        name: String(t.name),
        slug: String(t.slug),
        ownerEmail: String(admin?.email || t.ownerEmail || ''),
        adminName: String(admin?.name || ''),
        adminPhone: String(admin?.phone || ''),
        isActive: Boolean(t.isActive),
        brandName: String(settings?.brandName || t.name),
        storeTemplate: String(settings?.storeTemplate || 'editorial'),
        templateLocked: Boolean(settings?.templateLocked),
        branchCount: bMap.get(tid) ?? 0,
        productCount: pMap.get(tid) ?? 0,
        orderCount: oMap.get(tid) ?? 0,
        createdAt: t.createdAt,
      };
    });

    return ApiResponse.success(res, list, 'Restaurants retrieved successfully');
  })
);

/**
 * POST /api/v1/developer/restaurants
 * Provision a brand-new completely isolated restaurant account + admin credentials.
 */
router.post(
  '/restaurants',
  validateRequest(createRestaurantSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) {
      throw new ApiError(503, 'Database unavailable. Cannot create restaurant.');
    }

    const restaurantName = String(req.body.restaurantName || '').trim();
    const requestedSlug = String(req.body.slug || '').trim();
    const ownerName = String(req.body.ownerName || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const address = String(req.body.address || '').trim() || '100 Main Street';
    const city = String(req.body.city || '').trim() || 'City Center';

    const existingEmail = await findCustomerByEmail(prisma, email);
    if (existingEmail) {
      throw ApiError.conflict(`An account with email "${email}" already exists.`);
    }

    let baseSlug = slugifyTenant(requestedSlug || restaurantName);
    if (!baseSlug || ['default', 'admin', 'developer', 'api', 'login', 'signup'].includes(baseSlug)) {
      baseSlug = `restaurant-${randomUUID().slice(0, 6)}`;
    }

    let finalSlug = baseSlug;
    const slugTaken = await findTenantBySlug(finalSlug);
    if (slugTaken) {
      if (requestedSlug) {
        throw ApiError.conflict(`The restaurant slug "${finalSlug}" is already in use.`);
      }
      finalSlug = `${baseSlug}-${randomUUID().slice(0, 4)}`;
    }

    const tenantId = `tenant-${randomUUID()}`;
    const branchId = `branch-${randomUUID()}`;
    const settingsId = getSettingsIdForTenant(tenantId);
    const hashed = hashPassword(password);

    await prisma.$executeRawUnsafe(
      `INSERT INTO Tenant (id, name, slug, ownerEmail, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, 1, NOW(3), NOW(3))`,
      tenantId,
      restaurantName,
      finalSlug,
      email
    );

    await prisma.$executeRawUnsafe(
      `INSERT INTO Branch (id, tenantId, name, slug, address, phone, city, hours, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, 'main', ?, ?, ?, 'Daily 11:00 AM – 11:00 PM', 1, NOW(3), NOW(3))`,
      branchId,
      tenantId,
      `${restaurantName} - Main Branch`,
      address,
      phone,
      city
    );

    await prisma.$executeRawUnsafe(
      `INSERT INTO StoreSettings
        (id, tenantId, deliveryFee, freeDeliveryThreshold, currency, storeTemplate, templateLocked,
         brandName, brandTagline, logoUrl, footerDescription, footerPhone, footerEmail,
         footerAddress, footerHours, footerCopyright, updatedAt)
       VALUES (?, ?, 2.50, 25.00, 'GBP', 'editorial', 0, ?, ?, 'images/brand-logo.svg', ?, ?, ?, ?, '11:00 AM – 11:00 PM', '', NOW(3))`,
      settingsId,
      tenantId,
      restaurantName,
      'Freshly Prepared · Online Ordering',
      `Welcome to ${restaurantName}. Order fresh dishes online for delivery or collection.`,
      phone,
      email,
      `${address}${city ? ', ' + city : ''}`
    );

    try {
      await createCustomerUser(prisma, {
        name: ownerName,
        email,
        phone,
        passwordHash: hashed,
        role: 'SUPER_ADMIN',
        branchId,
        tenantId,
      });
    } catch (err: any) {
      try {
        await prisma.$executeRawUnsafe(`DELETE FROM StoreSettings WHERE id = ?`, settingsId);
        await prisma.$executeRawUnsafe(`DELETE FROM Branch WHERE id = ?`, branchId);
        await prisma.$executeRawUnsafe(`DELETE FROM Tenant WHERE id = ?`, tenantId);
      } catch {
        // Ignore rollback errors
      }
      if (err?.code === 'DUPLICATE_EMAIL') {
        throw ApiError.conflict(`An account with email "${email}" already exists.`);
      }
      throw ApiError.badRequest('Failed to create restaurant admin user.');
    }

    cacheTenantRecord({
      id: tenantId,
      name: restaurantName,
      slug: finalSlug,
      ownerEmail: email,
      isActive: true,
    });

    return ApiResponse.created(
      res,
      {
        restaurant: {
          id: tenantId,
          name: restaurantName,
          slug: finalSlug,
          ownerEmail: email,
          adminName: ownerName,
          adminPhone: phone,
          isActive: true,
          brandName: restaurantName,
          storeTemplate: 'editorial',
          templateLocked: false,
          branchCount: 1,
          productCount: 0,
          orderCount: 0,
          createdAt: new Date().toISOString(),
        },
      },
      `Isolated restaurant account "${restaurantName}" created successfully.`
    );
  })
);

/**
 * PATCH /api/v1/developer/restaurants/:id/status
 * Activate or suspend an individual restaurant tenant.
 */
router.patch(
  '/restaurants/:id/status',
  validateRequest(toggleStatusSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) throw new ApiError(503, 'Database unavailable.');

    const id = String(req.params.id || '').trim();
    const isActive = Boolean(req.body.isActive);

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, slug FROM Tenant WHERE id = ? LIMIT 1`,
      id
    );
    if (!rows?.[0]) {
      throw ApiError.notFound('Restaurant not found.');
    }

    await prisma.$executeRawUnsafe(
      `UPDATE Tenant SET isActive = ?, updatedAt = NOW(3) WHERE id = ?`,
      isActive ? 1 : 0,
      id
    );
    invalidateTenantCache(id, String(rows[0].slug));

    return ApiResponse.success(
      res,
      { id, isActive },
      isActive ? 'Restaurant activated.' : 'Restaurant suspended.'
    );
  })
);

/**
 * PATCH /api/v1/developer/restaurants/:id/password
 * Reset the Super Admin password for a specific restaurant.
 */
router.patch(
  '/restaurants/:id/password',
  validateRequest(resetPasswordSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) throw new ApiError(503, 'Database unavailable.');

    const id = String(req.params.id || '').trim();
    const newPassword = String(req.body.password || '');

    const adminRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, email FROM \`User\` WHERE tenantId = ? AND role IN ('SUPER_ADMIN', 'ADMIN') LIMIT 1`,
      id
    );
    if (!adminRows?.[0]?.id) {
      throw ApiError.notFound('Restaurant admin account not found.');
    }

    await updateCustomerPassword(prisma, String(adminRows[0].id), hashPassword(newPassword));
    return ApiResponse.success(
      res,
      { id, email: adminRows[0].email },
      `Admin password reset for ${adminRows[0].email}.`
    );
  })
);

export default router;
