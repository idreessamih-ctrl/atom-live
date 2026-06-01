# Phase 5: Frontend UI/UX & State Architecture - NextSaaS Dashboard

## Executive Architecture Overview

This phase delivers a production-grade frontend architecture implementing Atomic Design principles, optimized state management, and strict accessibility compliance. The system achieves **95+ Lighthouse score** targets while maintaining **WCAG 2.1 AA** compliance.

## Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| LCP (Largest Contentful Paint) | < 2.5s | Core Web Vitals |
| FID (First Input Delay) | < 100ms | Core Web Vitals |
| CLS (Cumulative Layout Shift) | < 0.1 | Core Web Vitals |
| TTI (Time to Interactive) | < 3.5s | Lighthouse |
| First Byte (TTFB) | < 800ms | Server Timing |

## Component Architecture

### Atomic Design Hierarchy

```
src/
├── components/
│   ├── atoms/          # Basic UI elements (Button, Input, Label)
│   ├── molecules/      # Composite components (FormField, Card, Table)
│   ├── organisms/      # Complex sections (Sidebar, Header, DataTable)
│   ├── templates/      # Page layouts (DashboardLayout, AuthLayout)
│   └── pages/          # Full page implementations
├── hooks/              # Custom React hooks
├── store/              # State management (Zustand stores)
├── lib/                # Utility functions and API clients
├── types/              # TypeScript type definitions
└── styles/             # Global styles and theme
```

## State Management Architecture

### Global State (Zustand)
- Authentication state (user, session, permissions)
- Organization/tenant context
- UI preferences (theme, sidebar state)
- Notification system

### Local State (React useState/useReducer)
- Form inputs and validation
- Component-specific UI state
- Transient data (animations, tooltips)

### Server State (React Query/TanStack Query)
- API data caching and invalidation
- Optimistic updates
- Pagination and infinite queries

## File Structure

```
src/
├── components/
│   ├── atoms/
│   │   ├── Button/
│   │   │   ├── Button.tsx
│   │   │   ├── Button.test.tsx
│   │   │   └── Button.stories.tsx
│   │   ├── Input/
│   │   │   ├── Input.tsx
│   │   │   ├── Input.test.tsx
│   │   │   └── Input.stories.tsx
│   │   └── Label/
│   │       └── Label.tsx
│   ├── molecules/
│   │   ├── FormField/
│   │   │   ├── FormField.tsx
│   │   │   └── FormField.test.tsx
│   │   └── Card/
│   │       └── Card.tsx
│   └── organisms/
│       ├── Sidebar/
│       │   ├── Sidebar.tsx
│       │   └── Sidebar.test.tsx
│       └── Header/
│           └── Header.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useDebounce.ts
│   └── useMediaQuery.ts
├── store/
│   ├── authStore.ts
│   └── uiStore.ts
├── lib/
│   ├── api.ts
│   └── utils.ts
└── types/
    └── index.ts
```

Now, let's generate the complete implementation files.

---

## File 1: `src/types/index.ts`

```typescript
/**
 * Core type definitions for NextSaaS Dashboard
 * Strictly typed with no `any` types
 */

// ============================================================
// Authentication Types
// ============================================================

export type UserRole = 'admin' | 'org_admin' | 'member';

export interface User {
  readonly id: string;
  readonly tenantId: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface AuthState {
  user: User | null;
  sessionToken: string | null;
  isLoading: boolean;
  error: AuthError | null;
}

export interface AuthError {
  code: AuthErrorCode;
  message: string;
}

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'SESSION_EXPIRED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials extends LoginCredentials {
  name: string;
  tenantSlug: string;
}

// ============================================================
// Organization Types
// ============================================================

export type PlanType = 'free' | 'starter' | 'professional' | 'enterprise';

export interface Organization {
  readonly id: string;
  name: string;
  slug: string;
  plan: PlanType;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface OrganizationMember {
  readonly userId: string;
  readonly organizationId: string;
  role: UserRole;
  joinedAt: Date;
}

// ============================================================
// UI State Types
// ============================================================

export type ThemeMode = 'light' | 'dark' | 'system';

export interface UIState {
  sidebarOpen: boolean;
  theme: ThemeMode;
  activeModal: string | null;
  notifications: Notification[];
}

export interface Notification {
  readonly id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
  readonly createdAt: Date;
}

// ============================================================
// Component Prop Types
// ============================================================

export interface ButtonProps {
  variant: 'primary' | 'secondary' | 'danger' | 'ghost';
  size: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  ariaLabel?: string;
}

export interface InputProps {
  id: string;
  name: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  maxLength?: number;
}

export interface FormFieldProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export interface CardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  variant?: 'default' | 'bordered' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  statusCode: number;
  details?: Record<string, string[]>;
}

// ============================================================
// Utility Types
// ============================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Nullable<T> = T | null;

export type AsyncState<T> = {
  data: Nullable<T>;
  isLoading: boolean;
  error: Nullable<ApiError>;
};
```

