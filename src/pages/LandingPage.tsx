import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  Clock,
  KeyRound,
  Lock,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Button } from '@/components/ui/button';
import { HeroCardStage } from '@/components/landing/HeroCardStage';
import { EngineeringProof } from '@/components/landing/EngineeringProof';
import { SpotlightBento, SpotlightCard } from '@/components/landing/SpotlightBento';
import { InteractivePlayground } from '@/components/landing/InteractivePlayground';

const HEADLINE_LINES = [
  'Digital banking built on',
  'ledger-grade precision.',
];

export function LandingPage() {
  const { isAuthenticated, signOut } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Shared live ticking FX rate-lock countdown (04:59 -> 00:00)
  const [lockSeconds, setLockSeconds] = useState(299);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLockSeconds((s) => (s <= 1 ? 299 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdownLabel = `${String(Math.floor(lockSeconds / 60)).padStart(2, '0')}:${String(
    lockSeconds % 60,
  ).padStart(2, '0')}`;

  // Scroll-linked progress hairline + subtle hero grid parallax
  const { scrollYProgress, scrollY } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });
  const gridParallaxY = useTransform(scrollY, [0, 700], [0, 70]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#090D16] text-[#F8FAFC] overflow-x-clip">
        {/* Atmospheric radial spotlight + faint masked architectural grid */}
        <div
          className="pointer-events-none fixed inset-0 -z-20"
          aria-hidden="true"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 72% 48% at 50% -12%, rgba(16, 185, 129, 0.11), transparent 65%), radial-gradient(ellipse 46% 36% at 86% 14%, rgba(56, 189, 248, 0.08), transparent 60%)',
          }}
        />
        <motion.div
          style={prefersReducedMotion ? undefined : { y: gridParallaxY }}
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] bg-architectural-grid"
          aria-hidden="true"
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
              <a href="#features" className="transition-colors hover:text-[#F8FAFC]">
                Features
              </a>
              <a
                href="#multi-currency"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Multi-Currency
              </a>
              <a href="#security" className="transition-colors hover:text-[#F8FAFC]">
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
              {mobileNavOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </Button>
          </div>

          {/* Scroll-linked progress hairline */}
          <motion.div
            style={{ scaleX: smoothProgress }}
            className="h-[1.5px] w-full origin-left bg-gradient-to-r from-[#10B981] via-[#38BDF8] to-[#F8FAFC] opacity-75"
            aria-hidden="true"
          />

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

        {/* Atmospheric Hero with 3D Interactive Card Stage */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            {/* Hero copy with staggered masked typography reveal */}
            <div className="lg:col-span-6 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111827]/90 px-3.5 py-1.5 text-xs font-medium text-[#94A3B8] backdrop-blur-md"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                <span>Double-entry core · USD · EUR · GBP · TRY</span>
              </motion.div>

              <h1 className="text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-[3.45rem] lg:leading-[1.08]">
                {HEADLINE_LINES.map((line, i) => (
                  <span key={line} className="block overflow-hidden pb-1">
                    <motion.span
                      className="block"
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.65,
                        delay: 0.08 + i * 0.1,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg"
              >
                Hold multi-currency Current and Savings accounts, lock live FX rates
                before you convert, control virtual debit and credit cards in real time,
                and track fixed-schedule loans — backed by idempotent APIs.
              </motion.p>

              {/* Magnetic/glow hover micro-interaction CTA buttons */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                {isAuthenticated ? (
                  <motion.div
                    whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.015 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                  >
                    <Button
                      asChild
                      size="lg"
                      className="hover:shadow-[0_0_28px_rgba(248,250,252,0.22)] transition-shadow"
                    >
                      <Link to="/dashboard">
                        Go to Dashboard
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </motion.div>
                ) : (
                  <>
                    <motion.div
                      whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.015 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                    >
                      <Button
                        asChild
                        size="lg"
                        className="hover:shadow-[0_0_28px_rgba(248,250,252,0.22)] transition-shadow"
                      >
                        <Link to="/signup">
                          Open an account
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    </motion.div>

                    <motion.div
                      whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.015 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                    >
                      <Button
                        asChild
                        variant="outline"
                        size="lg"
                        className="hover:shadow-[0_0_22px_rgba(255,255,255,0.08)] transition-shadow"
                      >
                        <Link to="/login">Sign in</Link>
                      </Button>
                    </motion.div>
                  </>
                )}
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.45 }}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[#94A3B8]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[#10B981]"
                    aria-hidden="true"
                  />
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
            </div>

            {/* 3D Interactive Card Stage */}
            <div className="lg:col-span-6">
              <HeroCardStage countdownLabel={countdownLabel} />
            </div>
          </div>
        </section>

        {/* Scroll-triggered Engineering Proof Metrics + Infinite Marquee */}
        <EngineeringProof />

        {/* Cursor-Spotlight Bento Grid */}
        <SpotlightBento />

        {/* Interactive "Try It Live" Product Playground */}
        <InteractivePlayground
          countdownLabel={countdownLabel}
          onRefreshCountdown={() => setLockSeconds(299)}
        />

        {/* Security & Closing CTA */}
        <section
          id="security"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-12"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <SpotlightCard delay={0}>
              <div className="space-y-2">
                <ShieldCheck className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  HttpOnly Sessions &amp; CSRF
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Browser sessions run on HttpOnly cookies with automatic XSRF-TOKEN
                  exchange before every mutating request and one-click session
                  revocation.
                </p>
              </div>
            </SpotlightCard>

            <SpotlightCard delay={0.06}>
              <div className="space-y-2">
                <KeyRound className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  Idempotent Money Movement
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Every payment generates a 32-character hex Idempotency-Key locked
                  across network timeouts and 503 retries so double-charges never
                  happen.
                </p>
              </div>
            </SpotlightCard>

            <SpotlightCard delay={0.12}>
              <div className="space-y-2">
                <Lock className="h-5 w-5 text-[#FBBF24]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  Per-IP Rate Limiting
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Authentication, signup, and password reset endpoints enforce
                  server-side rate limits with structured RFC 9457 ProblemDetail
                  feedback.
                </p>
              </div>
            </SpotlightCard>
          </div>

          {/* Closing CTA Banner */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#111827] via-[#161F31] to-[#0D2224] p-8 sm:p-12 text-center space-y-5"
          >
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
          </motion.div>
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
