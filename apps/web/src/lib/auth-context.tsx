'use client';

import type { AuthTokens, AuthUserSummary, RoleCode } from '@mathverse/shared-types';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient } from './api-client';
import { clearTokens, getRefreshToken, storeTokens } from './token-storage';

interface RegisterInput {
  email: string;
  password: string;
  fullName?: string;
  roleCode: Extract<RoleCode, 'student' | 'teacher'>;
}

interface AuthContextValue {
  user: AuthUserSummary | null;
  isLoading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<AuthUserSummary>;
  register: (input: RegisterInput) => Promise<AuthUserSummary>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Rehydrate the session on load using the persisted refresh token.
  useEffect(() => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      setIsLoading(false);
      return;
    }
    apiClient
      .post<AuthTokens>('/auth/refresh', { refreshToken })
      .then((tokens) => {
        storeTokens(tokens);
        setUser(tokens.user);
      })
      .catch(() => clearTokens())
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string, remember = true) => {
    const tokens = await apiClient.post<AuthTokens>('/auth/login', { email, password });
    storeTokens(tokens, remember);
    setUser(tokens.user);
    return tokens.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const tokens = await apiClient.post<AuthTokens>('/auth/register', input);
    storeTokens(tokens);
    setUser(tokens.user);
    return tokens.user;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      await apiClient.post('/auth/logout', { refreshToken }).catch(() => undefined);
    }
    clearTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
