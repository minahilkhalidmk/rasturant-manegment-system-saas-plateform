import crypto from 'crypto';

export type AuthRole = 'ADMIN' | 'SUPER_ADMIN' | 'BRANCH_ADMIN' | 'PLATFORM_ADMIN' | 'CUSTOMER';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: AuthRole;
  name?: string;
  branchId?: string;
  tenantId?: string;
  tenantSlug?: string;
  exp: number;
}

function secret(): string {
  return (
    process.env.ADMIN_TOKEN_SECRET ||
    process.env.REVOLUT_SECRET_KEY ||
    'restro-saas-change-this-secret-in-production'
  );
}

export function signAuthToken(
  payload: {
    sub: string;
    email: string;
    role: AuthRole;
    name?: string;
    branchId?: string;
    tenantId?: string;
    tenantSlug?: string;
  },
  ttlMs = 7 * 24 * 60 * 60 * 1000
): string {
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Date.now() + ttlMs,
    } satisfies AuthTokenPayload)
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export const signAdminToken = signAuthToken;

export function verifyAuthToken(token: string): Omit<AuthTokenPayload, 'exp'> | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as AuthTokenPayload;
    if (!payload?.exp || payload.exp < Date.now()) return null;
    if (!payload.sub || !payload.email) return null;
    const allowed: AuthRole[] = ['ADMIN', 'SUPER_ADMIN', 'BRANCH_ADMIN', 'PLATFORM_ADMIN', 'CUSTOMER'];
    if (!allowed.includes(payload.role)) return null;
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      name: payload.name,
      branchId: payload.branchId,
      tenantId: payload.tenantId,
      tenantSlug: payload.tenantSlug,
    };
  } catch {
    return null;
  }
}

export function verifyAdminToken(token: string): Omit<AuthTokenPayload, 'exp'> | null {
  const payload = verifyAuthToken(token);
  if (!payload) return null;
  if (payload.role !== 'ADMIN' && payload.role !== 'SUPER_ADMIN' && payload.role !== 'BRANCH_ADMIN') {
    return null;
  }
  return payload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function passwordsMatch(stored: string, provided: string): boolean {
  if (!stored || !provided) return false;

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hash] = parts;
    const verify = crypto.scryptSync(provided, salt, 64).toString('hex');
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(verify, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const a = Buffer.from(String(stored));
  const b = Buffer.from(String(provided));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
