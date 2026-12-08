/**
 * Custom ApiError class extending standard Error
 * Captures HTTP status code, operational status, and validation/error details
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly errors: any[] | Record<string, any> | null;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    message: string,
    errors: any[] | Record<string, any> | null = null,
    isOperational = true,
    stack = ''
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = isOperational;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  // Predefined static helper factory methods
  static badRequest(message = 'Bad Request', errors: any = null): ApiError {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Unauthorized'): ApiError {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Forbidden'): ApiError {
    return new ApiError(403, message);
  }

  static notFound(message = 'Resource Not Found'): ApiError {
    return new ApiError(404, message);
  }

  static conflict(message = 'Conflict'): ApiError {
    return new ApiError(409, message);
  }

  static internal(message = 'Internal Server Error', errors: any = null): ApiError {
    return new ApiError(500, message, errors, false);
  }
}
