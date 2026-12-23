import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/auth/AuthContext';
import {
  AdminOriginGuard,
  AdminProtectedRoute,
  AdminPublicOnlyRoute,
  CustomerOriginGuard,
  ProtectedRoute,
  PublicOnlyRoute,
  RootOriginRoute,
} from '@/auth/RouteGuards';
import { AppShell } from '@/components/AppShell';
import { DocumentTitle } from '@/components/DocumentTitle';
import { NeoBankLogo } from '@/components/NeoBankLogo';
import { Skeleton } from '@/components/ui/skeleton';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { CompleteSignupPage } from '@/pages/auth/CompleteSignupPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AccountsPage } from '@/pages/AccountsPage';
import { CreditAccountPage } from '@/pages/CreditAccountPage';
import { CardsPage } from '@/pages/CardsPage';
import { AllCardsPage } from '@/pages/AllCardsPage';
import { LoansPage } from '@/pages/LoansPage';
import { LoanDetailPage } from '@/pages/LoanDetailPage';
import { ApplicationsPage } from '@/pages/ApplicationsPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { InboxPage } from '@/pages/InboxPage';
import { MerchantPage } from '@/pages/MerchantPage';
import { SecurityPage } from '@/pages/SecurityPage';

// Lazy-load Admin Console & all Admin pages so the initial customer/landing bundle stays lean
const AdminShell = lazy(() =>
  import('@/components/admin/AdminShell').then((m) => ({
    default: m.AdminShell,
  })),
);
const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const AdminApplicationsPage = lazy(() =>
  import('@/pages/admin/AdminApplicationsPage').then((m) => ({
    default: m.AdminApplicationsPage,
  })),
);
const AdminApplicationDetailPage = lazy(() =>
  import('@/pages/admin/AdminApplicationDetailPage').then((m) => ({
    default: m.AdminApplicationDetailPage,
  })),
);
const AdminCustomersPage = lazy(() =>
  import('@/pages/admin/AdminCustomersPage').then((m) => ({
    default: m.AdminCustomersPage,
  })),
);
const AdminCustomerDetailPage = lazy(() =>
  import('@/pages/admin/AdminCustomerDetailPage').then((m) => ({
    default: m.AdminCustomerDetailPage,
  })),
);
const AdminFinancePage = lazy(() =>
  import('@/pages/admin/AdminFinancePage').then((m) => ({
    default: m.AdminFinancePage,
  })),
);
const AdminAuditLogPage = lazy(() =>
  import('@/pages/admin/AdminAuditLogPage').then((m) => ({
    default: m.AdminAuditLogPage,
  })),
);
const AdminOperationsPage = lazy(() =>
  import('@/pages/admin/AdminOperationsPage').then((m) => ({
    default: m.AdminOperationsPage,
  })),
);

function AdminChunkFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090D16] p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <NeoBankLogo className="justify-center" />
        <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#111827] p-6 shadow-xs">
          <Skeleton className="h-4 w-3/4 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
        </div>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <DocumentTitle />
        <AuthProvider>
          <Routes>
            {/* Public animated landing page (redirects to /admin/* on Admin origin) */}
            <Route
              path="/"
              element={
                <RootOriginRoute>
                  <LandingPage />
                </RootOriginRoute>
              }
            />

            <Route element={<CustomerOriginGuard />}>
              <Route element={<PublicOnlyRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              </Route>

              <Route path="/signup/complete" element={<CompleteSignupPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/accounts" element={<AccountsPage />} />
                  <Route
                    path="/credit-accounts/:accountNumber"
                    element={<CreditAccountPage />}
                  />
                  <Route path="/cards" element={<CardsPage />} />
                  <Route path="/cards/all" element={<AllCardsPage />} />
                  <Route path="/loans" element={<LoansPage />} />
                  <Route
                    path="/loans/:loanReference"
                    element={<LoanDetailPage />}
                  />
                  <Route path="/applications" element={<ApplicationsPage />} />
                  <Route path="/transactions" element={<TransactionsPage />} />
                  <Route path="/inbox" element={<InboxPage />} />
                  <Route path="/merchant" element={<MerchantPage />} />
                  <Route path="/security" element={<SecurityPage />} />
                </Route>
              </Route>
            </Route>

            <Route element={<AdminOriginGuard />}>
              <Route element={<AdminPublicOnlyRoute />}>
                <Route
                  path="/admin/login"
                  element={
                    <Suspense fallback={<AdminChunkFallback />}>
                      <AdminLoginPage />
                    </Suspense>
                  }
                />
              </Route>

              <Route element={<AdminProtectedRoute />}>
                <Route
                  path="/admin"
                  element={
                    <Suspense fallback={<AdminChunkFallback />}>
                      <AdminShell />
                    </Suspense>
                  }
                >
                  <Route
                    index
                    element={<Navigate to="/admin/applications" replace />}
                  />
                  <Route
                    path="applications"
                    element={<AdminApplicationsPage />}
                  />
                  <Route
                    path="applications/:applicationReference"
                    element={<AdminApplicationDetailPage />}
                  />
                  <Route path="customers" element={<AdminCustomersPage />} />
                  <Route
                    path="customers/:customerReference"
                    element={<AdminCustomerDetailPage />}
                  />
                  <Route path="finance" element={<AdminFinancePage />} />
                  <Route path="audit-log" element={<AdminAuditLogPage />} />
                  <Route path="operations" element={<AdminOperationsPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster theme="dark" position="top-right" richColors closeButton />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
