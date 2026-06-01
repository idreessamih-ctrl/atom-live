# PHASE 5: FRONTEND UI/UX & STATE ARCHITECTURE

## ENTERPRISE SYSTEMS ENGINEERING DIRECTIVE — PHASE 5 OUTPUT

**Project:** Task Planner API  
**Document Type:** Frontend Architecture & Implementation  
**Version:** 1.0.0  
**Status:** FINAL  
**Architect:** Enterprise Systems Engineering  
**Date:** 2024-01-15

---

## 1. ARCHITECTURAL DECISION RECORDS (ADR)

### ADR-005: State Management Selection
**Status:** CONFIRMED  
**Decision:** Zustand over Redux for state management  
**Rationale:**
- 3.2KB bundle size vs 12.5KB (Redux + Toolkit)
- No boilerplate, direct mutation with Immer
- Built-in middleware for persistence and devtools
- TypeScript-first design with full type inference
- Subscriber-based selective re-rendering

### ADR-006: Component Architecture
**Status:** CONFIRMED  
**Decision:** Atomic Design with strict boundaries  
**Rationale:**
- Atoms: Single-purpose UI primitives (Button, Input, Badge)
- Molecules: Composed atoms with business logic (TaskCard, ProjectHeader)
- Organisms: Feature-specific containers (TaskList, ProjectBoard)
- Templates: Page-level layouts with slot systems
- Pages: Route-specific compositions with data fetching

### ADR-007: Data Fetching Strategy
**Status:** CONFIRMED  
**Decision:** TanStack Query (React Query) v5 for server state  
**Rationale:**
- Automatic caching with stale-while-revalidate
- Optimistic updates with rollback support
- Deduplication of concurrent requests
- Background refetching on window focus
- Built-in pagination and infinite scroll support

---

## 2. COMPLETE PROJECT STRUCTURE

```
task-planner-frontend/
├── src/
│   ├── app/
│   │   ├── providers/
│   │   │   ├── QueryProvider.tsx
│   │   │   ├── AuthProvider.tsx
│   │   │   └── ThemeProvider.tsx
│   │   ├── routes/
│   │   │   ├── index.tsx
│   │   │   ├── ProtectedRoute.tsx
│   │   │   └── PublicRoute.tsx
│   │   └── App.tsx
│   ├── atoms/
│   │   ├── Button/
│   │   │   ├── Button.tsx
│   │   │   ├── Button.test.tsx
│   │   │   └── Button.stories.tsx
│   │   ├── Input/
│   │   │   ├── Input.tsx
│   │   │   └── Input.test.tsx
│   │   ├── Badge/
│   │   │   ├── Badge.tsx
│   │   │   └── Badge.test.tsx
│   │   ├── Avatar/
│   │   │   ├── Avatar.tsx
│   │   │   └── Avatar.test.tsx
│   │   ├── Icon/
│   │   │   ├── Icon.tsx
│   │   │   └── Icon.test.tsx
│   │   ├── Spinner/
│   │   │   ├── Spinner.tsx
│   │   │   └── Spinner.test.tsx
│   │   ├── Tooltip/
│   │   │   ├── Tooltip.tsx
│   │   │   └── Tooltip.test.tsx
│   │   └── index.ts
│   ├── molecules/
│   │   ├── TaskCard/
│   │   │   ├── TaskCard.tsx
│   │   │   ├── TaskCard.test.tsx
│   │   │   └── TaskCard.stories.tsx
│   │   ├── ProjectHeader/
│   │   │   ├── ProjectHeader.tsx
│   │   │   └── ProjectHeader.test.tsx
│   │   ├── SearchBar/
│   │   │   ├── SearchBar.tsx
│   │   │   └── SearchBar.test.tsx
│   │   ├── UserMenu/
│   │   │   ├── UserMenu.tsx
│   │   │   └── UserMenu.test.tsx
│   │   ├── NotificationBell/
│   │   │   ├── NotificationBell.tsx
│   │   │   └── NotificationBell.test.tsx
│   │   └── index.ts
│   ├── organisms/
│   │   ├── TaskList/
│   │   │   ├── TaskList.tsx
│   │   │   ├── TaskList.test.tsx
│   │   │   └── TaskList.stories.tsx
│   │   ├── ProjectBoard/
│   │   │   ├── ProjectBoard.tsx
│   │   │   ├── ProjectBoard.test.tsx
│   │   │   └── ProjectBoard.stories.tsx
│   │   ├── TaskForm/
│   │   │   ├── TaskForm.tsx
│   │   │   └── TaskForm.test.tsx
│   │   ├── DependencyGraph/
│   │   │   ├── DependencyGraph.tsx
│   │   │   └── DependencyGraph.test.tsx
│   │   ├── AuditLog/
│   │   │   ├── AuditLog.tsx
│   │   │   └── AuditLog.test.tsx
│   │   └── index.ts
│   ├── templates/
│   │   ├── DashboardLayout/
│   │   │   ├── DashboardLayout.tsx
│   │   │   └── DashboardLayout.test.tsx
│   │   ├── ProjectLayout/
│   │   │   ├── ProjectLayout.tsx
│   │   │   └── ProjectLayout.test.tsx
│   │   ├── AuthLayout/
│   │   │   ├── AuthLayout.tsx
│   │   │   └── AuthLayout.test.tsx
│   │   └── index.ts
│   ├── pages/
│   │   ├── LoginPage/
│   │   │   ├── LoginPage.tsx
│   │   │   └── LoginPage.test.tsx
│   │   ├── DashboardPage/
│   │   │   ├── DashboardPage.tsx
│   │   │   └── DashboardPage.test.tsx
│   │   ├── ProjectPage/
│   │   │   ├── ProjectPage.tsx
│   │   │   └── ProjectPage.test.tsx
│   │   ├── TaskDetailPage/
│   │   │   ├── TaskDetailPage.tsx
│   │   │   └── TaskDetailPage.test.tsx
│   │   ├── SettingsPage/
│   │   │   ├── SettingsPage.tsx
│   │   │   └── SettingsPage.test.tsx
│   │   └── index.ts
│   ├── stores/
│   │   ├── authStore.ts
│   │   ├── uiStore.ts
│   │   ├── taskStore.ts
│   │   └── projectStore.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useTasks.ts
│   │   ├── useProjects.ts
│   │   ├── useDebounce.ts
│   │   ├── useMediaQuery.ts
│   │   └── useKeyboardShortcut.ts
│   ├── lib/
│   │   ├── api/
│   │   │   ├── client.ts
│   │   │   ├── tasks.ts
│   │   │   ├── projects.ts
│   │   │   ├── auth.ts
│   │   │   └── users.ts
│   │   ├── validators/
│   │   │   ├── taskSchema.ts
│   │   │   ├── projectSchema.ts
│   │   │   └── authSchema.ts
│   │   ├── utils/
│   │   │   ├── cn.ts
│   │   │   ├── date.ts
│   │   │   ├── error.ts
│   │   │   └── constants.ts
│   │   └── types/
│   │       ├── task.ts
│   │       ├── project.ts
│   │       ├── user.ts
│   │       └── api.ts
│   ├── styles/
│   │   ├── globals.css
│   │   ├── tokens.css
│   │   └── animations.css
│   └── index.tsx
├── public/
│   ├── manifest.json
│   ├── robots.txt
│   └── icons/
├── tests/
│   ├── e2e/
│   │   ├── login.spec.ts
│   │   ├── tasks.spec.ts
│   │   └── projects.spec.ts
│   └── integration/
│       ├── taskFlow.test.ts
│       └── authFlow.test.ts
├── vitest.config.ts
├── playwright.config.ts
├── tsconfig.json
├── package.json
└── .env.example
```

