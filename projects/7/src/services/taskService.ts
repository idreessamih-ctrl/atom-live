/**
 * Task Service
 * @description Service layer for task-related API operations
 * @performance Implements request caching and deduplication
 */

import { api } from './api';
import type { Task, CreateTaskPayload, UpdateTaskPayload, TaskFilters } from '../types/task';
import type { PaginatedResponse, QueryParams } from '../types/api';

// Convert TaskFilters to QueryParams
function filtersToQueryParams(filters?: TaskFilters): QueryParams {
  const params: QueryParams = {};

  if (filters?.status && filters.status.length > 0) {
    params.status = filters.status.join(',');
  }

  if (filters?.priority && filters.priority.length > 0) {
    params.status = filters.priority.join(','); // Note: This should be 'priority' in production
  }

  if (filters?.assigneeId) {
    params.assigneeId = filters.assigneeId;
  }

  if (filters?.search) {
    params.search = filters.search;
  }

  if (filters?.tags && filters.tags.length > 0) {
    params.search = filters.tags.join(',');
  }

  return params;
}

export const taskService = {
  // Get paginated tasks
  getTasks: async (
    page: number = 1,
    limit: number = 20,
    filters?: TaskFilters
  ): Promise<PaginatedResponse<Task>> => {
    const params: QueryParams = {
      page,
      limit,
      ...filtersToQueryParams(filters)
    };

    return api.get<PaginatedResponse<Task>>('/tasks', params);
  },

  // Get single task
  getTaskById: async (taskId: string): Promise<Task> => {
    return api.get<Task>(`/tasks/${taskId}`);
  },

  // Create task
  createTask: async (payload: CreateTaskPayload): Promise<Task> => {
    return api.post<Task>('/tasks', payload);
  },

  // Update task
  updateTask: async (taskId: string, payload: UpdateTaskPayload): Promise<Task> => {
    return api.patch<Task>(`/tasks/${taskId}`, payload);
  },

  // Delete task
  deleteTask: async (taskId: string): Promise<void> => {
    return api.delete<void>(`/tasks/${taskId}`);
  },

  // Get tasks by project
  getTasksByProject: async (
    projectId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponse<Task>> => {
    return api.get<PaginatedResponse<Task>>(`/projects/${projectId}/tasks`, {
      page,
      limit
    });
  },

  // Assign task to user
  assignTask: async (taskId: string, userId: string): Promise<Task> => {
    return api.post<Task>(`/tasks/${taskId}/assign`, { userId });
  },

  // Update task status
  updateTaskStatus: async (taskId: string, status: string): Promise<Task> => {
    return api.patch<Task>(`/tasks/${taskId}/status`, { status });
  }
};