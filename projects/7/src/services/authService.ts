/**
 * Authentication Service
 * @description Service layer for authentication operations
 * @security Implements secure token handling and CSRF protection
 */

import { api } from './api';
import type { AuthResponse, LoginCredentials, RegisterPayload } from '../types/user';

// Token storage keys
const ACCESS_TOKEN_KEY = 'task_planner_access_token';
const REFRESH_TOKEN_KEY = 'task_planner_refresh_token';

export const authService = {
  // Login user
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', credentials);

    // Store tokens securely
    sessionStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);

    return response;
  },

  // Register user
  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', payload);

    // Store tokens securely
    sessionStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);

    return response;
  },

  // Refresh token
  refreshToken: async (refreshToken: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/refresh', {
      refreshToken
    });

    // Update stored tokens
    sessionStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);

    return response;
  },

  // Logout user
  logout: (): void => {
    // Clear stored tokens
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);

    // Clear any other auth-related storage
    localStorage.removeItem('auth-storage');
  },

  // Get stored access token
  getAccessToken: (): string | null => {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  },

  // Get stored refresh token
  getRefreshToken: (): string | null => {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY);
  }
};