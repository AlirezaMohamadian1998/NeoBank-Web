import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Landmark, Plus } from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import { loansApi, type LoanSummaryResponse } from '@/api/loans';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { ApplyLoanModal } from '@/components/loans/LoanModals';

export function LoansPage() {
  const navigate = useNavigate();
  const [applyOpen, setApplyOpen] = useState(false);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const loansQuery = useQuery({
    queryKey: ['loans'],
    queryFn: () => loansApi.list({ page: 0, size: 50 }),
  });

  const accounts = accountsQuery.data ?? [];
  const hasCurrentAccount = accounts.some(
    (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
  );
  const loans = loansQuery.data?.content ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Loans
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Review active loans, installment schedules, manual repayments, and early
            payoff quotes.
          </p>
        </div>
        <Button
          onClick={() => setApplyOpen(true)}
          disabled={!hasCurrentAccount}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Apply for loan
        </Button>
      </div>

      {loansQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      ) : loansQuery.isError ? (
        <RetryCountdownAlert error={loansQuery.error} />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={<Landmark className="h-5 w-5" />}
          title="No loans yet"
          description="Apply for a fixed-rate personal loan disbursed directly into one of your active Current accounts."
          action={
            <Button
              onClick={() => setApplyOpen(true)}
              disabled={!hasCurrentAccount}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Apply for loan
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {loans.map((loan: LoanSummaryResponse) => {
            const isPaidOff = loan.status === 'PAID_OFF';
            return (
              <Card key={loan.loanReference} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="tabular-nums">
                        {formatCurrency(loan.principal, loan.currency)} Loan
                      </CardTitle>
                      <CardDescription className="mt-1 text-xs tabular-nums">
                        {loan.termMonths} months ·{' '}
                        {formatPercent((loan.annualInterestRate ?? 0) * 100)} APR · Ref{' '}
                        {loan.loanReference?.slice(0, 8)}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {loan.overdue && <StatusBadge status="OVERDUE" />}
                      {isPaidOff && (
                        <span className="text-xs font-medium text-[#475569]">
                          Paid off
                        </span>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div>
                    <p className="text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
                      {formatCurrency(loan.outstandingPrincipal, loan.currency)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      Outstanding principal
                    </p>
                  </div>

                  {!isPaidOff && loan.nextDueDate && (
                    <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs tabular-nums">
                      <span className="text-[#475569]">
                        Next installment ({formatDateOnly(loan.nextDueDate)})
                      </span>
                      <span className="font-semibold text-[#0F172A]">
                        {formatCurrency(loan.nextInstallmentAmount, loan.currency)}
                      </span>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="border-t border-[#E2E8F0] pt-4">
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link to={`/loans/${loan.loanReference}`}>
                      View schedule &amp; manage
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <ApplyLoanModal
        accounts={accounts}
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onCreated={(created) => {
          if (created.loanReference) {
            navigate(`/loans/${created.loanReference}`);
          }
        }}
      />
    </div>
  );
}
