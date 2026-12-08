import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../utils/ApiResponse.js';

/**
 * 404 Route Not Found Middleware
 */
export function notFoundMiddleware(req: Request, res: Response, next: NextFunction): Response {
  return ApiResponse.error(
    res,
    `Route ${req.method} ${req.originalUrl} not found`,
    404,
    null,
    {
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    }
  );
}