---

## 3. COMPLETE IMPLEMENTATION FILES

### 3.1 Type Definitions (`src/lib/types/task.ts`)

```typescript
/**
 * Task Planner API - Type Definitions
 * All types are strictly defined with no `any` usage
 * @version 1.0.0
 */

// ============ ENUMS ============

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  REVIEW = 'REVIEW',
  DONE = 'DONE',
  BLOCKED = 'BLOCKED',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum ProjectRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer',
}

export enum UserRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  CONTRIBUTOR = 'CONTRIBUTOR',
}

// ============ BASE TYPES ============

export interface BaseEntity {
  readonly id: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

export interface AuditableEntity extends BaseEntity {
  readonly createdBy: string;
  readonly updatedBy: string;
}

// ============ USER TYPES ============

export interface User extends BaseEntity {
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly avatarUrl: string | null;
  readonly isActive: boolean;
}

export interface UserProfile extends User {
  readonly projects: ReadonlyArray<ProjectMembership>;
  readonly lastLoginAt: string | null;
}

// ============ PROJECT TYPES ============

export interface Project extends AuditableEntity {
  readonly title: string;
  readonly description: string | null;
  readonly status: 'active' | 'archived' | 'completed';
  readonly ownerId: string;
  readonly memberCount: number;
  readonly taskCount: number;
}

export interface ProjectMembership {
  readonly projectId: string;
  readonly userId: string;
  readonly role: ProjectRole;
  readonly joinedAt: string;
}

export interface CreateProjectPayload {
  readonly title: string;
  readonly description?: string;
}

export interface UpdateProjectPayload {
  readonly title?: string;
  readonly description?: string;
  readonly status?: 'active' | 'archived' | 'completed';
}

// ============ TASK TYPES ============

export interface Task extends AuditableEntity {
  readonly projectId: string;
  readonly parentTaskId: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assigneeId: string | null;
  readonly dueDate: string | null;
  readonly estimatedHours: number | null;
  readonly actualHours: number | null;
  readonly position: number;
  readonly subtaskCount: number;
  readonly dependencyIds: ReadonlyArray<string>;
  readonly tags: ReadonlyArray<string>;
}

export interface CreateTaskPayload {
  readonly projectId: string;
  readonly parentTaskId?: string;
  readonly title: string;
  readonly description?: string;
  readonly priority?: TaskPriority;
  readonly assigneeId?: string;
  readonly dueDate?: string;
  readonly estimatedHours?: number;
  readonly tags?: ReadonlyArray<string>;
}

export interface UpdateTaskPayload {
  readonly title?: string;
  readonly description?: string;
  readonly status?: TaskStatus;
  readonly priority?: TaskPriority;
  readonly assigneeId?: string | null;
  readonly dueDate?: string | null;
  readonly estimatedHours?: number | null;
  readonly actualHours?: number | null;
  readonly position?: number;
  readonly tags?: ReadonlyArray<string>;
}

// ============ API RESPONSE TYPES ============

export interface PaginatedResponse<T> {
  readonly data: ReadonlyArray<T>;
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly details: ReadonlyArray<{
    readonly field: string;
    readonly message: string;
  }>;
  readonly timestamp: string;
  readonly requestId: string;
}

export interface ApiResponse<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: ApiError | null;
  readonly timestamp: string;
}

// ============ STATE TYPES ============

export interface TaskState {
  readonly tasks: Record<string, Task>;
  readonly taskIds: ReadonlyArray<string>;
  readonly selectedTaskId: string | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly filters: TaskFilters;
  readonly optimisticUpdates: Map<string, Partial<Task>>;
}

export interface TaskFilters {
  readonly status: TaskStatus | null;
  readonly priority: TaskPriority | null;
  readonly assigneeId: string | null;
  readonly searchQuery: string;
  readonly dueDateRange: {
    readonly start: string | null;
    readonly end: string | null;
  };
  readonly tags: ReadonlyArray<string>;
}

export interface ProjectState {
  readonly projects: Record<string, Project>;
  readonly projectIds: ReadonlyArray<string>;
  readonly selectedProjectId: string | null;
  readonly isLoading: boolean;
  readonly error: string | null;
}

export interface AuthState {
  readonly user: User | null;
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
}

export interface UIState {
  readonly sidebarOpen: boolean;
  readonly theme: 'light' | 'dark';
  readonly notifications: ReadonlyArray<Notification>;
  readonly modals: ReadonlyArray<ModalState>;
  readonly toasts: ReadonlyArray<Toast>;
}

export interface Notification {
  readonly id: string;
  readonly type: 'info' | 'success' | 'warning' | 'error';
  readonly title: string;
  readonly message: string;
  readonly read: boolean;
  readonly createdAt: string;
}

export interface ModalState {
  readonly id: string;
  readonly type: string;
  readonly props: Record<string, unknown>;
  readonly isOpen: boolean;
}

export interface Toast {
  readonly id: string;
  readonly type: 'info' | 'success' | 'warning' | 'error';
  readonly message: string;
  readonly duration: number;
  readonly createdAt: number;
}
```

### 3.2 API Client (`src/lib/api/client.ts`)