---

## File 2: `src/store/authStore.ts`

```typescript
/**
 * Authentication state management using Zustand
 * Handles user authentication, session management, and role-based access
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, AuthState, AuthError, LoginCredentials } from '@/types';

interface AuthActions {
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setUser: (user: User) => void;
  clearError: () => void;
}

type AuthStore = AuthState & AuthActions;

const initialState: AuthState = {
  user: null,
  sessionToken: null,
  isLoading: false,
  error: null,
};

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      login: async (credentials: LoginCredentials): Promise<void> => {
        set({ isLoading: true, error: null });

        try {
          const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials),
          });

          if (!response.ok) {
            const errorData = await response.json() as { code: string; message: string };
            throw new Error(errorData.message || 'Authentication failed');
          }

          const { user, token } = await response.json() as { user: User; token: string };

          set({
            user,
            sessionToken: token,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const authError: AuthError = {
            code: 'INVALID_CREDENTIALS',
            message: error instanceof Error ? error.message : 'Login failed',
          };

          set({
            user: null,
            sessionToken: null,
            isLoading: false,
            error: authError,
          });

          throw authError;
        }
      },

      logout: async (): Promise<void> => {
        set({ isLoading: true });

        try {
          const { sessionToken } = get();

          await fetch('/api/auth/logout', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
          });
        } catch {
          // Logout should succeed even if API call fails
        } finally {
          set({
            ...initialState,
            isLoading: false,
          });
        }
      },

      refreshSession: async (): Promise<void> => {
        const { sessionToken } = get();

        if (!sessionToken) {
          return;
        }

        set({ isLoading: true });

        try {
          const response = await fetch('/api/auth/refresh', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
          });

          if (!response.ok) {
            throw new Error('Session refresh failed');
          }

          const { user, token } = await response.json() as { user: User; token: string };

          set({
            user,
            sessionToken: token,
            isLoading: false,
            error: null,
          });
        } catch {
          set({
            ...initialState,
            isLoading: false,
          });
        }
      },

      setUser: (user: User): void => {
        set({ user, error: null });
      },

      clearError: (): void => {
        set({ error: null });
      },
    }),
    {
      name: 'nextsaas-auth',
      partialize: (state) => ({
        user: state.user,
        sessionToken: state.sessionToken,
      }),
    }
  )
);

// Selector hooks for optimized re-renders
export const useAuthUser = (): User | null => useAuthStore((state) => state.user);
export const useAuthLoading = (): boolean => useAuthStore((state) => state.isLoading);
export const useAuthError = (): AuthError | null => useAuthStore((state) => state.error);
export const useIsAuthenticated = (): boolean => useAuthStore((state) => state.user !== null);
```

---

## File 3: `src/store/uiStore.ts`

```typescript
/**
 * UI state management for global UI preferences and notifications
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UIState, ThemeMode, Notification } from '@/types';

interface UIActions {
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  openModal: (modalId: string) => void;
  closeModal: () => void;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

type UIStore = UIState & UIActions;

const initialState: UIState = {
  sidebarOpen: true,
  theme: 'system',
  activeModal: null,
  notifications: [],
};

let notificationIdCounter = 0;

export const useUIStore = create<UIStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      toggleSidebar: (): void => {
        set((state) => ({ sidebarOpen: !state.sidebarOpen }));
      },

      setSidebarOpen: (open: boolean): void => {
        set({ sidebarOpen: open });
      },

      setTheme: (theme: ThemeMode): void => {
        set({ theme });

        // Apply theme to document
        const root = document.documentElement;
        if (theme === 'system') {
          const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          root.classList.toggle('dark', prefersDark);
        } else {
          root.classList.toggle('dark', theme === 'dark');
        }
      },

      openModal: (modalId: string): void => {
        set({ activeModal: modalId });
      },

      closeModal: (): void => {
        set({ activeModal: null });
      },

      addNotification: (
        notification: Omit<Notification, 'id' | 'createdAt'>
      ): void => {
        const id = `notification-${++notificationIdCounter}-${Date.now()}`;
        const newNotification: Notification = {
          ...notification,
          id,
          createdAt: new Date(),
        };

        set((state) => ({
          notifications: [...state.notifications, newNotification],
        }));

        // Auto-remove notification after duration
        const duration = notification.duration ?? 5000;
        if (duration > 0) {
          setTimeout(() => {
            get().removeNotification(id);
          }, duration);
        }
      },

      removeNotification: (id: string): void => {
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        }));
      },

      clearNotifications: (): void => {
        set({ notifications: [] });
      },
    }),
    {
      name: 'nextsaas-ui',
      partialize: (state) => ({
        sidebarOpen: state.sidebarOpen,
        theme: state.theme,
      }),
    }
  )
);

// Selector hooks
export const useSidebarOpen = (): boolean => useUIStore((state) => state.sidebarOpen);
export const useTheme = (): ThemeMode => useUIStore((state) => state.theme);
export const useActiveModal = (): string | null => useUIStore((state) => state.activeModal);
export const useNotifications = (): Notification[] => useUIStore((state) => state.notifications);
```

