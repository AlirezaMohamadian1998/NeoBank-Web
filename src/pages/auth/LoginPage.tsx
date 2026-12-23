import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isCustomer, isAdmin, isLoading, refreshCustomer } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const mutation = useMutation({
    mutationFn: () => authApi.login({ email: email.trim(), password }),
    onSuccess: async () => {
      await refreshCustomer();
      navigate(from, { replace: true });
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowPassword(false);
    mutation.mutate();
  };

  if (!isLoading && isCustomer) {
    return <Navigate to={from} replace />;
  }
  if (!isLoading && isAdmin) {
    return <Navigate to="/admin/applications" replace />;
  }

  return (
    <AuthLayout
      title="Sign in to NeoBank"
      subtitle="Enter your email and password to access your accounts."
      footer={
        <>
          New to NeoBank?{' '}
          <Link
            to="/signup"
            className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <RetryCountdownAlert error={mutation.error} />

        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email address</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="jane@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            required
          />
          <FieldError message={fieldErrors.email} />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            visible={showPassword}
            onVisibleChange={setShowPassword}
            aria-invalid={Boolean(fieldErrors.password)}
            required
          />
          <FieldError message={fieldErrors.password} />
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