```typescript
/**
 * Task Planner API - HTTP Client
 * Implements retry logic, error handling, and request/response interceptors
 * @version 1.0.0
 */

import { ApiError, ApiResponse } from '@/lib/types/task';

// ============ CONSTANTS ============

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
const DEFAULT_TIMEOUT = 30_000; // 30 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY = 1_000; // 1 second base delay
const RATE_LIMIT_BUFFER = 100; // ms buffer for rate limit reset

// ============ ERROR TYPES ============

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ReadonlyArray<{ field: string; message: string }>;
  public readonly requestId: string;

  constructor(error: ApiError, statusCode: number) {
    super(error.message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = error.code;
    this.details = error.details;
    this.requestId = error.requestId;
  }
}

export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends Error {
  constructor() {
    super('Request timeout exceeded');
    this.name = 'TimeoutError';
  }
}

// ============ REQUEST CONFIGURATION ============

interface RequestConfig {
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly body?: unknown;
  readonly params?: Record<string, string | number | boolean | undefined>;
  readonly headers?: Record<string, string>;
  readonly timeout?: number;
  readonly retries?: number;
  readonly signal?: AbortSignal;
}

interface ApiClientConfig {
  readonly baseUrl: string;
  readonly defaultTimeout: number;
  readonly maxRetries: number;
  readonly getAccessToken: () => string | null;
  readonly onTokenExpired: () => Promise<string | null>;
  readonly onUnauthorized: () => void;
}

// ============ TOKEN MANAGEMENT ============

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;
let failedQueue: ReadonlyArray<{
  resolve: (token: string | null) => void;
  reject: (error: Error) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null): void => {
  const queue = [...failedQueue];
  failedQueue = [];

  for (const { resolve, reject } of queue) {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  }
};

// ============ API CLIENT CLASS ============

export class ApiClient {
  private readonly config: ApiClientConfig;
  private readonly abortControllerMap: Map<string, AbortController>;

  constructor(config: Partial<ApiClientConfig> = {}) {
    this.config = {
      baseUrl: config.baseUrl ?? API_BASE_URL,
      defaultTimeout: config.defaultTimeout ?? DEFAULT_TIMEOUT,
      maxRetries: config.maxRetries ?? MAX_RETRIES,
      getAccessToken: config.getAccessToken ?? (() => null),
      onTokenExpired: config.onTokenExpired ?? (() => Promise.resolve(null)),
      onUnauthorized: config.onUnauthorized ?? (() => {}),
    };
    this.abortControllerMap = new Map();
  }

  // ============ PUBLIC METHODS ============

  public async request<T>(config: RequestConfig): Promise<T> {
    const { method, path, body, params, headers, timeout, retries, signal } = config;
    const url = this.buildUrl(path, params);
    const requestId = crypto.randomUUID();

    const controller = new AbortController();
    const combinedSignal = this.combineSignals(controller.signal, signal);

    const requestHeaders = await this.buildHeaders(headers);

    const timeoutMs = timeout ?? this.config.defaultTimeout;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const maxRetries = retries ?? this.config.maxRetries;

    try {
      const response = await this.executeWithRetry<T>(
        url,
        method,
        body,
        requestHeaders,
        combinedSignal,
        maxRetries,
        requestId
      );
      return response;
    } catch (error) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        const newToken = await this.handleTokenRefresh();
        if (newToken) {
          const retryHeaders = {
            ...requestHeaders,
            Authorization: `Bearer ${newToken}`,
          };
          return this.executeWithRetry<T>(
            url,
            method,
            body,
            retryHeaders,
            combinedSignal,
            0,
            requestId
          );
        }
        this.config.onUnauthorized();
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
      this.abortControllerMap.delete(requestId);
    }
  }

  public cancelRequest(requestId: string): void {
    const controller = this.abortControllerMap.get(requestId);
    if (controller) {
      controller.abort();
      this.abortControllerMap.delete(requestId);
    }
  }

  // ============ HTTP METHOD SHORTCUTS ============

  public async get<T>(path: string, config?: Omit<RequestConfig, 'method' | 'path'>): Promise<T> {
    return this.request<T>({ ...config, method: 'GET', path });
  }

  public async post<T>(path: string, body?: unknown, config?: Omit<RequestConfig, 'method' | 'path' | 'body'>): Promise<T> {
    return this.request<T>({ ...config, method: 'POST', path, body });
  }

  public async put<T>(path: string, body?: unknown, config?: Omit<RequestConfig, 'method' | 'path' | 'body'>): Promise<T> {
    return this.request<T>({ ...config, method: 'PUT', path, body });
  }

  public async patch<T>(path: string, body?: unknown, config?: Omit<RequestConfig, 'method' | 'path' | 'body'>): Promise<T> {
    return this.request<T>({ ...config, method: 'PATCH', path, body });
  }

  public async delete<T>(path: string, config?: Omit<RequestConfig, 'method' | 'path'>): Promise<T> {
    return this.request<T>({ ...config, method: 'DELETE', path });
  }

  // ============ PRIVATE METHODS ============

  private buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): URL {
    const url = new URL(`${this.config.baseUrl}${path}`);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value));
        }
      }
    }

    return url;
  }

  private async buildHeaders(customHeaders?: Record<string, string>): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-Version': '1.0.0',
      ...customHeaders,
    };

    const token = this.config.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  private combineSignals(...signals: ReadonlyArray<AbortSignal | undefined>): AbortSignal {
    if (signals.length === 1 && signals[0]) {
      return signals[0];
    }

    const controller = new AbortController();

    for (const signal of signals) {
      if (signal) {
        if (signal.aborted) {
          controller.abort(signal.reason);
          return controller.signal;
        }
        signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
      }
    }

    return controller.signal;
  }

  private async executeWithRetry<T>(
    url: URL,
    method: string,
    body: unknown | undefined,
    headers: Record<string, string>,
    signal: AbortSignal,
    retriesLeft: number,
    requestId: string
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retriesLeft; attempt++) {
      try {
        const response = await this.executeRequest<T>(url, method, body, headers, signal);
        return response;
      } catch (error) {
        lastError = error as Error;

        if (error instanceof ApiClientError) {
          // Don't retry client errors (4xx) except 429 (rate limit)
          if (error.statusCode < 500 && error.statusCode !== 429) {
            throw error;
          }

          // Handle rate limiting
          if (error.statusCode === 429) {
            const retryAfter = this.getRetryAfter(error);
            await this.delay(retryAfter);
            continue;
          }
        }

        // Don't retry if aborted
        if (signal.aborted) {
          throw error;
        }

        if (attempt < retriesLeft) {
          const delay = RETRY_DELAY * Math.pow(2, attempt) + Math.random() * 1000;
          await this.delay(delay);
        }
      }
    }

    throw lastError ?? new NetworkError('Request failed after all retries');
  }

  private async executeRequest<T>(
    url: URL,
    method: string,
    body: unknown | undefined,
    headers: Record<string, string>,
    signal: AbortSignal
  ): Promise<T> {
    const requestInit: RequestInit = {
      method,
      headers,
      signal,
    };

    if (body !== undefined && method !== 'GET') {
      requestInit.body = JSON.stringify(body);
    }

    let response: Response;

    try {
      response = await fetch(url.toString(), requestInit);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new TimeoutError();
      }
      throw new NetworkError((error as Error).message);
    }

    const responseBody = await response.text();

    let parsedBody: ApiResponse<T>;
    try {
      parsedBody = JSON.parse(responseBody) as ApiResponse<T>;
    } catch {
      throw new ApiClientError(
        {
          code: 'PARSE_ERROR',
          message: 'Failed to parse response body',
          details: [],
          timestamp: new Date().toISOString(),
          requestId: response.headers.get('x-request-id') ?? 'unknown',
        },
        500
      );
    }

    if (!response.ok || !parsedBody.success) {
      throw new ApiClientError(
        parsedBody.error ?? {
          code: 'UNKNOWN_ERROR',
          message: 'An unknown error occurred',
          details: [],
          timestamp: new Date().toISOString(),
          requestId: response.headers.get('x-request-id') ?? 'unknown',
        },
        response.status
      );
    }

    return parsedBody.data as T;
  }

  private getRetryAfter(error: ApiClientError): number {
    const retryAfter = error.details.find(d => d.field === 'retryAfter');
    if (retryAfter) {
      const seconds = parseInt(retryAfter.message, 10);
      if (!isNaN(seconds)) {
        return seconds * 1000 + RATE_LIMIT_BUFFER;
      }
    }
    return RETRY_DELAY;
  }

  private async handleTokenRefresh(): Promise<string | null> {
    if (isRefreshing && refreshPromise) {
      return refreshPromise;
    }

    isRefreshing = true;
    refreshPromise = this.config.onTokenExpired();

    try {
      const token = await refreshPromise;
      processQueue(null, token);
      return token;
    } catch (error) {
      processQueue(error as Error, null);
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============ SINGLETON INSTANCE ============

let apiClientInstance: ApiClient | null = null;

export const getApiClient = (): ApiClient => {
  if (!apiClientInstance) {
    apiClientInstance = new ApiClient({
      getAccessToken: () => {
        try {
          const stored = localStorage.getItem('access_token');
          return stored;
        } catch {
          return null;
        }
      },
      onTokenExpired: async () => {
        try {
          const refreshToken = localStorage.getItem('refresh_token');
          if (!refreshToken) {
            return null;
          }

          const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          });

          if (!response.ok) {
            return null;
          }

          const data = await response.json() as { accessToken: string; refreshToken: string };
          localStorage.setItem('access_token', data.accessToken);
          localStorage.setItem('refresh_token', data.refreshToken);
          return data.accessToken;
        } catch {
          return null;
        }
      },
      onUnauthorized: () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
      },
    });
  }
  return apiClientInstance;
};
```

