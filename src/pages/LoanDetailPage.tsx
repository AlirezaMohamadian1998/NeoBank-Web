import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Receipt,
  Settings2,
} from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import { loansApi, type LoanInstallmentResponse } from '@/api/loans';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import {
  ChangeRepaymentAccountModal,
  LoanPayoffModal,
  LoanRepaymentModal,
} from '@/components/loans/LoanModals';
import {
  InstallmentStatusIndicator,
  LoanStatusIndicator,
} from '@/components/loans/LoanStatusIndicators';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';

export function LoanDetailPage() {
  const { loanReference } = useParams<{ loanReference: string }>();
  const [page, setPage] = useState(0);

  const [repayOpen, setRepayOpen] = useState(false);
  const [changeAccountOpen, setChangeAccountOpen] = useState(false);
  const [payoffOpen, setPayoffOpen] = useState(false);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const loanQuery = useQuery({
    queryKey: ['loans', loanReference],
    queryFn: () => loansApi.get(loanReference!),
    enabled: Boolean(loanReference),
  });

  const installmentsQuery = useQuery({
    queryKey: ['loans', loanReference, 'installments', page],
    queryFn: () =>
      loansApi.listInstallments(loanReference!, { page, size: 12 }),
    enabled: Boolean(loanReference),
  });

  const loan = loanQuery.data;
  const accounts = accountsQuery.data ?? [];
  const isActive = loan?.status === 'ACTIVE';

  const installments = installmentsQuery.data?.content ?? [];
  const pageInfo = installmentsQuery.data?.page;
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
      <div>
        <Link
          to="/loans"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to loans
        </Link>
      </div>

      {loanQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : loanQuery.isError ? (
        <RetryCountdownAlert
          error={loanQuery.error}
          onRetry={() => void loanQuery.refetch()}
          isRetrying={loanQuery.isFetching}
        />
      ) : loan ? (
        <>
          {/* Header & primary actions */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {formatCurrency(loan.principal, loan.currency)} Personal Loan
                </h1>
                <LoanStatusIndicator
                  status={loan.status}
                  overdue={loan.overdue}
                />
              </div>
              <p className="mt-1 text-sm text-[#94A3B8] tabular-nums break-words">
                Reference <span className="break-all">{loan.loanReference}</span> · {loan.termMonths} monthly installments ·{' '}
                {formatPercent((loan.annualInterestRate ?? 0) * 100)} fixed APR
              </p>
            </div>

            {isActive && (
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => setRepayOpen(true)}>Make repayment</Button>
                <Button variant="outline" onClick={() => setPayoffOpen(true)}>
                  Pay off early
                </Button>
              </div>
            )}
          </div>

          {/* Key metrics */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Outstanding principal
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                  {formatCurrency(loan.outstandingPrincipal, loan.currency)}
                </p>
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Regular installment
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                  {formatCurrency(loan.installmentAmount, loan.currency)}
                </p>
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Next due date
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {loan.nextDueDate ? formatDateOnly(loan.nextDueDate) : '—'}
                </p>
                {loan.nextInstallmentAmount !== undefined &&
                  loan.nextInstallmentAmount !== null && (
                    <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums break-words">
                      {formatCurrency(loan.nextInstallmentAmount, loan.currency)} due
                    </p>
                  )}
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <CardDescription className="text-xs uppercase tracking-wider">
                    Repayment account
                  </CardDescription>
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => setChangeAccountOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#F8FAFC] underline-offset-4 hover:underline"
                    >
                      <Settings2 className="h-3 w-3" aria-hidden="true" />
                      Change
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-xs sm:text-sm font-semibold text-[#F8FAFC] tabular-nums whitespace-nowrap">
                  {loan.repaymentAccountNumber}
                </p>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  <span className="block">Disbursed to</span>
                  <span className="block tabular-nums whitespace-nowrap">
                    {loan.disbursementAccountNumber}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Installment schedule */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                  Installment schedule
                </CardTitle>
                <CardDescription className="mt-1">
                  Monthly breakdown of principal, interest, and any applicable late fees.
                </CardDescription>
              </div>
              {pageInfo && (
                <span className="text-xs text-[#94A3B8] tabular-nums">
                  {pageInfo.totalElements ?? 0} installments
                </span>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {installmentsQuery.isLoading ? (
                <div className="p-6 space-y-2.5">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : installmentsQuery.isError ? (
                <div className="p-6">
                  <RetryCountdownAlert
                    error={installmentsQuery.error}
                    onRetry={() => void installmentsQuery.refetch()}
                    isRetrying={installmentsQuery.isFetching}
                  />
                </div>
              ) : (
                <>
                  {/* Mobile compact stacked rows */}
                  <div className="divide-y divide-white/[0.08] border-t border-white/[0.08] md:hidden">
                    {installments.map((inst: LoanInstallmentResponse) => {
                      const fees =
                        (inst.lateFee ?? 0) + (inst.penaltyInterest ?? 0);
                      const txRef = inst.repaymentTransactionReference ?? null;
                      const isClickable = Boolean(txRef);
                      return (
                        <div
                          key={inst.installmentNumber}
                          onClick={
                            isClickable
                              ? () => setSelectedTxRef(txRef)
                              : undefined
                          }
                          className={`p-4 space-y-2 tabular-nums ${
                            isClickable
                              ? 'cursor-pointer transition-colors hover:bg-white/[0.04]'
                              : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F8FAFC]">
                                #{inst.installmentNumber} ·{' '}
                                {formatDateOnly(inst.dueDate)}
                              </p>
                              {inst.paidOn && (
                                <p className="text-xs text-[#94A3B8]">
                                  Paid {formatDateOnly(inst.paidOn)}
                                  {(inst.daysLate ?? 0) > 0 && (
                                    <span className="ml-1 font-medium text-[#FB7185]">
                                      ({inst.daysLate}d late)
                                    </span>
                                  )}
                                </p>
                              )}
                              {!inst.paidOn && (inst.daysLate ?? 0) > 0 && (
                                <p className="text-xs font-medium text-[#FB7185]">
                                  {inst.daysLate}d late
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-semibold text-[#F8FAFC]">
                                {formatCurrency(inst.amount, loan.currency)}
                              </span>
                              {isClickable && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTxRef(txRef);
                                  }}
                                  className="inline-flex cursor-pointer items-center justify-center rounded-md p-1 text-[#94A3B8] hover:bg-white/10 hover:text-[#F8FAFC]"
                                  aria-label={`View repayment receipt for installment ${inst.installmentNumber}`}
                                >
                                  <Receipt
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                            <span>
                              Principal{' '}
                              {formatCurrency(
                                inst.principalAmount,
                                loan.currency,
                              )}{' '}
                              · Interest{' '}
                              {formatCurrency(
                                inst.interestAmount,
                                loan.currency,
                              )}
                              {fees > 0 && (
                                <span className="text-[#FB7185]">
                                  {' '}
                                  · Fees {formatCurrency(fees, loan.currency)}
                                </span>
                              )}
                            </span>
                            <InstallmentStatusIndicator status={inst.status} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop full table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Due date</TableHead>
                          <TableHead className="text-right">Principal</TableHead>
                          <TableHead className="text-right">Interest</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-right">Fees / Penalty</TableHead>
                          <TableHead className="text-right">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {installments.map((inst: LoanInstallmentResponse) => {
                          const fees =
                            (inst.lateFee ?? 0) + (inst.penaltyInterest ?? 0);
                          const txRef = inst.repaymentTransactionReference ?? null;
                          const isClickable = Boolean(txRef);
                          return (
                            <TableRow
                              key={inst.installmentNumber}
                              onClick={
                                isClickable
                                  ? () => setSelectedTxRef(txRef)
                                  : undefined
                              }
                              className={
                                isClickable
                                  ? 'cursor-pointer transition-colors hover:bg-white/[0.04]'
                                  : undefined
                              }
                            >
                              <TableCell className="tabular-nums font-medium">
                                {inst.installmentNumber}
                              </TableCell>
                              <TableCell className="tabular-nums whitespace-nowrap">
                                <div>{formatDateOnly(inst.dueDate)}</div>
                                {inst.paidOn && (
                                  <div className="text-xs text-[#94A3B8]">
                                    Paid {formatDateOnly(inst.paidOn)}
                                    {(inst.daysLate ?? 0) > 0 && (
                                      <span className="ml-1.5 font-medium text-[#FB7185]">
                                        ({inst.daysLate}d late)
                                      </span>
                                    )}
                                  </div>
                                )}
                                {!inst.paidOn && (inst.daysLate ?? 0) > 0 && (
                                  <div className="text-xs font-medium text-[#FB7185]">
                                    {inst.daysLate}d late
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatCurrency(inst.principalAmount, loan.currency)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatCurrency(inst.interestAmount, loan.currency)}
                              </TableCell>
                              <TableCell className="text-right font-semibold tabular-nums">
                                {formatCurrency(inst.amount, loan.currency)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {fees > 0 ? (
                                  <span className="font-medium text-[#FB7185]">
                                    {formatCurrency(fees, loan.currency)}
                                  </span>
                                ) : (
                                  <span className="text-[#94A3B8]">—</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <InstallmentStatusIndicator status={inst.status} />
                                  {isClickable && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTxRef(txRef);
                                      }}
                                      className="inline-flex cursor-pointer items-center justify-center rounded-md p-1 text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
                                      aria-label={`View repayment receipt for installment ${inst.installmentNumber}`}
                                      title="View repayment receipt"
                                    >
                                      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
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
                </>
              )}
            </CardContent>
          </Card>

          <LoanRepaymentModal
            loan={loan}
            open={repayOpen}
            onOpenChange={setRepayOpen}
          />

          <ChangeRepaymentAccountModal
            loan={loan}
            accounts={accounts}
            open={changeAccountOpen}
            onOpenChange={setChangeAccountOpen}
          />

          <LoanPayoffModal
            loan={loan}
            accounts={accounts}
            open={payoffOpen}
            onOpenChange={setPayoffOpen}
          />

          <TransactionDetailDrawer
            transactionReference={selectedTxRef}
            open={Boolean(selectedTxRef)}
            onOpenChange={(open) => {
              if (!open) setSelectedTxRef(null);
            }}
            onSelectReference={(ref) => setSelectedTxRef(ref)}
          />
        </>
      ) : (
        <div className="flex items-center gap-2 text-sm text-[#94A3B8]">
          <Landmark className="h-4 w-4" />
          Loan not found.
        </div>
      )}
    </div>
  );
}
