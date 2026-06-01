/**
 * Authentication Hook
 * @description Custom hook for authentication operations with error handling
 */

import { useCallback, useEffect, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import type { LoginCredentials, RegisterPayload } from '../types/user';

interface UseAuthReturn {
  readonly user: ReturnType<typeof useAuthStore>['user'];
  readonly isAuthenticated: ReturnType<typeof useAuthStore>['isAuthenticated'];
  readonly isLoading: ReturnType<typeof useAuthStore>['isLoading'];
  readonly error: ReturnType<typeof useAuthStore>['error'];
  readonly login: (credentials: LoginCredentials) => Promise<void>;
  readonly register: (payload: RegisterPayload) => Promise<void>;
  readonly logout: () => void;
  readonly clearError: () => void;
}

export function useAuth(): UseAuthReturn {
  const {
    user,
    isAuthenticated,
    isLoading,
    error,
    login: storeLogin,
    register: storeRegister,
    logout: storeLogout,
    clearError: storeClearError,
    refreshToken
  } = useAuthStore();

  const refreshIntervalRef = useRef<number | null>(null);

  // Auto-refresh token every 15 minutes
  useEffect(() => {
    if (isAuthenticated) {
      refreshIntervalRef.current = window.setInterval(() => {
        void refreshToken();
      }, 15 * 60 * 1000);
    }

    return () => {
      if (refreshIntervalRef.current !== null) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [isAuthenticated, refreshToken]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<void> => {
      try {
        await storeLogin(credentials);
      } catch (error) {
        // Error is already handled in the store
        throw error;
      }
    },
    [storeLogin]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<void> => {
      try {
        await storeRegister(payload);
      } catch (error) {
        throw error;
      }
    },
    [storeRegister]
  );

  const logout = useCallback((): void => {
    storeLogout();
  }, [storeLogout]);

  const clearError = useCallback((): void => {
    storeClearError();
  }, [storeClearError]);

  return {
    user,
    isAuthenticated,
    isLoading,
    error,
    login,
    register,
    logout,
    clearError
  };
}