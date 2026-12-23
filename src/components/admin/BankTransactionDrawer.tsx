import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { adminApi, type LedgerEntryResponse } from '@/api/admin';
import { formatCurrency, formatTimestamp } from '@/lib/format';
import {
  getInternalAccountPurposeLabel,
  getTransactionTypeLabel,
} from '@/lib/enums';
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
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface BankTransactionDrawerProps {
  transactionReference: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BankTransactionDrawer({
  transactionReference,
  open,
  onOpenChange,
}: BankTransactionDrawerProps) {
  const query = useQuery({
    queryKey: ['admin', 'transactions', transactionReference],
    queryFn: () => adminApi.getTransaction(transactionReference!),
    enabled: open && Boolean(transactionReference),
  });

  const tx = query.data;
  const entries: LedgerEntryResponse[] = tx?.entries ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Bank transaction postings</SheetTitle>
          <SheetDescription className="font-mono text-xs">
            {transactionReference}
          </SheetDescription>
        </SheetHeader>

        <div className="p-6 space-y-5">
          {query.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : query.isError ? (
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          ) : tx ? (
            <>
              <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-semibold text-[#F8FAFC]">
                    {getTransactionTypeLabel(tx.transactionType)}
                  </span>
                  <StatusBadge status={tx.status} showSteady />
                </div>
                <p className="text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {formatCurrency(tx.requestedAmount, tx.requestedCurrency)}
                </p>
                <p className="text-xs text-[#94A3B8] tabular-nums">
                  Posted {formatTimestamp(tx.createdAt)}
                </p>
                {tx.note && (
                  <p className="text-xs text-[#CBD5E1]">Note: {tx.note}</p>
                )}
              </div>

              {tx.fx && (
                <div className="rounded-xl border border-white/[0.08] bg-[#111827] p-4 text-xs tabular-nums space-y-1">
                  <p className="font-semibold uppercase tracking-wider text-[#94A3B8]">
                    FX snapshot
                  </p>
                  <p className="text-[#CBD5E1]">
                    {tx.fx.sourceCurrency} ({tx.fx.sourceRate}) →{' '}
                    {tx.fx.destinationCurrency} ({tx.fx.destinationRate})
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Double-entry ledger postings ({entries.length})
                </h3>
                <div className="rounded-xl border border-white/[0.08] bg-[#111827] overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Side</TableHead>
                        <TableHead>Account / Purpose</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Balance after</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map((entry) => {
                        const isCredit = entry.direction === 'CREDIT';
                        return (
                          <TableRow key={entry.entryReference}>
                            <TableCell>
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                  isCredit
                                    ? 'bg-[rgba(16,185,129,0.14)] text-[#10B981]'
                                    : 'bg-white/[0.08] text-[#CBD5E1]'
                                }`}
                              >
                                {isCredit ? 'Credit' : 'Debit'}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs">
                              {entry.internalAccountPurpose ? (
                                <div>
                                  <span className="font-medium text-[#38BDF8]">
                                    {getInternalAccountPurposeLabel(
                                      entry.internalAccountPurpose,
                                    )}
                                  </span>
                                  <span className="ml-1.5 text-xs text-[#94A3B8]">
                                    (Bank internal)
                                  </span>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <div className="font-medium text-[#F8FAFC] tabular-nums">
                                    {entry.accountNumber || '—'}
                                  </div>
                                  {entry.customerReference && (
                                    <Link
                                      to={`/admin/customers/${encodeURIComponent(entry.customerReference)}`}
                                      onClick={() => onOpenChange(false)}
                                      className="font-mono text-xs text-[#94A3B8] hover:text-[#F8FAFC] hover:underline"
                                    >
                                      Customer{' '}
                                      {entry.customerReference.slice(0, 12)}
                                    </Link>
                                  )}
                                </div>
                              )}
                            </TableCell>
                            <TableCell
                              className={`text-right font-semibold tabular-nums ${
                                isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]'
                              }`}
                            >
                              {isCredit ? '+' : '−'}
                              {formatCurrency(entry.amount, entry.currency)}
                            </TableCell>
                            <TableCell className="text-right text-xs text-[#94A3B8] tabular-nums">
                              {entry.balanceAfter !== undefined &&
                              entry.balanceAfter !== null
                                ? formatCurrency(
                                    entry.balanceAfter,
                                    entry.currency,
                                  )
                                : '—'}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
