import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

interface MetricDef {
  target: number;
  suffix?: string;
  label: string;
  sublabel: string;
  accent?: 'emerald' | 'default';
}

const METRICS: MetricDef[] = [
  {
    target: 106,
    label: 'OpenAPI endpoints',
    sublabel: 'Customer, Merchant, Admin & Actuator APIs',
  },
  {
    target: 15,
    label: 'Architecture ADRs',
    sublabel: 'Documented ledger, locking & outbox trade-offs',
  },
  {
    target: 11,
    label: 'Scheduled jobs',
    sublabel: 'ShedLock-coordinated with startup catch-up',
  },
  {
    target: 4,
    label: 'Native currencies',
    sublabel: 'USD, EUR, GBP & TRY with live FX locks',
  },
  {
    target: 0,
    label: 'Unbalanced postings',
    sublabel: 'Strict double-entry invariants + nightly check',
    accent: 'emerald',
  },
];

const CAPABILITIES = [
  'Double-Entry Ledger',
  'Transactional Outbox + Kafka',
  'Dead-Letter Retry',
  'Append-Only Internal Accounts',
  'Nightly Reconciliation',
  'Optimistic + Pessimistic Locks',
  'Idempotency Keys',
  'Redis Sessions + Bearer JWT',
  'Two-Step Card Holds',
  'Credit Grace-Period Engine',
  'Admin Underwriting & Cash Flow',
  'Immutable Audit Log',
  'In-App Inbox',
];

function CountUpMetric({ metric }: { metric: MetricDef }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReducedMotion = useReducedMotion();
  const [value, setValue] = useState(prefersReducedMotion ? metric.target : 0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion || metric.target === 0) {
      setValue(metric.target);
      return;
    }
    const controls = animate(0, metric.target, {
      duration: 1.0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, metric.target, prefersReducedMotion]);

  return (
    <div ref={ref} className="space-y-1">
      <p
        className={`text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums ${
          metric.accent === 'emerald' ? 'text-[#10B981]' : 'text-[#F8FAFC]'
        }`}
      >
        {value.toLocaleString('en-US')}
        {metric.suffix ?? ''}
      </p>
      <p className="text-sm font-medium text-[#F8FAFC]">{metric.label}</p>
      <p className="text-xs text-[#94A3B8]">{metric.sublabel}</p>
    </div>
  );
}

export function EngineeringProof() {
  return (
    <section className="border-y border-white/[0.08] bg-[#0C1220]/75">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-10">
        {/* Verified engineering metrics */}
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {METRICS.map((metric) => (
            <CountUpMetric key={metric.label} metric={metric} />
          ))}
        </div>

        {/* Sleek infinite capability marquee with edge gradient fade */}
        <div
          className="relative overflow-hidden border-t border-white/[0.06] pt-8"
          aria-label="Core platform engineering capabilities"
        >
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#0C1220] to-transparent"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#0C1220] to-transparent"
            aria-hidden="true"
          />

          <div className="animate-neobank-marquee gap-3">
            {[...CAPABILITIES, ...CAPABILITIES].map((cap, idx) => (
              <span
                key={`${cap}-${idx}`}
                className="mx-1.5 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/[0.08] bg-[#111827] px-4 py-1.5 text-xs font-medium text-[#CBD5E1]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]/80" />
                {cap}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
