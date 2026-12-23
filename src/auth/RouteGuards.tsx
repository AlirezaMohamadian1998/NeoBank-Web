import { useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import {
  adminUrl,
  customerUrl,
  hasSeparateAdminOrigin,
  isAdminOrigin,
  isExternalUrl,
} from '@/lib/origins';

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090D16] p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <NeoBankLogo className="justify-center" />
        <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#111827] p-6 shadow-xs">
          <Skeleton className="h-4 w-3/4 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
        </div>
      </div>
    </div>
  );
}

function ExternalRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);

  return <AuthLoadingScreen />;
}

/**
 * Root `/` handler:
 * - On the isolated Admin origin: redirects to `/admin/applications` (signed in)
 *   or `/admin/login` (signed out).
 * - Otherwise renders the public landing page.
 */
export function RootOriginRoute({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading } = useAuth();

  if (!isAdminOrigin) {
    return <>{children}</>;
  }

  if (isLoading) return <AuthLoadingScreen />;

  return (
    <Navigate to={isAdmin ? '/admin/applications' : '/admin/login'} replace />
  );
}

/**
 * Guards customer-only routes when loaded on the isolated Admin origin,
 * redirecting to `customerUrl(pathname + search)` (or `/admin/login` if
 * `VITE_CUSTOMER_ORIGIN` is not configured).
 */
export function CustomerOriginGuard() {
  const location = useLocation();

  if (isAdminOrigin) {
    const target = customerUrl(`${location.pathname}${location.search}`);
    if (isExternalUrl(target)) {
      return <ExternalRedirect to={target} />;
    }
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}

/**
 * Guards `/admin/*` routes when loaded on the Customer origin with a separate
 * `VITE_ADMIN_ORIGIN` configured, redirecting via `window.location.replace`.
 */
export function AdminOriginGuard() {
  const location = useLocation();

  if (hasSeparateAdminOrigin) {
    const target = adminUrl(`${location.pathname}${location.search}`);
    if (isExternalUrl(target)) {
      return <ExternalRedirect to={target} />;
    }
  }

  return <Outlet />;
}

export function ProtectedRoute() {
  const { isCustomer, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingScreen />;

  if (isAdmin) {
    return <Navigate to="/admin/applications" replace />;
  }

  if (!isCustomer) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isCustomer, isAdmin, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (isCustomer) {
    return <Navigate to="/dashboard" replace />;
  }

  if (isAdmin) {
    return <Navigate to="/admin/applications" replace />;
  }

  return <Outlet />;
}

export function AdminProtectedRoute() {
  const { isCustomer, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingScreen />;

  if (isCustomer) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function AdminPublicOnlyRoute() {
  const { isCustomer, isAdmin, isLoading } = useAuth();

  if (isLoading) return <AuthLoadingScreen />;

  if (isAdmin) {
    return <Navigate to="/admin/applications" replace />;
  }

  if (isCustomer) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
