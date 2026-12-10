import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import {
  transactionsApi,
  type TransactionHistoryItem,
} from '@/api/transactions';
import { CURRENCIES } from '@/lib/format';
import { TRANSACTION_TYPE_LABELS } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';

const PAGE_SIZE = 20;

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialAccount = searchParams.get('accountNumber')?.trim() || 'ALL';

  const [accountNumber, setAccountNumber] = useState(initialAccount);

  useEffect(() => {
    const paramAccount = searchParams.get('accountNumber')?.trim() || 'ALL';
    setAccountNumber(paramAccount);
    setPage(0);
  }, [searchParams]);
  const [type, setType] = useState('ALL');
  const [direction, setDirection] = useState('ALL');
  const [requestedCurrency, setRequestedCurrency] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedMin, setAppliedMin] = useState('');
  const [appliedMax, setAppliedMax] = useState('');
  const [page, setPage] = useState(0);

  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const filterParams = useMemo(
    () => ({
      accountNumber: accountNumber === 'ALL' ? undefined : accountNumber,
      type: type === 'ALL' ? undefined : type,
      direction: direction === 'ALL' ? undefined : direction,
      requestedCurrency:
        requestedCurrency === 'ALL' ? undefined : requestedCurrency,
      dateFrom: dateFrom ? `${dateFrom}T00:00:00Z` : undefined,
      dateTo: dateTo ? `${dateTo}T23:59:59Z` : undefined,
      appliedMin: appliedMin !== '' ? Number(appliedMin) : undefined,
      appliedMax: appliedMax !== '' ? Number(appliedMax) : undefined,
      page,
      size: PAGE_SIZE,
      sort: 'createdAt,desc',
    }),
    [
      accountNumber,
      type,
      direction,
      requestedCurrency,
      dateFrom,
      dateTo,
      appliedMin,
      appliedMax,
      page,
    ],
  );

  const txQuery = useQuery({
    queryKey: ['transactions', 'list', filterParams],
    queryFn: () => transactionsApi.list(filterParams),
  });

  const hasActiveFilters =
    accountNumber !== 'ALL' ||
    type !== 'ALL' ||
    direction !== 'ALL' ||
    requestedCurrency !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    appliedMin !== '' ||
    appliedMax !== '';

  const resetFilters = () => {
    setAccountNumber('ALL');
    setSearchParams({}, { replace: true });
    setType('ALL');
    setDirection('ALL');
    setRequestedCurrency('ALL');
    setDateFrom('');
    setDateTo('');
    setAppliedMin('');
    setAppliedMax('');
    setPage(0);
  };

  const sortedAccounts = useMemo(() => {
    const rank: Record<string, number> = { ACTIVE: 0, FROZEN: 1, CLOSED: 2 };
    return [...(accountsQuery.data ?? [])].sort(
      (a, b) => (rank[a.status ?? ''] ?? 99) - (rank[b.status ?? ''] ?? 99),
    );
  }, [accountsQuery.data]);
  const items = txQuery.data?.content ?? [];
  const pageInfo = txQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Unified history across your deposit accounts, cards, and loans. Click any
            row to view full details.
          </p>
        </div>

        {hasActiveFilters && (
          <Button variant="outline" size="sm" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="tx-filter-account" className="text-xs text-[#94A3B8]">
                Account
              </Label>
              <Select
                value={accountNumber}
                onValueChange={(v) => {
                  setAccountNumber(v);
                  if (v === 'ALL') {
                    setSearchParams({}, { replace: true });
                  } else {
                    setSearchParams({ accountNumber: v }, { replace: true });
                  }
                  setPage(0);
                }}
              >
                <SelectTrigger id="tx-filter-account">
                  <SelectValue placeholder="All accounts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All accounts</SelectItem>
                  {sortedAccounts.map((acc) => {
                    const dotClass =
                      acc.status === 'ACTIVE'
                        ? 'bg-[#10B981]'
                        : acc.status === 'FROZEN'
                          ? 'bg-[#38BDF8]'
                          : 'bg-[#FB7185]';
                    const statusSuffix =
                      acc.status === 'FROZEN'
                        ? ' · Frozen'
                        : acc.status === 'CLOSED'
                          ? ' · Closed'
                          : '';
                    return (
                      <SelectItem
                        key={acc.accountNumber}
                        value={acc.accountNumber!}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`}
                            aria-hidden="true"
                          />
                          <span>
                            {acc.name ? `${acc.name} · ` : ''}
                            {acc.accountNumber} ({acc.currency})
                            {statusSuffix && (
                              <span className="text-[#94A3B8]">
                                {statusSuffix}
                              </span>
                            )}
                          </span>
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-type" className="text-xs text-[#94A3B8]">
                Type
              </Label>
              <Select
                value={type}
                onValueChange={(v) => {
                  setType(v);
                  setPage(0);
                }}
              >
                <SelectTrigger id="tx-filter-type">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All types</SelectItem>
                  {Object.entries(TRANSACTION_TYPE_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-direction" className="text-xs text-[#94A3B8]">
                Direction
              </Label>
              <Select
                value={direction}
                onValueChange={(v) => {
                  setDirection(v);
                  setPage(0);
                }}
              >
                <SelectTrigger id="tx-filter-direction">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All directions</SelectItem>
                  <SelectItem value="CREDIT">Money in</SelectItem>
                  <SelectItem value="DEBIT">Money out</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-currency" className="text-xs text-[#94A3B8]">
                Requested currency
              </Label>
              <Select
                value={requestedCurrency}
                onValueChange={(v) => {
                  setRequestedCurrency(v);
                  setPage(0);
                }}
              >
                <SelectTrigger id="tx-filter-currency">
                  <SelectValue placeholder="All currencies" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All currencies</SelectItem>
                  {CURRENCIES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-from" className="text-xs text-[#94A3B8]">
                From date
              </Label>
              <Input
                id="tx-filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-to" className="text-xs text-[#94A3B8]">
                To date
              </Label>
              <Input
                id="tx-filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-min" className="text-xs text-[#94A3B8]">
                Min amount
              </Label>
              <Input
                id="tx-filter-min"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                className="tabular-nums"
                value={appliedMin}
                onChange={(e) => {
                  setAppliedMin(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="tx-filter-max" className="text-xs text-[#94A3B8]">
                Max amount
              </Label>
              <Input
                id="tx-filter-max"
                type="number"
                step="0.01"
                min="0"
                placeholder="Any"
                className="tabular-nums"
                value={appliedMax}
                onChange={(e) => {
                  setAppliedMax(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card className="overflow-hidden">
        {txQuery.isLoading ? (
          <div className="divide-y divide-white/[0.08]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ) : txQuery.isError ? (
          <div className="p-4">
            <RetryCountdownAlert error={txQuery.error} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              className="border-0 py-8"
              icon={<ArrowLeftRight className="h-5 w-5" />}
              title={
                hasActiveFilters
                  ? 'No transactions match these filters'
                  : 'No transactions yet'
              }
              description={
                hasActiveFilters
                  ? 'Try adjusting or clearing your filter criteria to see more activity.'
                  : 'Deposits, withdrawals, transfers, card purchases, and loan activity will appear here.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="outline" onClick={resetFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/[0.08]">
              {items.map((item: TransactionHistoryItem) => (
                <TransactionRow
                  key={item.entryReference}
                  item={item}
                  onSelect={(selected) => {
                    if (selected.transactionReference) {
                      setSelectedTxRef(selected.transactionReference);
                    }
                  }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Showing {items.length} of {totalElements} transactions · Page{' '}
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
      </Card>

      <TransactionDetailDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedTxRef(null);
        }}
        onSelectReference={(ref) => setSelectedTxRef(ref)}
      />
    </div>
  );
}