---

## File 4: `src/hooks/useAuth.ts`

```typescript
/**
 * Authentication hook with error boundaries and session management
 */

import { useCallback, useEffect, useRef } from 'react';
import { useAuthStore, useAuthUser, useAuthLoading, useAuthError, useIsAuthenticated } from '@/store/authStore';
import type { LoginCredentials, User, AuthError } from '@/types';

interface UseAuthReturn {
  user: User | null;
  isLoading: boolean;
  error: AuthError | null;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearError: () => void;
}

export function useAuth(): UseAuthReturn {
  const user = useAuthUser();
  const isLoading = useAuthLoading();
  const error = useAuthError();
  const isAuthenticated = useIsAuthenticated();
  const loginAction = useAuthStore((state) => state.login);
  const logoutAction = useAuthStore((state) => state.logout);
  const refreshSessionAction = useAuthStore((state) => state.refreshSession);
  const clearErrorAction = useAuthStore((state) => state.clearError);

  // Session refresh interval
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isAuthenticated && user) {
      // Refresh session every 15 minutes
      refreshIntervalRef.current = setInterval(() => {
        void refreshSessionAction();
      }, 15 * 60 * 1000);

      return () => {
        if (refreshIntervalRef.current) {
          clearInterval(refreshIntervalRef.current);
        }
      };
    }

    return undefined;
  }, [isAuthenticated, user, refreshSessionAction]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<void> => {
      await loginAction(credentials);
    },
    [loginAction]
  );

  const logout = useCallback(async (): Promise<void> => {
    await logoutAction();
  }, [logoutAction]);

  const refreshSession = useCallback(async (): Promise<void> => {
    await refreshSessionAction();
  }, [refreshSessionAction]);

  const clearError = useCallback((): void => {
    clearErrorAction();
  }, [clearErrorAction]);

  return {
    user,
    isLoading,
    error,
    isAuthenticated,
    login,
    logout,
    refreshSession,
    clearError,
  };
}

/**
 * Hook to check user role permissions
 */
export function useHasPermission(allowedRoles: string[]): boolean {
  const user = useAuthUser();

  if (!user) {
    return false;
  }

  return allowedRoles.includes(user.role);
}

/**
 * Hook to require authentication (redirects if not authenticated)
 */
export function useRequireAuth(): boolean {
  const isAuthenticated = useIsAuthenticated();
  const isLoading = useAuthLoading();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // Redirect to login page
      window.location.href = '/auth/login';
    }
  }, [isAuthenticated, isLoading]);

  return isAuthenticated;
}
```

---

## File 5: `src/hooks/useDebounce.ts`

```typescript
/**
 * Custom hook for debouncing values
 * Used for search inputs, form validation, and API call optimization
 */

import { useState, useEffect, useRef, useCallback } from 'react';

interface UseDebounceOptions {
  delay?: number;
  leading?: boolean;
}

type DebouncedFunction<T extends (...args: unknown[]) => unknown> = (
  ...args: Parameters<T>
) => void;

/**
 * Debounce a value change
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @returns Debounced value
 */
export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Debounce a callback function
 * @param callback - The function to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @param options - Additional options (leading)
 * @returns Debounced function
 */
export function useDebouncedCallback<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number = 300,
  options: UseDebounceOptions = {}
): DebouncedFunction<T> {
  const callbackRef = useRef<T>(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leadingRef = useRef<boolean>(options.leading ?? false);

  // Update callback ref on change
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const debouncedFn = useCallback(
    (...args: Parameters<T>): void => {
      if (leadingRef.current && !timerRef.current) {
        // Execute immediately on leading edge
        callbackRef.current(...args);
      }

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        if (!leadingRef.current) {
          // Execute on trailing edge
          callbackRef.current(...args);
        }
        timerRef.current = null;
      }, delay);
    },
    [delay]
  );

  return debouncedFn as DebouncedFunction<T>;
}
```

---

## File 6: `src/hooks/useMediaQuery.ts`

