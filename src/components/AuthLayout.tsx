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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-[420px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link
            to="/login"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <NeoBankLogo />
          </Link>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-xs">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-[#475569] leading-relaxed">{subtitle}</p>
            )}
          </div>
          {children}
        </div>

        {footer && (
          <div className="text-center text-sm text-[#475569]">{footer}</div>
        )}
      </div>
    </div>
  );
}
