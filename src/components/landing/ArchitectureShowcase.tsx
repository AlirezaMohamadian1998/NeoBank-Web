import { motion } from 'framer-motion';
import {
  ArrowRight,
  Database,
  Globe,
  Layers,
  Lock,
  Radio,
  Scale,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { SpotlightCard } from '@/components/landing/SpotlightBento';

export function ArchitectureShowcase() {
  return (
    <section
      id="architecture"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-10"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="max-w-2xl space-y-2"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
          Under the Hood
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
          One transactional monolith, engineered for parallel money movement.
        </h2>
        <p className="text-sm leading-relaxed text-[#94A3B8] sm:text-base">
          Every balance change commits inside a single PostgreSQL transaction
          with double-entry ledger invariants, while Redis coordinates shared
          ephemeral state and an outbox relays versioned domain events to Kafka.
        </p>
      </motion.div>

      {/* Visual System Topology Diagram Card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
        className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            System Topology
          </span>
          <span className="text-xs text-[#94A3B8] tabular-nums">
            Load-tested at ~700 parallel deposits/sec on one laptop (p95 &lt; 95 ms, 0 failures)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          {/* Client layer */}
          <div className="lg:col-span-3 space-y-3">
            <div className="rounded-xl border border-white/10 bg-[#161F31] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <Layers className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                React 19 SPA
              </div>
              <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                Customer Portal &amp; Admin Console · HttpOnly cookie sessions +
                double-submit CSRF
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0C1220] p-3.5 space-y-1">
              <div className="text-xs font-medium text-[#CBD5E1]">
                API Clients
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                15-min Bearer JWT chain · OpenAPI 3 contract
              </p>
            </div>
          </div>

          {/* Connector */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center text-[#94A3B8]">
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </div>

          {/* Monolith core */}
          <div className="lg:col-span-3">
            <div className="rounded-xl border border-[#10B981]/30 bg-gradient-to-b from-[#161F31] to-[#111827] p-5 space-y-2.5 shadow-lg">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <Server className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                Spring Boot 4 Monolith
              </div>
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                Java 21 · Feature-packaged domain modules ·{' '}
                <code className="font-mono text-[#CBD5E1]">
                  LedgerPostingService
                </code>{' '}
                · ShedLock jobs · Actuator
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-[#CBD5E1]">
                <span className="rounded bg-white/[0.06] px-2 py-0.5">
                  @Version + @Retryable
                </span>
                <span className="rounded bg-white/[0.06] px-2 py-0.5">
                  Pessimistic locks
                </span>
                <span className="rounded bg-white/[0.06] px-2 py-0.5">
                  Idempotency-Key
                </span>
              </div>
            </div>
          </div>

          {/* Connector */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center text-[#94A3B8]">
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </div>

          {/* Infrastructure dependencies */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <Database
                  className="h-3.5 w-3.5 text-[#10B981]"
                  aria-hidden="true"
                />
                PostgreSQL + Flyway
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Accounts, balanced ledger postings, loans, applications, audit
                events, and atomic <code className="font-mono">outbox_events</code>
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <Lock
                  className="h-3.5 w-3.5 text-[#FBBF24]"
                  aria-hidden="true"
                />
                Redis (Shared Ephemeral State)
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Spring Sessions, rate limits, failed-login lockouts, FX rate
                locks, payoff quotes, and ShedLock job locks
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                <Radio
                  className="h-3.5 w-3.5 text-[#38BDF8]"
                  aria-hidden="true"
                />
                Apache Kafka (Outbox → Consumers + DLT)
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Email consumer, In-App Inbox, Append-Only Internal Account
                Projections, 3-retry backoff &amp; dead-letter retry
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0C1220] p-3 flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-[#CBD5E1]">
                <Globe className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                FX Provider
              </span>
              <span className="text-[#94A3B8]">
                Caffeine cache + Resilience4j circuit breaker
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Four Architecture Spotlight Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SpotlightCard delay={0}>
          <div className="space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#10B981] ring-1 ring-white/[0.08]">
              <Scale className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              Double-Entry Ledger &amp; FX Clearing
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Every balance change routes through{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">
                LedgerPostingService
              </code>
              ; a transaction completes only when debits equal credits in every
              currency. Cross-currency movements post four entries through
              per-currency FX clearing accounts, backed by Redis FX rate locks
              and a Resilience4j circuit breaker.
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard delay={0.06}>
          <div className="space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#38BDF8] ring-1 ring-white/[0.08]">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              Transactional Outbox, Kafka &amp; Reconciliation
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Domain events write to{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">
                outbox_events
              </code>{' '}
              in the same database transaction as the ledger change. Idempotent
              Kafka consumers power emails, the In-App Inbox, and append-only
              internal account projections — with dead-letter retry and a
              nightly full ledger reconciliation job.
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard delay={0.1}>
          <div className="space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#FBBF24] ring-1 ring-white/[0.08]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              Concurrency &amp; Money-Movement Safety
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Ledger accounts use{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">@Version</code>{' '}
              with automatic{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">
                @Retryable
              </code>{' '}
              conflict recovery, paired with pessimistic row locks on captures,
              refunds, account closings, and application decisions. Every
              money-moving request enforces a customer-scoped 32-char{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">
                Idempotency-Key
              </code>
              .
            </p>
          </div>
        </SpotlightCard>

        <SpotlightCard delay={0.14}>
          <div className="space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#F8FAFC]">
              Banking Domain &amp; Admin Underwriting
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Monthly credit card statements with grace-period interest and late
              fees, fixed-schedule loans with penalty interest and early payoff
              quotes, customer credit applications reviewed by Admins alongside
              Credit History &amp; 12-month Cash Flow, plus an Operations
              console for jobs, outbox lag, and dead letters.
            </p>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
