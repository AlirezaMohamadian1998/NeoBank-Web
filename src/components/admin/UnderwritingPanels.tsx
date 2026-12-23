import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Landmark,
  TrendingUp,
} from 'lucide-react';
import { adminApi, type AccountCashFlowResponse } from '@/api/admin';
import type { CreditStatementResponse } from '@/api/creditAccounts';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { getAccountTypeLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { InstallmentStatusIndicator } from '@/components/loans/LoanStatusIndicators';

const CashFlowBarChart = lazy(() => import('./CashFlowBarChart'));

const INSPECTOR_PAGE_SIZE = 12;

const UTC_MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const UTC_SHORT_MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const UTC_SHORT_MONTH_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
});

function parseYearMonth(monthStr?: string): { year: number; month: number } | null {
  if (!monthStr) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

function formatYearMonthUtc(monthStr?: string): string | null {
  const parsed = parseYearMonth(monthStr);
  if (!parsed) return null;
  return UTC_MONTH_YEAR_FORMATTER.format(
    new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
  );
}

function formatShortMonthYearUtc(monthStr?: string): string {
  const parsed = parseYearMonth(monthStr);
  if (!parsed) return monthStr ?? '';
  return UTC_SHORT_MONTH_YEAR_FORMATTER.format(
    new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
  );
}

function formatCompactMonthYearUtc(monthStr?: string): string {
  const parsed = parseYearMonth(monthStr);
  if (!parsed) return monthStr ?? '';
  const monthName = UTC_SHORT_MONTH_FORMATTER.format(
    new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
  );
  return `${monthName} '${String(parsed.year).slice(-2)}`;
}

function getUtcMonthBounds(
  monthStr: string,
): { dateFrom: string; dateTo: string } | null {
  const parsed = parseYearMonth(monthStr);
  if (!parsed) return null;
  const { year, month } = parsed;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  return {
    dateFrom: `${year}-${mm}-01`,
    dateTo: `${year}-${mm}-${dd}`,
  };
}

function buildMonthTransactionsHref(
  customerReference: string,
  accountNumber: string | undefined,
  monthStr: string,
): string | null {
  const bounds = getUtcMonthBounds(monthStr);
  if (!bounds) return null;
  const params = new URLSearchParams({
    tab: 'transactions',
    dateFrom: bounds.dateFrom,
    dateTo: bounds.dateTo,
  });
  if (accountNumber) {
    params.set('accountNumber', accountNumber);
  }
  return `/admin/customers/${encodeURIComponent(customerReference)}?${params.toString()}`;
}

/* ─── Lazy Loan Installments Inspector Sheet ───────────────────────────────── */

function LoanInstallmentsInspectorSheet({
  customerReference,
  loan,
  onClose,
}: {
  customerReference: string;
  loan: {
    loanReference: string;
    currency?: string;
    principal?: number;
    focus: 'late' | 'overdue';
  } | null;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const open = Boolean(loan);

  useEffect(() => {
    setPage(0);
  }, [loan?.loanReference]);

  const query = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'loans',
      loan?.loanReference,
      'installments',
      page,
    ],
    queryFn: () =>
      adminApi.getCustomerLoanInstallments(
        customerReference,
        loan!.loanReference,
        { page, size: INSPECTOR_PAGE_SIZE },
      ),
    enabled: open && Boolean(customerReference) && Boolean(loan?.loanReference),
  });

  const items = query.data?.content ?? [];
  const pageInfo = query.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Loan installment schedule</SheetTitle>
          <SheetDescription className="tabular-nums">
            {loan?.principal !== undefined
              ? `${formatCurrency(loan.principal, loan.currency)} · `
              : ''}
            Ref {loan?.loanReference.slice(0, 14)} — showing all installments (
            {loan?.focus === 'overdue' ? 'overdue and late' : 'late and overdue'}{' '}
            rows highlighted).
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          {query.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : query.isError ? (
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          ) : items.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No installments found.</p>
          ) : (
            <>
              <div className="rounded-lg border border-white/[0.08] overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Due / Paid</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Fees</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((inst) => {
                      const isOverdue = inst.status === 'OVERDUE';
                      const isLate = (inst.daysLate ?? 0) > 0;
                      const fees =
                        (inst.lateFee ?? 0) + (inst.penaltyInterest ?? 0);
                      const rowHighlight = isOverdue
                        ? 'bg-[rgba(251,113,133,0.10)]'
                        : isLate
                          ? 'bg-[rgba(251,191,36,0.08)]'
                          : '';
                      return (
                        <TableRow
                          key={inst.installmentNumber}
                          className={rowHighlight}
                        >
                          <TableCell className="tabular-nums font-medium">
                            {inst.installmentNumber}
                          </TableCell>
                          <TableCell className="tabular-nums text-xs">
                            <div>{formatDateOnly(inst.dueDate)}</div>
                            {inst.paidOn && (
                              <div className="text-xs text-[#94A3B8]">
                                Paid {formatDateOnly(inst.paidOn)}
                                {isLate && (
                                  <span className="ml-1 font-medium text-[#FBBF24]">
                                    ({inst.daysLate}d late)
                                  </span>
                                )}
                              </div>
                            )}
                            {!inst.paidOn && isLate && (
                              <div className="text-xs font-medium text-[#FB7185]">
                                {inst.daysLate}d past due
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-medium">
                            {formatCurrency(inst.amount, loan?.currency)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-xs">
                            {fees > 0 ? (
                              <span className="text-[#FB7185]">
                                {formatCurrency(fees, loan?.currency)}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <InstallmentStatusIndicator status={inst.status} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span className="tabular-nums">
                  Showing {items.length} of {totalElements} installments · Page{' '}
                  {page + 1} of {Math.max(1, totalPages)}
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
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ─── Lazy Credit Statements Inspector Sheet ───────────────────────────────── */

function CreditStatementsInspectorSheet({
  customerReference,
  account,
  onClose,
}: {
  customerReference: string;
  account: {
    accountNumber: string;
    currency?: string;
  } | null;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const open = Boolean(account);

  useEffect(() => {
    setPage(0);
  }, [account?.accountNumber]);

  const query = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'credit-accounts',
      account?.accountNumber,
      'statements',
      page,
    ],
    queryFn: () =>
      adminApi.getCustomerCreditAccountStatements(
        customerReference,
        account!.accountNumber,
        { page, size: INSPECTOR_PAGE_SIZE },
      ),
    enabled:
      open && Boolean(customerReference) && Boolean(account?.accountNumber),
  });

  const items: CreditStatementResponse[] = query.data?.content ?? [];
  const pageInfo = query.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Credit account statements</SheetTitle>
          <SheetDescription className="tabular-nums">
            Account {account?.accountNumber} ({account?.currency}) — showing all
            statements (missed and partially paid rows highlighted).
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          {query.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
            </div>
          ) : query.isError ? (
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          ) : items.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No statements yet.</p>
          ) : (
            <>
              <div className="space-y-2">
                {items.map((stmt) => {
                  const isMissed = stmt.paymentOutcome === 'MISSED';
                  const isPartial = stmt.paymentOutcome === 'PARTIALLY_PAID';
                  const highlight = isMissed
                    ? 'border-[#FB7185]/35 bg-[rgba(251,113,133,0.10)]'
                    : isPartial
                      ? 'border-[#FBBF24]/30 bg-[rgba(251,191,36,0.08)]'
                      : 'border-white/[0.08] bg-[#161F31]';
                  return (
                    <div
                      key={stmt.statementReference}
                      className={`rounded-lg border p-3.5 text-xs space-y-1.5 tabular-nums ${highlight}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {formatDateOnly(stmt.periodStart)} –{' '}
                          {formatDateOnly(stmt.statementDate)}
                        </span>
                        {stmt.paymentOutcome && (
                          <StatusBadge status={stmt.paymentOutcome} />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#94A3B8]">
                        <span>
                          Closing:{' '}
                          <strong className="font-medium text-[#F8FAFC]">
                            {formatCurrency(stmt.closingBalance, stmt.currency)}
                          </strong>
                        </span>
                        <span>
                          Min due:{' '}
                          <strong className="font-medium text-[#F8FAFC]">
                            {formatCurrency(stmt.minimumPayment, stmt.currency)}
                          </strong>
                        </span>
                        <span>
                          Paid:{' '}
                          <strong className="font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              stmt.paymentsTowardStatement ?? 0,
                              stmt.currency,
                            )}
                          </strong>
                        </span>
                        {stmt.dueDate && (
                          <span>Due {formatDateOnly(stmt.dueDate)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span className="tabular-nums">
                  Showing {items.length} of {totalElements} statements · Page{' '}
                  {page + 1} of {Math.max(1, totalPages)}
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
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ─── Credit History Panel ─────────────────────────────────────────────────── */

export function CreditHistoryPanel({
  customerReference,
  enabled = true,
}: {
  customerReference: string;
  enabled?: boolean;
}) {
  const [inspectedLoan, setInspectedLoan] = useState<{
    loanReference: string;
    currency?: string;
    principal?: number;
    focus: 'late' | 'overdue';
  } | null>(null);
  const [inspectedCreditAccount, setInspectedCreditAccount] = useState<{
    accountNumber: string;
    currency?: string;
  } | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'credit-history'],
    queryFn: () => adminApi.getCustomerCreditHistory(customerReference),
    enabled: enabled && Boolean(customerReference),
  });

  const loans = query.data?.loans ?? [];
  const creditAccounts = query.data?.creditAccounts ?? [];

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            Credit history
          </CardTitle>
          <CardDescription className="text-xs">
            Loan repayment track record and monthly credit-card statement
            outcomes. Click late, overdue, or missed counts to inspect records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {query.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ) : query.isError ? (
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          ) : loans.length === 0 && creditAccounts.length === 0 ? (
            <EmptyState
              className="py-8"
              icon={<CreditCard className="h-5 w-5" />}
              title="No prior credit history"
              description="This customer has no existing loans or credit accounts on file."
            />
          ) : (
            <>
              {/* Loans */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Loans ({loans.length})
                </h3>
                {loans.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">No loans on record.</p>
                ) : (
                  <div className="space-y-2.5">
                    {loans.map((loan) => (
                      <div
                        key={loan.loanReference}
                        className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs space-y-2 tabular-nums"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {formatCurrency(loan.principal, loan.currency)} ·{' '}
                            {loan.termMonths}m @{' '}
                            {formatPercent((loan.annualInterestRate ?? 0) * 100)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {(loan.overdueInstallments ?? 0) > 0 && (
                              <StatusBadge status="OVERDUE" />
                            )}
                            <StatusBadge status={loan.status} />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[#94A3B8] sm:grid-cols-4">
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Outstanding
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(
                                loan.outstandingPrincipal,
                                loan.currency,
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Paid / Late
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {loan.installmentsPaid ?? 0} paid ·{' '}
                              {loan.loanReference ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspectedLoan({
                                      loanReference: loan.loanReference!,
                                      currency: loan.currency,
                                      principal: loan.principal,
                                      focus: 'late',
                                    })
                                  }
                                  className={`cursor-pointer underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] rounded-sm ${
                                    (loan.lateInstallments ?? 0) > 0
                                      ? 'text-[#FBBF24]'
                                      : 'text-[#CBD5E1]'
                                  }`}
                                >
                                  {loan.lateInstallments ?? 0} late
                                </button>
                              ) : (
                                <span>{loan.lateInstallments ?? 0} late</span>
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Overdue / DPD
                            </span>
                            {loan.loanReference ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedLoan({
                                    loanReference: loan.loanReference!,
                                    currency: loan.currency,
                                    principal: loan.principal,
                                    focus: 'overdue',
                                  })
                                }
                                className={`cursor-pointer font-medium underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] rounded-sm ${
                                  (loan.overdueInstallments ?? 0) > 0 ||
                                  (loan.daysPastDue ?? 0) > 0
                                    ? 'text-[#FB7185]'
                                    : 'text-[#F8FAFC]'
                                }`}
                              >
                                {loan.overdueInstallments ?? 0} (
                                {loan.daysPastDue ?? 0}d)
                              </button>
                            ) : (
                              <span
                                className={`font-medium ${
                                  (loan.overdueInstallments ?? 0) > 0 ||
                                  (loan.daysPastDue ?? 0) > 0
                                    ? 'text-[#FB7185]'
                                    : 'text-[#F8FAFC]'
                                }`}
                              >
                                {loan.overdueInstallments ?? 0} (
                                {loan.daysPastDue ?? 0}d)
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Disbursed
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {loan.disbursedOn
                                ? formatDateOnly(loan.disbursedOn)
                                : '—'}
                            </span>
                          </div>
                        </div>
                        {((loan.lateFees ?? 0) > 0 ||
                          (loan.penaltyInterestCharges ?? 0) > 0) && (
                          <p className="text-xs text-[#FB7185]">
                            Late fees: {loan.lateFees ?? 0} · Penalty interest
                            charges: {loan.penaltyInterestCharges ?? 0}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Credit Accounts */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Credit accounts ({creditAccounts.length})
                </h3>
                {creditAccounts.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    No credit accounts on record.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {creditAccounts.map((acc) => (
                      <div
                        key={acc.creditAccountNumber}
                        className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs space-y-2 tabular-nums"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {acc.creditAccountNumber} ({acc.currency})
                          </span>
                          <StatusBadge status={acc.status} />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[#94A3B8] sm:grid-cols-3">
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Limit
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(acc.creditLimit, acc.currency)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Owed
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(acc.owed, acc.currency)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-xs text-[#94A3B8]">
                              Available
                            </span>
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(acc.availableCredit, acc.currency)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-white/[0.08] pt-2 text-xs text-[#94A3B8]">
                          <span>Statements: {acc.statementCount ?? 0}</span>
                          <span className="text-[#10B981]">
                            Paid in full: {acc.statementsPaidInFull ?? 0}
                          </span>
                          <span className="text-[#FBBF24]">
                            Partial: {acc.statementsPartiallyPaid ?? 0}
                          </span>
                          {acc.creditAccountNumber ? (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedCreditAccount({
                                  accountNumber: acc.creditAccountNumber!,
                                  currency: acc.currency,
                                })
                              }
                              className={`cursor-pointer underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] rounded-sm ${
                                (acc.statementsMissed ?? 0) > 0
                                  ? 'text-[#FB7185] font-medium'
                                  : 'text-[#CBD5E1]'
                              }`}
                            >
                              Missed: {acc.statementsMissed ?? 0}
                            </button>
                          ) : (
                            <span
                              className={
                                (acc.statementsMissed ?? 0) > 0
                                  ? 'text-[#FB7185] font-medium'
                                  : ''
                              }
                            >
                              Missed: {acc.statementsMissed ?? 0}
                            </span>
                          )}
                          <span>Open: {acc.statementsOpen ?? 0}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <LoanInstallmentsInspectorSheet
        customerReference={customerReference}
        loan={inspectedLoan}
        onClose={() => setInspectedLoan(null)}
      />

      <CreditStatementsInspectorSheet
        customerReference={customerReference}
        account={inspectedCreditAccount}
        onClose={() => setInspectedCreditAccount(null)}
      />
    </>
  );
}

/* ─── Cash Flow Panel (last 12 months + current, or since opening) ────────── */

export function CashFlowPanel({
  customerReference,
  enabled = true,
}: {
  customerReference: string;
  enabled?: boolean;
}) {
  const navigate = useNavigate();
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0);

  useEffect(() => {
    setSelectedAccountIdx(0);
  }, [customerReference]);

  const query = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'cash-flow'],
    queryFn: () => adminApi.getCustomerCashFlow(customerReference),
    enabled: enabled && Boolean(customerReference),
  });

  const accounts: AccountCashFlowResponse[] = query.data ?? [];
  const safeIdx = Math.min(selectedAccountIdx, Math.max(0, accounts.length - 1));
  const selectedAccount = accounts[safeIdx];
  const rawMonths = selectedAccount?.months ?? [];
  const chartData = rawMonths.map((m) => {
    const month = m.month ?? '';
    return {
      month,
      label: formatShortMonthYearUtc(month),
      shortLabel: formatCompactMonthYearUtc(month),
      moneyIn: m.moneyIn ?? 0,
      moneyOut: m.moneyOut ?? 0,
    };
  });
  const openedMonthLabel =
    rawMonths.length > 0 && rawMonths.length < 13
      ? formatYearMonthUtc(rawMonths[0]?.month)
      : null;

  const handleMonthDrilldown = (monthStr: string) => {
    const href = buildMonthTransactionsHref(
      customerReference,
      selectedAccount?.accountNumber,
      monthStr,
    );
    if (href) {
      navigate(href);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          Cash flow, last 12 months
        </CardTitle>
        <CardDescription className="text-xs">
          Monthly inflows and outflows per deposit account (never summed across
          currencies). Click any month bar or row to inspect its transactions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-48 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : query.isError ? (
          <RetryCountdownAlert
            error={query.error}
            onRetry={() => void query.refetch()}
            isRetrying={query.isFetching}
          />
        ) : accounts.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<TrendingUp className="h-5 w-5" />}
            title="No deposit account cash flow"
            description="No deposit accounts with cash-flow activity were found for this customer."
          />
        ) : (
          <>
            {/* Account selector pills (keeps each currency distinct) */}
            <div className="flex flex-wrap gap-2">
              {accounts.map((acc, idx) => (
                <button
                  key={acc.accountNumber ?? idx}
                  type="button"
                  onClick={() => setSelectedAccountIdx(idx)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                    idx === safeIdx
                      ? 'border-[#F8FAFC] bg-[#F8FAFC] text-[#090D16]'
                      : 'border-white/[0.08] bg-[#161F31] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {getAccountTypeLabel(acc.accountType)} · {acc.accountNumber} (
                  {acc.currency})
                </button>
              ))}
            </div>

            {selectedAccount && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-[#F8FAFC]">
                      {selectedAccount.accountNumber} ({selectedAccount.currency})
                    </span>
                    <StatusBadge status={selectedAccount.status} />
                    {openedMonthLabel && (
                      <span className="text-[#94A3B8]">
                        · Opened in {openedMonthLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-[#94A3B8]">
                    Balance:{' '}
                    <strong className="font-semibold text-[#F8FAFC]">
                      {formatCurrency(
                        selectedAccount.balance,
                        selectedAccount.currency,
                      )}
                    </strong>
                  </span>
                </div>

                {/* Lazy-loaded Recharts Bar Chart */}
                <Suspense fallback={<Skeleton className="h-52 w-full rounded-lg" />}>
                  <CashFlowBarChart
                    data={chartData}
                    currency={selectedAccount.currency}
                    onSelectMonth={handleMonthDrilldown}
                  />
                </Suspense>

                {/* Compact monthly table */}
                <div className="max-h-56 overflow-y-auto rounded-lg border border-white/[0.08]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Money in</TableHead>
                        <TableHead className="text-right">Money out</TableHead>
                        <TableHead className="text-right">Net</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {chartData.map((row) => {
                        const net = row.moneyIn - row.moneyOut;
                        const drillHref = buildMonthTransactionsHref(
                          customerReference,
                          selectedAccount.accountNumber,
                          row.month,
                        );
                        return (
                          <TableRow key={row.month}>
                            <TableCell className="tabular-nums font-medium whitespace-nowrap">
                              {drillHref ? (
                                <Link
                                  to={drillHref}
                                  className="inline-flex items-center gap-1 text-[#F8FAFC] hover:text-[#38BDF8] underline-offset-4 hover:underline"
                                >
                                  <span>{row.label}</span>
                                  <ArrowUpRight
                                    className="h-3 w-3 text-[#94A3B8]"
                                    aria-hidden="true"
                                  />
                                </Link>
                              ) : (
                                row.label
                              )}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums ${
                                row.moneyIn > 0
                                  ? 'text-[#10B981]'
                                  : 'text-[#94A3B8]'
                              }`}
                            >
                              {row.moneyIn > 0
                                ? `+${formatCurrency(row.moneyIn, selectedAccount.currency)}`
                                : formatCurrency(0, selectedAccount.currency)}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums ${
                                row.moneyOut > 0
                                  ? 'text-[#CBD5E1]'
                                  : 'text-[#94A3B8]'
                              }`}
                            >
                              {row.moneyOut > 0
                                ? `−${formatCurrency(row.moneyOut, selectedAccount.currency)}`
                                : formatCurrency(0, selectedAccount.currency)}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums font-medium ${
                                net > 0
                                  ? 'text-[#10B981]'
                                  : net < 0
                                    ? 'text-[#FB7185]'
                                    : 'text-[#94A3B8]'
                              }`}
                            >
                              {net > 0
                                ? `+${formatCurrency(net, selectedAccount.currency)}`
                                : net < 0
                                  ? `−${formatCurrency(Math.abs(net), selectedAccount.currency)}`
                                  : formatCurrency(0, selectedAccount.currency)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
