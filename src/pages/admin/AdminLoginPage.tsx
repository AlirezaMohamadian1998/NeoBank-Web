import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { adminApi } from '@/api/admin';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AuthLayout } from '@/components/AuthLayout';
import { customerUrl, isExternalUrl } from '@/lib/origins';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, isCustomer, isLoading, signInAsAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const fromPath = (location.state as { from?: { pathname?: string } } | null)
    ?.from?.pathname;
  const target =
    fromPath && fromPath.startsWith('/admin') && fromPath !== '/admin/login'
      ? fromPath
      : '/admin/applications';

  const mutation = useMutation({
    mutationFn: () => adminApi.login({ email: email.trim(), password }),
    onSuccess: async () => {
      await signInAsAdmin(email.trim());
      navigate(target, { replace: true });
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  if (!isLoading && isAdmin) {
    return <Navigate to={target} replace />;
  }
  if (!isLoading && isCustomer) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowPassword(false);
    mutation.mutate();
  };

  const customerLoginHref = customerUrl('/login');
  const customerHomeHref = customerUrl('/');

  return (
    <AuthLayout
      title="Admin Console Sign In"
      subtitle="Sign in with an administrator account to review applications, inspect ledgers, and monitor operations."
      footer={
        <div className="flex items-center justify-center gap-4">
          {isExternalUrl(customerLoginHref) ? (
            <a
              href={customerLoginHref}
              className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
            >
              Customer sign in
            </a>
          ) : (
            <Link
              to={customerLoginHref}
              className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
            >
              Customer sign in
            </Link>
          )}
          <span className="text-white/20">·</span>
          {isExternalUrl(customerHomeHref) ? (
            <a
              href={customerHomeHref}
              className="text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
            >
              Home
            </a>
          ) : (
            <Link
              to={customerHomeHref}
              className="text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
            >
              Home
            </Link>
          )}
        </div>
      }
    >
      <div className="mb-4 flex items-center gap-2">
        <Badge variant="sky">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Admin access
        </Badge>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <RetryCountdownAlert error={mutation.error} />

        <div className="space-y-1.5">
          <Label htmlFor="admin-login-email">Admin email</Label>
          <Input
            id="admin-login-email"
            type="email"
            autoComplete="email"
            placeholder="admin@neobank.local"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            required
          />
          <FieldError message={fieldErrors.email} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-login-password">Password</Label>
          <PasswordInput
            id="admin-login-password"
            autoComplete="current-password"
            placeholder="Enter administrator password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            visible={showPassword}
            onVisibleChange={setShowPassword}
            aria-invalid={Boolean(fieldErrors.password)}
            required
          />
          <FieldError message={fieldErrors.password} />
        </div>

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Signing in...' : 'Sign in to Admin Console'}
        </Button>
      </form>
    </AuthLayout>
  );
}
