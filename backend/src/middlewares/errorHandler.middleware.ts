import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { logger } from '../utils/logger.js';

function formatUserFriendlyMessage(err: any, reqPath = ''): string {
  const errMsg = String(err?.message || '');
  const isAuth = /\/auth\//.test(reqPath);
  const isImageRoute = /\/(products|cuisines|categories|upload)/i.test(reqPath);

  if (errMsg.includes('too long for the column') || errMsg.includes('P2000') || errMsg.includes('column is too long')) {
    if (isImageRoute) {
      return 'The image is too large. Save without a photo, or use a smaller JPG.';
    }
    return isAuth ? 'Could not save your account details.' : 'Could not save this change. Please try again.';
  }
  if (errMsg.includes('Unique constraint failed') || errMsg.includes('P2002') || /duplicate/i.test(errMsg)) {
    return isAuth
      ? 'An account with this email already exists. Please sign in.'
      : 'That name is already in use. Please choose another.';
  }
  if (/role/i.test(errMsg) && /invalid|enum|truncated|data too long/i.test(errMsg)) {
    return isAuth ? 'Could not save your account details.' : 'A required field could not be saved.';
  }
  if (errMsg.includes('Foreign key constraint failed') || errMsg.includes('P2003')) {
    return 'This record cannot be changed because it is connected to other data.';
  }
  if (errMsg.includes('Record to update not found') || errMsg.includes('P2025')) {
    return 'The requested item could not be found.';
  }

  const isTechnicalTrace =
    errMsg.includes('prisma.') ||
    errMsg.includes('invocation') ||
    errMsg.includes(':\\') ||
    errMsg.includes(':/') ||
    errMsg.includes('repositories') ||
    errMsg.includes('.ts:') ||
    errMsg.includes('.js:');

  if (isTechnicalTrace) {
    if (isAuth) return 'Could not save your account details. Please try again.';
    if (isImageRoute) return 'Could not save this dish. Try again without changing the photo.';
    if (/\/orders/i.test(reqPath) || /\/payments/i.test(reqPath)) {
      return 'Could not place this order. Please try again.';
    }
    if (/coupon/i.test(reqPath)) return 'Could not apply that coupon. Please try again.';
    return 'Could not complete that action. Please try again.';
  }

  return errMsg || 'Please try again.';
}

/**
 * Global Error Handling Middleware
 * Ensures non-technical, human-friendly error messages are returned to the frontend UI
 */
export function errorHandlerMiddleware(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): Response {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let errors: any = null;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = formatUserFriendlyMessage(err, req.originalUrl);
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    errors = err.errors.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }));
    const firstIssue = err.errors[0];
    if (firstIssue) {
      if (firstIssue.message === 'Required') {
        const fieldName = String(firstIssue.path.slice(-1)[0] || 'field');
        message = `Please provide a valid ${fieldName}.`;
      } else {
        message = firstIssue.message;
      }
    } else {
      message = 'Please check the form and try again.';
    }
  } else if (err.name === 'SyntaxError' && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON payload in request body';
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 401;
    message = 'Unauthorized Access. Please log in again.';
  } else {
    // Log full technical stack trace internally for developers
    logger.error('Unhandled System Exception:', {
      error: err.message,
      stack: err.stack,
      path: req.originalUrl,
      method: req.method,
    });

    statusCode = 400;
    message = formatUserFriendlyMessage(err, req.originalUrl);
  }

  return ApiResponse.error(res, message, statusCode, errors, {
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
  });
}
