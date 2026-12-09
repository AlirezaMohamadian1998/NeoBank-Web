import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe2,
  KeyRound,
  Landmark,
  Layers,
  Lock,
  Menu,
  Percent,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { formatCurrency, type CurrencyCode } from '@/lib/format';
import { cn } from '@/lib/utils';

const SAMPLE_FX_RATES: Record<CurrencyCode, Record<CurrencyCode, number>> = {
  USD: { USD: 1, EUR: 0.9215, GBP: 0.7893, TRY: 34.812 },
  EUR: { USD: 1.0852, EUR: 1, GBP: 0.8565, TRY: 37.778 },
  GBP: { USD: 1.2669, EUR: 1.1675, GBP: 1, TRY: 44.105 },
  TRY: { USD: 0.0287, EUR: 0.0265, GBP: 0.0227, TRY: 1 },
};

const EVIDENCE_PILLARS = [
  {
    icon: Layers,
    title: 'Double-Entry Ledger',
    detail: 'Immutable debit & credit entries with Available vs. Ledger holds',
  },
  {
    icon: Globe2,
    title: '4 Currencies & Live FX Locks',
    detail: 'USD, EUR, GBP, and TRY with time-bounded rate locks',
  },
  {
    icon: CreditCard,
    title: 'Instant Card Holds & Limits',
    detail: 'Two-step authorization/capture, daily caps, reversible Freeze',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Email & Sessions',
    detail: 'HttpOnly session cookies, CSRF tokens, per-device revocation',
  },
  {
    icon: CheckCircle2,
    title: '1,300+ Automated Tests',
    detail: 'Verified across accounting, FX, cards, and loan schedules',
  },
];

