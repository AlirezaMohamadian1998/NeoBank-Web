import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { authApi } from '@/api/auth';
import { isApiError } from '@/api/client';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export function SignupPage() {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => authApi.startSignup({ email: email.trim() }),
    onSuccess: () => {
      setSubmittedEmail(email.trim());
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  if (submittedEmail) {
    return (
      <AuthLayout
        title="Check your email"
        footer={
          <Link
            to="/login"
            className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            If <span className="font-medium text-[#F8FAFC]">{submittedEmail}</span> is
            eligible to register, we&apos;ve sent a signup link to finish creating your
            NeoBank profile.
          </p>
          <p className="text-xs text-[#94A3B8]">
            Didn&apos;t receive the email? Check your spam folder or try another address.
          </p>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setSubmittedEmail(null);
              mutation.reset();
            }}
          >
            Use a different email
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Open your NeoBank account"
      subtitle="Enter your email address and we'll send you a secure link to finish setting up your account."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <RetryCountdownAlert error={mutation.error} />

        <div className="space-y-1.5">
          <Label htmlFor="signup-email">Email address</Label>
          <Input
            id="signup-email"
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

        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Sending signup link...' : 'Continue'}
        </Button>
      </form>
    </AuthLayout>
  );
}
