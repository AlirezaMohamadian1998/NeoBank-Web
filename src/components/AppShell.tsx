import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Bell,
  ClipboardList,
  CreditCard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Store,
  Wallet,
} from 'lucide-react';
import { inboxApi } from '@/api/inbox';
import { useAuth } from '@/auth/AuthContext';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: Wallet, end: false },
  { to: '/cards', label: 'Cards', icon: CreditCard, end: false },
  { to: '/loans', label: 'Loans', icon: Landmark, end: false },
  { to: '/applications', label: 'Applications', icon: ClipboardList, end: false },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, end: false },
  { to: '/inbox', label: 'Inbox', icon: Bell, end: false },
] as const;

function SidebarContent({
  unreadCount,
  onNavigate,
}: {
  unreadCount: number;
  onNavigate?: () => void;
}) {
  const { customer, signOut } = useAuth();

  return (
    <div className="flex h-full flex-col bg-[#0C1220]">
      <div className="flex h-16 items-center px-5">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
        >
          <NeoBankLogo />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]',
                isActive
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {to === '/inbox' && unreadCount > 0 && (
                  <span
                    className={cn(
                      'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                      isActive
                        ? 'bg-[#090D16] text-[#F8FAFC]'
                        : 'bg-[#38BDF8]/20 text-[#38BDF8]',
                    )}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <div className="pt-2">
          <Separator className="mb-2" />
          <NavLink
            to="/merchant"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]',
                isActive
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]',
              )
            }
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Merchant</span>
          </NavLink>
        </div>
      </nav>

      <div className="mt-auto p-3">
        <Separator className="mb-3" />
        <div className="mb-2 px-3 py-1">
          <p className="truncate text-sm font-medium text-[#F8FAFC]">
            {customer?.fullName || 'Customer'}
          </p>
          <p className="truncate text-xs text-[#94A3B8]">{customer?.email}</p>
        </div>

        <div className="space-y-1">
          <NavLink
            to="/security"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]',
                isActive
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]',
              )
            }
          >
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Security &amp; Sessions</span>
          </NavLink>

          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const queryClient = useQueryClient();

  const unreadCountQuery = useQuery({
    queryKey: ['inbox', 'unread-count'],
    queryFn: inboxApi.unreadCount,
    staleTime: 30_000,
  });

  // Refresh unread count naturally on route navigation (zero background polling)
  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ['inbox', 'unread-count'] });
  }, [location.pathname, queryClient]);

  const unreadCount = unreadCountQuery.data?.unreadCount ?? 0;

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      {/* Fixed desktop left sidebar (240px) */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-[240px] md:flex-col md:border-r md:border-white/[0.08]">
        <SidebarContent unreadCount={unreadCount} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0C1220]/95 backdrop-blur-md px-4 md:hidden">
        <Link
          to="/dashboard"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
        >
          <NeoBankLogo />
        </Link>
        <div className="flex items-center gap-1">
          <Link
            to="/inbox"
            aria-label={
              unreadCount > 0
                ? `Inbox (${unreadCount} unread)`
                : 'Inbox'
            }
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#38BDF8] px-1 text-xs leading-tight font-bold text-[#090D16] tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          <SidebarContent
            unreadCount={unreadCount}
            onNavigate={() => setMobileMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main content area */}
      <div className="md:pl-[240px]">
        <main className="mx-auto max-w-6xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
