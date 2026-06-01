/**
 * Tasks Hook
 * @description Custom hook for task operations with optimistic updates and caching
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTaskStore } from '../store/taskStore';
import { useUIStore } from '../store/uiStore';
import { taskService } from '../services/taskService';
import type { Task, CreateTaskPayload, UpdateTaskPayload, TaskFilters } from '../types/task';

interface UseTasksReturn {
  readonly tasks: Task[];
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly filters: TaskFilters;
  readonly fetchTasks: (projectId?: string) => Promise<void>;
  readonly createTask: (payload: CreateTaskPayload) => Promise<void>;
  readonly updateTask: (id: string, payload: UpdateTaskPayload) => Promise<void>;
  readonly deleteTask: (id: string) => Promise<void>;
  readonly assignTask: (taskId: string, userId: string) => Promise<void>;
  readonly setFilters: (filters: Partial<TaskFilters>) => void;
  readonly clearFilters: () => void;
  readonly getTaskById: (id: string) => Task | undefined;
}

export function useTasks(): UseTasksReturn {
  const {
    tasks: taskMap,
    filters,
    isLoading,
    error,
    setTasks,
    addTask,
    updateTask: updateTaskInStore,
    removeTask,
    setFilters: setStoreFilters,
    clearFilters: clearStoreFilters,
    setLoading,
    setError,
    getFilteredTasks,
    getTaskById
  } = useTaskStore();

  const { addToast } = useUIStore();
  const abortControllerRef = useRef<AbortController | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const fetchTasks = useCallback(
    async (projectId?: string): Promise<void> => {
      // Cancel previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      abortControllerRef.current = new AbortController();
      setLoading(true);
      setError(null);

      try {
        const response = projectId
          ? await taskService.getTasksByProject(projectId)
          : await taskService.getTasks();

        setTasks(response.data);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to fetch tasks';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
      } finally {
        setLoading(false);
      }
    },
    [setTasks, setLoading, setError, addToast]
  );

  const createTask = useCallback(
    async (payload: CreateTaskPayload): Promise<void> => {
      setLoading(true);
      setError(null);

      // Optimistic update
      const optimisticTask: Task = {
        id: crypto.randomUUID(),
        title: payload.title,
        description: payload.description ?? null,
        status: payload.status ?? 'todo',
        priority: payload.priority ?? 'medium',
        projectId: payload.projectId,
        assigneeId: payload.assigneeId ?? null,
        assignee: null,
        creatorId: '',
        creator: { id: '', email: '', displayName: 'You', avatarUrl: null, createdAt: '' },
        dueDate: payload.dueDate ?? null,
        estimatedHours: payload.estimatedHours ?? null,
        completedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: payload.tags ?? [],
        parentTaskId: payload.parentTaskId ?? null,
        subtasks: [],
        commentCount: 0
      };

      addTask(optimisticTask);

      try {
        const createdTask = await taskService.createTask(payload);
        updateTaskInStore(optimisticTask.id, createdTask);
        addToast({
          message: 'Task created successfully',
          type: 'success'
        });
      } catch (error) {
        // Rollback optimistic update
        removeTask(optimisticTask.id);
        const errorMessage = error instanceof Error ? error.message : 'Failed to create task';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [addTask, updateTaskInStore, removeTask, setLoading, setError, addToast]
  );

  const updateTask = useCallback(
    async (id: string, payload: UpdateTaskPayload): Promise<void> => {
      const existingTask = getTaskById(id);
      if (!existingTask) return;

      setLoading(true);
      setError(null);

      // Optimistic update
      updateTaskInStore(id, { ...existingTask, ...payload });

      try {
        const updatedTask = await taskService.updateTask(id, payload);
        updateTaskInStore(id, updatedTask);
        addToast({
          message: 'Task updated successfully',
          type: 'success'
        });
      } catch (error) {
        // Rollback optimistic update
        updateTaskInStore(id, existingTask);
        const errorMessage = error instanceof Error ? error.message : 'Failed to update task';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [getTaskById, updateTaskInStore, setLoading, setError, addToast]
  );

  const deleteTask = useCallback(
    async (id: string): Promise<void> => {
      const existingTask = getTaskById(id);
      if (!existingTask) return;

      setLoading(true);
      setError(null);

      // Optimistic update
      removeTask(id);

      try {
        await taskService.deleteTask(id);
        addToast({
          message: 'Task deleted successfully',
          type: 'success'
        });
      } catch (error) {
        // Rollback optimistic update
        addTask(existingTask);
        const errorMessage = error instanceof Error ? error.message : 'Failed to delete task';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [getTaskById, removeTask, addTask, setLoading, setError, addToast]
  );

  const assignTask = useCallback(
    async (taskId: string, userId: string): Promise<void> => {
      setLoading(true);
      setError(null);

      try {
        const updatedTask = await taskService.assignTask(taskId, userId);
        updateTaskInStore(taskId, updatedTask);
        addToast({
          message: 'Task assigned successfully',
          type: 'success'
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to assign task';
        setError(errorMessage);
        addToast({
          message: errorMessage,
          type: 'error'
        });
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [updateTaskInStore, setLoading, setError, addToast]
  );

  const tasks = getFilteredTasks();

  return {
    tasks,
    isLoading,
    error,
    filters,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    assignTask,
    setFilters: setStoreFilters,
    clearFilters: clearStoreFilters,
    getTaskById
  };
}