/**
 * API Response Types
 * @description Strictly typed API response structures for the Task Planner API
 */

// Generic API response wrapper
export interface ApiResponse<T> {
  readonly data: T;
  readonly message: string;
  readonly statusCode: number;
  readonly timestamp: string;
}

// Paginated response
export interface PaginatedResponse<T> {
  readonly data: T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

// Error response
export interface ApiError {
  readonly message: string;
  readonly statusCode: number;
  readonly errors?: Record<string, string[]>;
  readonly traceId: string;
}

// API request headers
export interface ApiHeaders {
  readonly Authorization?: string;
  readonly 'Content-Type': string;
  readonly 'X-Request-Id': string;
}

// Query parameters type
export interface QueryParams {
  readonly page?: number;
  readonly limit?: number;
  readonly sort?: string;
  readonly order?: 'asc' | 'desc';
  readonly search?: string;
  readonly status?: string;
  readonly projectId?: string;
  readonly assigneeId?: string;
}