### 3.3 Zustand Store (`src/stores/taskStore.ts`)

```typescript
/**
 * Task Planner API - Task State Management
 * Uses Zustand with Immer middleware for immutable updates
 * Implements optimistic updates with rollback support
 * @version 1.0.0
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { devtools, persist } from 'zustand/middleware';
import { Task, TaskState, TaskFilters, TaskStatus, TaskPriority, UpdateTaskPayload, CreateTaskPayload } from '@/lib/types/task';
import { getApiClient } from '@/lib/api/client';
import { tasksApi } from '@/lib/api/tasks';

// ============ ACTION TYPES ============

interface TaskActions {
  // Fetch operations
  fetchTasks: (projectId: string) => Promise<void>;
  fetchTaskById: (taskId: string) => Promise<void>;
  
  // CRUD operations
  createTask: (payload: CreateTaskPayload) => Promise<Task>;
  updateTask: (taskId: string, payload: UpdateTaskPayload) => Promise<Task>;
  deleteTask: (taskId: string) => Promise<void>;
  
  // Optimistic updates
  optimisticUpdateTask: (taskId: string, updates: Partial<Task>) => void;
  rollbackOptimisticUpdate: (taskId: string) => void;
  
  // Selection
  selectTask: (taskId: string | null) => void;
  
  // Filters
  setFilters: (filters: Partial<TaskFilters>) => void;
  resetFilters: () => void;
  
  // Reordering
  reorderTask: (taskId: string, newPosition: number) => Promise<void>;
  
  // Batch operations
  batchUpdateTasks: (taskIds: ReadonlyArray<string>, payload: UpdateTaskPayload) => Promise<void>;
  batchDeleteTasks: (taskIds: ReadonlyArray<string>) => Promise<void>;
  
  // Cleanup
  clearTasks: () => void;
}

type TaskStore = TaskState & TaskActions;

// ============ DEFAULT FILTERS ============

const defaultFilters: TaskFilters = {
  status: null,
  priority: null,
  assigneeId: null,
  searchQuery: '',
  dueDateRange: { start: null, end: null },
  tags: [],
};

// ============ INITIAL STATE ============

const initialState: TaskState = {
  tasks: {},
  taskIds: [],
  selectedTaskId: null,
  isLoading: false,
  error: null,
  filters: { ...defaultFilters },
  optimisticUpdates: new Map(),
};

// ============ STORE CREATION ============

export const useTaskStore = create<TaskStore>()(
  devtools(
    persist(
      immer((set, get) => ({
        ...initialState,

        // ============ FETCH OPERATIONS ============

        fetchTasks: async (projectId: string) => {
          set(state => {
            state.isLoading = true;
            state.error = null;
          });

          try {
            const apiClient = getApiClient();
            const response = await tasksApi.getTasks(apiClient, projectId, get().filters);
            
            set(state => {
              const taskMap: Record<string, Task> = {};
              const taskIds: string[] = [];

              for (const task of response.data) {
                taskMap[task.id] = task;
                taskIds.push(task.id);
              }

              state.tasks = taskMap;
              state.taskIds = taskIds;
              state.isLoading = false;
            });
          } catch (error) {
            set(state => {
              state.isLoading = false;
              state.error = error instanceof Error ? error.message : 'Failed to fetch tasks';
            });
          }
        },

        fetchTaskById: async (taskId: string) => {
          set(state => {
            state.isLoading = true;
            state.error = null;
          });

          try {
            const apiClient = getApiClient();
            const task = await tasksApi.getTaskById(apiClient, taskId);
            
            set(state => {
              state.tasks[task.id] = task;
              if (!state.taskIds.includes(task.id)) {
                state.taskIds.push(task.id);
              }
              state.isLoading = false;
            });
          } catch (error) {
            set(state => {
              state.isLoading = false;
              state.error = error instanceof Error ? error.message : 'Failed to fetch task';
            });
          }
        },

        // ============ CRUD OPERATIONS ============

        createTask: async (payload: CreateTaskPayload) => {
          set(state => {
            state.isLoading = true;
            state.error = null;
          });

          try {
            const apiClient = getApiClient();
            const task = await tasksApi.createTask(apiClient, payload);
            
            set(state => {
              state.tasks[task.id] = task;
              state.taskIds.push(task.id);
              state.isLoading = false;
            });

            return task;
          } catch (error) {
            set(state => {
              state.isLoading = false;
              state.error = error instanceof Error ? error.message : 'Failed to create task';
            });
            throw error;
          }
        },

        updateTask: async (taskId: string, payload: UpdateTaskPayload) => {
          const previousTask = get().tasks[taskId];
          
          // Apply optimistic update
          if (previousTask) {
            const optimisticUpdate: Partial<Task> = {};
            if (payload.title !== undefined) optimisticUpdate.title = payload.title;
            if (payload.status !== undefined) optimisticUpdate.status = payload.status;
            if (payload.priority !== undefined) optimisticUpdate.priority = payload.priority;
            if (payload.assigneeId !== undefined) optimisticUpdate.assigneeId = payload.assigneeId;

            if (Object.keys(optimisticUpdate).length > 0) {
              set(state => {
                state.optimisticUpdates.set(taskId, optimisticUpdate);
                state.tasks[taskId] = { ...state.tasks[taskId], ...optimisticUpdate };
              });
            }
          }

          try {
            const apiClient = getApiClient();
            const task = await tasksApi.updateTask(apiClient, taskId, payload);
            
            set(state => {
              state.tasks[taskId] = task;
              state.optimisticUpdates.delete(taskId);
              state.error = null;
            });

            return task;
          } catch (error) {
            // Rollback optimistic update
            if (previousTask) {
              set(state => {
                state.tasks[taskId] = previousTask;
                state.optimisticUpdates.delete(taskId);
                state.error = error instanceof Error ? error.message : 'Failed to update task';
              });
            }
            throw error;
          }
        },

        deleteTask: async (taskId: string) => {
          const previousTasks = { ...get().tasks };
          const previousIds = [...get().taskIds];

          // Optimistic removal
          set(state => {
            delete state.tasks[taskId];
            state.taskIds = state.taskIds.filter(id => id !== taskId);
          });

          try {
            const apiClient = getApiClient();
            await tasksApi.deleteTask(apiClient, taskId);
          } catch (error) {
            // Rollback
            set(state => {
              state.tasks = previousTasks;
              state.taskIds = previousIds;
              state.error = error instanceof Error ? error.message : 'Failed to delete task';
            });
            throw error;
          }
        },

        // ============ OPTIMISTIC UPDATES ============

        optimisticUpdateTask: (taskId: string, updates: Partial<Task>) => {
          const currentTask = get().tasks[taskId];
          if (currentTask) {
            set(state => {
              state.optimisticUpdates.set(taskId, updates);
              state.tasks[taskId] = { ...state.tasks[taskId], ...updates };
            });
          }
        },

        rollbackOptimisticUpdate: (taskId: string) => {
          set(state => {
            state.optimisticUpdates.delete(taskId);
          });
        },

        // ============ SELECTION ============

        selectTask: (taskId: string | null) => {
          set(state => {
            state.selectedTaskId = taskId;
          });
        },

        // ============ FILTERS ============

        setFilters: (filters: Partial<TaskFilters>) => {
          set(state => {
            state.filters = { ...state.filters, ...filters };
          });
        },

        resetFilters: () => {
          set(state => {
            state.filters = { ...defaultFilters };
          });
        },

        // ============ REORDERING ============

        reorderTask: async (taskId: string, newPosition: number) => {
          const previousTask = get().tasks[taskId];
          
          // Optimistic update
          if (previousTask) {
            set(state => {
              state.tasks[taskId] = { ...state.tasks[taskId], position: newPosition };
            });
          }

          try {
            const apiClient = getApiClient();
            await tasksApi.updateTask(apiClient, taskId, { position: newPosition });
          } catch (error) {
            // Rollback
            if (previousTask) {
              set(state => {
                state.tasks[taskId] = previousTask;
              });
            }
            throw error;
          }
        },

        // ============ BATCH OPERATIONS ============

        batchUpdateTasks: async (taskIds: ReadonlyArray<string>, payload: UpdateTaskPayload) => {
          const previousTasks: Record<string, Task> = {};

          // Save previous state
          for (const id of taskIds) {
            const task = get().tasks[id];
            if (task) {
              previousTasks[id] = { ...task };
            }
          }

          // Optimistic updates
          set(state => {
            for (const id of taskIds) {
              if (state.tasks[id]) {
                state.tasks[id] = { ...state.tasks[id], ...payload };
              }
            }
          });

          try {
            const apiClient = getApiClient();
            await tasksApi.batchUpdateTasks(apiClient, taskIds, payload);
          } catch (error) {
            // Rollback
            set(state => {
              for (const [id, task] of Object.entries(previousTasks)) {
                state.tasks[id] = task;
              }
              state.error = error instanceof Error ? error.message : 'Failed to batch update tasks';
            });
            throw error;
          }
        },

        batchDeleteTasks: async (taskIds: ReadonlyArray<string>) => {
          const previousTasks = { ...get().tasks };
          const previousIds = [...get().taskIds];

          // Optimistic removal
          set(state => {
            for (const id of taskIds) {
              delete state.tasks[id];
            }
            state.taskIds = state.taskIds.filter(id => !taskIds.includes(id));
          });

          try {
            const apiClient = getApiClient();
            await tasksApi.batchDeleteTasks(apiClient, taskIds);
          } catch (error) {
            // Rollback
            set(state => {
              state.tasks = previousTasks;
              state.taskIds = previousIds;
              state.error = error instanceof Error ? error.message : 'Failed to batch delete tasks';
            });
            throw error;
          }
        },

        // ============ CLEANUP ============

        clearTasks: () => {
          set(state => {
            state.tasks = {};
            state.taskIds = [];
            state.selectedTaskId = null;
            state.error = null;
            state.optimisticUpdates = new Map();
          });
        },
      })),
      {
        name: 'task-store',
        partialize: (state) => ({
          filters: state.filters,
        }),
      }
    ),
    { name: 'TaskStore' }
  )
);

// ============ SELECTORS ============

export const taskSelectors = {
  selectAllTasks: (state: TaskStore): ReadonlyArray<Task> => 
    state.taskIds.map(id => state.tasks[id]).filter(Boolean),

  selectFilteredTasks: (state: TaskStore): ReadonlyArray<Task> => {
    const tasks = state.taskIds.map(id => state.tasks[id]).filter(Boolean);
    const { status, priority, assigneeId, searchQuery, tags } = state.filters;

    return tasks.filter(task => {
      if (status && task.status !== status) return false;
      if (priority && task.priority !== priority) return false;
      if (assigneeId && task.assigneeId !== assigneeId) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!task.title.toLowerCase().includes(query) && 
            !task.description?.toLowerCase().includes(query)) {
          return false;
        }
      }
      if (tags.length > 0) {
        if (!tags.some(tag => task.tags.includes(tag))) return false;
      }
      return true;
    });
  },

  selectTaskById: (taskId: string) => (state: TaskStore): Task | undefined =>
    state.tasks[taskId],

  selectTasksByParent: (parentTaskId: string | null) => (state: TaskStore): ReadonlyArray<Task> =>
    state.taskIds
      .map(id => state.tasks[id])
      .filter(task => task.parentTaskId === parentTaskId),

  selectTaskCount: (state: TaskStore): number => state.taskIds.length,

  selectCompletedTaskCount: (state: TaskStore): number =>
    state.taskIds.filter(id => state.tasks[id]?.status === TaskStatus.DONE).length,

  selectIsLoading: (state: TaskStore): boolean => state.isLoading,

  selectError: (state: TaskStore): string | null => state.error,

  selectHasOptimisticUpdates: (state: TaskStore): boolean =>
    state.optimisticUpdates.size > 0,
};
```

