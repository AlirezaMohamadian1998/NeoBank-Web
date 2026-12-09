import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/auth/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from '@/auth/RouteGuards';
import { AppShell } from '@/components/AppShell';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { CompleteSignupPage } from '@/pages/auth/CompleteSignupPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AccountsPage } from '@/pages/AccountsPage';
import { SecurityPage } from '@/pages/SecurityPage';
import { EmptyState } from '@/components/EmptyState';
import { CreditCard, Landmark, ArrowLeftRight } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function ComingSoonPlaceholder({
  title,
  icon,
}: {
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description="This section is being built in the upcoming milestone."
    />
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            <Route path="/signup/complete" element={<CompleteSignupPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/accounts" element={<AccountsPage />} />
                <Route
                  path="/cards"
                  element={
                    <ComingSoonPlaceholder
                      title="Cards"
                      icon={<CreditCard className="h-5 w-5" />}
                    />
                  }
                />
                <Route
                  path="/loans"
                  element={
                    <ComingSoonPlaceholder
                      title="Loans"
                      icon={<Landmark className="h-5 w-5" />}
                    />
                  }
                />
                <Route
                  path="/transactions"
                  element={
                    <ComingSoonPlaceholder
                      title="Transactions"
                      icon={<ArrowLeftRight className="h-5 w-5" />}
                    />
                  }
                />
                <Route path="/security" element={<SecurityPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
