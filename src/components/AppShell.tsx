import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeftRight,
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
import { useAuth } from '@/auth/AuthContext';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: Wallet, end: false },
  { to: '/cards', label: 'Cards', icon: CreditCard, end: false },
  { to: '/loans', label: 'Loans', icon: Landmark, end: false },
  { to: '/applications', label: 'Applications', icon: ClipboardList, end: false },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, end: false },
] as const;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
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
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]',
                isActive
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC]',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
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

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC]">
      {/* Fixed desktop left sidebar (240px) */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-[240px] md:flex-col md:border-r md:border-white/[0.08]">
        <SidebarContent />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0C1220]/95 backdrop-blur-md px-4 md:hidden">
        <Link to="/dashboard" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]">
          <NeoBankLogo />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation menu"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      {/* Mobile slide-over drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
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
