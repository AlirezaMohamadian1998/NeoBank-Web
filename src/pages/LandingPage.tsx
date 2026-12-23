import { useEffect, useState, type ReactNode } from 'react';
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
  CheckCircle2,
  Code2,
  ExternalLink,
  Menu,
  ShieldCheck,
  Terminal,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import {
  adminUrl,
  hasSeparateAdminOrigin,
  isExternalUrl,
} from '@/lib/origins';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Button } from '@/components/ui/button';
import { HeroCardStage } from '@/components/landing/HeroCardStage';
import { EngineeringProof } from '@/components/landing/EngineeringProof';
import { ArchitectureShowcase } from '@/components/landing/ArchitectureShowcase';
import {
  SpotlightBento,
  SpotlightCard,
} from '@/components/landing/SpotlightBento';
import { InteractivePlayground } from '@/components/landing/InteractivePlayground';

const BACKEND_REPO_URL = 'https://github.com/AlirezaMohamadian1998/NeoBank';
const FRONTEND_REPO_URL =
  'https://github.com/AlirezaMohamadian1998/NeoBank-Web';

function AdminConsoleLink({
  path = '/admin/login',
  className,
  children,
}: {
  path?: string;
  className?: string;
  children: ReactNode;
}) {
  const href = adminUrl(path);
  if (isExternalUrl(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

const HEADLINE_LINES = [
  'Core banking engineered',
  'for ledger-grade correctness.',
];

const CUSTOMER_JOURNEY_STEPS = [
  'Create an account via verified email onboarding and manage active sessions',
  'Open USD, EUR, GBP, and TRY Current & Savings accounts with tiered interest',
  'Execute cross-currency deposits and transfers with 5-minute Redis FX rate locks',
  'Simulate 2-step card authorizations, captures, releases, and refunds in Merchant mode',
  'Apply for personal loans (with live amortization preview), credit cards, and limit increases',
  'Inspect deep-linked Inbox notifications and your immutable Security Audit Log',
];

const ADMIN_JOURNEY_STEPS = [
  'Review pending loan, credit card, and credit limit increase applications oldest first',
  'Underwrite decisions with live Credit History and 12-month per-currency Cash Flow charts',
  'Search customers and inspect read-only accounts, cards, statements, and loan schedules',
  'Audit every double-entry ledger posting, bank Money Summary, and append-only Internal Account',
  'Filter the global immutable Audit Log across customer and administrator actors',
  'Monitor Actuator health, Outbox lag, Kafka Dead Letters (with retry), and 11 ShedLock jobs',
];

export function LandingPage() {
  const { isCustomer, isAdmin, signOut } = useAuth();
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

  const portalCta = isAdmin
    ? { to: '/admin/applications', label: 'Go to Admin Console' }
    : isCustomer
      ? { to: '/dashboard', label: 'Go to Dashboard' }
      : null;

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
        <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090D16]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link
              to="/"
              className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
            >
              <NeoBankLogo />
            </Link>

            <nav className="hidden lg:flex items-center gap-6 text-sm text-[#94A3B8]">
              <a
                href="#architecture"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Architecture
              </a>
              <a
                href="#features"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Domain
              </a>
              <a
                href="#multi-currency"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                Playground
              </a>
              <a
                href="#explore"
                className="transition-colors hover:text-[#F8FAFC]"
              >
                How to Explore
              </a>
              <a
                href={BACKEND_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 transition-colors hover:text-[#F8FAFC]"
              >
                GitHub
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </nav>

            <div className="hidden md:flex items-center gap-2">
              {portalCta ? (
                <>
                  {isCustomer && hasSeparateAdminOrigin && (
                    <Button asChild variant="ghost" size="sm">
                      <AdminConsoleLink>Admin Console</AdminConsoleLink>
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void signOut()}
                  >
                    Sign out
                  </Button>
                  <Button asChild size="sm">
                    <Link to={portalCta.to}>
                      {portalCta.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm">
                    <AdminConsoleLink>Admin Console</AdminConsoleLink>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/login">Customer Sign in</Link>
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
                  href="#architecture"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Architecture
                </a>
                <a
                  href="#features"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Domain
                </a>
                <a
                  href="#multi-currency"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Playground
                </a>
                <a
                  href="#explore"
                  onClick={() => setMobileNavOpen(false)}
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  How to Explore
                </a>
                <a
                  href={BACKEND_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Backend on GitHub ↗
                </a>
                <a
                  href={FRONTEND_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="py-1.5 hover:text-[#F8FAFC]"
                >
                  Frontend on GitHub ↗
                </a>
              </div>
              <div className="flex flex-col gap-2 pt-2 border-t border-white/[0.08]">
                {portalCta ? (
                  <>
                    <Button asChild className="w-full">
                      <Link to={portalCta.to}>{portalCta.label}</Link>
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
                      <Link to="/signup">Customer Portal — Sign up</Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/login">Customer Sign in</Link>
                    </Button>
                    <Button asChild variant="ghost" className="w-full">
                      <AdminConsoleLink>Admin Console</AdminConsoleLink>
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Atmospheric Portfolio Hero with 3D Interactive Card Stage */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-16 sm:pt-18 sm:pb-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111827]/90 px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  <span>Full-Stack Portfolio Project · Alireza Mohamadian</span>
                </span>
                <span className="inline-flex items-center rounded-full border border-[#FBBF24]/25 bg-[rgba(251,191,36,0.10)] px-2.5 py-1 text-[11px] font-medium text-[#FBBF24]">
                  Simulated money · No real banking network
                </span>
              </motion.div>

              <h1 className="text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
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
                transition={{
                  duration: 0.55,
                  delay: 0.28,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg"
              >
                A systems-engineering digital bank built from scratch on a
                double-entry ledger — focused on moving money safely when
                requests run in parallel, retry after timeouts, or fail halfway.
              </motion.p>

              {/* Tech stack strip */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.32 }}
                className="font-mono text-xs text-[#CBD5E1]/90"
              >
                Java 21 · Spring Boot 4 · PostgreSQL · Redis · Apache Kafka ·
                React 19 · TypeScript
              </motion.p>

              {/* Entry point CTAs: Customer Portal + Admin Console + GitHub */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.5,
                  delay: 0.36,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                {portalCta ? (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="hover:shadow-[0_0_28px_rgba(248,250,252,0.22)] transition-shadow"
                    >
                      <Link to={portalCta.to}>
                        {portalCta.label}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    {isCustomer && hasSeparateAdminOrigin && (
                      <Button asChild variant="outline" size="lg">
                        <AdminConsoleLink>
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          Admin Console
                        </AdminConsoleLink>
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      asChild
                      size="lg"
                      className="hover:shadow-[0_0_28px_rgba(248,250,252,0.22)] transition-shadow"
                    >
                      <Link to="/signup">
                        Customer Portal
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <AdminConsoleLink>
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Admin Console
                      </AdminConsoleLink>
                    </Button>
                  </>
                )}
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.45 }}
                className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#94A3B8]"
              >
                <a
                  href={BACKEND_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#CBD5E1] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                >
                  <Code2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  Backend repo (Spring Boot)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a
                  href={FRONTEND_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#CBD5E1] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                >
                  <Terminal
                    className="h-3.5 w-3.5 text-[#38BDF8]"
                    aria-hidden="true"
                  />
                  Frontend repo (React + TS)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </motion.div>
            </div>

            {/* 3D Interactive Card Stage */}
            <div className="lg:col-span-6">
              <HeroCardStage countdownLabel={countdownLabel} />
            </div>
          </div>
        </section>

        {/* Verified Engineering Metrics + Capability Marquee */}
        <EngineeringProof />

        {/* Under the Hood / Architecture Section */}
        <ArchitectureShowcase />

        {/* Domain Coverage Bento Grid */}
        <SpotlightBento />

        {/* Interactive "Try It Live" Product Playground */}
        <InteractivePlayground
          countdownLabel={countdownLabel}
          onRefreshCountdown={() => setLockSeconds(299)}
        />

        {/* How to Explore Section + Closing CTA */}
        <section
          id="explore"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-12"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="max-w-2xl space-y-2"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              How to Explore
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Two separate portals, one shared ledger.
            </h2>
            <p className="text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Customer and Administrator sessions are strictly isolated on the
              backend. Try both workflows end to end.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Customer Portal Walkthrough */}
            <SpotlightCard delay={0}>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#161F31] text-[#10B981] ring-1 ring-white/[0.08]">
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#F8FAFC]">
                      Customer Portal
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    /dashboard
                  </span>
                </div>

                <ul className="space-y-2.5 text-sm text-[#94A3B8]">
                  {CUSTOMER_JOURNEY_STEPS.map((step) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {isCustomer ? (
                  <Button asChild size="sm">
                    <Link to="/dashboard">
                      Open Dashboard
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="sm">
                      <Link to="/signup">Create account</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/login">Customer sign in</Link>
                    </Button>
                  </>
                )}
              </div>
            </SpotlightCard>

            {/* Admin Console Walkthrough */}
            <SpotlightCard delay={0.08}>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#161F31] text-[#38BDF8] ring-1 ring-white/[0.08]">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#F8FAFC]">
                      Admin Console
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    /admin
                  </span>
                </div>

                <ul className="space-y-2.5 text-sm text-[#94A3B8]">
                  {ADMIN_JOURNEY_STEPS.map((step) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button asChild variant="outline" size="sm">
                  <AdminConsoleLink
                    path={isAdmin ? '/admin/applications' : '/admin/login'}
                  >
                    {isAdmin ? 'Open Admin Console' : 'Admin sign in'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </AdminConsoleLink>
                </Button>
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
              Inspect the code or try the live system.
            </h2>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Browse the 15 Architecture Decision Records and full integration
              test suite on GitHub, or launch the Customer and Admin portals
              above.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button asChild size="lg">
                <a href={BACKEND_REPO_URL} target="_blank" rel="noreferrer">
                  View Backend on GitHub
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href={FRONTEND_REPO_URL} target="_blank" rel="noreferrer">
                  View Frontend on GitHub
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </motion.div>
        </section>

        {/* Clean Footer */}
        <footer className="border-t border-white/[0.08] bg-[#090D16]">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <NeoBankLogo />
              <span className="text-xs text-[#94A3B8]">
                Portfolio banking platform by Alireza Mohamadian · Simulated
                money only
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs text-[#94A3B8]">
              <Link to="/login" className="hover:text-[#F8FAFC]">
                Customer Sign in
              </Link>
              <AdminConsoleLink className="hover:text-[#F8FAFC]">
                Admin Console
              </AdminConsoleLink>
              <a
                href={BACKEND_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F8FAFC]"
              >
                Backend GitHub
              </a>
              <a
                href={FRONTEND_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#F8FAFC]"
              >
                Frontend GitHub
              </a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
