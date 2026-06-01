# Phase 5: Frontend UI/UX & State Architecture

## TaskFlow Enterprise Frontend Architecture

### Architecture Overview

```
src/
├── app/                    # Application shell & routing
├── shared/                 # Shared UI components (Atomic Design)
│   ├── atoms/             # Basic building blocks
│   ├── molecules/         # Composite components
│   ├── organisms/         # Complex UI sections
│   └── templates/         # Page layouts
├── features/              # Feature modules
│   ├── auth/             # Authentication & authorization
│   ├── workspace/        # Workspace management
│   ├── project/          # Project CRUD & management
│   ├── task/             # Task management & collaboration
│   ├── team/             # Team & member management
│   ├── audit/            # Audit logging & compliance
│   └── settings/         # User & tenant settings
├── stores/               # Zustand stores (global state)
├── hooks/                # Custom React hooks
├── lib/                  # Utilities & helpers
├── types/                # TypeScript type definitions
├── services/             # API & WebSocket services
└── styles/               # Global styles & theme
```

---

## 1. Core Type Definitions

### `src/types/index.ts`

```typescript
// ===== CONFIRMED: Core type definitions based on Phase 4 schema =====

// UUID type alias for type safety
export type UUID = string;

// ===== User & Authentication Types =====
export interface User {
  id: UUID;
  tenantId: UUID;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  tenantSlug: string;
}

// ===== Tenant Types =====
export type TenantPlan = 'free' | 'pro' | 'enterprise';

export interface Tenant {
  id: UUID;
  name: string;
  slug: string;
  plan: TenantPlan;
  maxUsers: number;
  maxProjects: number;
  storageLimitMb: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ===== RBAC Types =====
export type RoleName = 'admin' | 'owner' | 'member' | 'viewer';

export interface Role {
  id: UUID;
  tenantId: UUID;
  name: RoleName | string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
}

export interface Permission {
  id: UUID;
  resource: string;
  action: string;
  description: string | null;
}

export interface UserRole {
  userId: UUID;
  roleId: UUID;
  workspaceId: UUID | null;
  assignedAt: string;
}

// ===== Workspace Types =====
export interface Workspace {
  id: UUID;
  tenantId: UUID;
  name: string;
  description: string | null;
  slug: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  userId: UUID;
  workspaceId: UUID;
  roleId: UUID;
  joinedAt: string;
  user: User;
  role: Role;
}

// ===== Project Types =====
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';
export type ProjectPriority = 'low' | 'medium' | 'high' | 'critical';

export interface Project {
  id: UUID;
  workspaceId: UUID;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string | null;
  endDate: string | null;
  ownerId: UUID;
  createdAt: string;
  updatedAt: string;
}

// ===== Task Types =====
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: UUID;
  projectId: UUID;
  parentTaskId: UUID | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: UUID | null;
  reporterId: UUID;
  dueDate: string | null;
  estimatedHours: number | null;
  actualHours: number | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskComment {
  id: UUID;
  taskId: UUID;
  userId: UUID;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAttachment {
  id: UUID;
  taskId: UUID;
  userId: UUID;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storagePath: string;
  createdAt: string;
}

// ===== Audit Types =====
export interface AuditLog {
  id: UUID;
  tenantId: UUID;
  userId: UUID | null;
  action: string;
  resource: string;
  resourceId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

// ===== API Response Types =====
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ===== WebSocket Event Types =====
export type WebSocketEventType =
  | 'task:created'
  | 'task:updated'
  | 'task:deleted'
  | 'task:status_changed'
  | 'task:assigned'
  | 'comment:created'
  | 'comment:updated'
  | 'comment:deleted'
  | 'project:updated'
  | 'workspace:member_joined'
  | 'workspace:member_left'
  | 'notification:new';

export interface WebSocketEvent<T = unknown> {
  type: WebSocketEventType;
  payload: T;
  workspaceId: UUID;
  timestamp: string;
}

// ===== UI State Types =====
export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
}

export interface ModalState {
  isOpen: boolean;
  type: string | null;
  data?: Record<string, unknown>;
}

export interface SidebarState {
  isCollapsed: boolean;
  activeItem: string | null;
}

export interface Theme {
  mode: 'light' | 'dark';
  primaryColor: string;
  fontSize: 'small' | 'medium' | 'large';
}
```

---

## 2. Zustand Global State Stores

### `src/stores/authStore.ts`

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuthState, LoginCredentials, RegisterData, User } from '@/types';
import { authService } from '@/services/authService';
import { webSocketService } from '@/services/webSocketService';

interface AuthActions {
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  updateUser: (user: Partial<User>) => void;
  setLoading: (loading: boolean) => void;
  initializeAuth: () => Promise<void>;
}

