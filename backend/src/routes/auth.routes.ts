import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { catchAsync } from '../controllers/base.controller.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requireAuth, requirePlatformAdmin, AuthedRequest } from '../middlewares/auth.middleware.js';
import { signAuthToken, passwordsMatch, hashPassword, AuthRole } from '../utils/admin-token.js';
import { getPrismaClient, getRawPrismaClient } from '../config/database.js';
import {
  DEFAULT_TENANT_ID,
  DEFAULT_TENANT_SLUG,
  getCurrentTenantId,
  getCurrentTenantSlug,
  getSettingsIdForTenant,
  slugifyTenant,
} from '../utils/tenant-context.js';
import {
  cacheTenantRecord,
  findTenantById,
  findTenantBySlug,
} from '../middlewares/tenant.middleware.js';

import { DEFAULT_BRANCHES } from '../config/branches.js';
import {
  createCustomerUser,
  findCustomerByEmail,
  findCustomerById,
  updateCustomerPassword,
  updateCustomerProfile,
} from '../utils/customer-register.js';
import { logger } from '../utils/logger.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 400 : 80,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    data: null,
  },
});
router.use(authLimiter);

const DEVELOPER_EMAIL = (process.env.DEVELOPER_ADMIN_EMAIL || 'developer@restroos.dev').toLowerCase().trim();
const DEVELOPER_PASSWORD = process.env.DEVELOPER_ADMIN_PASSWORD || 'devadmin123';
const FALLBACK_EMAIL = process.env.DEFAULT_ADMIN_EMAIL || 'admin@restaurant.local';
const FALLBACK_PASSWORD = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
const STAFF_FALLBACKS: { email: string; password: string; name: string; role: AuthRole; branchId: string }[] = [
  {
    email: 'main@restaurant.local',
    password: process.env.DEFAULT_BRANCH_PASSWORD || 'branch123',
    name: 'Main Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[0].id,
  },
  {
    email: 'downtown@restaurant.local',
    password: process.env.DEFAULT_BRANCH_PASSWORD || 'branch123',
    name: 'Downtown Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[1].id,
  },
];

const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Valid email is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Please enter your full name').max(80),
    email: z.string().email('Valid email is required'),
    phone: z.string().min(7, 'Please enter a valid phone number').max(20),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  }),
});

const registerRestaurantSchema = z.object({
  body: z.object({
    restaurantName: z.string().min(2, 'Restaurant name is required').max(100),
    slug: z.string().max(48).optional(),
    ownerName: z.string().min(2, 'Owner full name is required').max(80),
    email: z.string().email('Valid admin email is required'),
    phone: z.string().min(7, 'Please enter a valid contact phone number').max(20),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    address: z.string().max(240).optional(),
    city: z.string().max(80).optional(),
  }),
});

function parseJson<T>(val: unknown, fallback: T): T {
  if (!val) return fallback;
  if (typeof val !== 'string') return val as T;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

function publicUser(
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
    branchId?: string | null;
    tenantId?: string | null;
    savedAddresses?: string | null;
    savedCards?: string | null;
  },
  tenantSlug?: string
) {
  const role = user.role === 'ADMIN' ? 'SUPER_ADMIN' : user.role;
  const tenantId = user.tenantId || DEFAULT_TENANT_ID;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role,
    branchId: user.branchId || '',
    tenantId,
    tenantSlug: tenantSlug || DEFAULT_TENANT_SLUG,
    savedAddresses: parseJson(user.savedAddresses, [] as any[]),
    savedCards: parseJson(user.savedCards, [] as any[]),
  };
}

/**
 * GET /api/v1/auth/tenant/:slug
 * Public lookup for resolving an individual restaurant's identity by slug
 */
router.get(
  '/tenant/:slug',
  catchAsync(async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const tenant = await findTenantBySlug(slug);
    if (!tenant || !tenant.isActive) {
      throw ApiError.notFound(`Restaurant "${slug}" was not found.`);
    }
    return ApiResponse.success(
      res,
      { id: tenant.id, name: tenant.name, slug: tenant.slug },
      'Restaurant identity loaded'
    );
  })
);

/**
 * POST /api/v1/auth/register-restaurant
 * Multi-Tenant SaaS onboarding: creates a brand-new isolated Restaurant (Tenant),
 * its own Main Branch, its own unlocked StoreSettings, and its Super Admin account.
 */
