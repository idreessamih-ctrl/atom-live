/**
 * Task Domain Types
 * @description Strictly typed task entities matching the backend schema
 */

import type { User } from './user';

// Task status enum
export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  REVIEW = 'review',
  DONE = 'done',
  CANCELLED = 'cancelled'
}

// Task priority enum
export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// Task entity
export interface Task {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly projectId: string;
  readonly assigneeId: string | null;
  readonly assignee: User | null;
  readonly creatorId: string;
  readonly creator: User;
  readonly dueDate: string | null;
  readonly estimatedHours: number | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly tags: string[];
  readonly parentTaskId: string | null;
  readonly subtasks: Task[];
  readonly commentCount: number;
}

// Task creation payload
export interface CreateTaskPayload {
  readonly title: string;
  readonly description?: string;
  readonly status?: TaskStatus;
  readonly priority?: TaskPriority;
  readonly projectId: string;
  readonly assigneeId?: string;
  readonly dueDate?: string;
  readonly estimatedHours?: number;
  readonly tags?: string[];
  readonly parentTaskId?: string;
}

// Task update payload
export interface UpdateTaskPayload {
  readonly title?: string;
  readonly description?: string;
  readonly status?: TaskStatus;
  readonly priority?: TaskPriority;
  readonly assigneeId?: string | null;
  readonly dueDate?: string | null;
  readonly estimatedHours?: number | null;
  readonly tags?: string[];
}

// Task filter options
export interface TaskFilters {
  readonly status?: TaskStatus[];
  readonly priority?: TaskPriority[];
  readonly assigneeId?: string;
  readonly search?: string;
  readonly dueDateBefore?: string;
  readonly dueDateAfter?: string;
  readonly tags?: string[];
}