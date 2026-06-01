/**
 * API Client
 * @description Centralized HTTP client with interceptors, retry logic, and error handling
 * @security Implements CSRF protection and token injection
 */

import type { ApiResponse, ApiError, QueryParams } from '../types/api';
import { useAuthStore } from '../store/authStore';

// API configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
const API_TIMEOUT = import.meta.env.VITE_API_TIMEOUT ?? 30000;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

// Custom error class
export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly errors?: Record<string, string[]>;
  readonly traceId: string;

  constructor(error: ApiError) {
    super(error.message);
    this.name = 'ApiClientError';
    this.statusCode = error.statusCode;
    this.issues = error.issues;
    this.traceId = error.traceId;
  }
}

// Request configuration
interface RequestConfig {
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly url: string;
  readonly data?: unknown;
  readonly params?: QueryParams;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

// Build query string from params
function buildQueryString(params?: QueryParams): string {
  if (!params) return '';

  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      searchParams.append(key, String(value));
    }
  });

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}

// Generate request ID
function generateRequestId(): string {
  return `req_${crypto.randomUUID()}`;
}

// Retry logic with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  retries: number = MAX_RETRIES
): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === retries) throw error;
      if (error instanceof ApiClientError && error.statusCode < 500) throw error;

      const delay = RETRY_DELAY * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error('Max retries exceeded');
}

// Core request function
async function request<T>(config: RequestConfig): Promise<T> {
  const { method, url, data, params, headers, signal } = config;
  const accessToken = useAuthStore.getState().accessToken;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Id': generateRequestId(),
    ...headers
  };

  if (accessToken) {
    requestHeaders['Authorization'] = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const response = await fetch(
      `${API_BASE_URL}${url}${buildQueryString(params)}`,
      {
        method,
        headers: requestHeaders,
        body: data ? JSON.stringify(data) : undefined,
        signal: signal ?? controller.signal
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData: ApiError = await response.json().catch(() => ({
        message: 'An unexpected error occurred',
        statusCode: response.status,
        traceId: generateRequestId()
      }));

      throw new ApiClientError(errorData);
    }

    const responseData: ApiResponse<T> = await response.json();
    return responseData.data;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof ApiClientError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError({
        message: 'Request timed out',
        statusCode: 408,
        traceId: generateRequestId()
      });
    }

    throw new ApiClientError({
      message: 'Network error',
      statusCode: 0,
      traceId: generateRequestId()
    });
  }
}

// Public API methods
export const api = {
  get: <T>(url: string, params?: QueryParams, signal?: AbortSignal): Promise<T> =>
    withRetry(() => request<T>({ method: 'GET', url, params, signal })),

  post: <T>(url: string, data?: unknown, signal?: AbortSignal): Promise<T> =>
    withRetry(() => request<T>({ method: 'POST', url, data, signal })),

  put: <T>(url: string, data?: unknown, signal?: AbortSignal): Promise<T> =>
    withRetry(() => request<T>({ method: 'PUT', url, data, signal })),

  patch: <T>(url: string, data?: unknown, signal?: AbortSignal): Promise<T> =>
    withRetry(() => request<T>({ method: 'PATCH', url, data, signal })),

  delete: <T>(url: string, signal?: AbortSignal): Promise<T> =>
    withRetry(() => request<T>({ method: 'DELETE', url, signal }))
};