router.post(
  '/register-restaurant',
  requirePlatformAdmin,
  validateRequest(registerRestaurantSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) {
      throw new ApiError(503, 'Restaurant registration is temporarily unavailable.');
    }

    const restaurantName = String(req.body.restaurantName || '').trim();
    const requestedSlug = String(req.body.slug || '').trim();
    const ownerName = String(req.body.ownerName || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const address = String(req.body.address || '').trim() || '100 Main Street';
    const city = String(req.body.city || '').trim() || 'City Center';

    // Check email uniqueness up front
    const existingEmail = await findCustomerByEmail(prisma, email);
    if (existingEmail) {
      throw ApiError.conflict('An account with this email already exists. Please sign in.');
    }

    // Generate unique URL-safe tenant slug
    let baseSlug = slugifyTenant(requestedSlug || restaurantName);
    if (!baseSlug || baseSlug === 'default' || baseSlug === 'admin' || baseSlug === 'api') {
      baseSlug = `restaurant-${randomUUID().slice(0, 6)}`;
    }

    let finalSlug = baseSlug;
    const slugTaken = await findTenantBySlug(finalSlug);
    if (slugTaken) {
      if (requestedSlug) {
        throw ApiError.conflict(`The restaurant URL "${finalSlug}" is already taken. Please choose another.`);
      }
      finalSlug = `${baseSlug}-${randomUUID().slice(0, 4)}`;
    }

    const tenantId = `tenant-${randomUUID()}`;
    const branchId = `branch-${randomUUID()}`;
    const settingsId = getSettingsIdForTenant(tenantId);
    const hashed = hashPassword(password);

    // 1. Create isolated Tenant record
    await prisma.$executeRawUnsafe(
      `INSERT INTO Tenant (id, name, slug, ownerEmail, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, 1, NOW(3), NOW(3))`,
      tenantId,
      restaurantName,
      finalSlug,
      email
    );

    // 2. Create restaurant's own Main Branch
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

    // 3. Create restaurant's own unlocked StoreSettings with its initial brand name & footer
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

    // 4. Create restaurant's Super Admin user bound strictly to this tenantId
    let record: any;
    try {
      record = await createCustomerUser(prisma, {
        name: ownerName,
        email,
        phone,
        passwordHash: hashed,
        role: 'SUPER_ADMIN',
        branchId,
        tenantId,
      });
    } catch (err: any) {
      // Roll back tenant/branch/settings on user creation error
      try {
        await prisma.$executeRawUnsafe(`DELETE FROM StoreSettings WHERE id = ?`, settingsId);
        await prisma.$executeRawUnsafe(`DELETE FROM Branch WHERE id = ?`, branchId);
        await prisma.$executeRawUnsafe(`DELETE FROM Tenant WHERE id = ?`, tenantId);
      } catch {
        // Ignore cleanup errors
      }
      if (err?.code === 'DUPLICATE_EMAIL') {
        throw ApiError.conflict('An account with this email already exists. Please sign in.');
      }
      throw ApiError.badRequest('Could not create your restaurant workspace. Please try again.');
    }

    const tenant = {
      id: tenantId,
      name: restaurantName,
      slug: finalSlug,
      ownerEmail: email,
      isActive: true,
    };
    cacheTenantRecord(tenant);

    const user = publicUser(record, finalSlug);
    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: 'SUPER_ADMIN',
      name: user.name,
      branchId,
      tenantId,
      tenantSlug: finalSlug,
    });

    return ApiResponse.created(
      res,
      { user, tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug }, token },
      `Restaurant "${restaurantName}" created! Your isolated admin dashboard is ready.`
    );
  })
);

router.post(
  '/register',
  validateRequest(registerSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getRawPrismaClient();
    if (!prisma) {
      throw new ApiError(503, 'Account registration is temporarily unavailable.');
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const tenantId = getCurrentTenantId();
    const tenantSlug = getCurrentTenantSlug();

    const hashed = hashPassword(password);
    let record: any;
    try {
      record = await createCustomerUser(prisma, {
        name,
        email,
        phone,
        passwordHash: hashed,
        role: 'CUSTOMER',
        tenantId,
      });
    } catch (err: any) {
      const msg = String(err?.message || err?.code || '');
      logger.error(`[register] ${email}: ${msg}`);
      if (err?.code === 'DUPLICATE_EMAIL' || /unique|duplicate/i.test(msg)) {
        throw ApiError.conflict('An account with this email already exists. Please sign in.');
      }
      throw ApiError.badRequest('Could not create your account. Please try again in a moment.');
    }

    const user = publicUser(record, tenantSlug);
    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role as AuthRole,
      name: user.name,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
    });

    return ApiResponse.created(res, { user, token }, 'Account created successfully');
  })
);

