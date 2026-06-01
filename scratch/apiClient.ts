import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const baseURL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000';

const instance = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically inject JWT Bearer token into all outgoing requests
instance.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to unwrap the Axios response and return the data payload directly at runtime
instance.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    if (error.response && error.response.data) {
      return error.response.data;
    }
    return Promise.reject(error);
  }
);

// Export with structured API wrapper signatures to perfectly match front-end CRUD hook expectations
export const apiClient = instance as {
  get: <T = any>(url: string, config?: any) => Promise<{ success: boolean; data: T; error?: string }>;
  post: <T = any>(url: string, data?: any, config?: any) => Promise<{ success: boolean; data: T; error?: string }>;
  put: <T = any>(url: string, data?: any, config?: any) => Promise<{ success: boolean; data: T; error?: string }>;
  delete: <T = any>(url: string, config?: any) => Promise<{ success: boolean; data: T; error?: string }>;
  patch: <T = any>(url: string, data?: any, config?: any) => Promise<{ success: boolean; data: T; error?: string }>;
};
