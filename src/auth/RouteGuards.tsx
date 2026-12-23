import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { NeoBankLogo } from '@/components/NeoBankLogo';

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