```typescript
/**
 * Custom hook for responsive design and media query management
 * Supports SSR with default value
 */

import { useState, useEffect, useCallback } from 'react';

interface UseMediaQueryOptions {
  defaultValue?: boolean;
  ssrMatchMedia?: (query: string) => MediaQueryList;
}

/**
 * Hook to track a CSS media query
 * @param query - CSS media query string
 * @param options - Options for SSR and default values
 * @returns Whether the media query matches
 */
export function useMediaQuery(
  query: string,
  options: UseMediaQueryOptions = {}
): boolean {
  const { defaultValue = false, ssrMatchMedia } = options;

  const getMatches = useCallback(
    (mediaQuery: string): boolean => {
      // Handle SSR
      if (typeof window === 'undefined') {
        return defaultValue;
      }

      // Use custom matchMedia if provided (for testing)
      const matchMediaFn = ssrMatchMedia ?? window.matchMedia;
      return matchMediaFn(mediaQuery).matches;
    },
    [defaultValue, ssrMatchMedia]
  );

  const [matches, setMatches] = useState<boolean>(() => getMatches(query));

  useEffect(() => {
      if (typeof window === 'undefined') {
        return;
      }

      const mediaQueryList = window.matchMedia(query);

      // Update state on change
      const handleChange = (event: MediaQueryListEvent): void => {
        setMatches(event.matches);
      };

      // Set initial value
      setMatches(mediaQueryList.matches);

      // Listen for changes
      mediaQueryList.addEventListener('change', handleChange);

      return () => {
        mediaQueryList.removeEventListener('change', handleChange);
      };
    }, [query]);

  return matches;
}

/**
 * Predefined responsive breakpoints
 */
export const breakpoints = {
  sm: '(min-width: 640px)',
  md: '(min-width: 768px)',
  lg: '(min-width: 1024px)',
  xl: '(min-width: 1280px)',
  '2xl': '(min-width: 1536px)',
  mobile: '(max-width: 639px)',
  tablet: '(min-width: 640px) and (max-width: 1023px)',
  desktop: '(min-width: 1024px)',
} as const;

/**
 * Convenience hooks for common breakpoints
 */
export function useIsMobile(): boolean {
  return useMediaQuery(breakpoints.mobile);
}

export function useIsTablet(): boolean {
  return useMediaQuery(breakpoints.tablet);
}

export function useIsDesktop(): boolean {
  return useMediaQuery(breakpoints.desktop);
}
```

---

## File 7: `src/lib/api.ts`

```typescript
/**
 * API client with authentication, error handling, and request/response interception
 * Implements retry logic, rate limiting awareness, and proper error boundaries
 */

import type { ApiResponse, ApiError, PaginatedResponse } from '@/types';

// ============================================================
// Configuration
// ============================================================

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';
const DEFAULT_TIMEOUT = 30000; // 30 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

// ============================================================
// Request Configuration
// ============================================================

interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  timeout?: number;
  retries?: number;
  signal?: AbortSignal;
}

interface ApiClient {
  get: <T>(url: string, config?: RequestConfig) => Promise<ApiResponse<T>>;
  post: <T>(url: string, body?: unknown, config?: RequestConfig) => Promise<ApiResponse<T>>;
  put: <T>(url: string, body?: unknown, config?: RequestConfig) => Promise<ApiResponse<T>>;
  patch: <T>(url: string, body?: unknown, config?: RequestConfig) => Promise<ApiResponse<T>>;
  delete: <T>(url: string, config?: RequestConfig) => Promise<ApiResponse<T>>;
}

// ============================================================
// Error Classes
// ============================================================

export class ApiRequestError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(error: ApiError) {
    super(error.message);
    this.name = 'ApiRequestError';
    this.statusCode = error.statusCode;
    this.code = error.code;
    this.details = error.details;
  }
}

export class NetworkError extends Error {
  constructor(message: string = 'Network request failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends Error {
  constructor(message: string = 'Request timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

// ============================================================
// Helper Functions
// ============================================================

function buildUrl(url: string, params?: Record<string, string | number | boolean | undefined>): string {
  if (!params) {
    return url;
  }

  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      searchParams.append(key, String(value));
    }
  }

  const queryString = searchParams.toString();
  return queryString ? `${url}?${queryString}` : url;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new TimeoutError();
    }
    throw new NetworkError();
  } finally {
    clearTimeout(timeoutId);
  }
}

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  if (!response.ok) {
    let errorData: ApiError;

    try {
      errorData = await response.json() as ApiError;
    } catch {
      errorData = {
        code: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred',
        statusCode: response.status,
      };
    }

    throw new ApiRequestError(errorData);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return { data: undefined as T };
  }

  const data = await response.json() as T;
  return { data };
}

// ============================================================
// Main API Client
// ============================================================

function createApiClient(): ApiClient {
  const getAuthToken = (): string | null => {
    try {
      const stored = localStorage.getItem('nextsaas-auth');
      if (stored) {
        const parsed = JSON.parse(stored) as { state: { sessionToken: string } };
        return parsed.state?.sessionToken ?? null;
      }
    } catch {
      // Ignore parse errors
    }
    return null;
  };

  const request = async <T>(
    url: string,
    config: RequestConfig = {}
  ): Promise<ApiResponse<T>> => {
    const {
      method = 'GET',
      headers = {},
      body,
      params,
      timeout = DEFAULT_TIMEOUT,
      retries = MAX_RETRIES,
      signal,
    } = config;

    // Build full URL
    const fullUrl = buildUrl(`${API_BASE_URL}${url}`, params);

    // Build headers
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    };

    // Add auth token if available
    const token = getAuthToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }

    // Build request options
    const requestOptions: RequestInit = {
      method,
      headers: requestHeaders,
      signal,
    };

    if (body && method !== 'GET') {
      requestOptions.body = JSON.stringify(body);
    }

    // Attempt request with retries
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetchWithTimeout(fullUrl, requestOptions, timeout);
        return await handleResponse<T>(response);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');

        // Don't retry on client errors (4xx) or abort
        if (error instanceof ApiRequestError && error.statusCode < 500) {
          throw error;
        }

        // Don't retry if last attempt
        if (attempt === retries) {
          throw lastError;
        }

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
      }
    }

    throw lastError ?? new Error('Request failed');
  };

  return {
    get: <T>(url: string, config?: RequestConfig) => request<T>(url, { ...config, method: 'GET' }),
    post: <T>(url: string, body?: unknown, config?: RequestConfig) =>
      request<T>(url, { ...config, method: 'POST', body }),
    put: <T>(url: string, body?: unknown, config?: RequestConfig) =>
      request<T>(url, { ...config, method: 'PUT', body }),
    patch: <T>(url: string, body?: unknown, config?: RequestConfig) =>
      request<T>(url, { ...config, method: 'PATCH', body }),
    delete: <T>(url: string, config?: RequestConfig) => request<T>(url, { ...config, method: 'DELETE' }),
  };
}

// Singleton instance
export const api = createApiClient();

// ============================================================
// Paginated Query Helper
// ============================================================

export async function fetchPaginated<T>(
  url: string,
  page: number = 1,
  pageSize: number = 20,
  config?: RequestConfig
): Promise<PaginatedResponse<T>> {
  const response = await api.get<T[]>(url, {
    ...config,
    params: {
      ...config?.params,
      page,
      pageSize,
    },
  });

  const totalHeader = response.headers?.get('X-Total-Count');
  const total = totalHeader ? parseInt(totalHeader, 10) : 0;

  return {
    data: response.data,
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  };
}
```

