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
          Core Banking Platform
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
          Everything a modern bank needs, engineered cleanly.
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
              Open dedicated accounts in USD, EUR, GBP, and TRY. Available and Ledger
              balances stay transparent whenever card holds exist, while Savings
              accounts accrue daily interest across published tiered rate schedules.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#161F31]/90 p-3 text-xs tabular-nums">
            <div>
              <p className="text-[#94A3B8]">Tier 1 ($250+)</p>
              <p className="mt-0.5 font-semibold text-[#10B981]">2.25% APR</p>
            </div>
            <div>
              <p className="text-[#94A3B8]">Tier 2 ($10k+)</p>
              <p className="mt-0.5 font-semibold text-[#10B981]">3.50% APR</p>
            </div>
            <div>
              <p className="text-[#94A3B8]">Tier 3 ($50k+)</p>
              <p className="mt-0.5 font-semibold text-[#10B981]">4.25% APR</p>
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
              Virtual Debit &amp; Credit Cards
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Issue cards on demand, activate with one click, distinguish reversible
              Freeze from permanent Block, enforce per-transaction and daily UTC
              spending caps, and drill into monthly credit statements.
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
              Monthly Statements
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
              Fixed-Schedule Loans &amp; Early Payoff
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Apply directly into a Current account, inspect every scheduled
              installment&apos;s principal and interest split, make scoped manual
              repayments, or settle early with a live payoff quote.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#161F31]/90 px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-[#94A3B8]">Early payoff quote</span>
            <span className="font-semibold text-[#F8FAFC]">
              Zero future interest charged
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
              Real-Time FX Rate Locks
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Cross-currency deposits, withdrawals, transfers, credit card repayments,
              and account closing payouts automatically lock a live FX quote with an
              expiresAt-driven countdown so you always see the exact conversion before
              confirming.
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
