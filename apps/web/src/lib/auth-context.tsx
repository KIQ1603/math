'use client';

import type { AuthTokens, AuthUserSummary, RoleCode } from '@mathverse/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, refreshSession } from './api-client';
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
  loginWithGoogle: (
    idToken: string,
    roleCode?: Extract<RoleCode, 'student' | 'teacher'>,
  ) => Promise<AuthUserSummary>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<Pick<AuthUserSummary, 'fullName' | 'avatarUrl'>>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  // Rehydrate the session on load using the persisted refresh token.
  useEffect(() => {
    if (!getRefreshToken()) {
      setIsLoading(false);
      return;
    }
    // Shares the API client's single-flight refresh: two parallel refreshes
    // would revoke each other's token and sign the user out.
    refreshSession()
      .then((tokens) => {
        if (tokens) setUser(tokens.user);
        else clearTokens();
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(
    async (email: string, password: string, remember = true) => {
      const tokens = await apiClient.post<AuthTokens>('/auth/login', { email, password });
      storeTokens(tokens, remember);
      // Wipe anything cached from a previous session in this same tab (e.g.
      // someone logged out and straight back in as a different account) —
      // otherwise stale query data momentarily (or up to staleTime) leaks
      // across accounts before each query gets around to refetching.
      queryClient.clear();
      setUser(tokens.user);
      return tokens.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const tokens = await apiClient.post<AuthTokens>('/auth/register', input);
      storeTokens(tokens, true);
      queryClient.clear();
      setUser(tokens.user);
      return tokens.user;
    },
    [queryClient],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string, roleCode?: Extract<RoleCode, 'student' | 'teacher'>) => {
      const tokens = await apiClient.post<AuthTokens>('/auth/google', { idToken, roleCode });
      storeTokens(tokens, true);
      queryClient.clear();
      setUser(tokens.user);
      return tokens.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      await apiClient.post('/auth/logout', { refreshToken }).catch(() => undefined);
    }
    clearTokens();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  // Lets the profile page reflect a saved fullName/avatarUrl in the header
  // immediately, without waiting for a token refresh to re-derive the summary.
  const updateUser = useCallback((patch: Partial<Pick<AuthUserSummary, 'fullName' | 'avatarUrl'>>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, loginWithGoogle, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