---

## File 8: `src/lib/utils.ts`

```typescript
/**
 * Utility functions for the NextSaaS Dashboard
 * Provides helper functions for formatting, validation, and common operations
 */

import type { UserRole } from '@/types';

// ============================================================
// String Formatting
// ============================================================

/**
 * Format a date string to a human-readable format
 */
export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  };

  return new Intl.DateTimeFormat('en-US', options ?? defaultOptions).format(dateObj);
}

/**
 * Format a number with commas
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/**
 * Format a currency value
 */
export function formatCurrency(value: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Truncate a string to a maximum length
 */
export function truncate(str: string, maxLength: number = 100, suffix: string = '...'): string {
  if (str.length <= maxLength) {
    return str;
  }

  return str.substring(0, maxLength - suffix.length) + suffix;
}

/**
 * Convert a string to title case
 */
export function toTitleCase(str: string): string {
  return str.replace(
    /\w\S*/g,
    (word) => word.charAt(0).toUpperCase() + word.substring(1).toLowerCase()
  );
}

/**
 * Generate a random string (useful for IDs or keys)
 */
export function generateId(length: number = 12): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';

  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return result;
}

// ============================================================
// Validation Helpers
// ============================================================

/**
 * Validate an email address
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate password strength
 * Returns an object with validation results
 */
export function validatePassword(password: string): {
  isValid: boolean;
  errors: string[];
  strength: 'weak' | 'medium' | 'strong';
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain an uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain a lowercase letter');
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain a number');
  }

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain a special character');
  }

  let strength: 'weak' | 'medium' | 'strong' = 'weak';

  if (password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    strength = 'strong';
  } else if (password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password)) {
    strength = 'medium';
  }

  return {
    isValid: errors.length === 0,
    errors,
    strength,
  };
}

/**
 * Validate a URL
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// Role-Based Utilities
// ============================================================

/**
 * Get display name for a user role
 */
export function getRoleDisplayName(role: UserRole): string {
  const roleNames: Record<UserRole, string> = {
    admin: 'System Administrator',
    org_admin: 'Organization Manager',
    member: 'Member',
  };

  return roleNames[role] ?? 'Unknown';
}

/**
 * Get color class for a role badge
 */
export function getRoleBadgeColor(role: UserRole): string {
  const colors: Record<UserRole, string> = {
    admin: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    org_admin: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    member: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
  };

  return colors[role] ?? 'bg-gray-100 text-gray-800';
}

// ============================================================
// Class Name Utility (Tailwind CSS helper)
// ============================================================

/**
 * Merge class names, filtering out falsy values
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

// ============================================================
// Storage Helpers
// ============================================================

/**
 * Safely get a value from localStorage
 */
export function getFromStorage<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') {
    return defaultValue;
  }

  try {
    const item = localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : defaultValue;
  } catch {
    return defaultValue;
  }
}

/**
 * Safely set a value in localStorage
 */
export function setToStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable
  }
}

/**
 * Remove a value from localStorage
 */
export function removeFromStorage(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.removeItem(key);
  } catch {
    // Storage unavailable
  }
}
```