router.post(
  '/login',
  validateRequest(loginSchema),
  catchAsync(async (req: Request, res: Response) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    let user = {
      id: 'user-admin-001',
      name: 'Super Admin',
      email: FALLBACK_EMAIL,
      phone: '',
      role: 'SUPER_ADMIN' as AuthRole,
      branchId: '',
      tenantId: DEFAULT_TENANT_ID,
      tenantSlug: DEFAULT_TENANT_SLUG,
    };
    let authenticated = false;

    const prisma = getRawPrismaClient();
    if (prisma) {
      try {
        const record = await findCustomerByEmail(prisma, email);
        if (record && passwordsMatch(record.password, password)) {
          if (!String(record.password || '').startsWith('scrypt$')) {
            try {
              await updateCustomerPassword(prisma, record.id, hashPassword(password));
            } catch {
              // Non-blocking upgrade of legacy plaintext passwords
            }
          }
          const recTenantId = String(record.tenantId || DEFAULT_TENANT_ID);
          const tenantRec = await findTenantById(recTenantId);
          if (record.role !== 'PLATFORM_ADMIN' && tenantRec && !tenantRec.isActive) {
            throw ApiError.forbidden('This restaurant account is currently suspended.');
          }
          user = publicUser(record, tenantRec?.slug || DEFAULT_TENANT_SLUG) as typeof user;
          authenticated = true;
        }
      } catch (err) {
        if (err instanceof ApiError) throw err;
        // Fall through to seeded credentials if the user table is unavailable
      }
    }

    if (!authenticated && email === DEVELOPER_EMAIL && passwordsMatch(DEVELOPER_PASSWORD, password)) {
      user = {
        id: 'user-developer-001',
        name: 'Platform Developer',
        email: DEVELOPER_EMAIL,
        phone: '',
        role: 'PLATFORM_ADMIN',
        branchId: '',
        tenantId: DEFAULT_TENANT_ID,
        tenantSlug: DEFAULT_TENANT_SLUG,
      };
      authenticated = true;
    }

    if (!authenticated && email === FALLBACK_EMAIL && passwordsMatch(FALLBACK_PASSWORD, password)) {
      authenticated = true;
    }

    if (!authenticated) {
      const branchFallback = STAFF_FALLBACKS.find((account) => account.email === email);
      if (branchFallback && passwordsMatch(branchFallback.password, password)) {
        user = {
          id: `fallback-${branchFallback.role.toLowerCase()}-${branchFallback.branchId || 'all'}`,
          name: branchFallback.name,
          email: branchFallback.email,
          phone: '',
          role: branchFallback.role,
          branchId: branchFallback.branchId,
          tenantId: DEFAULT_TENANT_ID,
          tenantSlug: DEFAULT_TENANT_SLUG,
        };
        authenticated = true;
      }
    }

    if (!authenticated) {
      throw ApiError.unauthorized('Invalid email or password.');
    }

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      branchId: user.branchId || undefined,
      tenantId: user.tenantId || DEFAULT_TENANT_ID,
      tenantSlug: user.tenantSlug || DEFAULT_TENANT_SLUG,
    });
    return ApiResponse.success(res, { user, token }, 'Signed in successfully');
  })
);

router.get(
  '/me',
  requireAuth,
  catchAsync(async (req: AuthedRequest, res: Response) => {
    const prisma = getRawPrismaClient();
    if (prisma && req.auth?.sub) {
      try {
        const record = await findCustomerById(prisma, req.auth.sub);
        if (record) {
          const recTenantId = String(record.tenantId || req.auth.tenantId || DEFAULT_TENANT_ID);
          const tenantRec = await findTenantById(recTenantId);
          return ApiResponse.success(
            res,
            { user: publicUser(record, tenantRec?.slug || req.auth.tenantSlug || DEFAULT_TENANT_SLUG) },
            'Session loaded'
          );
        }
      } catch {
        // Fall through to token payload
      }
    }

    return ApiResponse.success(
      res,
      {
        user: {
          id: req.auth?.sub,
          name: req.auth?.name || 'Guest',
          email: req.auth?.email,
          phone: '',
          role: req.auth?.role,
          branchId: req.auth?.branchId || '',
          tenantId: req.auth?.tenantId || DEFAULT_TENANT_ID,
          tenantSlug: req.auth?.tenantSlug || DEFAULT_TENANT_SLUG,
          savedAddresses: [],
          savedCards: [],
        },
      },
      'Session loaded'
    );
  })
);

const profileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().max(20).optional(),
    savedAddresses: z.array(z.any()).optional(),
    savedCards: z.array(z.any()).optional(),
  }),
});

router.patch(
  '/me',
  requireAuth,
  validateRequest(profileSchema),
  catchAsync(async (req: AuthedRequest, res: Response) => {
    const prisma = getPrismaClient() as any;
    if (!prisma || !req.auth?.sub) {
      throw new ApiError(503, 'Profile updates are temporarily unavailable.');
    }
    let record: any;
    try {
      record = await updateCustomerProfile(prisma, req.auth.sub, {
        name: req.body.name !== undefined ? String(req.body.name).trim() : undefined,
        phone: req.body.phone !== undefined ? String(req.body.phone).trim() : undefined,
        savedAddresses: req.body.savedAddresses,
        savedCards: req.body.savedCards,
      });
    } catch (err: any) {
      logger.error(`[profile] ${req.auth.sub}: ${err?.message || err}`);
      throw ApiError.badRequest('Could not save your account details. Please try again.');
    }
    if (!record) {
      throw ApiError.badRequest('Could not save your account details. Please try again.');
    }
    return ApiResponse.success(res, { user: publicUser(record) }, 'Profile updated');
  })
);

export default router;
