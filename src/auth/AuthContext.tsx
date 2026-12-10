import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi, type CustomerResponse } from '@/api/auth';
import { isApiError, onUnauthorized } from '@/api/client';
import { SessionTimeoutWarning } from '@/components/SessionTimeoutWarning';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

interface AuthContextValue {
  customer: CustomerResponse | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshCustomer: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      try {
        return await authApi.getMe();
      } catch (err) {
        if (isApiError(err) && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    return onUnauthorized(() => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      navigate('/login', { replace: true });
    });
  }, [queryClient, navigate]);

  const refreshCustomer = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me);
    } catch (err) {
      if (isApiError(err) && err.status === 401) {
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
        return;
      }
      throw err;
    }
  }, [queryClient]);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear client state even if session already expired
    } finally {
      queryClient.clear();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      navigate('/login', { replace: true });
    }
  }, [queryClient, navigate]);

  const customer = data ?? null;
  const isAuthenticated = customer !== null;

  return (
    <AuthContext.Provider
      value={{
        customer,
        isLoading,
        isAuthenticated,
        refreshCustomer,
        signOut,
      }}
    >
      {children}
      {isAuthenticated && <SessionTimeoutWarning onSignOut={signOut} />}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