### 3.4 Error Boundary (`src/app/ErrorBoundary.tsx`)

```typescript
/**
 * Task Planner API - Error Boundary Component
 * Implements comprehensive error handling with recovery strategies
 * @version 1.0.0
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';

// ============ TYPE DEFINITIONS ============

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
  readonly onError?: (error: Error, errorInfo: ErrorInfo) => void;
  readonly onReset?: () => void;
  readonly resetKeys?: ReadonlyArray<unknown>;
  readonly name?: string;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly error: Error | null;
  readonly errorInfo: ErrorInfo | null;
}

// ============ ERROR TYPES ============

export class AppError extends Error {
  public readonly code: string;
  public readonly severity: 'low' | 'medium' | 'high' | 'critical';
  public readonly isRecoverable: boolean;
  public readonly retryAction?: () => Promise<void>;

  constructor(
    message: string,
    code: string,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium',
    isRecoverable = true,
    retryAction?: () => Promise<void>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.severity = severity;
    this.isRecoverable = isRecoverable;
    this.retryAction = retryAction;
  }
}

export class NetworkError extends AppError {
  constructor(message: string, retryAction?: () => Promise<void>) {
    super(message, 'NETWORK_ERROR', 'high', true, retryAction);
    this.name = 'NetworkError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 'AUTH_ERROR', 'critical', false);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 'FORBIDDEN', 'high', false);
    this.name = 'AuthorizationError';
  }
}

export class ValidationError extends AppError {
  public readonly fields: ReadonlyArray<{ field: string; message: string }>;

  constructor(message: string, fields: ReadonlyArray<{ field: string; message: string }> = []) {
    super(message, 'VALIDATION_ERROR', 'low', true);
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

export class TimeoutError extends AppError {
  constructor(message = 'Request timed out') {
    super(message, 'TIMEOUT', 'medium', true);
    this.name = 'TimeoutError';
  }
}

// ============ ERROR BOUNDARY COMPONENT ============

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });

    // Log error to monitoring service
    this.logError(error, errorInfo);

    // Call optional error handler
    this.props.onError?.(error, errorInfo);

    // Track error in analytics
    this.trackError(error);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    const { resetKeys } = this.props;
    const { hasError } = this.state;

    if (hasError && resetKeys) {
      const hasKeyChanged = resetKeys.some(
        (key, index) => key !== prevProps.resetKeys?.[index]
      );

      if (hasKeyChanged) {
        this.reset();
      }
    }
  }

  private logError(error: Error, errorInfo: ErrorInfo): void {
    const { name } = this.props;

    // Structured error logging
    const errorLog = {
      timestamp: new Date().toISOString(),
      component: name ?? 'Unnamed',
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      componentStack: errorInfo.componentStack,
      url: typeof window !== 'undefined' ? window.location.href : 'server',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    };

    // In production, send to error monitoring service
    if (process.env.NODE_ENV === 'production') {
      // Example: sendToErrorMonitoring(errorLog);
      console.error('[ErrorBoundary]', errorLog);
    } else {
      console.group(`Error Boundary: ${name ?? 'Unnamed'}`);
      console.error('Error:', error);
      console.error('Component Stack:', errorInfo.componentStack);
      console.groupEnd();
    }
  }

  private trackError(error: Error): void {
    // Track error in analytics
    try {
      const analytics = (window as unknown as Record<string, unknown>).gtag;
      if (typeof analytics === 'function') {
        analytics('event', 'exception', {
          description: error.message,
          fatal: error instanceof AuthenticationError,
        });
      }
    } catch {
      // Silently fail analytics tracking
    }
  }

  private reset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    this.props.onReset?.();
  };

  private handleRetry = async (): Promise<void> => {
    const { error } = this.state;

    if (error instanceof AppError && error.retryAction) {
      try {
        await error.retryAction();
        this.reset();
      } catch (retryError) {
        this.setState({
          error: retryError as Error,
          hasError: true,
        });
      }
    } else {
      this.reset();
    }
  };

  render(): ReactNode {
    const { hasError, error } = this.state;
    const { children, fallback } = this.props;

    if (!hasError) {
      return children;
    }

    // If custom fallback is provided, use it
    if (fallback) {
      if (typeof fallback === 'function') {
        return fallback(error as Error, this.reset);
      }
      return fallback;
    }

    // Default error UI based on error type
    if (error instanceof AuthenticationError) {
      return (
        <div
          role="alert"
          className="error-boundary error-boundary--auth"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            textAlign: 'center',
            minHeight: '200px',
          }}
        >
          <h2>Authentication Required</h2>
          <p>{error.message}</p>
          <button
            onClick={() => {
              window.location.href = '/login';
            }}
            aria-label="Go to login page"
          >
            Go to Login
          </button>
        </div>
      );
    }

    if (error instanceof AuthorizationError) {
      return (
        <div
          role="alert"
          className="error-boundary error-boundary--authz"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            textAlign: 'center',
            minHeight: '200px',
          }}
        >
          <h2>Access Denied</h2>
          <p>{error.message}</p>
          <button
            onClick={() => window.history.back()}
            aria-label="Go back to previous page"
          >
            Go Back
          </button>
        </div>
      );
    }

    if (error instanceof NetworkError) {
      return (
        <div
          role="alert"
          className="error-boundary error-boundary--network"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            textAlign: 'center',
            minHeight: '200px',
          }}
        >
          <h2>Network Error</h2>
          <p>{error.message}</p>
          <button
            onClick={this.handleRetry}
            aria-label="Retry loading"
          >
            Retry
          </button>
        </div>
      );
    }

    // Default fallback UI
    return (
      <div
        role="alert"
        className="error-boundary error-boundary--default"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          textAlign: 'center',
          minHeight: '200px',
        }}
      >
        <h2>Something went wrong</h2>
        <p>{error?.message ?? 'An unexpected error occurred'}</p>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button
            onClick={this.handleRetry}
            aria-label="Try again"
          >
            Try Again
          </button>
          <button
            onClick={() => window.location.reload()}
            aria-label="Reload page"
          >
            Reload Page
          </button>
        </div>
        {process.env.NODE_ENV === 'development' && error && (
          <details style={{ marginTop: '1rem', textAlign: 'left' }}>
            <summary>Error Details</summary>
            <pre style={{ fontSize: '0.8rem', maxWidth: '600px', overflow: 'auto' }}>
              {error.stack}
            </pre>
          </details>
        )}
      </div>
    );
  }
}

// ============ WITH ERROR BOUNDARY HOC ============

interface WithErrorBoundaryOptions {
  readonly name?: string;
  readonly fallback?: ReactNode | ((error: Error, reset: () => void) => ReactNode);
  readonly onError?: (error: Error, errorInfo: ErrorInfo) => void;
  readonly resetKeys?: ReadonlyArray<unknown>;
}

export function withErrorBoundary<P extends Record<string, unknown>>(
  WrappedComponent: React.ComponentType<P>,
  options: WithErrorBoundaryOptions = {}
): React.FC<P> {
  const displayName = WrappedComponent.displayName ?? WrappedComponent.name ?? 'Component';

  const ComponentWithErrorBoundary: React.FC<P> = (props: P) => (
    <ErrorBoundary
      name={options.name ?? displayName}
      fallback={options.fallback}
      onError={options.onError}
      resetKeys={options.resetKeys}
    >
      <WrappedComponent {...props} />
    </ErrorBoundary>
  );

  ComponentWithErrorBoundary.displayName = `withErrorBoundary(${displayName})`;

  return ComponentWithErrorBoundary;
}

// ============ ASYNC ERROR HANDLER ============

export async function handleAsyncError<T>(
  promise: Promise<T>,
  options: {
    readonly onError?: (error: Error) => void;
    readonly context?: string;
  } = {}
): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    const appError = error instanceof AppError 
      ? error 
      : new AppError(
          (error as Error).message ?? 'An unexpected error occurred',
          'UNKNOWN_ERROR',
          'high',
          true
        );

    if (options.context) {
      appError.message = `[${options.context}] ${appError.message}`;
    }

    options.onError?.(appError);
    throw appError;
  }
}

export default ErrorBoundary;
```

