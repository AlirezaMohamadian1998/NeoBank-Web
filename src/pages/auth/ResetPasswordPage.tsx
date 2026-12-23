import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { authApi } from '@/api/auth';
import { isApiError } from '@/api/client';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);

  const mutation = useMutation({
    mutationFn: () => authApi.resetPassword({ token, newPassword }),
    onSuccess: () => {
      setIsDone(true);
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowNewPassword(false);
    setLocalError(null);
    if (newPassword.length < 12) {
      setLocalError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    mutation.mutate();
  };

  if (!token) {
    return (
      <AuthLayout
        title="Reset link required"
        footer={
          <Link
            to="/forgot-password"
            className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
          >
            Request a new reset link
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(251,113,133,0.14)] text-[#FB7185]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            This password reset link is missing its token. Please open the full link from
            your email or request a new one.
          </p>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Request reset link</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (isDone) {
    return (
      <AuthLayout title="Password updated">
        <div className="space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Your password has been reset and existing sessions were signed out. You can
            now sign in with your new password.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter a new password of at least 12 characters for your NeoBank account."
      footer={
        <Link
          to="/login"
          className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <RetryCountdownAlert error={mutation.error} />
        <FieldError message={fieldErrors.token} />

        <div className="space-y-1.5">
          <Label htmlFor="reset-password">New password</Label>
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            visible={showNewPassword}
            onVisibleChange={setShowNewPassword}
            aria-invalid={Boolean(fieldErrors.newPassword || localError)}
            required
          />
          <p className="text-xs text-[#94A3B8]">Use at least 12 characters.</p>
          <FieldError message={fieldErrors.newPassword} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reset-confirm-password">Confirm new password</Label>
          <PasswordInput
            id="reset-confirm-password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            visible={showNewPassword}
            showToggle={false}
            aria-invalid={Boolean(localError)}
            required
          />
          <FieldError message={localError ?? undefined} />
        </div>

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Updating password...' : 'Update password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
