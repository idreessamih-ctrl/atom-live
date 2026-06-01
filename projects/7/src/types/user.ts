/**
 * User Domain Types
 * @description Strictly typed user entities matching the backend schema
 */

// User entity
export interface User {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly createdAt: string;
}

// Authentication response
export interface AuthResponse {
  readonly user: User;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresIn: number;
}

// Login credentials
export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

// Registration payload
export interface RegisterPayload {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
}

// Auth state
export interface AuthState {
  readonly user: User | null;
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  readonly error: string | null;
}