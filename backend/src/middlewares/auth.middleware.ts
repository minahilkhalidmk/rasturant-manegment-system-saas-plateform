/**
 * Authentication middleware — HMAC-signed bearer tokens issued at login.
 */

import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken, AuthRole } from '../utils/admin-token.js';
import { isPlatformAdmin, isStaffRole, isSuperAdmin } from '../utils/branch-scope.js';

export interface AuthedRequest extends Request {
  tenantId?: string;
  tenantSlug?: string;
  auth?: {
    sub: string;
    email: string;
    role: AuthRole;
    name?: string;
    branchId?: string;
    tenantId?: string;
    tenantSlug?: string;
  };
  admin?: {
    sub: string;
    email: string;
    role: string;
    branchId?: string;
    tenantId?: string;
    tenantSlug?: string;
  };
}

function readBearer(req: Request): string {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function attach(req: AuthedRequest, payload: NonNullable<AuthedRequest['auth']>): void {
  req.auth = payload;
  if (isStaffRole(payload.role)) {
    req.admin = payload;
  }
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = readBearer(req);
  if (token) {
    const payload = verifyAuthToken(token);
    if (payload) attach(req, payload);
  }
  next();
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = readBearer(req);
  if (!token) {
    next(ApiError.unauthorized('Please sign in to continue.'));
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    next(ApiError.unauthorized('Session expired or invalid. Please sign in again.'));
    return;
  }

  attach(req, payload);
  next();
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = readBearer(req);
  if (!token) {
    next(ApiError.unauthorized('Please sign in to continue.'));
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload || !isStaffRole(payload.role)) {
    next(ApiError.unauthorized('Session expired or invalid. Please sign in again.'));
    return;
  }

  attach(req, payload);
  next();
}

export function requireSuperAdmin(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = readBearer(req);
  if (!token) {
    next(ApiError.unauthorized('Please sign in to continue.'));
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload || !isSuperAdmin(payload.role)) {
    next(ApiError.forbidden('Super admin access is required.'));
    return;
  }

  attach(req, payload);
  next();
}

export function requirePlatformAdmin(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = readBearer(req);
  if (!token) {
    next(ApiError.unauthorized('Please sign in to continue.'));
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload || !isPlatformAdmin(payload.role)) {
    next(ApiError.forbidden('Access denied.'));
    return;
  }

  req.auth = payload;
  next();
}
