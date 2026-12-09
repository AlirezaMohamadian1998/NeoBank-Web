import { useEffect, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from 'framer-motion';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Layers,
  RefreshCw,
  Snowflake,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { formatCurrency, type CurrencyCode } from '@/lib/format';
import { cn } from '@/lib/utils';

const CURRENCY_LIST: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'TRY'] as const;

const SAMPLE_FX_RATES: Record<CurrencyCode, Record<CurrencyCode, number>> = {
  USD: { USD: 1, EUR: 0.9215, GBP: 0.7893, TRY: 34.812 },
  EUR: { USD: 1.0852, EUR: 1, GBP: 0.8565, TRY: 37.778 },
  GBP: { USD: 1.2669, EUR: 1.1675, GBP: 1, TRY: 44.105 },
  TRY: { USD: 0.0287, EUR: 0.0265, GBP: 0.0227, TRY: 1 },
};

const DAILY_LIMIT_PRESETS = [500, 1000, 2500, 5000] as const;
const SPENT_TODAY = 340;

function AnimatedCurrencyNumber({
  value,
  currency,
  className,
}: {
  value: number;
  currency: CurrencyCode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }
    const controls = animate(displayValue, value, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(latest),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prefersReducedMotion]);

  return (
    <span className={cn('tabular-nums', className)}>
      {formatCurrency(displayValue, currency)}
    </span>
  );
}

interface InteractivePlaygroundProps {
  countdownLabel: string;
  onRefreshCountdown: () => void;
}

