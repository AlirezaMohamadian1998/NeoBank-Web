import React from 'react';
import { motion } from 'framer-motion';
import { CreditCard, Landmark, RefreshCw, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SpotlightCard({
  className,
  children,
  delay = 0,
}: {
  className?: string;
  children: React.ReactNode;
  delay?: number;
}) {
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        type: 'spring',
        stiffness: 220,
        damping: 26,
        delay,
      }}
      className={cn(
        'spotlight-card overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111827] p-6 transition-colors hover:bg-[#131C2E]',
        className,
      )}
    >
      <div className="relative z-10 flex h-full flex-col justify-between space-y-6">
        {children}
      </div>
    </motion.div>
  );
}

export function SpotlightBento() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="max-w-2xl space-y-2"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
          Banking Domain Coverage
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
          Full retail banking workflows, built end to end.
        </h2>
      </motion.div>

      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Bento 1 */}
        <SpotlightCard className="md:col-span-7" delay={0}>
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              Multi-Currency Current &amp; Savings Accounts
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Open dedicated accounts in USD, EUR, GBP, and TRY. Available and
              Ledger balances stay transparent whenever card holds exist, while
              Savings accounts accrue daily interest across versioned tiered
              rate schedules.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-xl border border-white/[0.08] bg-[#161F31]/90 p-3 text-xs tabular-nums">
            <div className="space-y-1">
              <p className="font-medium text-[#CBD5E1]">USD · EUR · GBP</p>
              <p className="text-[#94A3B8]">
                <span className="font-semibold text-[#10B981]">0.50%</span> base ·{' '}
                <span className="font-semibold text-[#10B981]">1.50%</span> from 10,000
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-medium text-[#CBD5E1]">TRY</p>
              <p className="text-[#94A3B8]">
                <span className="font-semibold text-[#10B981]">35%</span> ·{' '}
                <span className="font-semibold text-[#10B981]">40%</span> from 50,000 ·{' '}
                <span className="font-semibold text-[#10B981]">45%</span> from 250,000
              </p>
            </div>
          </div>
        </SpotlightCard>

        {/* Bento 2 */}
        <SpotlightCard className="md:col-span-5" delay={0.06}>
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              Debit Cards, Credit Accounts &amp; Merchant Console
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Issue debit cards instantly or apply for credit cards with Admin
              underwriting. Control Freeze vs. Block, spending caps, card
              replacements, monthly statements, and two-step authorization
              capture/release/refund flows.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-[rgba(56,189,248,0.14)] px-2.5 py-1 text-[#38BDF8] ring-1 ring-[#38BDF8]/25">
              Reversible Freeze
            </span>
            <span className="rounded-full bg-[rgba(251,191,36,0.14)] px-2.5 py-1 text-[#FBBF24] ring-1 ring-[#FBBF24]/25">
              2-Step Auth &amp; Capture
            </span>
            <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[#CBD5E1] ring-1 ring-white/10">
              Grace-Period Statements
            </span>
          </div>
        </SpotlightCard>

        {/* Bento 3 */}
        <SpotlightCard className="md:col-span-5" delay={0.1}>
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              Applications, Fixed-Schedule Loans &amp; Early Payoff
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Preview exact backend amortization before submitting a loan
              application, track pending credit requests, inspect installment
              schedules with late-day tracking, make scoped repayments, or
              settle early with a Redis payoff quote.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#161F31]/90 px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-[#94A3B8]">Underwriting workflow</span>
            <span className="font-semibold text-[#F8FAFC]">
              Credit History + 12m Cash Flow
            </span>
          </div>
        </SpotlightCard>

        {/* Bento 4 */}
        <SpotlightCard className="md:col-span-7" delay={0.14}>
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              Real-Time FX Rate Locks, Inbox &amp; Audit Trail
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Cross-currency transfers, repayments, and closing payouts lock
              live FX rates with an expiresAt countdown. Every event feeds an
              event-driven In-App Inbox with deep links and an immutable
              security Audit Log for customers and Admins.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#161F31]/90 px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-[#94A3B8]">Supported currencies</span>
            <span className="font-semibold text-[#F8FAFC]">
              USD · EUR · GBP · TRY
            </span>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
