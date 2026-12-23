import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Wallet,
} from 'lucide-react';
import { accountsApi, type AccountResponse } from '@/api/accounts';
import { useAuth } from '@/auth/AuthContext';
import { formatCurrency } from '@/lib/format';
import { getAccountTypeLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import {
  MoneyMovementModal,
  type MoneyMovementKind,
} from '@/components/accounts/MoneyMovementModal';
import { OpenAccountModal } from '@/components/accounts/OpenAccountModal';

interface CurrencySummary {
  currency: string;
  availableTotal: number;
  ledgerTotal: number;
  hasHolds: boolean;
  accountCount: number;
}

export function DashboardPage() {
  const { customer } = useAuth();
  const [openAccountModal, setOpenAccountModal] = useState(false);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);
  const [movementModal, setMovementModal] = useState<{
    open: boolean;
    kind: MoneyMovementKind;
  }>({ open: false, kind: 'transfer' });

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const recentTxQuery = useQuery({
    queryKey: ['transactions', 'recent'],
    queryFn: () =>
      accountsApi.listTransactions({
        page: 0,
        size: 6,
        sort: 'createdAt,desc',
      }),
  });

  const accounts = accountsQuery.data ?? [];
  const accountStatusByNumber = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      if (acc.accountNumber && acc.status) {
        map.set(acc.accountNumber, acc.status);
      }
    }
    return map;
  }, [accounts]);
  const openAccounts = useMemo(
    () => accounts.filter((a) => a.status !== 'CLOSED'),
    [accounts],
  );
  const topAccounts = useMemo(
    () =>
      [...openAccounts]
        .sort((a, b) => {
          const rankA = a.status === 'ACTIVE' ? 0 : 1;
          const rankB = b.status === 'ACTIVE' ? 0 : 1;
          if (rankA !== rankB) return rankA - rankB;
          const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
          const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
          return (Number.isFinite(timeB) ? timeB : 0) -
            (Number.isFinite(timeA) ? timeA : 0);
        })
        .slice(0, 3),
    [openAccounts],
  );
  const hasActiveAccounts = useMemo(
    () => accounts.some((a) => a.status === 'ACTIVE'),
    [accounts],
  );

  // Per-currency totals — never summed across different currencies
  const currencySummaries = useMemo<CurrencySummary[]>(() => {
    const map = new Map<string, CurrencySummary>();
    for (const acc of openAccounts) {
      const code = acc.currency ?? 'USD';
      const available = acc.availableBalance ?? 0;
      const ledger = acc.balance ?? 0;
      const existing = map.get(code);
      if (existing) {
        existing.availableTotal += available;
        existing.ledgerTotal += ledger;
        existing.hasHolds = existing.hasHolds || Math.abs(ledger - available) > 0.0001;
        existing.accountCount += 1;
      } else {
        map.set(code, {
          currency: code,
          availableTotal: available,
          ledgerTotal: ledger,
          hasHolds: Math.abs(ledger - available) > 0.0001,
          accountCount: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [openAccounts]);

  const firstName = customer?.fullName?.split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Your available balances and recent account activity at a glance.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-nowrap sm:items-center sm:gap-2 shrink-0">
          <Button
            className="px-2.5 sm:px-4 whitespace-nowrap"
            onClick={() => setMovementModal({ open: true, kind: 'transfer' })}
            disabled={!hasActiveAccounts}
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            Transfer
          </Button>
          <Button
            variant="outline"
            className="px-2.5 sm:px-4 whitespace-nowrap"
            onClick={() => setMovementModal({ open: true, kind: 'deposit' })}
            disabled={!hasActiveAccounts}
          >
            <ArrowDownLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Deposit
          </Button>
          <Button
            variant="outline"
            className="px-2.5 sm:px-4 whitespace-nowrap"
            onClick={() => setMovementModal({ open: true, kind: 'withdrawal' })}
            disabled={!hasActiveAccounts}
          >
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            Withdraw
          </Button>
        </div>
      </div>

      {/* Per-currency Available Balance Totals */}
      {accountsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : accountsQuery.isError ? (
        <RetryCountdownAlert
          error={accountsQuery.error}
          onRetry={() => void accountsQuery.refetch()}
          isRetrying={accountsQuery.isFetching}
        />
      ) : currencySummaries.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="Open your first deposit account"
          description="Hold USD, EUR, GBP, or TRY in Current or Savings accounts with instant transfers and FX rate locks."
          action={
            <Button onClick={() => setOpenAccountModal(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Open an account
            </Button>
          }
        />
      ) : (
        <section aria-label="Available balances by currency">
          <div
            className={
              currencySummaries.length === 1
                ? 'grid grid-cols-1 gap-3 sm:max-w-sm'
                : currencySummaries.length === 2
                  ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                  : currencySummaries.length === 3
                    ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
            }
          >
            {currencySummaries.map((summary) => (
              <Card key={summary.currency} className="min-w-0 overflow-hidden">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                      Available · {summary.currency}
                    </span>
                    <span className="text-xs text-[#94A3B8] shrink-0 tabular-nums">
                      {summary.accountCount}{' '}
                      {summary.accountCount === 1 ? 'account' : 'accounts'}
                    </span>
                  </div>
                  <p className="text-xl xl:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                    {formatCurrency(summary.availableTotal, summary.currency)}
                  </p>
                  {summary.hasHolds && (
                    <p className="text-xs text-[#94A3B8] tabular-nums truncate">
                      Ledger:{' '}
                      <span className="font-medium text-[#F8FAFC]">
                        {formatCurrency(summary.ledgerTotal, summary.currency)}
                      </span>
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Accounts overview */}
      {openAccounts.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="text-base font-semibold text-[#F8FAFC] whitespace-nowrap">
              Your accounts
            </h2>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => setOpenAccountModal(true)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Open account
              </Button>
              <Link
                to="/accounts"
                className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                {openAccounts.length > 3
                  ? `View all ${openAccounts.length}`
                  : 'View all'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {topAccounts.map((account: AccountResponse) => {
              const hasHolds =
                Math.abs((account.balance ?? 0) - (account.availableBalance ?? 0)) >
                0.0001;
              return (
                <Card
                  key={account.accountNumber}
                  className="flex min-w-0 flex-col justify-between overflow-hidden"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-sm font-semibold">
                          {account.name ||
                            `${getAccountTypeLabel(account.accountType)} (${account.currency})`}
                        </CardTitle>
                        <CardDescription className="mt-1 text-xs tabular-nums">
                          {getAccountTypeLabel(account.accountType)} ·{' '}
                          {account.accountNumber}
                        </CardDescription>
                      </div>
                      <StatusBadge status={account.status} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                      {formatCurrency(account.availableBalance, account.currency)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">Available balance</p>
                    {hasHolds && (
                      <p className="mt-1 text-xs text-[#94A3B8] tabular-nums break-words">
                        Ledger balance:{' '}
                        {formatCurrency(account.balance, account.currency)}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Recent activity</h2>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            All transactions
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <Card className="overflow-hidden">
          {recentTxQuery.isLoading ? (
            <div className="divide-y divide-white/[0.08]">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          ) : recentTxQuery.isError ? (
            <div className="p-4">
              <RetryCountdownAlert
                error={recentTxQuery.error}
                onRetry={() => void recentTxQuery.refetch()}
                isRetrying={recentTxQuery.isFetching}
              />
            </div>
          ) : (recentTxQuery.data?.content?.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                className="border-0 py-6"
                icon={<ArrowLeftRight className="h-5 w-5" />}
                title="No transactions yet"
                description="Once you deposit, withdraw, transfer, or pay with a card, your activity will show up here."
                action={
                  hasActiveAccounts ? (
                    <Button
                      variant="outline"
                      onClick={() =>
                        setMovementModal({ open: true, kind: 'deposit' })
                      }
                    >
                      Make your first deposit
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {recentTxQuery.data?.content.map((item) => (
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
          )}
        </Card>
      </section>

      <OpenAccountModal
        open={openAccountModal}
        onOpenChange={setOpenAccountModal}
      />

      <MoneyMovementModal
        kind={movementModal.kind}
        accounts={accounts}
        open={movementModal.open}
        onOpenChange={(open) => setMovementModal((prev) => ({ ...prev, open }))}
      />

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