export function InteractivePlayground({
  countdownLabel,
  onRefreshCountdown,
}: InteractivePlaygroundProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'cards' | 'fx' | 'ledger'>('cards');

  // Tab 1: Live Card Controls
  const [cardKind, setCardKind] = useState<'debit' | 'credit'>('debit');
  const [cardFrozen, setCardFrozen] = useState(false);
  const [dailyLimit, setDailyLimit] = useState<number>(2500);
  const utilizationPct = Math.min(100, Math.round((SPENT_TODAY / dailyLimit) * 100));

  // Tab 2: Live FX Preview
  const [fxFrom, setFxFrom] = useState<CurrencyCode>('EUR');
  const [fxTo, setFxTo] = useState<CurrencyCode>('USD');
  const [fxAmount, setFxAmount] = useState('500');
  const fxNumeric = Number(fxAmount);
  const fxRate = SAMPLE_FX_RATES[fxFrom][fxTo];
  const fxConverted =
    Number.isFinite(fxNumeric) && fxNumeric > 0 ? fxNumeric * fxRate : 0;

  // Tab 3: Animated Double-Entry Ledger Flow
  const [ledgerRunKey, setLedgerRunKey] = useState(0);
  const [ledgerStage, setLedgerStage] = useState<number>(3);

  useEffect(() => {
    if (activeTab !== 'ledger') return;
    if (prefersReducedMotion) {
      setLedgerStage(3);
      return;
    }
    setLedgerStage(0);
    const t1 = window.setTimeout(() => setLedgerStage(1), 380);
    const t2 = window.setTimeout(() => setLedgerStage(2), 1050);
    const t3 = window.setTimeout(() => setLedgerStage(3), 1700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [activeTab, ledgerRunKey, prefersReducedMotion]);

  const tabs = [
    { id: 'cards' as const, label: 'Live Card Controls', icon: CreditCard },
    { id: 'fx' as const, label: 'Multi-Currency FX', icon: ArrowLeftRight },
    { id: 'ledger' as const, label: 'Double-Entry Ledger', icon: Layers },
  ];

  return (
    <section
      id="multi-currency"
      className="border-y border-white/[0.08] bg-[#0C1220]/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Try It Live · No Sign-In Required
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Experience NeoBank&apos;s interactive controls.
            </h2>
          </div>

          {/* Animated segmented tab bar */}
          <div
            role="tablist"
            aria-label="Interactive product demos"
            className="inline-flex flex-wrap rounded-xl border border-white/[0.08] bg-[#111827] p-1 self-start"
          >
            {tabs.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'relative inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]',
                    isActive
                      ? 'text-[#090D16]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="playground-active-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#F8FAFC]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Playground stage */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8 shadow-2xl">
          <AnimatePresence mode="wait">
            {/* ─── TAB 1: LIVE CARD CONTROLS ─────────────────────────────── */}
            {activeTab === 'cards' && (
              <motion.div
                key="cards"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-center"
              >
                <div className="space-y-5">
                  <div className="space-y-2">
                    <h3 className="text-xl font-semibold text-[#F8FAFC]">
                      Instant frost-glass Freeze &amp; live spending limits
                    </h3>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      Freezing a card blurs only the background card art while keeping
                      status badges and the Unfreeze switch at full contrast. Adjust the
                      daily UTC cap below to see real-time utilization update.
                    </p>
                  </div>

                  {/* Card type + Freeze controls */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#161F31] p-1">
                      {(['debit', 'credit'] as const).map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setCardKind(kind)}
                          className={cn(
                            'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                            cardKind === kind
                              ? 'bg-[#F8FAFC] text-[#090D16]'
                              : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                          )}
                        >
                          {kind} card
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#161F31] px-3 py-1.5 text-xs">
                      <Snowflake
                        className="h-3.5 w-3.5 text-[#38BDF8]"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#F8FAFC]">
                        {cardFrozen ? 'Frozen' : 'Freeze card'}
                      </span>
                      <Switch
                        aria-label="Toggle interactive card freeze"
                        checked={cardFrozen}
                        onCheckedChange={setCardFrozen}
                      />
                    </div>
                  </div>

                  {/* Daily spending limit selector */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#94A3B8]">
                        Daily spending limit (UTC)
                      </span>
                      <span className="font-semibold text-[#F8FAFC] tabular-nums">
                        {formatCurrency(dailyLimit, 'USD')}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {DAILY_LIMIT_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDailyLimit(preset)}
                          className={cn(
                            'cursor-pointer rounded-lg border py-2 text-xs font-medium tabular-nums transition-colors',
                            dailyLimit === preset
                              ? 'border-[#F8FAFC] bg-[#F8FAFC] text-[#090D16]'
                              : 'border-white/[0.08] bg-[#161F31] text-[#94A3B8] hover:text-[#F8FAFC]',
                          )}
                        >
                          ${preset.toLocaleString('en-US')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live virtual card + utilization bar */}
                <div className="space-y-4">
                  <div className="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
                    {/* Background art — ONLY this layer blurs on Freeze */}
                    <div
                      className={cn(
                        'absolute inset-0 transition-all duration-500',
                        cardKind === 'debit' ? 'card-art-debit' : 'card-art-credit',
                        cardFrozen && 'blur-md scale-105',
                      )}
                      aria-hidden="true"
                    />

                    {/* Animated frost glass overlay */}
                    <AnimatePresence>
                      {cardFrozen && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="absolute inset-0 bg-gradient-to-br from-sky-300/20 via-slate-950/35 to-sky-900/40 backdrop-blur-[2px]"
                          aria-hidden="true"
                        />
                      )}
                    </AnimatePresence>

                    <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-xs font-bold ring-1 ring-white/25">
                            N
                          </span>
                          <div>
                            <p className="text-sm font-semibold leading-none">
                              NeoBank
                            </p>
                            <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/75">
                              {cardKind}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <AnimatePresence>
                            {cardFrozen && (
                              <motion.span
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="inline-flex items-center gap-1 rounded-full bg-[rgba(56,189,248,0.22)] px-2.5 py-0.5 text-xs font-medium text-[#38BDF8] ring-1 ring-[#38BDF8]/40"
                              >
                                <Snowflake className="h-3 w-3" aria-hidden="true" />
                                Frozen
                              </motion.span>
                            )}
                          </AnimatePresence>
                          <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold ring-1 ring-white/20">
                            USD
                          </span>
                        </div>
                      </div>

                      <div className="flex items-end justify-between tabular-nums">
                        <span className="text-base sm:text-lg font-medium tracking-[0.16em]">
                          •••• •••• •••• {cardKind === 'debit' ? '4821' : '7731'}
                        </span>
                        <div className="text-right">
                          <p className="text-[10px] uppercase tracking-wider text-white/65">
                            Expires
                          </p>
                          <p className="text-xs font-semibold">12/30</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Live spring-animated utilization bar */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[#94A3B8]">Spent today (UTC)</span>
                      <span className="font-semibold text-[#F8FAFC]">
                        {formatCurrency(SPENT_TODAY, 'USD')} /{' '}
                        {formatCurrency(dailyLimit, 'USD')}{' '}
                        <span className="text-[#94A3B8]">({utilizationPct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className={cn(
                          'h-full rounded-full',
                          utilizationPct >= 65 ? 'bg-[#FBBF24]' : 'bg-[#F8FAFC]',
                        )}
                        initial={false}
                        animate={{ width: `${utilizationPct}%` }}
                        transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ─── TAB 2: LIVE MULTI-CURRENCY FX PREVIEW ────────────────── */}
            {activeTab === 'fx' && (
              <motion.div
                key="fx"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-center"
              >
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-[#F8FAFC]">
                    Time-bounded FX rate locks across 4 currencies
                  </h3>
                  <p className="text-sm leading-relaxed text-[#94A3B8]">
                    Select any currency pair to preview the live conversion. In NeoBank,
                    choosing a different currency automatically calls{' '}
                    <code className="rounded bg-[#161F31] px-1.5 py-0.5 text-xs text-[#F8FAFC]">
                      POST /api/fx/rate-locks
                    </code>{' '}
                    and locks the exact quote until its{' '}
                    <code className="rounded bg-[#161F31] px-1.5 py-0.5 text-xs text-[#F8FAFC]">
                      expiresAt
                    </code>{' '}
                    timestamp.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1 font-medium text-[#F8FAFC] tabular-nums ring-1 ring-white/10">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Rate locked {countdownLabel}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onRefreshCountdown}
                      className="h-7 px-2.5 text-xs"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Refresh lock
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-5 space-y-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="pg-fx-amount"
                      className="text-xs font-medium text-[#94A3B8]"
                    >
                      Amount &amp; source currency
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id="pg-fx-amount"
                        type="number"
                        min="1"
                        step="10"
                        value={fxAmount}
                        onChange={(e) => setFxAmount(e.target.value)}
                        className="h-10 flex-1 rounded-lg border border-white/10 bg-[#090D16] px-3 text-sm font-medium text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F8FAFC]"
                      />
                      <div className="inline-flex rounded-lg border border-white/10 bg-[#090D16] p-1">
                        {CURRENCY_LIST.map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setFxFrom(code)}
                            className={cn(
                              'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                              fxFrom === code
                                ? 'bg-[#F8FAFC] text-[#090D16]'
                                : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                            )}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                    <span>
                      1 {fxFrom} = {fxRate.toFixed(4)} {fxTo}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFxFrom(fxTo);
                        setFxTo(fxFrom);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#F8FAFC] hover:underline"
                    >
                      <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                      Swap
                    </button>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-medium text-[#94A3B8]">
                      Destination currency
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {CURRENCY_LIST.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setFxTo(code)}
                          className={cn(
                            'cursor-pointer rounded-lg border py-2 text-xs font-medium transition-colors',
                            fxTo === code
                              ? 'border-[#F8FAFC] bg-[#F8FAFC] text-[#090D16]'
                              : 'border-white/[0.08] bg-[#090D16] text-[#94A3B8] hover:text-[#F8FAFC]',
                          )}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
                    <div>
                      <p className="text-xs text-[#94A3B8]">Settled amount</p>
                      <p className="text-[11px] text-[#94A3B8]/80">
                        Zero hidden markup
                      </p>
                    </div>
                    <AnimatedCurrencyNumber
                      value={fxConverted}
                      currency={fxTo}
                      className="text-2xl font-semibold text-[#10B981]"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* ─── TAB 3: ANIMATED DOUBLE-ENTRY LEDGER FLOW ─────────────── */}
            {activeTab === 'ledger' && (
              <motion.div
                key="ledger"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="text-xl font-semibold text-[#F8FAFC]">
                      Atomic double-entry FX clearing flow
                    </h3>
                    <p className="text-sm text-[#94A3B8]">
                      Every cross-currency transfer writes balanced debit &amp; credit
                      postings atomically inside one transaction.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLedgerRunKey((k) => k + 1)}
                    className="self-start"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Replay posting
                  </Button>
                </div>

                {/* 3-node ledger diagram with animated SVG path connectors */}
                <div className="relative grid grid-cols-1 gap-4 md:grid-cols-[1fr_72px_1fr_72px_1fr] md:items-center">
                  {/* Node 1: Source Account */}
                  <motion.div
                    animate={{
                      borderColor:
                        ledgerStage >= 1
                          ? 'rgba(248, 250, 252, 0.32)'
                          : 'rgba(255, 255, 255, 0.08)',
                    }}
                    className="rounded-xl border bg-[#161F31] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#94A3B8]">Source Account</span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold transition-opacity',
                          ledgerStage >= 1
                            ? 'bg-[rgba(251,113,133,0.14)] text-[#FB7185] opacity-100'
                            : 'bg-white/5 text-[#94A3B8] opacity-40',
                        )}
                      >
                        DEBIT
                      </span>
                    </div>
                    <p className="text-lg font-semibold text-[#F8FAFC] tabular-nums">
                      −€500.00
                    </p>
                    <p className="text-xs text-[#94A3B8] tabular-nums">
                      EUR Current · 40281937465012
                    </p>
                  </motion.div>

                  {/* Connector 1 (Desktop horizontal SVG) */}
                  <div className="hidden md:flex items-center justify-center" aria-hidden="true">
                    <svg viewBox="0 0 72 24" className="h-6 w-full overflow-visible">
                      <line
                        x1="0"
                        y1="12"
                        x2="72"
                        y2="12"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="2"
                      />
                      <motion.path
                        key={`c1-${ledgerRunKey}`}
                        d="M 0 12 L 72 12"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        initial={{ pathLength: prefersReducedMotion ? 1 : 0 }}
                        animate={{ pathLength: ledgerStage >= 1 ? 1 : 0 }}
                        transition={{ duration: 0.65, ease: 'easeInOut' }}
                      />
                      {!prefersReducedMotion && ledgerStage >= 1 && (
                        <motion.circle
                          key={`p1-${ledgerRunKey}`}
                          r="3.5"
                          cy="12"
                          fill="#38BDF8"
                          initial={{ cx: 0, opacity: 1 }}
                          animate={{ cx: 72, opacity: [0.2, 1, 0.2] }}
                          transition={{ duration: 0.7, ease: 'easeInOut' }}
                        />
                      )}
                    </svg>
                  </div>

                  {/* Node 2: FX Clearing */}
                  <motion.div
                    animate={{
                      borderColor:
                        ledgerStage >= 2
                          ? 'rgba(56, 189, 248, 0.45)'
                          : 'rgba(255, 255, 255, 0.08)',
                    }}
                    className="rounded-xl border bg-[#090D16] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#94A3B8]">FX Clearing</span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold transition-opacity',
                          ledgerStage >= 2
                            ? 'bg-[rgba(56,189,248,0.14)] text-[#38BDF8] opacity-100'
                            : 'bg-white/5 text-[#94A3B8] opacity-40',
                        )}
                      >
                        LOCKED
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#F8FAFC] tabular-nums">
                      1 EUR = 1.0852 USD
                    </p>
                    <p className="text-xs text-[#94A3B8] tabular-nums">
                      +€500.00 / −$542.60
                    </p>
                  </motion.div>

                  {/* Connector 2 (Desktop horizontal SVG) */}
                  <div className="hidden md:flex items-center justify-center" aria-hidden="true">
                    <svg viewBox="0 0 72 24" className="h-6 w-full overflow-visible">
                      <line
                        x1="0"
                        y1="12"
                        x2="72"
                        y2="12"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="2"
                      />
                      <motion.path
                        key={`c2-${ledgerRunKey}`}
                        d="M 0 12 L 72 12"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2"
                        strokeLinecap="round"
                        initial={{ pathLength: prefersReducedMotion ? 1 : 0 }}
                        animate={{ pathLength: ledgerStage >= 2 ? 1 : 0 }}
                        transition={{ duration: 0.65, ease: 'easeInOut' }}
                      />
                      {!prefersReducedMotion && ledgerStage >= 2 && (
                        <motion.circle
                          key={`p2-${ledgerRunKey}`}
                          r="3.5"
                          cy="12"
                          fill="#10B981"
                          initial={{ cx: 0, opacity: 1 }}
                          animate={{ cx: 72, opacity: [0.2, 1, 0.2] }}
                          transition={{ duration: 0.7, ease: 'easeInOut' }}
                        />
                      )}
                    </svg>
                  </div>

                  {/* Node 3: Destination Account */}
                  <motion.div
                    animate={{
                      borderColor:
                        ledgerStage >= 3
                          ? 'rgba(16, 185, 129, 0.5)'
                          : 'rgba(255, 255, 255, 0.08)',
                    }}
                    className="rounded-xl border bg-[#161F31] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#94A3B8]">
                        Destination Account
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold transition-opacity',
                          ledgerStage >= 3
                            ? 'bg-[rgba(16,185,129,0.14)] text-[#10B981] opacity-100'
                            : 'bg-white/5 text-[#94A3B8] opacity-40',
                        )}
                      >
                        CREDIT
                      </span>
                    </div>
                    <p className="text-lg font-semibold text-[#10B981] tabular-nums">
                      +$542.60
                    </p>
                    <p className="text-xs text-[#94A3B8] tabular-nums">
                      USD Current · 40281937465099
                    </p>
                  </motion.div>
                </div>

                {/* Balanced ledger verification footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#090D16] px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-[#10B981]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {ledgerStage >= 3
                      ? 'Balanced per currency: Σ Debits = Σ Credits (EUR & USD)'
                      : 'Posting atomic ledger entries...'}
                  </span>
                  <span className="text-[#94A3B8] tabular-nums">
                    Idempotency-Key: 9f1c2d3e…c3d2e1f0
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
