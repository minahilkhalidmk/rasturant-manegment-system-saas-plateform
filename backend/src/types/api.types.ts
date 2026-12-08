/**
 * Standardized API Response Contract
 * Consistent JSON structure: { success, statusCode, message, data, errors }
 */
export interface IApiResponse<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T | null;
  errors?: any[] | Record<string, any> | null;
  meta?: {
    timestamp: string;
    path?: string;
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

/**
 * Generic Query Options for Repository layer
 */
export interface QueryOptions<T = any> {
  page?: number;
  limit?: number;
  sortBy?: keyof T | string;
  sortOrder?: 'asc' | 'desc';
  filter?: Record<string, any>;
  search?: string;
}

/**
 * Paginated Result Wrapper
 */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
