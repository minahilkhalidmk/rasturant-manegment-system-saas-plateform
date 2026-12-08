import { Response } from 'express';
import { IApiResponse } from '../types/api.types.js';

/**
 * Standardized API Response Builder
 */
export class ApiResponse {
  /**
   * Send a successful JSON response
   */
  static success<T>(
    res: Response,
    data: T | null = null,
    message = 'Request processed successfully',
    statusCode = 200,
    meta?: IApiResponse<T>['meta']
  ): Response {
    const payload: IApiResponse<T> = {
      success: true,
      statusCode,
      message,
      data,
      errors: null,
      meta: {
        timestamp: new Date().toISOString(),
        ...meta,
      },
    };
    return res.status(statusCode).json(payload);
  }

  /**
   * Send a created resource JSON response (201)
   */
  static created<T>(
    res: Response,
    data: T,
    message = 'Resource created successfully'
  ): Response {
    return ApiResponse.success(res, data, message, 201);
  }

  /**
   * Send an error JSON response directly
   */
  static error(
    res: Response,
    message = 'An error occurred',
    statusCode = 500,
    errors: any = null,
    meta?: IApiResponse['meta']
  ): Response {
    const payload: IApiResponse = {
      success: false,
      statusCode,
      message,
      data: null,
      errors,
      meta: {
        timestamp: new Date().toISOString(),
        ...meta,
      },
    };
    return res.status(statusCode).json(payload);
  }
}
