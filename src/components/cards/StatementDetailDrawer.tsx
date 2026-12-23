import { useQuery } from '@tanstack/react-query';
import { creditAccountsApi } from '@/api/creditAccounts';
import { formatCurrency, formatDateOnly } from '@/lib/format';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';

interface StatementDetailDrawerProps {
  statementReference: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTransaction?: (transactionReference: string) => void;
}

export function StatementDetailDrawer({
  statementReference,
  open,
  onOpenChange,
  onSelectTransaction,
}: StatementDetailDrawerProps) {
  const statementQuery = useQuery({
    queryKey: ['credit-statements', statementReference],
    queryFn: () => creditAccountsApi.getStatement(statementReference!),
    enabled: open && Boolean(statementReference),
  });

  const linesQuery = useQuery({
    queryKey: ['credit-statements', statementReference, 'lines'],
    queryFn: () =>
      creditAccountsApi.listStatementLines(statementReference!, {
        page: 0,
        size: 50,
      }),
    enabled: open && Boolean(statementReference),
  });

  const stmt = statementQuery.data;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Credit statement</SheetTitle>
          <SheetDescription>
            {stmt
              ? `${formatDateOnly(stmt.periodStart)} – ${formatDateOnly(stmt.statementDate)}`
              : 'Monthly statement summary and itemized charges.'}
          </SheetDescription>
        </SheetHeader>

        <div className="p-6 space-y-5">
          {statementQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : statementQuery.isError ? (
            <RetryCountdownAlert
              error={statementQuery.error}
              onRetry={() => void statementQuery.refetch()}
              isRetrying={statementQuery.isFetching}
            />
          ) : stmt ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#94A3B8]">
                  Due {formatDateOnly(stmt.dueDate)}
                </span>
                {stmt.paymentOutcome && (
                  <StatusBadge status={stmt.paymentOutcome} />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums">
                <div>
                  <p className="text-[#94A3B8]">Closing balance</p>
                  <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                    {formatCurrency(stmt.closingBalance, stmt.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Minimum payment</p>
                  <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                    {formatCurrency(stmt.minimumPayment, stmt.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Payments toward statement</p>
                  <p className="mt-0.5 font-medium text-[#10B981]">
                    {formatCurrency(
                      stmt.paymentsTowardStatement ?? 0,
                      stmt.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Opening balance</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(stmt.openingBalance, stmt.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Average daily balance</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(stmt.averageDailyBalance, stmt.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Interest / Late fee</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(stmt.interestCharged, stmt.currency)} /{' '}
                    {formatCurrency(stmt.lateFeeCharged, stmt.currency)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Statement lines
                </h3>
                {linesQuery.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-14 w-full rounded-lg" />
                    <Skeleton className="h-14 w-full rounded-lg" />
                  </div>
                ) : linesQuery.isError ? (
                  <RetryCountdownAlert
                    error={linesQuery.error}
                    onRetry={() => void linesQuery.refetch()}
                    isRetrying={linesQuery.isFetching}
                  />
                ) : (linesQuery.data?.content.length ?? 0) === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/[0.08] p-4 text-center text-xs text-[#94A3B8]">
                    No line items on this statement.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#111827]">
                    {linesQuery.data?.content.map((line) => (
                      <TransactionRow
                        key={line.entryReference}
                        item={line}
                        onSelect={
                          onSelectTransaction
                            ? (selected) => {
                                if (selected.transactionReference) {
                                  onSelectTransaction(
                                    selected.transactionReference,
                                  );
                                }
                              }
                            : undefined
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
