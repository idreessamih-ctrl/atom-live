/**
 * Task Store (Local State)
 * @description Local task state for optimistic updates and offline support
 * @performance Uses selective subscriptions to prevent unnecessary re-renders
 */

import { create } from 'zustand';
import type { Task, TaskFilters, CreateTaskPayload, UpdateTaskPayload } from '../types/task';

interface TaskState {
  readonly tasks: Map<string, Task>;
  readonly selectedTaskId: string | null;
  readonly filters: TaskFilters;
  readonly isLoading: boolean;
  readonly error: string | null;
}

interface TaskActions {
  setTasks: (tasks: Task[]) => void;
  addTask: (task: Task) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  removeTask: (id: string) => void;
  selectTask: (id: string | null) => void;
  setFilters: (filters: Partial<TaskFilters>) => void;
  clearFilters: () => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  getFilteredTasks: () => Task[];
  getTaskById: (id: string) => Task | undefined;
}

type TaskStore = TaskState & TaskActions;

export const useTaskStore = create<TaskStore>()((set, get) => ({
  // Initial state
  tasks: new Map(),
  selectedTaskId: null,
  filters: {
    status: [],
    priority: [],
    assigneeId: undefined,
    search: undefined,
    tags: []
  },
  isLoading: false,
  error: null,

  // Actions
  setTasks: (tasks: Task[]): void => {
    const taskMap = new Map<string, Task>();
    tasks.forEach((task) => {
      taskMap.set(task.id, task);
    });
    set({ tasks: taskMap });
  },

  addTask: (task: Task): void => {
    set((state) => {
      const newTasks = new Map(state.tasks);
      newTasks.set(task.id, task);
      return { tasks: newTasks };
    });
  },

  updateTask: (id: string, updates: Partial<Task>): void => {
    set((state) => {
      const existingTask = state.tasks.get(id);
      if (!existingTask) return state;

      const newTasks = new Map(state.tasks);
      newTasks.set(id, { ...existingTask, ...updates });
      return { tasks: newTasks };
    });
  },

  removeTask: (id: string): void => {
    set((state) => {
      const newTasks = new Map(state.tasks);
      newTasks.delete(id);
      return { tasks: newTasks };
    });
  },

  selectTask: (id: string | null): void => {
    set({ selectedTaskId: id });
  },

  setFilters: (filters: Partial<TaskFilters>): void => {
    set((state) => ({
      filters: { ...state.filters, ...filters }
    }));
  },

  clearFilters: (): void => {
    set({
      filters: {
        status: [],
        priority: [],
        assigneeId: undefined,
        search: undefined,
        tags: []
      }
    });
  },

  setLoading: (isLoading: boolean): void => {
    set({ isLoading });
  },

  setError: (error: string | null): void => {
    set({ error });
  },

  getFilteredTasks: (): Task[] => {
    const state = get();
    const tasks = Array.from(state.tasks.values());
    const { filters } = state;

    return tasks.filter((task) => {
      // Filter by status
      if (filters.status && filters.status.length > 0) {
        if (!filters.status.includes(task.status)) return false;
      }

      // Filter by priority
      if (filters.priority && filters.priority.length > 0) {
        if (!filters.priority.includes(task.priority)) return false;
      }

      // Filter by assignee
      if (filters.assigneeId) {
        if (task.assigneeId !== filters.assigneeId) return false;
      }

      // Filter by search
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        const titleMatch = task.title.toLowerCase().includes(searchLower);
        const descriptionMatch = task.description?.toLowerCase().includes(searchLower);
        if (!titleMatch && !descriptionMatch) return false;
      }

      // Filter by tags
      if (filters.tags && filters.tags.length > 0) {
        const hasTag = filters.tags.some((tag) => task.tags.includes(tag));
        if (!hasTag) return false;
      }

      return true;
    });
  },

  getTaskById: (id: string): Task | undefined => {
    return get().tasks.get(id);
  }
}));