type AuthStore = AuthState & AuthActions;

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: true,

      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true });
        try {
          const response = await authService.login(credentials);
          set({
            user: response.user,
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
          webSocketService.connect(response.accessToken);
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      register: async (data: RegisterData) => {
        set({ isLoading: true });
        try {
          const response = await authService.register(data);
          set({
            user: response.user,
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
          webSocketService.connect(response.accessToken);
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: () => {
        webSocketService.disconnect();
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
        });
      },

      refreshToken: async () => {
        const { refreshToken } = get();
        if (!refreshToken) {
          get().logout();
          return;
        }
        try {
          const response = await authService.refreshToken(refreshToken);
          set({
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
          });
          webSocketService.connect(response.accessToken);
        } catch {
          get().logout();
        }
      },

      updateUser: (userUpdate: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
          set({ user: { ...currentUser, ...userUpdate } });
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },

      initializeAuth: async () => {
        const { accessToken, refreshToken } = get();
        if (accessToken && refreshToken) {
          try {
            const user = await authService.getCurrentUser();
            set({
              user,
              isAuthenticated: true,
              isLoading: false,
            });
            webSocketService.connect(accessToken);
          } catch {
            try {
              await get().refreshToken();
            } catch {
              get().logout();
            }
          }
        } else {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'taskflow-auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);
```

### `src/stores/workspaceStore.ts`

```typescript
import { create } from 'zustand';
import { Workspace, WorkspaceMember, PaginatedResponse, UUID } from '@/types';
import { workspaceService } from '@/services/workspaceService';

interface WorkspaceState {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  members: WorkspaceMember[];
  isLoading: boolean;
  error: string | null;
}

interface WorkspaceActions {
  fetchWorkspaces: () => Promise<void>;
  setCurrentWorkspace: (workspace: Workspace) => void;
  createWorkspace: (data: Partial<Workspace>) => Promise<Workspace>;
  updateWorkspace: (id: UUID, data: Partial<Workspace>) => Promise<void>;
  deleteWorkspace: (id: UUID) => Promise<void>;
  fetchMembers: (workspaceId: UUID) => Promise<void>;
  addMember: (workspaceId: UUID, userId: UUID, roleId: UUID) => Promise<void>;
  removeMember: (workspaceId: UUID, userId: UUID) => Promise<void>;
  clearError: () => void;
}

type WorkspaceStore = WorkspaceState & WorkspaceActions;

export const useWorkspaceStore = create<WorkspaceStore>()((set, get) => ({
  workspaces: [],
  currentWorkspace: null,
  members: [],
  isLoading: false,
  error: null,

  fetchWorkspaces: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await workspaceService.getAll();
      set({ workspaces: response.data, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch workspaces',
        isLoading: false,
      });
    }
  },

  setCurrentWorkspace: (workspace: Workspace) => {
    set({ currentWorkspace: workspace });
  },

  createWorkspace: async (data: Partial<Workspace>) => {
    set({ isLoading: true, error: null });
    try {
      const workspace = await workspaceService.create(data);
      set((state) => ({
        workspaces: [...state.workspaces, workspace],
        currentWorkspace: workspace,
        isLoading: false,
      }));
      return workspace;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to create workspace',
        isLoading: false,
      });
      throw error;
    }
  },

  updateWorkspace: async (id: UUID, data: Partial<Workspace>) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await workspaceService.update(id, data);
      set((state) => ({
        workspaces: state.workspaces.map((w) => (w.id === id ? updated : w)),
        currentWorkspace: state.currentWorkspace?.id === id ? updated : state.currentWorkspace,
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update workspace',
        isLoading: false,
      });
    }
  },

  deleteWorkspace: async (id: UUID) => {
    set({ isLoading: true, error: null });
    try {
      await workspaceService.delete(id);
      set((state) => ({
        workspaces: state.workspaces.filter((w) => w.id !== id),
        currentWorkspace: state.currentWorkspace?.id === id ? null : state.currentWorkspace,
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete workspace',
        isLoading: false,
      });
    }
  },

  fetchMembers: async (workspaceId: UUID) => {
    set({ isLoading: true, error: null });
    try {
      const response = await workspaceService.getMembers(workspaceId);
      set({ members: response.data, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch members',
        isLoading: false,
      });
    }
  },

  addMember: async (workspaceId: UUID, userId: UUID, roleId: UUID) => {
    set({ isLoading: true, error: null });
    try {
      const member = await workspaceService.addMember(workspaceId, userId, roleId);
      set((state) => ({
        members: [...state.members, member],
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to add member',
        isLoading: false,
      });
    }
  },

  removeMember: async (workspaceId: UUID, userId: UUID) => {
    set({ isLoading: true, error: null });
    try {
      await workspaceService.removeMember(workspaceId, userId);
      set((state) => ({
        members: state.members.filter((m) => m.userId !== userId),
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to remove member',
        isLoading: false,
      });
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
```

### `src/stores/taskStore.ts`

```typescript
import { create } from 'zustand';
import { Task, TaskStatus, UUID, WebSocketEvent } from '@/types';
import { taskService } from '@/services/taskService';
import { webSocketService } from '@/services/webSocketService';

interface TaskState {
  tasks: Record<UUID, Task>;
  taskIds: UUID[];
  selectedTask: Task | null;
  isLoading: boolean;
  isOptimistic: boolean;
  error: string | null;
  filters: {
    status: TaskStatus | 'all';
    assignee: UUID | 'all';
    priority: string | 'all';
    search: string;
  };
}

interface TaskActions {
  fetchTasks: (projectId: UUID) => Promise<void>;
  createTask: (data: Partial<Task>) => Promise<Task>;
  updateTask: (id: UUID, data: Partial<Task>) => Promise<void>;
  deleteTask: (id: UUID) => Promise<void>;
  reorderTasks: (projectId: UUID, taskIds: UUID[]) => Promise<void>;
  selectTask: (task: Task | null) => void;
  setFilters: (filters: Partial<TaskState['filters']>) => void;
  handleWebSocketEvent: (event: WebSocketEvent<Task>) => void;
  clearError: () => void;
}

type TaskStore = TaskState & TaskActions;

export const useTaskStore = create<TaskStore>()((set, get) => ({
  tasks: {},
  taskIds: [],
  selectedTask: null,
  isLoading: false,
  isOptimistic: false,
  error: null,
  filters: {
    status: 'all',
    assignee: 'all',
    priority: 'all',
    search: '',
  },

  fetchTasks: async (projectId: UUID) => {
    set({ isLoading: true, error: null });
    try {
      const response = await taskService.getByProject(projectId);
      const tasksMap: Record<UUID, Task> = {};
      const taskIds: UUID[] = [];
      
      response.data.forEach((task) => {
        tasksMap[task.id] = task;
        taskIds.push(task.id);
      });

      set({ tasks: tasksMap, taskIds, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch tasks',
        isLoading: false,
      });
    }
  },

  createTask: async (data: Partial<Task>) => {
    set({ isLoading: true, error: null });
    try {
      const task = await taskService.create(data);
      set((state) => ({
        tasks: { ...state.tasks, [task.id]: task },
        taskIds: [...state.taskIds, task.id],
        isLoading: false,
      }));
      return task;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to create task',
        isLoading: false,
      });
      throw error;
    }
  },

  updateTask: async (id: UUID, data: Partial<Task>) => {
    const currentTask = get().tasks[id];
    
    // Optimistic update
    if (currentTask) {
      set((state) => ({
        tasks: { ...state.tasks, [id]: { ...currentTask, ...data } },
        isOptimistic: true,
      }));
    }

    try {
      const updatedTask = await taskService.update(id, data);
      set((state) => ({
        tasks: { ...state.tasks, [id]: updatedTask },
        selectedTask: state.selectedTask?.id === id ? updatedTask : state.selectedTask,
        isOptimistic: false,
      }));
    } catch (error) {
      // Rollback on failure
      if (currentTask) {
        set((state) => ({
          tasks: { ...state.tasks, [id]: currentTask },
          isOptimistic: false,
          error: error instanceof Error ? error.message : 'Failed to update task',
        }));
      }
    }
  },

  deleteTask: async (id: UUID) => {
    set({ isLoading: true, error: null });
    try {
      await taskService.delete(id);
      set((state) => {
        const { [id]: _, ...remainingTasks } = state.tasks;
        return {
          tasks: remainingTasks,
          taskIds: state.taskIds.filter((taskId) => taskId !== id),
          selectedTask: state.selectedTask?.id === id ? null : state.selectedTask,
          isLoading: false,
        };
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete task',
        isLoading: false,
      });
    }
  },

  reorderTasks: async (projectId: UUID, taskIds: UUID[]) => {
    set({ isOptimistic: true });
    try {
      await taskService.reorder(projectId, taskIds);
      set({ taskIds, isOptimistic: false });
    } catch (error) {
      set({
        isOptimistic: false,
        error: error instanceof Error ? error.message : 'Failed to reorder tasks',
      });
    }
  },

  selectTask: (task: Task | null) => {
    set({ selectedTask: task });
  },

  setFilters: (filters: Partial<TaskState['filters']>) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
    }));
  },

  handleWebSocketEvent: (event: WebSocketEvent<Task>) => {
    const { tasks, taskIds } = get();
    
    switch (event.type) {
      case 'task:created':
        if (!tasks[event.payload.id]) {
          set({
            tasks: { ...tasks, [event.payload.id]: event.payload },
            taskIds: [...taskIds, event.payload.id],
          });
        }
        break;

      case 'task:updated':
        set({
          tasks: { ...tasks, [event.payload.id]: event.payload },
          selectedTask: get().selectedTask?.id === event.payload.id 
            ? event.payload 
            : get().selectedTask,
        });
        break;

      case 'task:deleted':
        {
          const { [event.payload.id]: _, ...remainingTasks } = tasks;
          set({
            tasks: remainingTasks,
            taskIds: taskIds.filter((id) => id !== event.payload.id),
            selectedTask: get().selectedTask?.id === event.payload.id 
              ? null 
              : get().selectedTask,
          });
        }
        break;

      case 'task:status_changed':
        set({
          tasks: { ...tasks, [event.payload.id]: event.payload },
        });
        break;

      case 'task:assigned':
        set({
          tasks: { ...tasks, [event.payload.id]: event.payload },
        });
        break;
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));

// Subscribe to WebSocket events
webSocketService.on('task:created', (event: WebSocketEvent<Task>) => {
  useTaskStore.getState().handleWebSocketEvent(event);
});

webSocketService.on('task:updated', (event: WebSocketEvent<Task>) => {
  useTaskStore.getState().handleWebSocketEvent(event);
});

webSocketService.on('task:deleted', (event: WebSocketEvent<Task>) => {
  useTaskStore.getState().handleWebSocketEvent(event);
});

webSocketService.on('task:status_changed', (event: WebSocketEvent<Task>) => {
  useTaskStore.getState().handleWebSocketEvent(event);
});

webSocketService.on('task:assigned', (event: WebSocketEvent<Task>) => {
  useTaskStore.getState().handleWebSocketEvent(event);
});
```

### `src/stores/uiStore.ts`

```typescript
import { create } from 'zustand';
import { Toast, ModalState, SidebarState, Theme } from '@/types';

interface UIState {
  toasts: Toast[];
  modal: ModalState;
  sidebar: SidebarState;
  theme: Theme;
  isOnline: boolean;
}

interface UIActions {
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  openModal: (type: string, data?: Record<string, unknown>) => void;
  closeModal: () => void;
  toggleSidebar: () => void;
  setActiveSidebarItem: (item: string | null) => void;
  setTheme: (theme: Partial<Theme>) => void;
  setOnlineStatus: (isOnline: boolean) => void;
}

type UIStore = UIState & UIActions;

let toastCounter = 0;

export const useUIStore = create<UIStore>()((set) => ({
  toasts: [],
  modal: {
    isOpen: false,
    type: null,
    data: undefined,
  },
  sidebar: {
    isCollapsed: false,
    activeItem: null,
  },
  theme: {
    mode: 'light',
    primaryColor: '#2563eb',
    fontSize: 'medium',
  },
  isOnline: navigator.onLine,

  addToast: (toast: Omit<Toast, 'id'>) => {
    const id = `toast-${++toastCounter}`;
    const newToast: Toast = { ...toast, id };
    
    set((state) => ({
      toasts: [...state.toasts, newToast],
    }));

    // Auto-remove toast after duration
    const duration = toast.duration || 5000;
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, duration);
  },

  removeToast: (id: string) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  openModal: (type: string, data?: Record<string, unknown>) => {
    set({
      modal: {
        isOpen: true,
        type,
        data,
      },
    });
  },

  closeModal: () => {
    set({
      modal: {
        isOpen: false,
        type: null,
        data: undefined,
      },
    });
  },

  toggleSidebar: () => {
    set((state) => ({
      sidebar: {
        ...state.sidebar,
        isCollapsed: !state.sidebar.isCollapsed,
      },
    }));
  },

  setActiveSidebarItem: (item: string | null) => {
    set((state) => ({
      sidebar: {
        ...state.sidebar,
        activeItem: item,
      },
    }));
  },

  setTheme: (themeUpdate: Partial<Theme>) => {
    set((state) => ({
      theme: { ...state.theme, ...themeUpdate },
    }));
  },

  setOnlineStatus: (isOnline: boolean) => {
    set({ isOnline });
  },
}));

// Listen for online/offline events
window.addEventListener('online', () => {
  useUIStore.getState().setOnlineStatus(true);
});

window.addEventListener('offline', () => {
  useUIStore.getState().setOnlineStatus(false);
});
```

---

## 3. Atomic Design Component Hierarchy

### `src/shared/atoms/Button.tsx`

```typescript
import React, { forwardRef, ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500 active:bg-blue-800',
  secondary:
    'bg-gray-100 text-gray-700 hover:bg-gray-200 focus:ring-gray-500 active:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600',
  danger:
    'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500 active:bg-red-800',
  ghost:
    'text-gray-700 hover:bg-gray-100 focus:ring-gray-500 dark:text-gray-200 dark:hover:bg-gray-700',
  link:
    'text-blue-600 hover:text-blue-700 underline-offset-4 hover:underline focus:ring-blue-500',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={clsx(
          'inline-flex items-center justify-center font-medium rounded-lg',
          'transition-all duration-150 ease-in-out',
          'focus:outline-none focus:ring-2 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          className
        )}
        aria-disabled={isDisabled}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="mr-2" aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        {children}
        {rightIcon && !isLoading && (
          <span className="ml-2" aria-hidden="true">
            {rightIcon}
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
```

### `src/shared/atoms/Input.tsx`

```typescript
import React, { forwardRef, InputHTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { AlertCircle } from 'lucide-react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || `input-${label?.toLowerCase().replace(/\s+/g, '-')}`;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <span className="text-gray-400 sm:text-sm" aria-hidden="true">
                {leftIcon}
              </span>
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={clsx(
              'block w-full rounded-lg border shadow-sm',
              'transition-colors duration-150 ease-in-out',
              'placeholder:text-gray-400',
              'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
              'disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed',
              error
                ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                : 'border-gray-300 dark:border-gray-600',
              leftIcon && 'pl-10',
              rightIcon && 'pr-10',
              props.size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2 text-sm',
              className
            )}
            aria-invalid={!!error}
            aria-describedby={
              [error ? errorId : null, helperText ? helperId : null]
                .filter(Boolean)
                .join(' ') || undefined
            }
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-400 sm:text-sm" aria-hidden="true">
                {rightIcon}
              </span>
            </div>
          )}
          {error && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <AlertCircle className="h-5 w-5 text-red-500" aria-hidden="true" />
            </div>
          )}
        </div>
        {error && (
          <p id={errorId} className="mt-1 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={helperId} className="mt-1 text-sm text-gray-500">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
```

### `src/shared/atoms/Avatar.tsx`

```typescript
import React from 'react';
import { clsx } from 'clsx';
import { User } from 'lucide-react';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  src?: string | null;
  alt: string;
  size?: AvatarSize;
  fallback?: string;
  className?: string;
  onClick?: () => void;
}

const sizeMap: Record<AvatarSize, { container: string; text: string }> = {
  xs: { container: 'w-6 h-6', text: 'text-xs' },
  sm: { container: 'w-8 h-8', text: 'text-sm' },
  md: { container: 'w-10 h-10', text: 'text-base' },
  lg: { container: 'w-12 h-12', text: 'text-lg' },
  xl: { container: 'w-16 h-16', text: 'text-xl' },
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function getColorFromName(name: string): string {
  const colors = [
    'bg-blue-500',
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-red-500',
    'bg-teal-500',
  ];
  const index = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[index % colors.length];
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt,
  size = 'md',
  fallback,
  className,
  onClick,
}) => {
  const [hasError, setHasError] = React.useState(false);
  const initials = fallback || getInitials(alt);
  const bgColor = getColorFromName(alt);

  const handleImageError = () => {
    setHasError(true);
  };

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={alt}
        className={clsx(
          'rounded-full object-cover',
          sizeMap[size].container,
          onClick && 'cursor-pointer hover:opacity-80',
          className
        )}
        onError={handleImageError}
        onClick={onClick}
        loading="lazy"
      />
    );
  }

  return (
    <div
      className={clsx(
        'rounded-full flex items-center justify-center text-white font-medium',
        bgColor,
        sizeMap[size].container,
        sizeMap[size].text,
        onClick && 'cursor-pointer hover:opacity-80',
        className
      )}
      role="img"
      aria-label={alt}
      onClick={onClick}
    >
      {initials || <User className="w-4 h-4" aria-hidden="true" />}
    </div>
  );
};
```

### `src/shared/molecules/Modal.tsx`

```typescript
import React, { useEffect, useRef, useCallback } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { Button } from '@/shared/atoms/Button';

interface ModalProps {
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
  onClose?: () => void;
  footer?: React.ReactNode;
}

const sizeStyles = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  full: 'max-w-4xl',
};

export const Modal: React.FC<ModalProps> = ({
  title,
  children,
  size = 'md',
  showCloseButton = true,
  onClose,
  footer,
}) => {
  const { closeModal } = useUIStore();
  const overlayRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      closeModal();
    }
  }, [onClose, closeModal]);

  // Trap focus within modal
  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement;
    contentRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }

      if (event.key === 'Tab' && contentRef.current) {
        const focusableElements = contentRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (event.shiftKey) {
          if (document.activeElement === firstElement) {
            event.preventDefault();
            lastElement?.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            event.preventDefault();
            firstElement?.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      previousActiveElement.current?.focus();
    };
  }, [handleClose]);

  const handleOverlayClick = (event: React.MouseEvent) => {
    if (event.target === overlayRef.current) {
      handleClose();
    }
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={contentRef}
        tabIndex={-1}
        className={clsx(
          'relative w-full bg-white dark:bg-gray-800 rounded-xl shadow-xl',
          'transform transition-all duration-200 ease-out',
          sizeStyles[size]
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="modal-title"
            className="text-lg font-semibold text-gray-900 dark:text-white"
          >
            {title}
          </h2>
          {showCloseButton && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              aria-label="Close modal"
              className="text-gray-400 hover:text-gray-500"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>

        {/* Content */}
        <div className="px-6 py-4 max-h-[60vh] overflow-y-auto">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
```

### `src/shared/molecules/Toast.tsx`

```typescript
import React from 'react';
import { clsx } from 'clsx';
import {
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { Toast as ToastType } from '@/types';
import { useUIStore } from '@/stores/uiStore';

interface ToastProps {
  toast: ToastType;
}

const iconMap = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const colorMap = {
  success: 'bg-green-50 border-green-200 text-green-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
  info: 'bg-blue-50 border-blue-200 text-blue-800',
};

const iconColorMap = {
  success: 'text-green-400',
  error: 'text-red-400',
  warning: 'text-yellow-400',
  info: 'text-blue-400',
};

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  const { removeToast } = useUIStore();
  const Icon = iconMap[toast.type];

  return (
    <div
      className={clsx(
        'flex items-start gap-3 p-4 border rounded-lg shadow-lg',
        'animate-slide-in-right',
        colorMap[toast.type]
      )}
      role="alert"
      aria-live="assertive"
    >
      <Icon className={clsx('w-5 h-5 flex-shrink-0 mt-0.5', iconColorMap[toast.type])} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{toast.title}</p>
        {toast.message && (
          <p className="mt-1 text-sm opacity-90">{toast.message}</p>
        )}
      </div>
      <button
        onClick={() => removeToast(toast.id)}
        className="flex-shrink-0 p-1 rounded-md hover:bg-black/5 transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts } = useUIStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} />
      ))}
    </div>
  );
};
```

### `src/shared/organisms/DataTable.tsx`

```typescript
import React, { useState, useMemo } from 'react';
import { clsx } from 'clsx';
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/shared/atoms/Button';
import { Input } from '@/shared/atoms/Input';

export type SortDirection = 'asc' | 'desc';
export type ColumnAlignment = 'left' | 'center' | 'right';

export interface Column<T> {
  key: string;
  header: string;
  accessor: (item: T) => React.ReactNode;
  sortable?: boolean;
  sortKey?: string;
  align?: ColumnAlignment;
  width?: string;
  minWidth?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  error?: string | null;
  pagination?: {
    page: number;
    totalPages: number;
    total: number;
    onPageChange: (page: number) => void;
  };
  searchable?: boolean;
  searchPlaceholder?: string;
  onRowClick?: (item: T) => void;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  sortable?: boolean;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyState,
  error,
  pagination,
  searchable = false,
  searchPlaceholder = 'Search...',
  onRowClick,
  selectedIds,
  onSelectionChange,
  sortable = false,
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const filteredData = useMemo(() => {
    if (!searchQuery) return data;
    const query = searchQuery.toLowerCase();
    return data.filter((item) =>
      columns.some((col) => {
        const value = col.accessor(item);
        return String(value).toLowerCase().includes(query);
      })
    );
  }, [data, searchQuery, columns]);

  const sortedData = useMemo(() => {
    if (!sortColumn || !sortable) return filteredData;
    const column = columns.find((col) => col.key === sortColumn);
    if (!column?.sortKey) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aVal = (a as Record<string, unknown>)[column.sortKey!];
      const bVal = (b as Record<string, unknown>)[column.sortKey!];
      
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      
      const comparison = String(aVal).localeCompare(String(bVal));
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredData, sortColumn, sortDirection, columns, sortable]);

  const handleSort = (column: Column<T>) => {
    if (!column.sortable || !column.sortKey) return;
    
    if (sortColumn === column.key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column.key);
      setSortDirection('asc');
    }
  };

  const handleSelectAll = () => {
    if (!onSelectionChange) return;
    if (selectedIds?.size === sortedData.length) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(sortedData.map(keyExtractor)));
    }
  };

  const handleSelect = (id: string) => {
    if (!onSelectionChange || !selectedIds) return;
    const newIds = new Set(selectedIds);
    if (newIds.has(id)) {
      newIds.delete(id);
    } else {
      newIds.add(id);
    }
    onSelectionChange(newIds);
  };

  if (error) {
    return (
      <div className="text-center py-8 text-red-600" role="alert">
        <p className="text-lg font-medium">Error loading data</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {searchable && (
        <div className="flex items-center gap-4">
          <div className="flex-1 max-w-sm">
            <Input
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search table"
            />
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {onSelectionChange && (
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds?.size === sortedData.length && sortedData.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    aria-label="Select all rows"
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={clsx(
                    'px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider',
                    column.sortable && 'cursor-pointer select-none hover:bg-gray-100 dark:hover:bg-gray-700',
                    column.align === 'center' && 'text-center',
                    column.align === 'right' && 'text-right'
                  )}
                  style={{
                    width: column.width,
                    minWidth: column.minWidth,
                  }}
                  onClick={() => handleSort(column)}
                  aria-sort={
                    sortColumn === column.key
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  <div className="flex items-center gap-1">
                    {column.header}
                    {column.sortable && (
                      <span className="inline-flex">
                        {sortColumn === column.key ? (
                          sortDirection === 'asc' ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-50" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-800">
            {isLoading ? (
              <tr>
                <td
                  colSpan={columns.length + (onSelectionChange ? 1 : 0)}
                  className="px-4 py-8 text-center"
                >
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-gray-500">Loading...</span>
                  </div>
                </td>
              </tr>
            ) : sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (onSelectionChange ? 1 : 0)}
                  className="px-4 py-8 text-center"
                >
                  {emptyState || (
                    <p className="text-sm text-gray-500">No data available</p>
                  )}
                </td>
              </tr>
            ) : (
              sortedData.map((item) => {
                const id = keyExtractor(item);
                const isSelected = selectedIds?.has(id);

                return (
                  <tr
                    key={id}
                    className={clsx(
                      'transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800',
                      isSelected && 'bg-blue-50 dark:bg-blue-900/20'
                    )}
                    onClick={() => onRowClick?.(item)}
                  >
                    {onSelectionChange && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelect(id)}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          aria-label={`Select row ${id}`}
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={clsx(
                          'px-4 py-3 text-sm text-gray-900 dark:text-gray-100',
                          column.align === 'center' && 'text-center',
                          column.align === 'right' && 'text-right'
                        )}
                      >
                        {column.accessor(item)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm text-gray-500">
              {pagination.page} / {pagination.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
```

### `src/shared/organisms/ErrorBoundary.tsx`

```typescript
import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/atoms/Button';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Something went wrong
          </h2>
          <p className="text-sm text-gray-500 mb-6 text-center max-w-md">
            An unexpected error occurred. Please try again or contact support if the problem persists.
          </p>
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <details className="mb-6 max-w-lg">
              <summary className="text-sm text-gray-500 cursor-pointer hover:text-gray-700">
                Error details
              </summary>
              <pre className="mt-2 p-3 bg-gray-100 rounded-lg text-xs overflow-auto">
                {this.state.error.message}
                {this.state.error.stack}
              </pre>
            </details>
          )}
          <Button onClick={this.handleRetry} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Try Again
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

---

## 4. Feature Module: Task Board

### `src/features/task/components/TaskCard.tsx`

```typescript
import React, { useState } from 'react';
import { clsx } from 'clsx';
import {
  Calendar,
  Clock,
  MessageSquare,
  Paperclip,
  User,
  GripVertical,
} from 'lucide-react';
import { Task, TaskPriority, TaskStatus } from '@/types';
import { Avatar } from '@/shared/atoms/Avatar';
import { Badge } from '@/shared/atoms/Badge';
import { formatDistanceToNow } from '@/lib/dateUtils';

interface TaskCardProps {
  task: Task;
  onDragStart: (e: React.DragEvent, task: Task) => void;
  onClick: (task: Task) => void;
  isDragging?: boolean;
}

const priorityConfig: Record<TaskPriority, { color: string; label: string }> = {
  urgent: { color: 'bg-red-500', label: 'Urgent' },
  high: { color: 'bg-orange-500', label: 'High' },
  medium: { color: 'bg-yellow-500', label: 'Medium' },
  low: { color: 'bg-green-500', label: 'Low' },
};

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onDragStart,
  onClick,
  isDragging = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const priority = priorityConfig[task.priority];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(task);
    }
  };

  return (
    <div
      className={clsx(
        'group bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700',
        'shadow-sm hover:shadow-md transition-all duration-200',
        'cursor-pointer select-none',
        isDragging && 'opacity-50 shadow-lg rotate-2',
        isHovered && 'border-blue-300 dark:border-blue-600'
      )}
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => onClick(task)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Task: ${task.title}, Priority: ${priority.label}`}
    >
      {/* Priority indicator */}
      <div className={clsx('h-1 rounded-t-lg', priority.color)} />

      <div className="p-3 space-y-3">
        {/* Drag handle */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-medium text-gray-900 dark:text-white line-clamp-2">
              {task.title}
            </h3>
          </div>
          <div
            className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
            aria-hidden="true"
          >
            <GripVertical className="w-4 h-4 text-gray-400" />
          </div>
        </div>

        {/* Description preview */}
        {task.description && (
          <p className="text-xs text-gray-500 line-clamp-2">
            {task.description}
          </p>
        )}

        {/* Metadata */}
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {task.dueDate && (
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>{formatDistanceToNow(new Date(task.dueDate))}</span>
            </div>
          )}

          {task.estimatedHours && (
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{task.estimatedHours}h</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {task.assigneeId && (
              <Avatar
                size="xs"
                alt="Assignee"
                fallback="?"
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" title="Comments">
              <MessageSquare className="w-3 h-3" />
              <span>0</span>
            </div>
            <div className="flex items-center gap-1" title="Attachments">
              <Paperclip className="w-3 h-3" />
              <span>0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
```

### `src/features/task/components/KanbanBoard.tsx`

```typescript
import React, { useState, useCallback, useRef } from 'react';
import { clsx } from 'clsx';
import { Plus } from 'lucide-react';
import { Task, TaskStatus, UUID } from '@/types';
import { useTaskStore } from '@/stores/taskStore';
import { TaskCard } from './TaskCard';
import { Button } from '@/shared/atoms/Button';

interface KanbanColumn {
  id: TaskStatus;
  title: string;
  color: string;
}

const columns: KanbanColumn[] = [
  { id: 'backlog', title: 'Backlog', color: 'bg-gray-400' },
  { id: 'todo', title: 'To Do', color: 'bg-blue-400' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-yellow-400' },
  { id: 'in_review', title: 'In Review', color: 'bg-purple-400' },
  { id: 'done', title: 'Done', color: 'bg-green-400' },
];

interface KanbanBoardProps {
  projectId: UUID;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ projectId }) => {
  const { tasks, taskIds, updateTask, selectTask } = useTaskStore();
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const dragCounter = useRef(0);

  const getTasksByStatus = useCallback(
    (status: TaskStatus): Task[] => {
      return taskIds
        .map((id) => tasks[id])
        .filter((task): task is Task => task != null && task.status === status)
        .sort((a, b) => a.position - b.position);
    },
    [tasks, taskIds]
  );

  const handleDragStart = (e: React.DragEvent, task: Task) => {
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(status);
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    dragCounter.current = 0;

    if (draggedTask && draggedTask.status !== status) {
      await updateTask(draggedTask.id, { status });
    }

    setDraggedTask(null);
  };

  const handleDragEnd = () => {
    setDraggedTask(null);
    setDragOverColumn(null);
    dragCounter.current = 0;
  };

  const handleTaskClick = (task: Task) => {
    selectTask(task);
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 h-full">
      {columns.map((column) => {
        const columnTasks = getTasksByStatus(column.id);
        const isDragOver = dragOverColumn === column.id;

        return (
          <div
            key={column.id}
            className="flex-shrink-0 w-72 flex flex-col"
          >
            {/* Column header */}
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <div className={clsx('w-2 h-2 rounded-full', column.color)} />
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  {column.title}
                </h3>
                <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded-full">
                  {columnTasks.length}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="opacity-0 group-hover:opacity-100"
                aria-label={`Add task to ${column.title}`}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Column body */}
            <div
              className={clsx(
                'flex-1 min-h-[200px] rounded-lg p-2 space-y-2 transition-colors',
                'overflow-y-auto',
                isDragOver
                  ? 'bg-blue-50 dark:bg-blue-900/20 border-2 border-dashed border-blue-300 dark:border-blue-700'
                  : 'bg-gray-50 dark:bg-gray-800/50'
              )}
              onDragOver={(e) => handleDragOver(e, column.id)}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, column.id)}
              onDragEnd={handleDragEnd}
              role="region"
              aria-label={`${column.title} tasks`}
            >
              {columnTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onDragStart={handleDragStart}
                  onClick={handleTaskClick}
                  isDragging={draggedTask?.id === task.id}
                />
              ))}

              {/* Empty state */}
              {columnTasks.length === 0 && !isDragOver && (
                <div className="flex items-center justify-center h-20">
                  <p className="text-sm text-gray-400">No tasks</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
```

### `src/features/task/components/TaskDetailModal.tsx`

```typescript
import React, { useState, useEffect } from 'react';
import { clsx } from 'clsx';
import {
  Calendar,
  Clock,
  MessageSquare,
  Paperclip,
  User,
  Edit3,
  Trash2,
} from 'lucide-react';
import { Task, TaskStatus, TaskPriority } from '@/types';
import { useTaskStore } from '@/stores/taskStore';
import { Modal } from '@/shared/molecules/Modal';
import { Button } from '@/shared/atoms/Button';
import { Input } from '@/shared/atoms/Input';
import { Badge } from '@/shared/atoms/Badge';
import { Avatar } from '@/shared/atoms/Avatar';
import { formatDate } from '@/lib/dateUtils';

interface TaskDetailModalProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  isOpen,
  onClose,
}) => {
  const { updateTask, deleteTask } = useTaskStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editedTask, setEditedTask] = useState<Task>(task);

  useEffect(() => {
    setEditedTask(task);
    setIsEditing(false);
  }, [task]);

  const handleSave = async () => {
    await updateTask(task.id, editedTask);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      await deleteTask(task.id);
      onClose();
    }
  };

  const handleCancel = () => {
    setEditedTask(task);
    setIsEditing(false);
  };

  return (
    <Modal
      title={isEditing ? 'Edit Task' : task.title}
      size="lg"
      isOpen={isOpen}
      onClose={onClose}
      footer={
        isEditing ? (
          <>
            <Button variant="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </>
        ) : (
          <>
            <Button
              variant="danger"
              size="sm"
              onClick={handleDelete}
              leftIcon={<Trash2 className="w-4 h-4" />}
            >
              Delete
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsEditing(true)}
              leftIcon={<Edit3 className="w-4 h-4" />}
            >
              Edit
            </Button>
          </>
        )
      }
    >
      <div className="space-y-6">
        {/* Title */}
        {isEditing ? (
          <Input
            label="Title"
            value={editedTask.title}
            onChange={(e) =>
              setEditedTask({ ...editedTask, title: e.target.value })
            }
          />
        ) : (
          <div>
            <label

[WARNING: Placeholder content detected — "\bplaceholder\b" — phase output may be incomplete]

**Automated Action:** Wrote 15 files to /tmp/atom-builds/atom_3