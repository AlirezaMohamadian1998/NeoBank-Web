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

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => authApi.requestPasswordReset({ email: email.trim() }),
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
            If an account exists for{' '}
            <span className="font-medium text-[#F8FAFC]">{submittedEmail}</span>,
            we&apos;ve sent instructions to reset your password.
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
            Try another email
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email address associated with your account and we'll send you a reset link."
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

        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Email address</Label>
          <Input
            id="forgot-email"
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
          {mutation.isPending ? 'Sending reset link...' : 'Send reset link'}
        </Button>
      </form>
    </AuthLayout>
  );
}