const PREVIEW_TRANSACTIONS = [
  {
    id: '1',
    label: 'Transfer',
    subtitle: 'From Ada Lovelace',
    time: 'Dec 9, 2026, 14:22',
    amount: '+$1,250.00',
    isCredit: true,
    meta: 'Same-currency · Settled',
  },
  {
    id: '2',
    label: 'Card purchase',
    subtitle: 'Corner Coffee · •••• 4821',
    time: 'Dec 9, 2026, 11:05',
    amount: '−$18.40',
    isCredit: false,
    meta: 'EUR 16.95 @ 1.0852',
  },
  {
    id: '3',
    label: 'Savings interest',
    subtitle: 'Tiered monthly payout',
    time: 'Dec 4, 2026, 00:01',
    amount: '+€42.18',
    isCredit: true,
    meta: '2.50% / 3.75% tiers',
  },
  {
    id: '4',
    label: 'Loan repayment',
    subtitle: 'Installment #4 of 24',
    time: 'Dec 1, 2026, 09:00',
    amount: '−$569.46',
    isCredit: false,
    meta: 'Principal $467.18 · Interest $102.28',
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

export function LandingPage() {
  const { isAuthenticated, signOut } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Interactive Hero state
  const [heroCardFrozen, setHeroCardFrozen] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(287);

  // Interactive Preview section state
  const [previewTab, setPreviewTab] = useState<'fx' | 'cards' | 'feed'>('fx');
  const [fxFrom, setFxFrom] = useState<CurrencyCode>('EUR');
  const [fxTo, setFxTo] = useState<CurrencyCode>('USD');
  const [fxAmount, setFxAmount] = useState('500');
  const [previewFrozen, setPreviewFrozen] = useState(false);
  const [previewCardKind, setPreviewCardKind] = useState<'debit' | 'credit'>('debit');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLockSeconds((s) => (s <= 1 ? 300 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mm = String(Math.floor(lockSeconds / 60)).padStart(2, '0');
  const ss = String(lockSeconds % 60).padStart(2, '0');

  const fxNumeric = Number(fxAmount);
  const fxRate = SAMPLE_FX_RATES[fxFrom][fxTo];
  const fxConverted = Number.isFinite(fxNumeric) && fxNumeric > 0 ? fxNumeric * fxRate : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#090D16] text-[#F8FAFC] overflow-x-clip">
        {/* Subtle atmospheric backdrop */}
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          aria-hidden="true"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 70% 45% at 50% -10%, rgba(16, 185, 129, 0.11), transparent 65%), radial-gradient(ellipse 45% 35% at 85% 15%, rgba(56, 189, 248, 0.08), transparent 60%)',
          }}
        />

        {/* Sticky Glassmorphic Navbar */}
        <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090D16]/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link
              to="/"
              className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
            >
              <NeoBankLogo />
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-sm text-[#94A3B8]">
              <a
                href="#features"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Features
              </a>
              <a
                href="#multi-currency"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Multi-Currency
              </a>
              <a
                href="#security"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Security
              </a>
            </nav>

            <div className="hidden md:flex items-center gap-2.5">
              {isAuthenticated ? (
                <>
                  <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                    Sign out
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/dashboard">
                      Go to Dashboard
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/login">Sign in</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/signup">Open an account</Link>
                  </Button>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>

          {mobileNavOpen && (
            <div className="border-t border-white/[0.08] bg-[#0C1220] px-4 py-4 space-y-3 md:hidden">
              <div className="flex flex-col space-y-2 text-sm text-[#94A3B8]">
                <a
                  href="#features"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Features
                </a>
                <a
                  href="#multi-currency"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Multi-Currency
                </a>
                <a
                  href="#security"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Security
                </a>
              </div>
              <div className="flex flex-col gap-2 pt-2 border-t border-white/[0.08]">
                {isAuthenticated ? (
                  <>
                    <Button asChild className="w-full">
                      <Link to="/dashboard">Go to Dashboard</Link>
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => void signOut()}
                    >
                      Sign out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button asChild className="w-full">
                      <Link to="/signup">Open an account</Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/login">Sign in</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            {/* Hero copy */}
            <motion.div
              className="lg:col-span-6 space-y-6"
              initial="hidden"
              animate="visible"
              transition={{ staggerChildren: 0.08 }}
            >
              <motion.div
                variants={fadeUp}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111827] px-3.5 py-1.5 text-xs font-medium text-[#94A3B8]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                <span>Double-entry core · USD · EUR · GBP · TRY</span>
              </motion.div>

              <motion.h1
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]"
              >
                Digital banking built on ledger-grade precision.
              </motion.h1>

              <motion.p
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg"
              >
                Hold multi-currency Current and Savings accounts, lock live FX rates
                before you convert, control virtual debit and credit cards in real time,
                and track fixed-schedule loans — backed by idempotent APIs.
              </motion.p>

              <motion.div
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                {isAuthenticated ? (
                  <Button asChild size="lg">
                    <Link to="/dashboard">
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="lg">
                      <Link to="/signup">
                        Open an account
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <Link to="/login">Sign in</Link>
                    </Button>
                  </>
                )}
              </motion.div>

              <motion.div
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#94A3B8]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  HttpOnly sessions &amp; CSRF
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  32-char Idempotency-Key retries
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  Live FX rate locks
                </span>
              </motion.div>
            </motion.div>

            {/* Hero interactive animated visual showcase */}
            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.12 }}
            >
              <div className="relative mx-auto max-w-lg">
                {/* Back card: Credit Card (Brushed Obsidian) */}
                <motion.div
                  whileHover={{ y: -4, rotate: 3 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className="ml-auto w-[84%] rotate-[3deg] rounded-2xl border border-white/15 card-art-credit p-5 text-white shadow-2xl"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 text-[11px] font-bold ring-1 ring-white/25">
                        N
                      </span>
                      <div>
                        <p className="text-xs font-semibold leading-none">NeoBank</p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/70">
                          Credit
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold ring-1 ring-white/20">
                      EUR
                    </span>
                  </div>
                  <div className="mt-8 flex items-end justify-between">
                    <p className="text-sm font-medium tracking-[0.16em] tabular-nums text-white/95">
                      •••• •••• •••• 7731
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-white/85">
                      12/30
                    </p>
                  </div>
                </motion.div>

                {/* Front card: Interactive Debit Card (Deep Slate-Emerald) */}
                <motion.div
                  whileHover={{ y: -4, rotate: -1.5 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className="relative -mt-14 w-[88%] -rotate-[1.5deg] overflow-hidden rounded-2xl border border-white/20 shadow-2xl"
                >
                  {/* Only the background card art blurs when frozen */}
                  <div
                    className={cn(
                      'absolute inset-0 card-art-debit transition-all duration-300',
                      heroCardFrozen && 'blur-md scale-105',
                    )}
                    aria-hidden="true"
                  />
                  {heroCardFrozen && (
                    <div
                      className="absolute inset-0 bg-slate-950/35"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-10 flex flex-col justify-between p-5 text-white min-h-[195px]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-xs font-bold ring-1 ring-white/25">
                          N
                        </span>
                        <div>
                          <p className="text-sm font-semibold leading-none">NeoBank</p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/75">
                            Debit
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {heroCardFrozen && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(56,189,248,0.2)] px-2.5 py-0.5 text-[11px] font-medium text-[#38BDF8] ring-1 ring-[#38BDF8]/35">
                            <Snowflake className="h-3 w-3" aria-hidden="true" />
                            Frozen
                          </span>
                        )}
                        <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold ring-1 ring-white/20">
                          USD
                        </span>
                      </div>
                    </div>

                    <div className="my-3 flex items-center justify-between rounded-xl bg-slate-950/55 px-3 py-2 ring-1 ring-white/15">
                      <span className="text-xs text-white/90">
                        {heroCardFrozen ? 'Purchases paused' : 'Instant card freeze'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-white/75">
                          {heroCardFrozen ? 'Unfreeze' : 'Freeze'}
                        </span>
                        <Switch
                          aria-label="Toggle demo card freeze"
                          checked={heroCardFrozen}
                          onCheckedChange={setHeroCardFrozen}
                        />
                      </div>
                    </div>

                    <div className="flex items-end justify-between">
                      <p className="text-base font-medium tracking-[0.16em] tabular-nums">
                        •••• •••• •••• 4821
                      </p>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-white/65">
                          Expires
                        </p>
                        <p className="text-xs font-semibold tabular-nums">12/30</p>
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* Floating Multi-Currency + Live FX Lock widget */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.08] bg-[#111827]/95 p-3.5 shadow-lg backdrop-blur-md">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                      Available balances
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs tabular-nums">
                      <div>
                        <span className="text-[#94A3B8]">USD</span>
                        <p className="font-semibold text-[#F8FAFC]">$4,210.00</p>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">EUR</span>
                        <p className="font-semibold text-[#F8FAFC]">€1,050.00</p>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">GBP</span>
                        <p className="font-semibold text-[#F8FAFC]">£620.50</p>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">TRY</span>
                        <p className="font-semibold text-[#F8FAFC]">₺18,400.00</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111827]/95 p-3.5 shadow-lg backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                        FX rate lock
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-[#F8FAFC] tabular-nums ring-1 ring-white/10">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {mm}:{ss}
                      </span>
                    </div>
                    <div className="mt-2 tabular-nums">
                      <p className="text-sm font-semibold text-[#F8FAFC]">
                        1 EUR = 1.0852 USD
                      </p>
                      <p className="mt-0.5 text-xs text-[#10B981]">
                        Guaranteed rate until expiry
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Architecture & Engineering Evidence Strip */}
        <section className="border-y border-white/[0.08] bg-[#0C1220]/70">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {EVIDENCE_PILLARS.map(({ icon: Icon, title, detail }) => (
                <div key={title} className="space-y-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">{title}</h2>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Bento Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={fadeUp}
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
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={fadeUp}
              transition={{ duration: 0.45 }}
              className="md:col-span-7 rounded-2xl border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-6"
            >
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
                  Savings accounts accrue daily interest across published tiered rate
                  schedules.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#161F31] p-3 text-xs tabular-nums">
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
            </motion.div>

            {/* Bento 2 */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={fadeUp}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="md:col-span-5 rounded-2xl border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-6"
            >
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
            </motion.div>

            {/* Bento 3 */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={fadeUp}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="md:col-span-5 rounded-2xl border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-6"
            >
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
              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs tabular-nums">
                <span className="text-[#94A3B8]">Early payoff quote</span>
                <span className="font-semibold text-[#F8FAFC]">
                  Zero future interest charged
                </span>
              </div>
            </motion.div>

            {/* Bento 4 */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={fadeUp}
              transition={{ duration: 0.45, delay: 0.12 }}
              className="md:col-span-7 rounded-2xl border border-white/[0.08] bg-[#111827] p-6 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#161F31] text-[#F8FAFC] ring-1 ring-white/[0.08]">
                  <RefreshCw className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-[#F8FAFC]">
                  Real-Time FX Rate Locks
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Cross-currency deposits, withdrawals, transfers, credit card
                  repayments, and account closing payouts automatically lock a live FX
                  quote with an `expiresAt`-driven countdown so you always see the exact
                  conversion before confirming.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs tabular-nums">
                <span className="text-[#94A3B8]">Supported currencies</span>
                <span className="font-semibold text-[#F8FAFC]">
                  USD · EUR · GBP · TRY
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Visual Preview Section */}
        <section
          id="multi-currency"
          className="border-y border-white/[0.08] bg-[#0C1220]/70 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Interactive Preview
                </p>
                <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                  Inspect how NeoBank works before signing in.
                </h2>
              </div>

              <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111827] p-1 self-start">
                {(
                  [
                    ['fx', 'FX Rate Lock'],
                    ['cards', 'Card Controls'],
                    ['feed', 'Transaction Feed'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreviewTab(key)}
                    className={cn(
                      'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      previewTab === key
                        ? 'bg-[#F8FAFC] text-[#090D16]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 sm:p-8 shadow-xl">
              {previewTab === 'fx' && (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-center">
                  <div className="space-y-4">
                    <h3 className="text-xl font-semibold text-[#F8FAFC]">
                      Lock the rate before money moves
                    </h3>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      Try selecting any pair below. In the live app, choosing a different
                      currency automatically requests `POST /api/fx/rate-locks` and binds
                      the resulting `lockId` to your idempotent transfer or deposit.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1 text-[#F8FAFC] tabular-nums ring-1 ring-white/10">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Rate locked {mm}:{ss}
                      </span>
                      <span className="rounded-full bg-[#161F31] px-3 py-1 ring-1 ring-white/[0.08] tabular-nums">
                        1 {fxFrom} = {fxRate.toFixed(4)} {fxTo}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="preview-fx-amount"
                          className="text-xs font-medium text-[#94A3B8]"
                        >
                          Amount
                        </label>
                        <input
                          id="preview-fx-amount"
                          type="number"
                          min="1"
                          value={fxAmount}
                          onChange={(e) => setFxAmount(e.target.value)}
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-sm text-[#F8FAFC] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F8FAFC]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="preview-fx-from"
                          className="text-xs font-medium text-[#94A3B8]"
                        >
                          From currency
                        </label>
                        <select
                          id="preview-fx-from"
                          value={fxFrom}
                          onChange={(e) => setFxFrom(e.target.value as CurrencyCode)}
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#F8FAFC]"
                        >
                          {(['USD', 'EUR', 'GBP', 'TRY'] as const).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="preview-fx-to"
                        className="text-xs font-medium text-[#94A3B8]"
                      >
                        Destination account currency
                      </label>
                      <select
                        id="preview-fx-to"
                        value={fxTo}
                        onChange={(e) => setFxTo(e.target.value as CurrencyCode)}
                        className="h-10 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#F8FAFC]"
                      >
                        {(['USD', 'EUR', 'GBP', 'TRY'] as const).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                      <span className="text-xs text-[#94A3B8]">Estimated settled</span>
                      <span className="text-xl font-semibold text-[#10B981] tabular-nums">
                        {formatCurrency(fxConverted, fxTo)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'cards' && (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-center">
                  <div className="space-y-4">
                    <h3 className="text-xl font-semibold text-[#F8FAFC]">
                      Reversible Freeze vs. Permanent Block
                    </h3>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      Freezing a card blurs only the background card artwork while
                      keeping the text, sky status badge, and 1-click Unfreeze control
                      at full contrast. Permanent blocking always requires a destructive
                      confirmation modal.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#161F31] p-1">
                        {(['debit', 'credit'] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setPreviewCardKind(k)}
                            className={cn(
                              'cursor-pointer rounded-md px-3 py-1 text-xs font-medium capitalize',
                              previewCardKind === k
                                ? 'bg-[#F8FAFC] text-[#090D16]'
                                : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                            )}
                          >
                            {k} card
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#161F31] px-3 py-1.5 text-xs">
                        <Snowflake className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Freeze card</span>
                        <Switch
                          aria-label="Toggle preview card freeze"
                          checked={previewFrozen}
                          onCheckedChange={setPreviewFrozen}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl border border-white/15 shadow-xl">
                      <div
                        className={cn(
                          'absolute inset-0 transition-all duration-300',
                          previewCardKind === 'debit'
                            ? 'card-art-debit'
                            : 'card-art-credit',
                          previewFrozen && 'blur-md scale-105',
                        )}
                      />
                      {previewFrozen && (
                        <div className="absolute inset-0 bg-slate-950/35" />
                      )}
                      <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white">
                        <div className="flex items-start justify-between">
                          <span className="text-sm font-semibold">
                            NeoBank {previewCardKind === 'debit' ? 'Debit' : 'Credit'}
                          </span>
                          {previewFrozen && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(56,189,248,0.2)] px-2.5 py-0.5 text-xs font-medium text-[#38BDF8] ring-1 ring-[#38BDF8]/35">
                              <Snowflake className="h-3 w-3" />
                              Frozen
                            </span>
                          )}
                        </div>
                        <div className="flex items-end justify-between tabular-nums">
                          <span className="text-base tracking-[0.16em]">
                            •••• •••• •••• {previewCardKind === 'debit' ? '4821' : '7731'}
                          </span>
                          <span className="text-xs font-semibold">12/30</span>
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-3 text-xs tabular-nums space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[#94A3B8]">Daily spending limit</span>
                        <span className="font-medium text-[#F8FAFC]">
                          $340.00 / $2,500.00
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-[14%] rounded-full bg-[#F8FAFC]" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'feed' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#F8FAFC]">
                      Unified transaction ledger
                    </h3>
                    <span className="text-xs text-[#94A3B8]">
                      Emerald reserved strictly for money in (`+`)
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#090D16]/70">
                    {PREVIEW_TRANSACTIONS.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-4 px-4 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                              tx.isCredit
                                ? 'bg-[rgba(16,185,129,0.14)] text-[#10B981]'
                                : 'bg-[#161F31] text-[#94A3B8]',
                            )}
                          >
                            {tx.label === 'Savings interest' ? (
                              <Percent className="h-4 w-4" />
                            ) : tx.isCredit ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#F8FAFC]">
                              {tx.label}
                            </p>
                            <p className="truncate text-xs text-[#94A3B8]">
                              {tx.subtitle} · {tx.meta}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p
                            className={cn(
                              'text-sm font-semibold',
                              tx.isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]',
                            )}
                          >
                            {tx.amount}
                          </p>
                          <p className="text-xs text-[#94A3B8]">{tx.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Security & Closing CTA */}
        <section id="security" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-12">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 space-y-2">
              <ShieldCheck className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                HttpOnly Sessions &amp; CSRF
              </h3>
              <p className="text-sm leading-relaxed text-[#94A3B8]">
                Browser sessions run on HttpOnly cookies with automatic `XSRF-TOKEN`
                exchange before every mutating request and one-click session revocation.
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 space-y-2">
              <KeyRound className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                Idempotent Money Movement
              </h3>
              <p className="text-sm leading-relaxed text-[#94A3B8]">
                Every payment generates a 32-character hex `Idempotency-Key` locked
                across network timeouts and `503` retries so double-charges never happen.
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#111827] p-6 space-y-2">
              <Lock className="h-5 w-5 text-[#FBBF24]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#F8FAFC]">
                Per-IP Rate Limiting
              </h3>
              <p className="text-sm leading-relaxed text-[#94A3B8]">
                Authentication, signup, and password reset endpoints enforce server-side
                rate limits with structured RFC 9457 `ProblemDetail` feedback.
              </p>
            </div>
          </div>

          {/* Closing CTA Banner */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#111827] via-[#161F31] to-[#0D2224] p-8 sm:p-12 text-center space-y-5">
            <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Ready to explore NeoBank?
            </h2>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Create your profile in seconds with verified email onboarding, or sign in
              to manage your accounts, cards, loans, and live FX transfers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isAuthenticated ? (
                <Button asChild size="lg">
                  <Link to="/dashboard">
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link to="/signup">Create your account</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link to="/login">Sign in</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Clean Footer */}
        <footer className="border-t border-white/[0.08] bg-[#090D16]">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3">
              <NeoBankLogo />
              <span className="text-xs text-[#94A3B8]">
                Full-stack Spring Boot &amp; React digital banking platform
              </span>
            </div>
            <div className="flex items-center gap-5 text-xs text-[#94A3B8]">
              <Link to="/login" className="hover:text-[#F8FAFC]">
                Sign in
              </Link>
              <Link to="/signup" className="hover:text-[#F8FAFC]">
                Open an account
              </Link>
              <Link to="/forgot-password" className="hover:text-[#F8FAFC]">
                Reset password
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