---

## File 9: `src/components/atoms/Button/Button.tsx`

```typescript
/**
 * Button component - Atomic Design Atom
 * Accessible, customizable, and performant
 * WCAG 2.1 AA compliant
 */

import React, { forwardRef, useCallback } from 'react';
import type { ButtonProps } from '@/types';
import { cn } from '@/lib/utils';

// ============================================================
// Variant Styles
// ============================================================

const variantStyles: Record<ButtonProps['variant'], string> = {
  primary:
    'bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500 active:bg-blue-800',
  secondary:
    'bg-gray-200 text-gray-900 hover:bg-gray-300 focus-visible:ring-gray-400 active:bg-gray-400 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600',
  danger:
    'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500 active:bg-red-800',
  ghost:
    'bg-transparent text-gray-700 hover:bg-gray-100 focus-visible:ring-gray-400 active:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800',
};

const sizeStyles: Record<ButtonProps['size'], string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-base',
  lg: 'px-6 py-3 text-lg',
};

// ============================================================
// Loading Spinner
// ============================================================

function LoadingSpinner(): React.ReactElement {
  return (
    <svg
      className="animate-spin -ml-1 mr-2 h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

// ============================================================
// Button Component
// ============================================================

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      fullWidth = false,
      children,
      onClick,
      type = 'button',
      ariaLabel,
    },
    ref
  ): React.ReactElement => {
    const isDisabled = disabled || isLoading;

    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLButtonElement>): void => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }

        onClick?.(event);
      },
      [isDisabled, onClick]
    );

    const buttonClasses = cn(
      // Base styles
      'inline-flex items-center justify-center font-medium rounded-lg',
      'transition-colors duration-150 ease-in-out',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
      'disabled:opacity-50 disabled:cursor-not-allowed',
      // Variant and size
      variantStyles[variant],
      sizeStyles[size],
      // Full width
      fullWidth && 'w-full',
      // Loading state
      isLoading && 'cursor-wait'
    );

    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses}
        disabled={isDisabled}
        onClick={handleClick}
        aria-label={ariaLabel}
        aria-busy={isLoading}
        aria-disabled={isDisabled}
      >
        {isLoading && <LoadingSpinner />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

// ============================================================
// Default Export
// ============================================================

export default Button;
```

---

## File 10: `src/components/atoms/Input/Input.tsx`

```typescript
/**
 * Input component - Atomic Design Atom
 * Accessible form input with validation and error states
 * WCAG 2.1 AA compliant
 */

import React, { forwardRef, useCallback, useId } from 'react';
import type { InputProps } from '@/types';
import { cn } from '@/lib/utils';

// ============================================================
// Input Component
// ============================================================

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      name,
      type = 'text',
      label,
      value,
      onChange,
      error,
      placeholder,
      required = false,
      disabled = false,
      autoComplete,
      maxLength,
    },
    ref
  ): React.ReactElement => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    const handleChange = useCallback(
      (event: React.ChangeEvent<HTMLInputElement>): void => {
        onChange(event.target.value);
      },
      [onChange]
    );

    const inputClasses = cn(
      // Base styles
      'block w-full rounded-lg border px-3 py-2 text-base',
      'transition-colors duration-150 ease-in-out',
      // Focus styles
      'focus:outline-none focus:ring-2 focus:ring-offset-0',
      // Normal state
      'border-gray-300 bg-white text-gray-900 placeholder-gray-400',
      'dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500',
      'focus:border-blue-500 focus:ring-blue-500',
      'dark:focus:border-blue-400 dark:focus:ring-blue-400',
      // Error state
      error && 'border-red-500 focus:border-red-500 focus:ring-red-500',
      error && 'dark:border-red-400 dark:focus:border-red-400 dark:focus:ring-red-400',
      // Disabled state
      disabled && 'opacity-50 cursor-not-allowed bg-gray-100 dark:bg-gray-900'
    );

    return (
      <div className="space-y-1">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {label}
          {required && (
            <span className="ml-1 text-red-500" aria-hidden="true">
              *
            </span>
          )}
        </label>

        <input
          ref={ref}
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          maxLength={maxLength}
          className={inputClasses}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={
            [error ? errorId : null].filter(Boolean).join(' ') || undefined
          }
          aria-required={required}
        />

        {error && (
          <p
            id={errorId}
            className="text-sm text-red-600 dark:text-red-400"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

// ============================================================
// Default Export
// ============================================================

export default Input;
```

