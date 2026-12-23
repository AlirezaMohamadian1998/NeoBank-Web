import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi, type CustomerResponse } from '@/api/auth';
import { adminApi } from '@/api/admin';
import { isApiError, onUnauthorized } from '@/api/client';
import { SessionTimeoutWarning } from '@/components/SessionTimeoutWarning';
import { hasSeparateAdminOrigin, isAdminOrigin } from '@/lib/origins';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

const ADMIN_EMAIL_STORAGE_KEY = 'neobank_admin_email';

export type AuthRole = 'customer' | 'admin' | null;

interface AuthSessionState {
  role: AuthRole;
  customer: CustomerResponse | null;
  adminEmail: string | null;
}

const EMPTY_SESSION: AuthSessionState = {
  role: null,
  customer: null,
  adminEmail: null,
};

function readStoredAdminEmail(): string {
  try {
    return sessionStorage.getItem(ADMIN_EMAIL_STORAGE_KEY) || 'Admin';
  } catch {
    return 'Admin';
  }
}

function writeStoredAdminEmail(email: string | null) {
  try {
    if (email) {
      sessionStorage.setItem(ADMIN_EMAIL_STORAGE_KEY, email);
    } else {
      sessionStorage.removeItem(ADMIN_EMAIL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

interface AuthContextValue {
  role: AuthRole;
  customer: CustomerResponse | null;
  adminEmail: string | null;
  isLoading: boolean;
  isSessionError: boolean;
  isRetryingSession: boolean;
  sessionError: unknown;
  isAuthenticated: boolean;
  isCustomer: boolean;
  isAdmin: boolean;
  retrySessionCheck: () => Promise<void>;
  refreshCustomer: () => Promise<void>;
  signInAsAdmin: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const {
    data,
    isLoading,
    isError,
    isFetching,
    error,
    refetch,
  } = useQuery<AuthSessionState>({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      if (isAdminOrigin) {
        try {
          await adminApi.getOutbox({ skipUnauthorizedHandler: true });
          return {
            role: 'admin',
            customer: null,
            adminEmail: readStoredAdminEmail(),
          };
        } catch (err) {
          if (isApiError(err) && (err.status === 401 || err.status === 403)) {
            writeStoredAdminEmail(null);
            return EMPTY_SESSION;
          }
          throw err;
        }
      }

      try {
        const me = await authApi.getMe();
        writeStoredAdminEmail(null);
        return {
          role: 'customer',
          customer: me,
          adminEmail: null,
        };
      } catch (err) {
        if (isApiError(err) && err.status === 401) {
          writeStoredAdminEmail(null);
          return EMPTY_SESSION;
        }
        // On a shared origin, Admin sessions receive 403 on /api/customers/me;
        // verify with /api/admin/outbox (not audit-logged).
        if (isApiError(err) && err.status === 403) {
          if (hasSeparateAdminOrigin) {
            writeStoredAdminEmail(null);
            return EMPTY_SESSION;
          }
          try {
            await adminApi.getOutbox({ skipUnauthorizedHandler: true });
            return {
              role: 'admin',
              customer: null,
              adminEmail: readStoredAdminEmail(),
            };
          } catch (outboxErr) {
            if (
              isApiError(outboxErr) &&
              (outboxErr.status === 401 || outboxErr.status === 403)
            ) {
              writeStoredAdminEmail(null);
              return EMPTY_SESSION;
            }
            throw outboxErr;
          }
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const retrySessionCheck = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const session = data ?? EMPTY_SESSION;

  useEffect(() => {
    return onUnauthorized(() => {
      const current = queryClient.getQueryData<AuthSessionState>(AUTH_ME_QUERY_KEY);
      const isAdminPath =
        isAdminOrigin ||
        (typeof window !== 'undefined' &&
          window.location.pathname.startsWith('/admin'));
      const redirectTarget =
        current?.role === 'admin' || isAdminPath ? '/admin/login' : '/login';

      writeStoredAdminEmail(null);
      queryClient.clear();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, EMPTY_SESSION);
      navigate(redirectTarget, { replace: true });
    });
  }, [queryClient, navigate]);

  const refreshCustomer = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      writeStoredAdminEmail(null);
      queryClient.setQueryData<AuthSessionState>(AUTH_ME_QUERY_KEY, {
        role: 'customer',
        customer: me,
        adminEmail: null,
      });
    } catch (err) {
      if (isApiError(err) && err.status === 401) {
        writeStoredAdminEmail(null);
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, EMPTY_SESSION);
        return;
      }
      throw err;
    }
  }, [queryClient]);

  const signInAsAdmin = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim() || 'Admin';
      writeStoredAdminEmail(cleanEmail);
      queryClient.clear();
      queryClient.setQueryData<AuthSessionState>(AUTH_ME_QUERY_KEY, {
        role: 'admin',
        customer: null,
        adminEmail: cleanEmail,
      });
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    const current = queryClient.getQueryData<AuthSessionState>(AUTH_ME_QUERY_KEY);
    const wasAdmin =
      isAdminOrigin ||
      current?.role === 'admin' ||
      (typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/admin'));
    try {
      await authApi.logout();
    } catch {
      // Clear client state even if session already expired
    } finally {
      writeStoredAdminEmail(null);
      queryClient.clear();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, EMPTY_SESSION);
      navigate(wasAdmin ? '/admin/login' : '/login', { replace: true });
    }
  }, [queryClient, navigate]);

  const isCustomer = session.role === 'customer' && session.customer !== null;
  const isAdmin = session.role === 'admin';
  const isAuthenticated = isCustomer || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        role: session.role,
        customer: session.customer,
        adminEmail: session.adminEmail,
        isLoading,
        isSessionError: isError && data === undefined,
        isRetryingSession: isFetching,
        sessionError: error,
        isAuthenticated,
        isCustomer,
        isAdmin,
        retrySessionCheck,
        refreshCustomer,
        signInAsAdmin,
        signOut,
      }}
    >
      {children}
      {isAuthenticated && session.role && (
        <SessionTimeoutWarning role={session.role} onSignOut={signOut} />
      )}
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
