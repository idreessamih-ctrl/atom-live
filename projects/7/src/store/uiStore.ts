/**
 * UI State Store
 * @description Global UI state management for modals, toasts, and sidebars
 * @performance Optimized with selective subscriptions
 */

import { create } from 'zustand';

// Toast notification type
export interface Toast {
  readonly id: string;
  readonly message: string;
  readonly type: 'success' | 'error' | 'warning' | 'info';
  readonly duration?: number;
}

// Modal configuration
export interface ModalConfig {
  readonly isOpen: boolean;
  readonly type: 'createTask' | 'editTask' | 'createProject' | 'editProject' | 'confirmDelete' | null;
  readonly data?: Record<string, unknown>;
}

interface UIState {
  readonly toasts: Toast[];
  readonly modal: ModalConfig;
  readonly sidebarOpen: boolean;
  readonly isMobile: boolean;
}

interface UIActions {
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  openModal: (type: ModalConfig['type'], data?: Record<string, unknown>) => void;
  closeModal: () => void;
  toggleSidebar: () => void;
  setMobile: (isMobile: boolean) => void;
}

type UIStore = UIState & UIActions;

export const useUIStore = create<UIStore>()((set, get) => ({
  // Initial state
  toasts: [],
  modal: {
    isOpen: false,
    type: null
  },
  sidebarOpen: true,
  isMobile: false,

  // Actions
  addToast: (toast: Omit<Toast, 'id'>): void => {
    const id = crypto.randomUUID();
    const newToast: Toast = { ...toast, id };

    set((state) => ({
      toasts: [...state.toasts, newToast]
    }));

    // Auto-remove toast after duration
    const duration = toast.duration ?? 5000;
    setTimeout(() => {
      get().removeToast(id);
    }, duration);
  },

  removeToast: (id: string): void => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }));
  },

  openModal: (type: ModalConfig['type'], data?: Record<string, unknown>): void => {
    set({
      modal: {
        isOpen: true,
        type,
        data
      }
    });
  },

  closeModal: (): void => {
    set({
      modal: {
        isOpen: false,
        type: null,
        data: undefined
      }
    });
  },

  toggleSidebar: (): void => {
    set((state) => ({
      sidebarOpen: !state.sidebarOpen
    }));
  },

  setMobile: (isMobile: boolean): void => {
    set({ isMobile });
  }
}));