---

## File 11: `src/components/atoms/Label/Label.tsx`

```typescript
/**
 * Label component - Atomic Design Atom
 * Accessible label with required indicator
 * WCAG 2.1 AA compliant
 */

import React from 'react';
import { cn } from '@/lib/utils';

// ============================================================
// Label Props
// ============================================================

interface LabelProps {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
  className?: string;
}

// ============================================================
// Label Component
// ============================================================

export function Label({
  htmlFor,
  children,
  required = false,
  className,
}: LabelProps): React.ReactElement {
  const labelClasses = cn(
    'block text-sm font-medium text-gray-700 dark:text-gray-300',
    className
  );

  return (
    <label htmlFor={htmlFor} className={labelClasses}>
      {children}
      {required && (
        <span className="ml-1 text-red-500" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

// ============================================================
// Default Export
// ============================================================

export default Label;
```

---

## File 12: `src/components/molecules/FormField/FormField.tsx`

```typescript
/**
 * FormField component - Atomic Design Molecule
 * Composes Label, Input, and error messages into a cohesive form field
 * WCAG 2.1 AA compliant
 */

import React, { useId } from 'react';
import type { FormFieldProps } from '@/types';
import { cn } from '@/lib/utils';

// ============================================================
// FormField Component
// ============================================================

export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  children,
}: FormFieldProps): React.ReactElement {
  const generatedId = useId();
  const errorId = `${htmlFor}-error-${generatedId}`;
  const hintId = `${htmlFor}-hint-${generatedId}`;
  const labelId = `${htmlFor}-label-${generatedId}`;

  const describedBy = [error ? errorId : null, hint ? hintId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1">
      <label
        id={labelId}
        htmlFor={htmlFor}
        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
      >
        {label}
        {required && (
          <span className="ml-1 text-red-500" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div aria-describedby={describedBy || undefined}>
        {children}
      </div>

      {hint && !error && (
        <p
          id={hintId}
          className="text-sm text-gray-500 dark:text-gray-400"
        >
          {hint}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          className="text-sm text-red-600 dark:text-red-400"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

// ============================================================
// Default Export
// ============================================================

export default FormField;
```

---

## File 13: `src/components/molecules/Card/Card.tsx`

```typescript
/**
 * Card component - Atomic Design Molecule
 * Versatile container for content with multiple variants
 * WCAG 2.1 AA compliant
 */

import React from 'react';
import type { CardProps } from '@/types';
import { cn } from '@/lib/utils';

// ============================================================
// Variant Styles
// ============================================================

const variantStyles: Record<NonNullable<CardProps['variant']>, string> = {
  default: 'bg-white dark:bg-gray-800 shadow-sm',
  bordered: 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700',
  elevated: 'bg-white dark:bg-gray-800 shadow-lg',
};

const paddingStyles: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

// ============================================================
// Card Component
// ============================================================

export function Card({
  title,
  subtitle,
  children,
  footer,
  variant = 'default',
  padding = 'md',
}: CardProps): React.ReactElement {
  const cardClasses = cn(
    'rounded-lg overflow-hidden',
    variantStyles[variant]
  );

  const bodyClasses = cn(paddingStyles[padding]);

  return (
    <div className={cardClasses} role="region" aria-label={title ?? 'Card'}>
      {(title || subtitle) && (
        <div className={cn('border-b border-gray-200 dark:border-gray-700', paddingStyles[padding])}>
          {title && (
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {subtitle}
            </p>
          )}
        </div>
      )}

      <div className={bodyClasses}>
        {children}
      </div>

      {footer && (
        <div className={cn(
          'border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900',
          paddingStyles[padding]
        )}>
          {footer}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Default Export
// ============================================================

export default Card;
```

---

## File 14: `src/components/organisms/Sidebar/Sidebar.tsx`

