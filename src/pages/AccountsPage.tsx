import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  List,
  Percent,
  Plus,
  Snowflake,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  accountsApi,
  type AccountResponse,
  type SavingsInterestRateResponse,
} from '@/api/accounts';
import {
  creditAccountsApi,
  type CreditAccountResponse,
} from '@/api/creditAccounts';
import { isApiError } from '@/api/client';
import {
  formatCurrency,
  formatDateOnly,
  formatPercent,
  formatTimestamp,
} from '@/lib/format';
import { getAccountTypeLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { OpenAccountModal } from '@/components/accounts/OpenAccountModal';
import { CloseAccountModal } from '@/components/accounts/CloseAccountModal';
import { AccountTransactionsSheet } from '@/components/accounts/AccountTransactionsSheet';
import {
  MoneyMovementModal,
  type MoneyMovementKind,
} from '@/components/accounts/MoneyMovementModal';

type TypeFilter = 'ALL' | 'CURRENT' | 'SAVINGS';
type CreditAccountFilter = 'ACTIVE' | 'BLOCKED' | 'CLOSED';

const DEPOSIT_PAGE_SIZE = 6;
const CREDIT_PAGE_SIZE = 4;

export function AccountsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'credit' ? 'credit' : 'accounts';

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [showClosed, setShowClosed] = useState(false);
  const [depositPage, setDepositPage] = useState(0);
  const [ratesSheetOpen, setRatesSheetOpen] = useState(false);

  const [creditFilter, setCreditFilter] = useState<CreditAccountFilter>('ACTIVE');
  const [creditPage, setCreditPage] = useState(0);

  const [openModal, setOpenModal] = useState(false);
  const [closingAccount, setClosingAccount] = useState<AccountResponse | null>(null);
  const [transactionsAccount, setTransactionsAccount] =
    useState<AccountResponse | null>(null);
  const [movementModal, setMovementModal] = useState<{
    open: boolean;
    kind: MoneyMovementKind;
    accountNumber?: string;
  }>({ open: false, kind: 'deposit' });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const creditAccountsQuery = useQuery({
    queryKey: ['credit-accounts'],
    queryFn: () => creditAccountsApi.list({ page: 0, size: 100 }),
  });

  const ratesQuery = useQuery({
    queryKey: ['savings', 'interest-rates'],
    queryFn: accountsApi.listSavingsRates,
  });

  const freezeMutation = useMutation({
    mutationFn: ({
      accountNumber,
      freeze,
    }: {
      accountNumber: string;
      freeze: boolean;
    }) =>
      freeze
        ? accountsApi.freeze(accountNumber)
        : accountsApi.unfreeze(accountNumber),
    onSuccess: (updated) => {
      toast.success(
        updated.status === 'FROZEN'
          ? 'Account frozen. You can unfreeze it anytime.'
          : 'Account unfrozen and active.',
      );
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const accounts = accountsQuery.data ?? [];
  const allCreditAccounts = creditAccountsQuery.data?.content ?? [];

  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (!showClosed && a.status === 'CLOSED') return false;
      if (typeFilter !== 'ALL' && a.accountType !== typeFilter) return false;
      return true;
    });
  }, [accounts, typeFilter, showClosed]);

  const closedCount = useMemo(
    () => accounts.filter((a) => a.status === 'CLOSED').length,
    [accounts],
  );

  const depositTotalPages = Math.max(
    1,
    Math.ceil(filteredAccounts.length / DEPOSIT_PAGE_SIZE),
  );
  const safeDepositPage = Math.min(depositPage, depositTotalPages - 1);
  const pagedDepositAccounts = filteredAccounts.slice(
    safeDepositPage * DEPOSIT_PAGE_SIZE,
    (safeDepositPage + 1) * DEPOSIT_PAGE_SIZE,
  );

  // Credit accounts buckets + pagination (4 per page)
  const creditBuckets = useMemo(() => {
    const isBlockedOnly = (acc: CreditAccountResponse) =>
      !acc.closedAt &&
      (acc.cards?.length ?? 0) > 0 &&
      acc.cards!.every(
        (c) => c.status === 'BLOCKED' || c.status === 'CLOSED',
      );
    return {
      ACTIVE: allCreditAccounts.filter(
        (acc) => !acc.closedAt && !isBlockedOnly(acc),
      ),
      BLOCKED: allCreditAccounts.filter((acc) => isBlockedOnly(acc)),
      CLOSED: allCreditAccounts.filter((acc) => Boolean(acc.closedAt)),
    };
  }, [allCreditAccounts]);

  const activeCreditList = creditBuckets[creditFilter];
  const creditTotalPages = Math.max(
    1,
    Math.ceil(activeCreditList.length / CREDIT_PAGE_SIZE),
  );
  const safeCreditPage = Math.min(creditPage, creditTotalPages - 1);
  const pagedCreditAccounts = activeCreditList.slice(
    safeCreditPage * CREDIT_PAGE_SIZE,
    (safeCreditPage + 1) * CREDIT_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Accounts
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage your Current, Savings, and Credit accounts in one place.
          </p>
        </div>
        <Button onClick={() => setOpenModal(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Open account
        </Button>
      </div>

      {/* Top-level tabs: simply Deposit accounts & Credit accounts */}
      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          if (next === 'credit') {
            setSearchParams({ tab: 'credit' }, { replace: true });
          } else {
            setSearchParams({}, { replace: true });
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="accounts">Deposit accounts</TabsTrigger>
          <TabsTrigger value="credit">
            Credit accounts ({creditBuckets.ACTIVE.length})
          </TabsTrigger>
        </TabsList>

        {/* ─── DEPOSIT ACCOUNTS TAB ───────────────────────────────────────── */}
        <TabsContent value="accounts" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111827] p-1">
                {(['ALL', 'CURRENT', 'SAVINGS'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => {
                      setTypeFilter(filter);
                      setDepositPage(0);
                    }}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] ${
                      typeFilter === filter
                        ? 'bg-[#F8FAFC] text-[#090D16]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {filter === 'ALL'
                      ? 'All'
                      : filter === 'CURRENT'
                        ? 'Current'
                        : 'Savings'}
                  </button>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setRatesSheetOpen(true)}
              >
                <Percent className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                Interest rates
              </Button>
            </div>

            {closedCount > 0 && (
              <label className="flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showClosed}
                  onChange={(e) => {
                    setShowClosed(e.target.checked);
                    setDepositPage(0);
                  }}
                  className="rounded border-white/[0.08]"
                />
                Show closed accounts ({closedCount})
              </label>
            )}
          </div>

          {typeFilter === 'SAVINGS' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs">
              <span className="text-[#94A3B8]">
                Savings accounts accrue daily interest across published tiered rate
                schedules for USD, EUR, GBP, and TRY.
              </span>
              <button
                type="button"
                onClick={() => setRatesSheetOpen(true)}
                className="cursor-pointer font-medium text-[#10B981] hover:underline underline-offset-4 shrink-0"
              >
                View rate schedules →
              </button>
            </div>
          )}

          {accountsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Skeleton className="h-52 w-full rounded-xl" />
              <Skeleton className="h-52 w-full rounded-xl" />
            </div>
          ) : accountsQuery.isError ? (
            <RetryCountdownAlert
              error={accountsQuery.error}
              onRetry={() => void accountsQuery.refetch()}
              isRetrying={accountsQuery.isFetching}
            />
          ) : filteredAccounts.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No matching accounts"
              description={
                accounts.length === 0
                  ? 'Open your first Current or Savings account in USD, EUR, GBP, or TRY.'
                  : 'No accounts match your current filter.'
              }
              action={
                <Button onClick={() => setOpenModal(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Open account
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {pagedDepositAccounts.map((account) => {
                const isActive = account.status === 'ACTIVE';
                const isFrozen = account.status === 'FROZEN';
                const isClosed = account.status === 'CLOSED';
                const hasHolds =
                  Math.abs((account.balance ?? 0) - (account.availableBalance ?? 0)) >
                  0.0001;
                const isFreezingThis =
                  freezeMutation.isPending &&
                  freezeMutation.variables?.accountNumber === account.accountNumber;

                return (
                  <Card
                    key={account.accountNumber}
                    className={`flex flex-col ${isClosed ? 'opacity-75' : ''}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle className="truncate">
                            {account.name ||
                              `${getAccountTypeLabel(account.accountType)} account`}
                          </CardTitle>
                          <CardDescription className="mt-1 text-xs tabular-nums flex flex-wrap items-center gap-1">
                            <span>
                              {getAccountTypeLabel(account.accountType)} ·{' '}
                              {account.currency} ·
                            </span>
                            <button
                              type="button"
                              onClick={() => setTransactionsAccount(account)}
                              className="cursor-pointer font-medium text-[#CBD5E1] hover:text-[#F8FAFC] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] rounded-xs"
                              title="View transactions for this account"
                            >
                              {account.accountNumber}
                            </button>
                          </CardDescription>
                        </div>
                        <StatusBadge status={account.status} />
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4 flex-1">
                      <div>
                        <p className="text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                          {formatCurrency(account.availableBalance, account.currency)}
                        </p>
                        <p className="mt-0.5 text-xs text-[#94A3B8]">
                          Available balance
                        </p>
                        {hasHolds && (
                          <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                            Ledger balance:{' '}
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(account.balance, account.currency)}
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Savings accrued interest panel */}
                      {account.savingsInterest && !isClosed && (
                        <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1.5 font-medium text-[#94A3B8]">
                              <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                              Accrued interest
                            </span>
                            <span className="font-semibold text-[#10B981] tabular-nums">
                              +{formatCurrency(
                                account.savingsInterest.accruedInterest,
                                account.currency,
                              )}
                            </span>
                          </div>
                          {account.savingsInterest.nextPaymentDate && (
                            <p className="text-xs text-[#94A3B8]">
                              Next interest payment:{' '}
                              <span className="font-medium text-[#F8FAFC]">
                                {formatDateOnly(account.savingsInterest.nextPaymentDate)}
                              </span>
                            </p>
                          )}
                          {(account.savingsInterest.accruedBreakdown?.length ?? 0) > 0 && (
                            <div className="space-y-1 border-t border-white/[0.08] pt-2 text-xs text-[#94A3B8] tabular-nums">
                              {account.savingsInterest.accruedBreakdown?.map((line, idx) => (
                                <div key={idx} className="flex items-center justify-between">
                                  <span>
                                    From {formatCurrency(line.lowerLimit, account.currency)} @{' '}
                                    {formatPercent((line.annualRate ?? 0) * 100)}
                                  </span>
                                  <span className="font-medium text-[#F8FAFC]">
                                    {formatCurrency(line.amount, account.currency)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {isClosed && (account.closedAt || account.payoutAccountNumber) && (
                        <div className="space-y-1 text-xs text-[#94A3B8] tabular-nums">
                          {account.closedAt && (
                            <p>Closed {formatTimestamp(account.closedAt)}</p>
                          )}
                          {account.payoutAccountNumber && (
                            <p>
                              Closing balance sent to account{' '}
                              {account.payoutAccountNumber}.
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>

                    <CardFooter className="flex flex-col items-stretch gap-3 border-t border-white/[0.08] pt-4">
                      {!isClosed && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!isActive}
                            onClick={() =>
                              setMovementModal({
                                open: true,
                                kind: 'deposit',
                                accountNumber: account.accountNumber,
                              })
                            }
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            Deposit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!isActive}
                            onClick={() =>
                              setMovementModal({
                                open: true,
                                kind: 'withdrawal',
                                accountNumber: account.accountNumber,
                              })
                            }
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            Withdraw
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!isActive}
                            onClick={() =>
                              setMovementModal({
                                open: true,
                                kind: 'transfer',
                                accountNumber: account.accountNumber,
                              })
                            }
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                            Transfer
                          </Button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                          onClick={() => setTransactionsAccount(account)}
                        >
                          <List className="h-3.5 w-3.5" aria-hidden="true" />
                          Transactions
                        </Button>

                        {!isClosed && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2.5 text-xs"
                              disabled={isFreezingThis}
                              onClick={() =>
                                account.accountNumber &&
                                freezeMutation.mutate({
                                  accountNumber: account.accountNumber,
                                  freeze: !isFrozen,
                                })
                              }
                            >
                              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                              {isFreezingThis
                                ? 'Updating...'
                                : isFrozen
                                  ? 'Unfreeze'
                                  : 'Freeze'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2.5 text-xs text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                              onClick={() => setClosingAccount(account)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Close
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}

          {!accountsQuery.isLoading && !accountsQuery.isError && depositTotalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Page {safeDepositPage + 1} of {depositTotalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeDepositPage === 0}
                  onClick={() => setDepositPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safeDepositPage + 1 >= depositTotalPages}
                  onClick={() => setDepositPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ─── CREDIT ACCOUNTS TAB (Filtered + Paginated 4/page) ──────────── */}
        <TabsContent value="credit" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-lg border border-white/[0.08] bg-[#111827] p-1">
              {(
                [
                  ['ACTIVE', `Active (${creditBuckets.ACTIVE.length})`],
                  ['BLOCKED', `Blocked card (${creditBuckets.BLOCKED.length})`],
                  ['CLOSED', `Closed (${creditBuckets.CLOSED.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCreditFilter(key);
                    setCreditPage(0);
                  }}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] ${
                    creditFilter === key
                      ? 'bg-[#F8FAFC] text-[#090D16]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeCreditList.length > 0 && (
              <span className="text-xs text-[#94A3B8] tabular-nums">
                Showing {pagedCreditAccounts.length} of {activeCreditList.length}{' '}
                {activeCreditList.length === 1 ? 'account' : 'accounts'}
              </span>
            )}
          </div>

          {creditAccountsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Skeleton className="h-52 w-full rounded-xl" />
              <Skeleton className="h-52 w-full rounded-xl" />
            </div>
          ) : creditAccountsQuery.isError ? (
            <RetryCountdownAlert
              error={creditAccountsQuery.error}
              onRetry={() => void creditAccountsQuery.refetch()}
              isRetrying={creditAccountsQuery.isFetching}
            />
          ) : activeCreditList.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title={
                creditFilter === 'ACTIVE'
                  ? 'No active credit accounts'
                  : creditFilter === 'BLOCKED'
                    ? 'No credit accounts with blocked cards'
                    : 'No closed credit accounts'
              }
              description={
                creditFilter === 'ACTIVE'
                  ? 'Apply for a virtual credit card from the Cards section to open a credit account.'
                  : creditFilter === 'BLOCKED'
                    ? 'Credit accounts whose linked cards were blocked or closed appear here so you can replace a card, repay, payout, or close the account.'
                    : 'Closed credit accounts appear here so you can inspect historical statements.'
              }
              action={
                creditFilter === 'ACTIVE' ? (
                  <Button asChild variant="outline">
                    <Link to="/cards">Go to Cards</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {pagedCreditAccounts.map((creditAcc: CreditAccountResponse) => {
                  const currency = creditAcc.currency || 'USD';
                  const rawBalance = creditAcc.balance ?? 0;
                  const amountOwed = Math.max(0, rawBalance);
                  const creditSurplus = rawBalance < 0 ? Math.abs(rawBalance) : 0;
                  const isClosed = Boolean(creditAcc.closedAt);
                  const primaryCard =
                    creditAcc.cards?.find(
                      (c) => c.status !== 'CLOSED' && c.status !== 'BLOCKED',
                    ) ?? creditAcc.cards?.[0];

                  return (
                    <Card
                      key={creditAcc.accountNumber}
                      className={`flex flex-col ${isClosed ? 'opacity-80' : ''}`}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <CardTitle className="tabular-nums truncate">
                              Credit account · {creditAcc.accountNumber}
                            </CardTitle>
                            <CardDescription className="mt-1 text-xs tabular-nums">
                              {currency}
                              {primaryCard?.lastFourDigits
                                ? ` · Card •••• ${primaryCard.lastFourDigits}`
                                : ''}
                              {(creditAcc.cards?.length ?? 0) > 1
                                ? ` (+${(creditAcc.cards?.length ?? 0) - 1} more)`
                                : ''}
                            </CardDescription>
                          </div>
                          <StatusBadge
                            status={isClosed ? 'CLOSED' : primaryCard?.status}
                          />
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-3 flex-1">
                        <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5">
                          <div>
                            <p className="text-xs text-[#94A3B8]">Amount owed</p>
                            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                              {formatCurrency(amountOwed, currency)}
                            </p>
                            {creditSurplus > 0 && (
                              <p className="mt-0.5 text-xs font-medium text-[#10B981] tabular-nums">
                                Credit balance: +{formatCurrency(creditSurplus, currency)}
                              </p>
                            )}
                          </div>
                          <div>
                            <p className="text-xs text-[#94A3B8]">Available credit</p>
                            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                              {formatCurrency(creditAcc.availableCredit, currency)}
                            </p>
                            <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                              Limit {formatCurrency(creditAcc.creditLimit, currency)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] tabular-nums">
                          <span>
                            APR:{' '}
                            <strong className="font-medium text-[#F8FAFC]">
                              {formatPercent((creditAcc.annualInterestRate ?? 0) * 100)}
                            </strong>
                          </span>
                          {isClosed && creditAcc.closedAt ? (
                            <span>Closed {formatTimestamp(creditAcc.closedAt)}</span>
                          ) : creditAcc.nextStatementDate ? (
                            <span>
                              Next statement:{' '}
                              <strong className="font-medium text-[#F8FAFC]">
                                {formatDateOnly(creditAcc.nextStatementDate)}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      </CardContent>

                      <CardFooter className="border-t border-white/[0.08] pt-4">
                        <Button asChild variant="outline" size="sm" className="w-full">
                          <Link
                            to={`/credit-accounts/${encodeURIComponent(creditAcc.accountNumber!)}`}
                            state={{ from: '/accounts?tab=credit' }}
                          >
                            View credit account, transactions &amp; statements
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>

              {creditTotalPages > 1 && (
                <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
                  <span className="tabular-nums">
                    Page {safeCreditPage + 1} of {creditTotalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safeCreditPage === 0}
                      onClick={() => setCreditPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safeCreditPage + 1 >= creditTotalPages}
                      onClick={() => setCreditPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Savings Interest Rates Slide-Over Sheet */}
      <Sheet open={ratesSheetOpen} onOpenChange={setRatesSheetOpen}>
        <SheetContent className="max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Savings interest rates</SheetTitle>
            <SheetDescription>
              Published annual tiered interest rate schedules by currency.
            </SheetDescription>
          </SheetHeader>

          <div className="p-6 space-y-4">
            {ratesQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="h-44 w-full rounded-xl" />
              </div>
            ) : ratesQuery.isError ? (
              <RetryCountdownAlert
                error={ratesQuery.error}
                onRetry={() => void ratesQuery.refetch()}
                isRetrying={ratesQuery.isFetching}
              />
            ) : (ratesQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={<Percent className="h-5 w-5" />}
                title="No interest rate schedules available"
                description="Savings interest rates will appear here once published."
              />
            ) : (
              <div className="space-y-4">
                {ratesQuery.data?.map((schedule: SavingsInterestRateResponse) => (
                  <Card key={schedule.currency}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle>{schedule.currency} Savings</CardTitle>
                        <span className="text-xs text-[#94A3B8]">
                          Effective {formatDateOnly(schedule.effectiveDate)}
                        </span>
                      </div>
                      <CardDescription className="tabular-nums text-xs">
                        Minimum daily balance to earn interest:{' '}
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(schedule.minimumBalance, schedule.currency)}
                        </span>
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Balance tier</TableHead>
                            <TableHead className="text-right">Annual rate</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {schedule.tiers?.map((tier, idx) => {
                            const nextTier = schedule.tiers?.[idx + 1];
                            const bandLabel = nextTier
                              ? `${formatCurrency(tier.lowerLimit, schedule.currency)} – ${formatCurrency(nextTier.lowerLimit, schedule.currency)}`
                              : `${formatCurrency(tier.lowerLimit, schedule.currency)}+`;
                            return (
                              <TableRow key={idx}>
                                <TableCell className="tabular-nums">
                                  {bandLabel}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums text-[#10B981]">
                                  {formatPercent((tier.annualRate ?? 0) * 100)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <OpenAccountModal open={openModal} onOpenChange={setOpenModal} />

      <CloseAccountModal
        account={closingAccount}
        accounts={accounts}
        open={Boolean(closingAccount)}
        onOpenChange={(open) => {
          if (!open) setClosingAccount(null);
        }}
      />

      <MoneyMovementModal
        kind={movementModal.kind}
        accounts={accounts}
        defaultAccountNumber={movementModal.accountNumber}
        open={movementModal.open}
        onOpenChange={(open) => setMovementModal((prev) => ({ ...prev, open }))}
      />

      <AccountTransactionsSheet
        account={transactionsAccount}
        open={Boolean(transactionsAccount)}
        onOpenChange={(open) => {
          if (!open) setTransactionsAccount(null);
        }}
      />
    </div>
  );
}
