import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import { cardsApi } from '@/api/cards';
import {
  transactionsApi,
  type TransactionHistoryItem,
} from '@/api/transactions';
import {
  buildPastInstant,
  CURRENCIES,
  formatCurrency,
  formatShortDate,
  formatTimestamp,
} from '@/lib/format';
import {
  getAccountStatusDotClass,
  getAccountStatusSuffix,
  TRANSACTION_TYPE_LABELS,
} from '@/lib/enums';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import { AuthorizationDetailDrawer } from '@/components/cards/AuthorizationDetailDrawer';

const PAGE_SIZE = 20;

function buildPastEndOfDayInstant(dateStr: string): string | undefined {
  const candidate = new Date(`${dateStr}T23:59:59Z`);
  if (candidate > new Date()) {
    return undefined;
  }
  return candidate.toISOString();
}

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'holds' || tabParam === 'authorizations'
      ? 'holds'
      : 'transactions';
  const initialAccount = searchParams.get('accountNumber')?.trim() || 'ALL';

  // Posted transactions filters
  const [accountNumber, setAccountNumber] = useState(initialAccount);
  const [type, setType] = useState('ALL');
  const [direction, setDirection] = useState('ALL');
  const [requestedCurrency, setRequestedCurrency] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedMin, setAppliedMin] = useState('');
  const [appliedMax, setAppliedMax] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  // Card authorizations (cardholder DEBIT authorizations) filters
  const [holdsStatus, setHoldsStatus] = useState<string>('ALL');
  const [holdsAccount, setHoldsAccount] = useState<string>('ALL');
  const [holdsPage, setHoldsPage] = useState(0);
  const [selectedAuthRef, setSelectedAuthRef] = useState<string | null>(null);

  useEffect(() => {
    const paramAccount = searchParams.get('accountNumber')?.trim() || 'ALL';
    setAccountNumber(paramAccount);
    setPage(0);
  }, [searchParams]);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const filterKey = useMemo(
    () => ({
      accountNumber: accountNumber === 'ALL' ? undefined : accountNumber,
      type: type === 'ALL' ? undefined : type,
      direction: direction === 'ALL' ? undefined : direction,
      requestedCurrency:
        requestedCurrency === 'ALL' ? undefined : requestedCurrency,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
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
    queryKey: ['transactions', 'list', filterKey],
    queryFn: () =>
      transactionsApi.list({
        ...filterKey,
        dateFrom: filterKey.dateFrom
          ? buildPastInstant(filterKey.dateFrom, false)
          : undefined,
        dateTo: filterKey.dateTo
          ? buildPastEndOfDayInstant(filterKey.dateTo)
          : undefined,
      }),
  });

  const pendingHoldsQuery = useQuery({
    queryKey: [
      'card-authorizations',
      'DEBIT',
      holdsStatus,
      holdsAccount,
      holdsPage,
    ],
    queryFn: () =>
      cardsApi.listAuthorizations({
        direction: 'DEBIT',
        status: holdsStatus === 'ALL' ? undefined : holdsStatus,
        accountNumber: holdsAccount === 'ALL' ? undefined : holdsAccount,
        page: holdsPage,
        size: PAGE_SIZE,
      }),
  });

  const debitCardsQuery = useQuery({
    queryKey: ['debit-cards'],
    queryFn: () => cardsApi.listDebitCards({ page: 0, size: 100 }),
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards'],
    queryFn: () => cardsApi.listCreditCards({ page: 0, size: 100 }),
  });

  const activeFilterCount = [
    accountNumber !== 'ALL',
    type !== 'ALL',
    direction !== 'ALL',
    requestedCurrency !== 'ALL',
    dateFrom !== '',
    dateTo !== '',
    appliedMin !== '',
    appliedMax !== '',
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = () => {
    setAccountNumber('ALL');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('accountNumber');
    setSearchParams(nextParams, { replace: true });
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

  const accountStatusByNumber = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accountsQuery.data ?? []) {
      if (acc.accountNumber && acc.status) {
        map.set(acc.accountNumber, acc.status);
      }
    }
    return map;
  }, [accountsQuery.data]);

  const cardStatusLookup = useMemo(() => {
    const byRef = new Map<string, string>();
    const byLast4 = new Map<string, string>();
    for (const c of [
      ...(debitCardsQuery.data?.content ?? []),
      ...(creditCardsQuery.data?.content ?? []),
    ]) {
      if (c.cardReference && c.status) byRef.set(c.cardReference, c.status);
      if (c.lastFourDigits && c.status && !byLast4.has(c.lastFourDigits)) {
        byLast4.set(c.lastFourDigits, c.status);
      }
    }
    return { byRef, byLast4 };
  }, [debitCardsQuery.data, creditCardsQuery.data]);

  const items = txQuery.data?.content ?? [];
  const pageInfo = txQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  const pendingHolds = pendingHoldsQuery.data?.content ?? [];
  const holdsPageInfo = pendingHoldsQuery.data?.page;
  const holdsTotalPages = holdsPageInfo?.totalPages ?? 1;
  const holdsTotalElements = holdsPageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      holdsPageInfo?.totalPages !== undefined &&
      holdsPageInfo.totalPages > 0 &&
      holdsPage >= holdsPageInfo.totalPages
    ) {
      setHoldsPage(holdsPageInfo.totalPages - 1);
    }
  }, [holdsPage, holdsPageInfo?.totalPages]);

  const renderAccountSelectItems = () =>
    sortedAccounts.map((acc) => {
      const dotClass = getAccountStatusDotClass(acc.status);
      const statusSuffix = getAccountStatusSuffix(acc.status);
      return (
        <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
          <span className="flex items-center gap-2 whitespace-nowrap min-w-0">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`}
              aria-hidden="true"
            />
            <span className="truncate">
              {acc.name ? `${acc.name} · ` : ''}
              {acc.accountNumber} ({acc.currency})
              {statusSuffix && (
                <span className="text-[#94A3B8]">{statusSuffix}</span>
              )}
            </span>
          </span>
        </SelectItem>
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Posted transaction history across your deposit accounts and card
            authorizations.
          </p>
        </div>

        {activeTab === 'transactions' && hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={resetFilters}
            className="hidden md:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          const nextParams = new URLSearchParams(searchParams);
          if (next === 'holds') {
            nextParams.set('tab', 'holds');
          } else {
            nextParams.delete('tab');
          }
          setSearchParams(nextParams, { replace: true });
        }}
      >
        <TabsList>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="holds">Card authorizations</TabsTrigger>
        </TabsList>

        {/* ─── TRANSACTIONS TAB ────────────────────────────────────────────── */}
        <TabsContent value="transactions" className="space-y-4">
          {/* Mobile filter toggle */}
          <div className="flex items-center justify-between gap-2 md:hidden">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={mobileFiltersOpen}
              aria-controls="transactions-filter-panel"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F8FAFC] px-1.5 text-xs font-semibold text-[#090D16] tabular-nums">
                  {activeFilterCount}
                </span>
              )}
              {mobileFiltersOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            )}
          </div>

          <Card
            id="transactions-filter-panel"
            className={mobileFiltersOpen ? 'block' : 'hidden md:block'}
          >
            <CardContent className="p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label
                    htmlFor="tx-filter-account"
                    className="text-xs text-[#94A3B8]"
                  >
                    Account
                  </Label>
                  <Select
                    value={accountNumber}
                    onValueChange={(v) => {
                      setAccountNumber(v);
                      const nextParams = new URLSearchParams(searchParams);
                      if (v === 'ALL') {
                        nextParams.delete('accountNumber');
                      } else {
                        nextParams.set('accountNumber', v);
                      }
                      setSearchParams(nextParams, { replace: true });
                      setPage(0);
                    }}
                  >
                    <SelectTrigger id="tx-filter-account">
                      <SelectValue placeholder="All accounts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All accounts</SelectItem>
                      {renderAccountSelectItems()}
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
                      {Object.entries(TRANSACTION_TYPE_LABELS).map(
                        ([key, label]) => (
                          <SelectItem key={key} value={key}>
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="tx-filter-direction"
                    className="text-xs text-[#94A3B8]"
                  >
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
                  <Label
                    htmlFor="tx-filter-currency"
                    className="text-xs text-[#94A3B8]"
                  >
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

          {/* Posted Results */}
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
                <RetryCountdownAlert
                  error={txQuery.error}
                  onRetry={() => void txQuery.refetch()}
                  isRetrying={txQuery.isFetching}
                />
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
                      accountStatus={
                        item.accountNumber
                          ? accountStatusByNumber.get(item.accountNumber)
                          : undefined
                      }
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
        </TabsContent>

        {/* ─── CARD AUTHORIZATIONS TAB (Read-only cardholder DEBIT auths) ─── */}
        <TabsContent value="holds" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={holdsStatus}
              onValueChange={(v) => {
                setHoldsStatus(v);
                setHoldsPage(0);
              }}
            >
              <SelectTrigger
                className="w-[160px]"
                aria-label="Filter authorizations by status"
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="AUTHORIZED">Authorized</SelectItem>
                <SelectItem value="CAPTURED">Captured</SelectItem>
                <SelectItem value="RELEASED">Released</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
              </SelectContent>
            </Select>

            {sortedAccounts.length > 0 && (
              <Select
                value={holdsAccount}
                onValueChange={(v) => {
                  setHoldsAccount(v);
                  setHoldsPage(0);
                }}
              >
                <SelectTrigger
                  className="w-[260px]"
                  aria-label="Filter authorizations by account"
                >
                  <SelectValue placeholder="Filter by account" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All accounts</SelectItem>
                  {renderAccountSelectItems()}
                </SelectContent>
              </Select>
            )}
          </div>

          {pendingHoldsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : pendingHoldsQuery.isError ? (
            <RetryCountdownAlert
              error={pendingHoldsQuery.error}
              onRetry={() => void pendingHoldsQuery.refetch()}
              isRetrying={pendingHoldsQuery.isFetching}
            />
          ) : pendingHolds.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No card authorizations"
              description="Outgoing authorizations, captures, and released holds made with your debit and credit cards will appear here."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-white/[0.08]">
                {pendingHolds.map((item) => {
                  const isAuthorized = item.status === 'AUTHORIZED';
                  const isCaptured = item.status === 'CAPTURED';
                  const isUnsettledEnd =
                    item.status === 'RELEASED' || item.status === 'EXPIRED';
                  const debitItem = item as {
                    cardReference?: string;
                    heldAmount?: number;
                    heldCurrency?: string;
                  };
                  const cardStatus =
                    (debitItem.cardReference
                      ? cardStatusLookup.byRef.get(debitItem.cardReference)
                      : undefined) ??
                    (item.cardLastFourDigits
                      ? cardStatusLookup.byLast4.get(item.cardLastFourDigits)
                      : undefined);
                  const cardDotClass =
                    cardStatus === 'ACTIVE'
                      ? 'bg-[#10B981]'
                      : cardStatus === 'FROZEN'
                        ? 'bg-[#38BDF8]'
                        : cardStatus === 'BLOCKED' || cardStatus === 'CLOSED'
                          ? 'bg-[#FB7185]'
                          : 'bg-[#94A3B8]';
                  const cardStatusLabel =
                    cardStatus === 'FROZEN'
                      ? 'Frozen'
                      : cardStatus === 'BLOCKED'
                        ? 'Blocked'
                        : cardStatus === 'CLOSED'
                          ? 'Closed'
                          : cardStatus === 'INACTIVE'
                            ? 'Inactive'
                            : null;
                  const hasCapturedAmount =
                    isCaptured && item.capturedAmount !== undefined;
                  const isPartialCapture =
                    hasCapturedAmount &&
                    item.amount !== undefined &&
                    item.capturedAmount! < item.amount;
                  const hasHeldConversion =
                    !isCaptured &&
                    debitItem.heldAmount !== undefined &&
                    debitItem.heldCurrency &&
                    debitItem.heldCurrency !== item.currency;

                  return (
                    <button
                      key={item.authorizationReference}
                      type="button"
                      onClick={() => {
                        if (item.authorizationReference) {
                          setSelectedAuthRef(item.authorizationReference);
                        }
                      }}
                      className="flex w-full cursor-pointer flex-col gap-3 p-4 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {item.merchantName || 'Card purchase'}
                          </span>
                          <StatusBadge status={item.status} />
                          {item.purchaseRefunded && (
                            <StatusBadge status="REFUNDED" />
                          )}
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] tabular-nums">
                            {cardStatus && (
                              <span
                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${cardDotClass}`}
                                aria-hidden="true"
                              />
                            )}
                            <span>Card •••• {item.cardLastFourDigits}</span>
                            {cardStatusLabel && (
                              <span className="text-[#94A3B8]">
                                · {cardStatusLabel}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                          <span>Authorized {formatTimestamp(item.authorizedAt)}</span>
                          {isAuthorized && item.expiresAt && (
                            <span className="font-medium text-[#FBBF24]">
                              Authorization expires {formatShortDate(item.expiresAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-left sm:text-right tabular-nums shrink-0">
                        <p
                          className={`text-sm font-semibold ${
                            isUnsettledEnd ? 'text-[#94A3B8]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {isUnsettledEnd ? '' : '−'}
                          {hasCapturedAmount
                            ? formatCurrency(item.capturedAmount, item.currency)
                            : formatCurrency(
                                debitItem.heldAmount ?? item.amount,
                                debitItem.heldCurrency ?? item.currency,
                              )}
                        </p>
                        {isPartialCapture ? (
                          <p className="text-xs text-[#94A3B8]">
                            of {formatCurrency(item.amount, item.currency)} authorized
                          </p>
                        ) : (
                          hasHeldConversion && (
                            <p className="text-xs text-[#94A3B8]">
                              {formatCurrency(item.amount, item.currency)} requested
                            </p>
                          )
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
                <span className="tabular-nums">
                  Showing {pendingHolds.length} of {holdsTotalElements}{' '}
                  authorizations · Page {holdsPage + 1} of{' '}
                  {Math.max(1, holdsTotalPages)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={holdsPage === 0}
                    onClick={() => setHoldsPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={holdsPage + 1 >= holdsTotalPages}
                    onClick={() => setHoldsPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <TransactionDetailDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedTxRef(null);
        }}
        onSelectReference={(ref) => setSelectedTxRef(ref)}
      />

      <AuthorizationDetailDrawer
        authorizationReference={selectedAuthRef}
        open={Boolean(selectedAuthRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedAuthRef(null);
        }}
        onSelectTransaction={(txRef) => {
          setSelectedAuthRef(null);
          setSelectedTxRef(txRef);
        }}
      />
    </div>
  );
}
