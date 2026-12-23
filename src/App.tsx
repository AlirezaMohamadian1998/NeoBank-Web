import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/auth/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from '@/auth/RouteGuards';
import { AppShell } from '@/components/AppShell';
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
        <AuthProvider>
          <Routes>
            {/* Public animated landing page */}
            <Route path="/" element={<LandingPage />} />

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
                <Route path="/loans/:loanReference" element={<LoanDetailPage />} />
                <Route path="/applications" element={<ApplicationsPage />} />
                <Route path="/transactions" element={<TransactionsPage />} />
                <Route path="/inbox" element={<InboxPage />} />
                <Route path="/merchant" element={<MerchantPage />} />
                <Route path="/security" element={<SecurityPage />} />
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
