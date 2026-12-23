import React from 'react';
import { Link } from 'react-router-dom';
import { NeoBankLogo } from '@/components/NeoBankLogo';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090D16] px-4 py-10">
      <div className="w-full max-w-[420px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link
            to="/"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
          >
            <NeoBankLogo />
          </Link>
        </div>

        <p className="rounded-lg border border-[#FBBF24]/25 bg-[rgba(251,191,36,0.10)] px-4 py-3 text-center text-sm leading-relaxed text-[#FBBF24]">
          <strong className="font-semibold">Demo project, not a real bank.</strong>{' '}
          Don't use a password you use anywhere else.
        </p>

        <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8 shadow-xl">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-[#94A3B8] leading-relaxed">{subtitle}</p>
            )}
          </div>
          {children}
        </div>

        {footer && (
          <div className="text-center text-sm text-[#94A3B8]">{footer}</div>
        )}
      </div>
    </div>
  );
}
