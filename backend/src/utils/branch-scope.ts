import { AuthedRequest } from '../middlewares/auth.middleware.js';
import { AuthRole } from '../utils/admin-token.js';
import { ApiError } from './ApiError.js';
import { DEFAULT_BRANCH_ID } from '../config/branches.js';

export function isPlatformAdmin(role?: string | null): boolean {
  return role === 'PLATFORM_ADMIN';
}

export function isSuperAdmin(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}

export function isBranchAdmin(role?: string | null): boolean {
  return role === 'BRANCH_ADMIN';
}

export function isStaffRole(role?: string | null): boolean {
  return isSuperAdmin(role) || isBranchAdmin(role);
}

/** Branch admins are locked to their branch. Super admin may pass ?branchId= or omit for all. */
export function scopedBranchId(req: AuthedRequest, preferBody = false): string | undefined {
  if (isBranchAdmin(req.auth?.role)) {
    return req.auth?.branchId || undefined;
  }
  const fromQuery = String(req.query?.branchId || '').trim();
  const fromBody = String((req.body && req.body.branchId) || '').trim();
  const id = preferBody ? fromBody || fromQuery : fromQuery || fromBody;
  if (!id || id === 'all') return undefined;
  return id;
}

export function requireWriteBranchId(req: AuthedRequest): string {
  const id = scopedBranchId(req, true);
  if (id) return id;
  if (req.auth?.branchId) return req.auth.branchId;
  if (isSuperAdmin(req.auth?.role)) return DEFAULT_BRANCH_ID;
  throw ApiError.badRequest('Your account is not assigned to a branch.');
}

export function assertStaffCanAccessBranch(req: AuthedRequest, resourceBranchId?: string | null): boolean {
  if (isSuperAdmin(req.auth?.role)) return true;
  if (!req.auth?.branchId) return false;
  if (!resourceBranchId) return true;
  return resourceBranchId === req.auth.branchId;
}

export function denyIfWrongBranch(req: AuthedRequest, resourceBranchId?: string | null): void {
  if (!assertStaffCanAccessBranch(req, resourceBranchId)) {
    throw ApiError.forbidden('This record belongs to another branch.');
  }
}

export type StaffRoleName = AuthRole;
