import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { catchAsync } from '../controllers/base.controller.js';
import { validateRequest } from '../middlewares/validateRequest.middleware.js';
import { requireAuth, AuthedRequest } from '../middlewares/auth.middleware.js';
import { signAuthToken, passwordsMatch, hashPassword, AuthRole } from '../utils/admin-token.js';
import { getPrismaClient } from '../config/database.js';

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

const FALLBACK_EMAIL = 'admin@topwok.com';
const FALLBACK_PASSWORD = 'admin123';
const STAFF_FALLBACKS: { email: string; password: string; name: string; role: AuthRole; branchId: string }[] = [
  {
    email: 'deepcut@topwok.com',
    password: 'branch123',
    name: 'Deepcut Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[0].id,
  },
  {
    email: 'farnborough@topwok.com',
    password: 'branch123',
    name: 'Farnborough Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[1].id,
  },
  {
    email: 'camberley@topwok.com',
    password: 'branch123',
    name: 'Farnborough Branch Admin',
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

function parseJson<T>(val: unknown, fallback: T): T {
  if (!val) return fallback;
  if (typeof val !== 'string') return val as T;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  branchId?: string | null;
  savedAddresses?: string | null;
  savedCards?: string | null;
}) {
  const role = user.role === 'ADMIN' ? 'SUPER_ADMIN' : user.role;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role,
    branchId: user.branchId || '',
    savedAddresses: parseJson(user.savedAddresses, [] as any[]),
    savedCards: parseJson(user.savedCards, [] as any[]),
  };
}

router.post(
  '/register',
  validateRequest(registerSchema),
  catchAsync(async (req: Request, res: Response) => {
    const prisma = getPrismaClient();
    if (!prisma) {
      throw new ApiError(503, 'Account registration is temporarily unavailable.');
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    const hashed = hashPassword(password);
    let record: any;
    try {
      record = await createCustomerUser(prisma, {
        name,
        email,
        phone,
        passwordHash: hashed,
      });
    } catch (err: any) {
      const msg = String(err?.message || err?.code || '');
      logger.error(`[register] ${email}: ${msg}`);
      if (err?.code === 'DUPLICATE_EMAIL' || /unique|duplicate/i.test(msg)) {
        throw ApiError.conflict('An account with this email already exists. Please sign in.');
      }
      throw ApiError.badRequest('Could not create your account. Please try again in a moment.');
    }

    const user = publicUser(record);
    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role as AuthRole,
      name: user.name,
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
      name: 'Top Wok Super Admin',
      email: FALLBACK_EMAIL,
      phone: '',
      role: 'SUPER_ADMIN' as AuthRole,
      branchId: '',
    };
    let authenticated = false;

    const prisma = getPrismaClient();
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
          user = publicUser(record) as typeof user;
          authenticated = true;
        }
      } catch {
        // Fall through to seeded credentials if the user table is unavailable
      }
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
    });
    return ApiResponse.success(res, { user, token }, 'Signed in successfully');
  })
);

router.get(
  '/me',
  requireAuth,
  catchAsync(async (req: AuthedRequest, res: Response) => {
    const prisma = getPrismaClient();
    if (prisma && req.auth?.sub) {
      try {
        const record = await findCustomerById(prisma, req.auth.sub);
        if (record) {
          return ApiResponse.success(res, { user: publicUser(record) }, 'Session loaded');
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
