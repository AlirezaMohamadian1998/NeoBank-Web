import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { accountsApi, type AccountResponse } from '@/api/accounts';
import { formatCurrency } from '@/lib/format';
import { getAccountTypeLabel } from '@/lib/enums';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';

const PAGE_SIZE = 20;

interface AccountTransactionsSheetProps {
  account: AccountResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountTransactionsSheet({
  account,
  open,
  onOpenChange,
}: AccountTransactionsSheetProps) {
  const [page, setPage] = useState(0);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPage(0);
      setSelectedTxRef(null);
    }
  }, [open, account?.accountNumber]);

  const txQuery = useQuery({
    queryKey: ['accounts', account?.accountNumber, 'transactions', page],
    queryFn: () =>
      accountsApi.listTransactions({
        accountNumber: account!.accountNumber!,
        page,
        size: PAGE_SIZE,
        sort: 'createdAt,desc',
      }),
    enabled: open && Boolean(account?.accountNumber),
  });

  const items = txQuery.data?.content ?? [];
  const pageInfo = txQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {account?.name ||
                `${getAccountTypeLabel(account?.accountType)} account`}
            </SheetTitle>
            <SheetDescription className="tabular-nums">
              {account?.accountNumber} · {account?.currency} · Available{' '}
              {formatCurrency(account?.availableBalance, account?.currency)}
            </SheetDescription>
          </SheetHeader>

          <div className="p-6 space-y-4">
            {txQuery.isLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ) : txQuery.isError ? (
              <RetryCountdownAlert
                error={txQuery.error}
                onRetry={() => void txQuery.refetch()}
                isRetrying={txQuery.isFetching}
              />
            ) : items.length === 0 ? (
              <EmptyState
                icon={<ArrowLeftRight className="h-5 w-5" />}
                title="No transactions yet"
                description="Deposits, withdrawals, transfers, and card activity on this account will appear here."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#090D16]/60">
                <div className="divide-y divide-white/[0.08]">
                  {items.map((item) => (
                    <TransactionRow
                      key={item.entryReference}
                      item={item}
                      accountStatus={account?.status}
                      onSelect={(selected) => {
                        if (selected.transactionReference) {
                          setSelectedTxRef(selected.transactionReference);
                        }
                      }}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
                    <span className="tabular-nums">
                      {totalElements} transactions · Page {page + 1} of {totalPages}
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
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <TransactionDetailDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedTxRef(null);
        }}
        onSelectReference={(ref) => setSelectedTxRef(ref)}
      />
    </>
  );
}