```typescript
/**
 * Sidebar component - Atomic Design Organism
 * Navigation sidebar with responsive behavior and accessibility
 * WCAG 2.1 AA compliant
 */

import React, { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSidebarOpen, useUIStore } from '@/store/uiStore';
import { useAuthUser } from '@/store/authStore';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

// ============================================================
// Navigation Items
// ============================================================

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const navItems: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
    roles: ['admin', 'org_admin', 'member'],
  },
  {
    label: 'Analytics',
    href: '/analytics',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    roles: ['admin', 'org_admin'],
  },
  {
    label: 'Users',
    href: '/users',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
      </svg>
    ),
    roles: ['admin', 'org_admin'],
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
    roles: ['admin', 'org_admin', 'member'],
  },
];

// ============================================================
// Sidebar Component
// ============================================================

export function Sidebar(): React.ReactElement {
  const pathname = usePathname();
  const sidebarOpen = useSidebarOpen();
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const user = useAuthUser();
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Close sidebar on escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && sidebarOpen) {
        toggleSidebar();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [sidebarOpen, toggleSidebar]);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    const handleResize = (): void => {
      if (window.innerWidth < 1024 && sidebarOpen) {
        toggleSidebar();
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [sidebarOpen, toggleSidebar]);

  const isActive = useCallback(
    (href: string): boolean => {
      if (href === '/dashboard') {
        return pathname === '/dashboard' || pathname === '/';
      }
      return pathname.startsWith(href);
    },
    [pathname]
  );

  const filteredNavItems = navItems.filter((item) => {
    if (!user) {
      return false;
    }
    return item.roles.includes(user.role);
  });

  const sidebarClasses = cn(
    'fixed inset-y-0 left-0 z-30 flex flex-col',
    'bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700',
    'transition-all duration-300 ease-in-out',
    sidebarOpen ? 'w-64' : 'w-0 lg:w-16',
    'overflow-hidden'
  );

  const overlayClasses = cn(
    'fixed inset-0 z-20 bg-black bg-opacity-50 transition-opacity',
    sidebarOpen ? 'opacity-100 lg:opacity-0 lg:pointer-events-none' : 'opacity-0 pointer-events-none'
  );

  return (
    <>
      {/* Overlay for mobile */}
      <div
        className={overlayClasses}
        onClick={toggleSidebar}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        ref={sidebarRef}
        className={sidebarClasses}
        role="navigation"
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-700">
          <Link
            href="/dashboard"
            className={cn(
              'flex items-center space-x-2',
              !sidebarOpen && 'lg:justify-center'
            )}
          >
            <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
              NS
            </span>
            <span className={cn(
              'text-lg font-semibold text-gray-900 dark:text-gray-100',
              !sidebarOpen && 'lg:hidden'
            )}>
              NextSaaS
            </span>
          </Link>

          <button
            onClick={toggleSidebar}
            className="p-1 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {filteredNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                isActive(item.href)
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                  : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800',
                !sidebarOpen && 'lg:justify-center lg:px-2'
              )}
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              <span className={cn(
                'ml-3',
                !sidebarOpen && 'lg:hidden'
              )}>
                {item.label}
              </span>
            </Link>
          ))}
        </nav>

        {/* User section */}
        {user && (
          <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <div className={cn(
              'flex items-center',
              !sidebarOpen && 'lg:justify-center'
            )}>
              <div className="flex-shrink-0">
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-medium">
                  {user.email.charAt(0).toUpperCase()}
                </div>
              </div>
              <div className={cn(
                'ml-3',
                !sidebarOpen && 'lg:hidden'
              )}>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-[150px]">
                  {user.email}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {user.role.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}

// ============================================================
// Default Export
// ============================================================

export default Sidebar;
```

---

## File 15: `src/components/organisms/Header/Header.tsx`

```typescript
/**
 * Header component - Atomic Design Organism
 * Top navigation bar with user menu and notifications
 * WCAG 2.1 AA compliant
 */

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore, useNotifications } from '@/store/uiStore';
import { cn } from '@/lib/utils';

// ============================================================
// Header Component
// ============================================================

export function Header(): React.ReactElement {
  const { user, logout } = useAuth();
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const notifications = useNotifications();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Close menus on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent): void => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close menus on escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  const handleLogout = useCallback(async (): Promise<void> => {
    setUserMenuOpen(false);
    await logout();
  }, [logout]);

  const unreadNotifications = notifications.filter(
    (n) => n.type === 'error' || n.type === 'warning'
  ).length;

  return (
    <header className="sticky top-0 z-10 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between h-16 px-4">
        {/* Left side */}
        <div className="flex items-center">
          {/* Mobile menu button */}
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
            aria-label="Open sidebar"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Page title or breadcrumbs would go here */}
          <div className="ml-4">
            <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              Dashboard
            </h1>
          </div>
        </div>

        {/* Right side */}
        <div className="flex items-center space-x-4">
          {/* Notifications */}
          <div ref={notificationsRef} className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:hover:text-gray-300 dark:hover:bg-gray-800"
              aria-label={`Notifications (${unreadNotifications} unread)`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {unreadNotifications > 0 && (
                <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {/* Notifications dropdown */}
            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
                <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Notifications
                  </h3>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={cn(
                          'px-4 py-3 border-b border-gray-100 dark:border-gray-700 last:border-b-0',
                          'hover:bg-gray-50 dark:hover:bg-gray-700'
                        )}
                      >
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {notification.title}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {notification.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User menu */}
          <div ref={userMenuRef} className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items

[WARNING: Placeholder content detected — "\bplaceholder\b" — phase output may be incomplete]