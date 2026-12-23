import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  ExternalLink,
  Landmark,
  LogOut,
  Menu,
  ScrollText,
  Users,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { customerUrl, isExternalUrl } from '@/lib/origins';
import { cn } from '@/lib/utils';

const ADMIN_NAV_ITEMS = [
  {
    to: '/admin/applications',
    label: 'Applications',
    icon: ClipboardList,
  },
  {
    to: '/admin/customers',
    label: 'Customers',
    icon: Users,
  },
  {
    to: '/admin/finance',
    label: 'Finance',
    icon: Landmark,
  },
  {
    to: '/admin/audit-log',
    label: 'Audit Log',
    icon: ScrollText,
  },
  {
    to: '/admin/operations',
    label: 'Operations',
    icon: Activity,
  },
] as const;

function AdminSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { adminEmail, signOut } = useAuth();
  const customerHomeHref = customerUrl('/');
  const customerHomeExternal = isExternalUrl(customerHomeHref);

  return (
    <div className="flex h-full flex-col bg-[#0C1220]">
      <div className="flex h-16 items-center justify-between gap-2 px-5">
        <Link
          to="/admin/applications"
          onClick={onNavigate}
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
        >
          <NeoBankLogo />
        </Link>
        <Badge variant="sky" className="text-xs px-2 py-0.5">
          Admin
        </Badge>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Admin navigation">
        {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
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
      </nav>

      <div className="mt-auto p-3">
        <Separator className="mb-3" />
        <div className="mb-2 px-3 py-1">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
            Administrator
          </p>
          <p className="mt-0.5 truncate text-sm font-medium text-[#F8FAFC]">
            {adminEmail || 'Admin'}
          </p>
        </div>

        {customerHomeExternal ? (
          <a
            href={customerHomeHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigate}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Customer site</span>
          </a>
        ) : (
          <Link
            to={customerHomeHref}
            onClick={onNavigate}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Customer site</span>
          </Link>
        )}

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
  );
}

export function AdminShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F8FAFC] overflow-x-clip">
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-[240px] md:flex-col md:border-r md:border-white/[0.08]">
        <AdminSidebarContent />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#0C1220]/95 backdrop-blur-md px-4 md:hidden">
        <div className="flex items-center gap-2">
          <Link
            to="/admin/applications"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
          >
            <NeoBankLogo />
          </Link>
          <Badge variant="sky" className="text-xs px-2 py-0.5">
            Admin
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open admin navigation menu"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Admin Navigation</SheetTitle>
          </SheetHeader>
          <AdminSidebarContent onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="min-w-0 md:pl-[240px]">
        <main className="mx-auto max-w-6xl min-w-0 p-4 sm:p-6">
          <Suspense
            fallback={
              <div className="space-y-4">
                <Skeleton className="h-9 w-56 rounded-lg" />
                <Skeleton className="h-32 w-full rounded-xl" />
                <Skeleton className="h-48 w-full rounded-xl" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
