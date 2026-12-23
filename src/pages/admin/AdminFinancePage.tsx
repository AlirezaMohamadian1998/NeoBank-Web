import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Wallet,
} from 'lucide-react';
import {
  adminApi,
  type InternalAccountResponse,
  type MoneySummaryResponse,
} from '@/api/admin';
import {
  buildPastInstant,
  CURRENCIES,
  formatCurrency,
  formatTimestamp,
} from '@/lib/format';
import {
  getInternalAccountPurposeLabel,
  getTransactionTypeLabel,
  TRANSACTION_TYPE_LABELS,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { BankTransactionDrawer } from '@/components/admin/BankTransactionDrawer';

type FinanceTab = 'summary' | 'internal' | 'transactions';

const TX_PAGE_SIZE = 20;
const ENTRIES_PAGE_SIZE = 20;

function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function AdminFinancePage() {
  const [activeTab, setActiveTab] = useState<FinanceTab>('summary');

  // Money Summary date range (default last 30 days)
  const [summaryFrom, setSummaryFrom] = useState(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 30);
    return toDateInputValue(d);
  });
  const [summaryTo, setSummaryTo] = useState(() => toDateInputValue(new Date()));

  // Internal Account Entries drawer
  const [selectedInternal, setSelectedInternal] =
    useState<InternalAccountResponse | null>(null);
  const [entriesPage, setEntriesPage] = useState(0);

  // All Transactions filters
  const [txType, setTxType] = useState('ALL');
  const [txStatus, setTxStatus] = useState('ALL');
  const [txCurrency, setTxCurrency] = useState('ALL');
  const [txDateFrom, setTxDateFrom] = useState('');
  const [txDateTo, setTxDateTo] = useState('');
  const [txCustomerRefInput, setTxCustomerRefInput] = useState('');
  const [txCustomerRef, setTxCustomerRef] = useState('');
  const [txPage, setTxPage] = useState(0);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  // Tab 1: Money Summary
  const summaryQuery = useQuery({
    queryKey: ['admin', 'money-summary', summaryFrom, summaryTo],
    queryFn: () =>
      adminApi.getMoneySummary({
        from: buildPastInstant(summaryFrom, false),
        to: buildPastInstant(summaryTo, true),
      }),
    enabled: activeTab === 'summary' && Boolean(summaryFrom) && Boolean(summaryTo),
  });

  // Tab 2: Internal Accounts
  const internalQuery = useQuery({
    queryKey: ['admin', 'internal-accounts'],
    queryFn: adminApi.listInternalAccounts,
    enabled: activeTab === 'internal',
  });

  const entriesQuery = useQuery({
    queryKey: [
      'admin',
      'internal-accounts',
      selectedInternal?.purpose,
      selectedInternal?.currency,
      'entries',
      entriesPage,
    ],
    queryFn: () =>
      adminApi.listInternalAccountEntries(
        selectedInternal!.purpose!,
        selectedInternal!.currency!,
        { page: entriesPage, size: ENTRIES_PAGE_SIZE },
      ),
    enabled:
      Boolean(selectedInternal?.purpose) && Boolean(selectedInternal?.currency),
  });

  // Tab 3: All Transactions
  const txQuery = useQuery({
    queryKey: [
      'admin',
      'transactions',
      txType,
      txStatus,
      txCurrency,
      txDateFrom,
      txDateTo,
      txCustomerRef,
      txPage,
    ],
    queryFn: () =>
      adminApi.listTransactions({
        type: txType === 'ALL' ? undefined : txType,
        status: txStatus === 'ALL' ? undefined : txStatus,
        requestedCurrency: txCurrency === 'ALL' ? undefined : txCurrency,
        dateFrom: txDateFrom ? buildPastInstant(txDateFrom, false) : undefined,
        dateTo: txDateTo ? buildPastInstant(txDateTo, true) : undefined,
        customerReference: txCustomerRef || undefined,
        page: txPage,
        size: TX_PAGE_SIZE,
        sort: 'createdAt,desc',
      }),
    enabled: activeTab === 'transactions',
  });

  const txItems = txQuery.data?.content ?? [];
  const txPageInfo = txQuery.data?.page;
  const txTotalPages = txPageInfo?.totalPages ?? 1;
  const txTotalElements = txPageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      txPageInfo?.totalPages !== undefined &&
      txPageInfo.totalPages > 0 &&
      txPage >= txPageInfo.totalPages
    ) {
      setTxPage(txPageInfo.totalPages - 1);
    }
  }, [txPage, txPageInfo?.totalPages]);

  const entriesItems = entriesQuery.data?.content ?? [];
  const entriesPageInfo = entriesQuery.data?.page;
  const entriesTotalPages = entriesPageInfo?.totalPages ?? 1;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
          Finance
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Per-currency bank money summary, internal ledger accounts, and full
          double-entry transaction inspection.
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => setActiveTab(next as FinanceTab)}
      >
        <TabsList className="flex w-fit max-w-full overflow-x-auto">
          <TabsTrigger value="summary">Money Summary</TabsTrigger>
          <TabsTrigger value="internal">Internal Accounts</TabsTrigger>
          <TabsTrigger value="transactions">All Transactions</TabsTrigger>
        </TabsList>

        {/* ─── MONEY SUMMARY TAB ──────────────────────────────────────────── */}
        <TabsContent value="summary" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="space-y-1">
              <Label htmlFor="summary-from" className="text-xs text-[#94A3B8]">
                From (UTC)
              </Label>
              <Input
                id="summary-from"
                type="date"
                value={summaryFrom}
                onChange={(e) => setSummaryFrom(e.target.value)}
                className="w-full sm:w-[170px]"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="summary-to" className="text-xs text-[#94A3B8]">
                To (UTC)
              </Label>
              <Input
                id="summary-to"
                type="date"
                value={summaryTo}
                onChange={(e) => setSummaryTo(e.target.value)}
                className="w-full sm:w-[170px]"
              />
            </div>
          </div>

          {summaryQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : summaryQuery.isError ? (
            <RetryCountdownAlert
              error={summaryQuery.error}
              onRetry={() => void summaryQuery.refetch()}
              isRetrying={summaryQuery.isFetching}
            />
          ) : (summaryQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={<Landmark className="h-5 w-5" />}
              title="No activity in this period"
              description="Adjust the date range to inspect per-currency bank inflows, outflows, interest, and fees."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {summaryQuery.data?.map((row: MoneySummaryResponse) => {
                const netIncome = row.netIncome ?? 0;
                return (
                  <Card key={row.currency}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle>{row.currency} Summary</CardTitle>
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            netIncome > 0
                              ? 'text-[#10B981]'
                              : netIncome < 0
                                ? 'text-[#FB7185]'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          Net {netIncome > 0 ? '+' : ''}
                          {formatCurrency(netIncome, row.currency)}
                        </span>
                      </div>
                      <CardDescription className="text-xs">
                        Single-currency totals (never combined across currencies)
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                      <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3">
                        <p className="text-[#94A3B8]">Customer inflows</p>
                        <p className="mt-0.5 text-base font-semibold text-[#10B981]">
                          +{formatCurrency(row.moneyIn, row.currency)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3">
                        <p className="text-[#94A3B8]">Customer outflows</p>
                        <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                          −{formatCurrency(row.moneyOut, row.currency)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/[0.08] bg-[#0C1220] p-3">
                        <p className="text-[#94A3B8]">Interest income</p>
                        <p className="mt-0.5 font-medium text-[#10B981]">
                          +{formatCurrency(row.interestIncome, row.currency)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-white/[0.08] bg-[#0C1220] p-3">
                        <p className="text-[#94A3B8]">Fee income</p>
                        <p className="mt-0.5 font-medium text-[#10B981]">
                          +{formatCurrency(row.feeIncome, row.currency)}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-lg border border-white/[0.08] bg-[#0C1220] p-3 flex items-center justify-between">
                        <span className="text-[#94A3B8]">
                          Interest paid (Savings expense)
                        </span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(row.interestExpense, row.currency)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ─── INTERNAL ACCOUNTS TAB ──────────────────────────────────────── */}
        <TabsContent value="internal">
          <Card className="overflow-hidden">
            {internalQuery.isLoading ? (
              <div className="p-6 space-y-2">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ) : internalQuery.isError ? (
              <div className="p-6">
                <RetryCountdownAlert
                  error={internalQuery.error}
                  onRetry={() => void internalQuery.refetch()}
                  isRetrying={internalQuery.isFetching}
                />
              </div>
            ) : (internalQuery.data?.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  className="border-0 py-8"
                  icon={<Wallet className="h-5 w-5" />}
                  title="No internal accounts"
                  description="Bank settlement, FX clearing, income, and expense accounts will appear here."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Purpose</TableHead>
                    <TableHead>Currency</TableHead>
                    <TableHead className="text-right">
                      Projected balance
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {internalQuery.data?.map((acc) => (
                    <TableRow
                      key={`${acc.purpose}-${acc.currency}`}
                      onClick={() => {
                        setSelectedInternal(acc);
                        setEntriesPage(0);
                      }}
                      className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                    >
                      <TableCell>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInternal(acc);
                            setEntriesPage(0);
                          }}
                          className="cursor-pointer rounded-sm text-left font-medium text-[#F8FAFC] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
                        >
                          {getInternalAccountPurposeLabel(acc.purpose)}
                        </button>
                      </TableCell>
                      <TableCell className="text-xs text-[#94A3B8]">
                        {acc.currency}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-[#F8FAFC]">
                        {formatCurrency(acc.projectedBalance, acc.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        {/* ─── ALL TRANSACTIONS TAB ───────────────────────────────────────── */}
        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setTxCustomerRef(txCustomerRefInput.trim());
                  setTxPage(0);
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
              >
                <Select
                  value={txType}
                  onValueChange={(v) => {
                    setTxType(v);
                    setTxPage(0);
                  }}
                >
                  <SelectTrigger aria-label="Filter transactions by type">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All types</SelectItem>
                    {Object.entries(TRANSACTION_TYPE_LABELS).map(
                      ([k, label]) => (
                        <SelectItem key={k} value={k}>
                          {label}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>

                <Select
                  value={txStatus}
                  onValueChange={(v) => {
                    setTxStatus(v);
                    setTxPage(0);
                  }}
                >
                  <SelectTrigger aria-label="Filter transactions by status">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="REVERSED">Reversed</SelectItem>
                    <SelectItem value="REFUNDED">Refunded</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={txCurrency}
                  onValueChange={(v) => {
                    setTxCurrency(v);
                    setTxPage(0);
                  }}
                >
                  <SelectTrigger aria-label="Filter transactions by currency">
                    <SelectValue placeholder="All currencies" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All currencies</SelectItem>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  type="date"
                  aria-label="From date"
                  value={txDateFrom}
                  onChange={(e) => {
                    setTxDateFrom(e.target.value);
                    setTxPage(0);
                  }}
                />

                <Input
                  type="date"
                  aria-label="To date"
                  value={txDateTo}
                  onChange={(e) => {
                    setTxDateTo(e.target.value);
                    setTxPage(0);
                  }}
                />

                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Filter by customer reference"
                    placeholder="Customer ref"
                    value={txCustomerRefInput}
                    onChange={(e) => setTxCustomerRefInput(e.target.value)}
                  />
                  <Button type="submit" variant="outline">
                    Go
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            {txQuery.isLoading ? (
              <div className="p-6 space-y-2">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ) : txQuery.isError ? (
              <div className="p-6">
                <RetryCountdownAlert
                  error={txQuery.error}
                  onRetry={() => void txQuery.refetch()}
                  isRetrying={txQuery.isFetching}
                />
              </div>
            ) : txItems.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  className="border-0 py-8"
                  icon={<ArrowLeftRight className="h-5 w-5" />}
                  title="No matching transactions"
                  description="Try broadening your type, status, date, or customer filters."
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Posted</TableHead>
                      <TableHead className="text-right">Requested</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {txItems.map((tx) => (
                      <TableRow
                        key={tx.transactionReference}
                        onClick={() =>
                          tx.transactionReference &&
                          setSelectedTxRef(tx.transactionReference)
                        }
                        className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                      >
                        <TableCell>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (tx.transactionReference) {
                                setSelectedTxRef(tx.transactionReference);
                              }
                            }}
                            className="cursor-pointer rounded-sm text-left font-medium text-[#F8FAFC] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
                          >
                            {getTransactionTypeLabel(tx.transactionType)}
                          </button>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#94A3B8]">
                          {tx.transactionReference?.slice(0, 14)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={tx.status} showSteady />
                        </TableCell>
                        <TableCell className="tabular-nums whitespace-nowrap text-xs text-[#94A3B8]">
                          {formatTimestamp(tx.createdAt)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-[#F8FAFC]">
                          {formatCurrency(
                            tx.requestedAmount,
                            tx.requestedCurrency,
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
                  <span className="tabular-nums">
                    Showing {txItems.length} of {txTotalElements} · Page{' '}
                    {txPage + 1} of {Math.max(1, txTotalPages)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={txPage === 0}
                      onClick={() => setTxPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeft
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={txPage + 1 >= txTotalPages}
                      onClick={() => setTxPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Internal Account Entries Slide-Over Sheet */}
      <Sheet
        open={Boolean(selectedInternal)}
        onOpenChange={(open) => {
          if (!open) setSelectedInternal(null);
        }}
      >
        <SheetContent className="max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {getInternalAccountPurposeLabel(selectedInternal?.purpose)} (
              {selectedInternal?.currency})
            </SheetTitle>
            <SheetDescription className="tabular-nums">
              Projected balance:{' '}
              {formatCurrency(
                selectedInternal?.projectedBalance,
                selectedInternal?.currency,
              )}
            </SheetDescription>
          </SheetHeader>

          <div className="p-6 space-y-4">
            {entriesQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ) : entriesQuery.isError ? (
              <RetryCountdownAlert
                error={entriesQuery.error}
                onRetry={() => void entriesQuery.refetch()}
                isRetrying={entriesQuery.isFetching}
              />
            ) : entriesItems.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No postings recorded for this internal account yet.
              </p>
            ) : (
              <>
                <div className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#111827]">
                  {entriesItems.map((entry) => {
                    const isCredit = entry.direction === 'CREDIT';
                    return (
                      <button
                        key={entry.entryReference}
                        type="button"
                        onClick={() => {
                          if (entry.transactionReference) {
                            setSelectedTxRef(entry.transactionReference);
                          }
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 p-3.5 text-left transition-colors hover:bg-white/[0.04]"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium text-[#F8FAFC]">
                            {getTransactionTypeLabel(entry.transactionType)}
                          </p>
                          <p className="text-xs text-[#94A3B8] tabular-nums">
                            {formatTimestamp(entry.createdAt)} ·{' '}
                            <span className="font-mono">
                              {entry.transactionReference?.slice(0, 10)}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {isCredit ? '+' : '−'}
                          {formatCurrency(
                            entry.amount,
                            selectedInternal?.currency,
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {entriesTotalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                    <span>
                      Page {entriesPage + 1} of {entriesTotalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={entriesPage === 0}
                        onClick={() =>
                          setEntriesPage((p) => Math.max(0, p - 1))
                        }
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={entriesPage + 1 >= entriesTotalPages}
                        onClick={() => setEntriesPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Bank Transaction Double-Entry Postings Drawer */}
      <BankTransactionDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedTxRef(null);
        }}
      />
    </div>
  );
}
