import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { authApi } from '@/api/auth';
import { isApiError } from '@/api/client';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const FULL_NAME_PATTERN = /^(?:[\p{L}\p{M}'’ -]|\.(?= |$))+$/u;

export function CompleteSignupPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [completedEmail, setCompletedEmail] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      authApi.completeSignup({
        token,
        fullName: fullName.trim(),
        password,
      }),
    onSuccess: (customer) => {
      setCompletedEmail(customer.email ?? 'your account');
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowPassword(false);
    setFullNameError(null);
    setLocalError(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setFullNameError('Full name is required.');
      return;
    }
    if (trimmedName.length > 120) {
      setFullNameError('Full name must be at most 120 characters.');
      return;
    }
    if (!FULL_NAME_PATTERN.test(trimmedName)) {
      setFullNameError(
        'Use letters, spaces, apostrophes, hyphens, or dots followed by a space (no numbers, URLs, or symbols).',
      );
      return;
    }

    if (password.length < 12) {
      setLocalError('Password must be at least 12 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    mutation.mutate();
  };

  if (!token) {
    return (
      <AuthLayout
        title="Signup link required"
        footer={
          <Link
            to="/signup"
            className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
          >
            Request a new signup link
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(251,113,133,0.14)] text-[#FB7185]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            This signup link is missing its verification token. Please open the full link
            from your email or request a new one.
          </p>
          <Button asChild className="w-full">
            <Link to="/signup">Go to sign up</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (completedEmail) {
    return (
      <AuthLayout title="Your account is ready">
        <div className="space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Welcome to NeoBank. Your profile for{' '}
            <span className="font-medium text-[#F8FAFC]">{completedEmail}</span> has been
            created. You can now sign in.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Sign in to NeoBank</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Complete your profile"
      subtitle="Add your full name and choose a strong password to finish creating your NeoBank account."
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
          <Label htmlFor="complete-fullname">Full name</Label>
          <Input
            id="complete-fullname"
            type="text"
            autoComplete="name"
            placeholder="Jane Doe"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fullNameError) setFullNameError(null);
            }}
            aria-invalid={Boolean(fullNameError || fieldErrors.fullName)}
            required
          />
          <FieldError message={fullNameError ?? fieldErrors.fullName} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="complete-password">Password</Label>
          <PasswordInput
            id="complete-password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            visible={showPassword}
            onVisibleChange={setShowPassword}
            aria-invalid={Boolean(fieldErrors.password || localError)}
            required
          />
          <p className="text-xs text-[#94A3B8]">Use at least 12 characters.</p>
          <FieldError message={fieldErrors.password} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="complete-confirm-password">Confirm password</Label>
          <PasswordInput
            id="complete-confirm-password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            visible={showPassword}
            showToggle={false}
            aria-invalid={Boolean(localError)}
            required
          />
          <FieldError message={localError ?? undefined} />
        </div>

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating account...' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
