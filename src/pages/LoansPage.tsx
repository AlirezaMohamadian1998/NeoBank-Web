import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, Landmark, Plus } from 'lucide-react';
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
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { ApplyLoanModal } from '@/components/loans/LoanModals';
import { LoanStatusIndicator } from '@/components/loans/LoanStatusIndicators';

const LOANS_PAGE_SIZE = 6;

export function LoansPage() {
  const navigate = useNavigate();
  const [applyOpen, setApplyOpen] = useState(false);
  const [page, setPage] = useState(0);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const loansQuery = useQuery({
    queryKey: ['loans', page],
    queryFn: () => loansApi.list({ page, size: LOANS_PAGE_SIZE }),
  });

  const accounts = accountsQuery.data ?? [];
  const hasCurrentAccount = accounts.some(
    (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
  );
  const loans = loansQuery.data?.content ?? [];
  const pageInfo = loansQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Loans
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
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
            const principal = loan.principal ?? 0;
            const outstanding = loan.outstandingPrincipal ?? 0;
            const repaidPercent = isPaidOff
              ? 100
              : principal > 0
                ? Math.min(
                    100,
                    Math.max(0, ((principal - outstanding) / principal) * 100),
                  )
                : 0;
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
                    <LoanStatusIndicator
                      status={loan.status}
                      overdue={loan.overdue}
                    />
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div>
                    <p className="text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                      {formatCurrency(loan.outstandingPrincipal, loan.currency)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      Outstanding principal
                    </p>
                  </div>

                  {/* Subtle principal-repaid progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8] tabular-nums">
                      <span>Principal repaid</span>
                      <span>{Math.round(repaidPercent)}%</span>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                      role="progressbar"
                      aria-valuenow={Math.round(repaidPercent)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Principal repaid"
                    >
                      <div
                        className="h-full rounded-full bg-[#10B981] transition-all"
                        style={{ width: `${repaidPercent}%` }}
                      />
                    </div>
                  </div>

                  {!isPaidOff && loan.nextDueDate && (
                    <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#161F31] px-3 py-2 text-xs tabular-nums">
                      <span className="text-[#94A3B8]">
                        Next installment ({formatDateOnly(loan.nextDueDate)})
                      </span>
                      <span className="font-semibold text-[#F8FAFC]">
                        {formatCurrency(loan.nextInstallmentAmount, loan.currency)}
                      </span>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="border-t border-white/[0.08] pt-4">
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

      {!loansQuery.isLoading && !loansQuery.isError && totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
          <span className="tabular-nums">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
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