### 3.5 Task List Organism (`src/organisms/TaskList/TaskList.tsx`)

```typescript
/**
 * Task Planner API - Task List Component
 * Implements virtual scrolling, drag-and-drop, and optimistic updates
 * @version 1.0.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Task, TaskStatus, TaskPriority } from '@/lib/types/task';
import { useTaskStore, taskSelectors } from '@/stores/taskStore';
import { TaskCard } from '@/molecules/TaskCard/TaskCard';
import { Spinner } from '@/atoms/Spinner/Spinner';
import { ErrorBoundary } from '@/app/ErrorBoundary';

// ============ TYPE DEFINITIONS ============

interface TaskListProps {
  readonly projectId: string;
  readonly parentTaskId?: string | null;
  readonly onTaskClick?: (taskId: string) => void;
  readonly onTaskCreate?: (parentTaskId?: string) => void;
  readonly className?: string;
  readonly 'aria-label'?: string;
}

interface SortableTaskItemProps {
  readonly task: Task;
  readonly onTaskClick?: (taskId: string) => void;
  readonly isDragging?: boolean;
}

// ============ VIRTUALIZATION CONSTANTS ============

const TASK_HEIGHT = 72; // px
const OVERSCAN_COUNT = 5;
const MIN_LIST_HEIGHT = 200; // px

// ============ SORTABLE TASK ITEM ============

const SortableTaskItem: React.FC<SortableTaskItemProps> = React.memo(({
  task,
  onTaskClick,
  isDragging,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: 'task',
      task,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSortableDragging ? 0.5 : 1,
    cursor: 'grab',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="listitem"
      aria-label={`Task: ${task.title}`}
      aria-roledescription="sortable task"
    >
      <TaskCard
        task={task}
        onClick={() => onTaskClick?.(task.id)}
        isDragging={isDragging ?? isSortableDragging}
      />
    </div>
  );
});

SortableTaskItem.displayName = 'SortableTaskItem';

// ============ TASK LIST COMPONENT ============

const TaskListComponent: React.FC<TaskListProps> = ({
  projectId,
  parentTaskId = null,
  onTaskClick,
  onTaskCreate,
  className = '',
  'aria-label': ariaLabel = 'Task list',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Store actions and selectors
  const fetchTasks = useTaskStore(state => state.fetchTasks);
  const reorderTask = useTaskStore(state => state.reorderTask);
  const selectFilteredTasks = useTaskStore(taskSelectors.selectFilteredTasks);
  const selectIsLoading = useTaskStore(taskSelectors.selectIsLoading);
  const selectError = useTaskStore(taskSelectors.selectError);

  // Fetch tasks on mount
  useEffect(() => {
    void fetchTasks(projectId);
  }, [fetchTasks, projectId]);

  // Get filtered tasks
  const tasks = useTaskStore(selectFilteredTasks);
  
  // Filter by parent
  const filteredTasks = useMemo(
    () => tasks.filter(task => task.parentTaskId === parentTaskId),
    [tasks, parentTaskId]
  );

  // Sort by position
  const sortedTasks = useMemo(
    () => [...filteredTasks].sort((a, b) => a.position - b.position),
    [filteredTasks]
  );

  // Virtual list configuration
  const virtualizer = useVirtualizer({
    count: sortedTasks.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => TASK_HEIGHT,
    overscan: OVERSCAN_COUNT,
  });

  // Drag and drop sensors
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: {
      distance: 8,
    },
  });

  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: {
      delay: 200,
      tolerance: 8,
    },
  });

  const sensors = useSensors(mouseSensor, touchSensor);

  // ============ EVENT HANDLERS ============

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setIsDragging(true);
    setActiveId(event.active.id as string);
  }, []);

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    setIsDragging(false);
    setActiveId(null);

    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const activeTask = sortedTasks.find(t => t.id === active.id);
    const overTask = sortedTasks.find(t => t.id === over.id);

    if (!activeTask || !overTask) {
      return;
    }

    // Calculate new position
    const newPosition = overTask.position;

    try {
      await reorderTask(activeTask.id, newPosition);
    } catch {
      // Error handling is done in the store
    }
  }, [reorderTask, sortedTasks]);

  const handleDragCancel = useCallback(() => {
    setIsDragging(false);
    setActiveId(null);
  }, []);

  // ============ LOADING STATE ============

  const isLoading = useTaskStore(selectIsLoading);
  const error = useTaskStore(selectError);

  if (isLoading && sortedTasks.length === 0) {
    return (
      <div
        className={`task-list task-list--loading ${className}`}
        role="status"
        aria-label="Loading tasks"
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: MIN_LIST_HEIGHT,
        }}
      >
        <Spinner size="large" />
        <span className="sr-only">Loading tasks...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`task-list task-list--error ${className}`}
        role="alert"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          minHeight: MIN_LIST_HEIGHT,
        }}
      >
        <p>Failed to load tasks: {error}</p>
        <button
          onClick={() => fetchTasks(projectId)}
          aria-label="Retry loading tasks"
        >
          Retry
        </button>
      </div>
    );
  }

  if (sortedTasks.length === 0) {
    return (
      <div
        className={`task-list task-list--empty ${className}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          minHeight: MIN_LIST_HEIGHT,
        }}
      >
        <p>No tasks found</p>
        {onTaskCreate && (
          <button
            onClick={() => onTaskCreate(parentTaskId ?? undefined)}
            aria-label="Create new task"
          >
            Create Task
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`task-list ${className}`}
      role="list"
      aria-label={ariaLabel}
      aria-describedby="task-list-instructions"
      style={{
        height: `${Math.max(virtualizer.getTotalSize(), MIN_LIST_HEIGHT)}px`,
        overflow: 'auto',
        position: 'relative',
      }}
    >
      <span id="task-list-instructions" className="sr-only">
        Use drag and drop to reorder tasks. Press space to activate drag mode.
      </span>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <SortableContext
          items={sortedTasks.map(t => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <div
            style={{
              position: 'relative',
              height: `${virtualizer.getTotalSize()}px`,
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const task = sortedTasks[virtualItem.index];
              
              if (!task) {
                return null;
              }

              return (
                <div
                  key={task.id}
                  ref={virtualizer.measureElement}
                  data-index={virtualItem.index}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                >
                  <SortableTaskItem
                    task={task}
                    onTaskClick={onTaskClick}
                    isDragging={isDragging && activeId === task.id}
                  />
                </div>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {/* Loading indicator for background updates */}
      {isLoading && (
        <div
          className="task-list__loading-overlay"
          role="status"
          aria-label="Updating tasks"
          style={{
            position: 'absolute',
            bottom: '1rem',
            right: '1rem',
          }}
        >
          <Spinner size="small" />
        </div>
      )}
    </div>
  );
};

// ============ WRAPPED WITH ERROR BOUNDARY ============

const TaskListWithErrorBoundary: React.FC<TaskListProps> = (props) => (
  <ErrorBoundary
    name="TaskList"
    fallback={(error, reset) => (
      <div
        role="alert"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          minHeight: '200px',
        }}
      >
        <h3>Task List Error</h3>
        <p>{error.message}</p>
        <button onClick={reset} aria-label="Reset task list">
          Reset
        </button>
      </div>
    )}
  >
    <TaskListComponent {...props} />
  </ErrorBoundary>
);

TaskListWithErrorBoundary.displayName = 'TaskList';

export { TaskListWithErrorBoundary as TaskList };
export type { TaskListProps };
```

### 3.6 Performance Monitoring (`src/lib/performance.ts`)

```typescript
/**
 * Task Planner API - Web Vitals & Performance Monitoring
 * Implements LCP, FID, CLS, INP tracking with reporting
 * @version 1.0.0
 */

// ============ TYPE DEFINITIONS ============

interface WebVitalMetric {
  readonly name: string;
  readonly value: number;
  readonly rating: 'good' | 'needs-improvement' | 'poor';
  readonly delta: number;
  readonly id: string;
  readonly entries?: ReadonlyArray<PerformanceEntry>;
}

interface PerformanceReport {
  readonly timestamp: string;
  readonly url: string;
  readonly metrics: Record<string, WebVitalMetric>;
  readonly deviceInfo: {
    readonly userAgent: string;
    readonly viewport: {
      readonly width: number;
      readonly height: number;
    };
    readonly deviceMemory?: number;
    readonly hardwareConcurrency?: number;
  };
  readonly navigationTiming?: Record<string, number>;
}

type MetricRatingThresholds = Record<string, { good: number; poor: number }>;

// ============ CONSTANTS ============

const METRIC_THRESHOLDS: MetricRatingThresholds = {
  LCP: { good: 2500, poor: 4000 }, // Largest Contentful Paint (ms)
  FID: { good: 100, poor: 300 },   // First Input Delay (ms)
  CLS: { good: 0.1, poor: 0.25 },  // Cumulative Layout Shift (score)
  INP: { good: 200, poor: 500 },   // Interaction to Next Paint (ms)
  FCP: { good: 1800, poor: 3000 }, // First Contentful Paint (ms)
  TTFB: { good: 800, poor: 1800 }, // Time to First Byte (ms)
};

const REPORT_INTERVAL = 60_000; // Report every 60 seconds
const SAMPLE_RATE = 0.1; // Sample 10% of sessions

// ============ METRIC RATING ============

function getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const thresholds = METRIC_THRESHOLDS[name];
  if (!thresholds) {
    return 'needs-improvement';
  }

  if (value <= thresholds.good) {
    return 'good';
  }

  if (value <= thresholds.poor) {
    return 'needs-improvement';
  }

  return 'poor';
}

// ============ OBSERVER MANAGER ============

class PerformanceObserverManager {
  private observers: Map<string, PerformanceObserver> = new Map();
  private metrics: Map<string, WebVitalMetric> = new Map();
  private reportCallback: ((metrics: Record<string, WebVitalMetric>) => void) | null = null;

  constructor(callback: (metrics: Record<string, WebVitalMetric>) => void) {
    this.reportCallback = callback;
  }

  observeLCP(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];

        if (lastEntry) {
          const metric: WebVitalMetric = {
            name: 'LCP',
            value: lastEntry.startTime,
            rating: getRating('LCP', lastEntry.startTime),
            delta: 0,
            id: crypto.randomUUID(),
            entries: [lastEntry],
          };

          this.metrics.set('LCP', metric);
          this.reportCallback?.(Object.fromEntries(this.metrics));
        }
      });

      observer.observe({ type: 'largest-contentful-paint', buffered: true });
      this.observers.set('LCP', observer);
    } catch {
      // PerformanceObserver not supported or blocked
    }
  }

  observeFID(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const firstEntry = entries[0];

        if (firstEntry instanceof PerformanceEventTiming) {
          const metric: WebVitalMetric = {
            name: 'FID',
            value: firstEntry.processingStart - firstEntry.startTime,
            rating: getRating('FID', firstEntry.processingStart - firstEntry.startTime),
            delta: 0,
            id: crypto.randomUUID(),
            entries: [firstEntry],
          };

          this.metrics.set('FID', metric);
          this.reportCallback?.(Object.fromEntries(this.metrics));
        }
      });

      observer.observe({ type: 'first-input', buffered: true });
      this.observers.set('FID', observer);
    } catch {
      // PerformanceObserver not supported or blocked
    }
  }

  observeCLS(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    let clsValue = 0;
    let clsEntries: ReadonlyArray<LayoutShift> = [];

    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries() as ReadonlyArray<LayoutShift>;

        for (const entry

[WARNING: Placeholder content detected — "\bTODO\b" — phase output may be incomplete]