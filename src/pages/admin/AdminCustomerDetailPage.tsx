import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  Landmark,
  RotateCcw,
  Users,
  Wallet,
} from 'lucide-react';
import { adminApi } from '@/api/admin';
import type { CreditStatementResponse } from '@/api/creditAccounts';
import {
  buildPastInstant,
  CURRENCIES,
  formatCardExpiry,
  formatCurrency,
  formatDateOnly,
  formatPercent,
  formatTimestamp,
} from '@/lib/format';
import { getAccountTypeLabel, TRANSACTION_TYPE_LABELS } from '@/lib/enums';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { TransactionRow } from '@/components/TransactionRow';
import {
  InstallmentStatusIndicator,
  LoanStatusIndicator,
} from '@/components/loans/LoanStatusIndicators';
import {
  CashFlowPanel,
  CreditHistoryPanel,
} from '@/components/admin/UnderwritingPanels';
import { BankTransactionDrawer } from '@/components/admin/BankTransactionDrawer';

type InspectorTab =
  | 'accounts'
  | 'cards'
  | 'loans'
  | 'transactions'
  | 'underwriting';

const VALID_TABS: readonly InspectorTab[] = [
  'accounts',
  'cards',
  'loans',
  'transactions',
  'underwriting',
];

const TX_PAGE_SIZE = 20;

function parseTabParam(raw: string | null): InspectorTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    return raw as InspectorTab;
  }
  return 'accounts';
}

export function AdminCustomerDetailPage() {
  const { customerReference } = useParams<{ customerReference: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTabParam(searchParams.get('tab'));

  // Applied transaction filters come from URL search params (only updated on explicit Apply/Reset or drilldown navigation)
  const appliedAccountNumber = searchParams.get('accountNumber')?.trim() || '';
  const appliedType = searchParams.get('type')?.trim() || 'ALL';
  const appliedDirection = searchParams.get('direction')?.trim() || 'ALL';
  const appliedCurrency = searchParams.get('requestedCurrency')?.trim() || 'ALL';
  const appliedDateFrom = searchParams.get('dateFrom')?.trim() || '';
  const appliedDateTo = searchParams.get('dateTo')?.trim() || '';
  const appliedMin = searchParams.get('appliedMin')?.trim() || '';
  const appliedMax = searchParams.get('appliedMax')?.trim() || '';

  // Draft transaction filter inputs (do not trigger API calls until Apply is clicked)
  const [draftAccountNumber, setDraftAccountNumber] = useState(
    appliedAccountNumber,
  );
  const [draftType, setDraftType] = useState(appliedType);
  const [draftDirection, setDraftDirection] = useState(appliedDirection);
  const [draftCurrency, setDraftCurrency] = useState(appliedCurrency);
  const [draftDateFrom, setDraftDateFrom] = useState(appliedDateFrom);
  const [draftDateTo, setDraftDateTo] = useState(appliedDateTo);
  const [draftMin, setDraftMin] = useState(appliedMin);
  const [draftMax, setDraftMax] = useState(appliedMax);

  // Expandable sub-resources (fetched strictly on demand to keep Audit Log clean)
  const [expandedCreditAccount, setExpandedCreditAccount] = useState<
    string | null
  >(null);
  const [expandedStatementRef, setExpandedStatementRef] = useState<
    string | null
  >(null);
  const [expandedLoanRef, setExpandedLoanRef] = useState<string | null>(null);
  const [txPage, setTxPage] = useState(0);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  // Sync draft inputs and reset page whenever applied URL filters change (e.g. from Cash Flow drilldown)
  useEffect(() => {
    setDraftAccountNumber(appliedAccountNumber);
    setDraftType(appliedType);
    setDraftDirection(appliedDirection);
    setDraftCurrency(appliedCurrency);
    setDraftDateFrom(appliedDateFrom);
    setDraftDateTo(appliedDateTo);
    setDraftMin(appliedMin);
    setDraftMax(appliedMax);
    setTxPage(0);
  }, [
    appliedAccountNumber,
    appliedType,
    appliedDirection,
    appliedCurrency,
    appliedDateFrom,
    appliedDateTo,
    appliedMin,
    appliedMax,
  ]);

  const setActiveTab = (next: InspectorTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'accounts') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', next);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const applyTxFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', 'transactions');

    const setOrDelete = (key: string, value: string, emptyVal = '') => {
      const clean = value.trim();
      if (!clean || clean === emptyVal) {
        nextParams.delete(key);
      } else {
        nextParams.set(key, clean);
      }
    };

    setOrDelete('accountNumber', draftAccountNumber);
    setOrDelete('type', draftType, 'ALL');
    setOrDelete('direction', draftDirection, 'ALL');
    setOrDelete('requestedCurrency', draftCurrency, 'ALL');
    setOrDelete('dateFrom', draftDateFrom);
    setOrDelete('dateTo', draftDateTo);
    setOrDelete('appliedMin', draftMin);
    setOrDelete('appliedMax', draftMax);

    setTxPage(0);
    setSearchParams(nextParams, { replace: true });
  };

  const resetTxFilters = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', 'transactions');
    for (const k of [
      'accountNumber',
      'type',
      'direction',
      'requestedCurrency',
      'dateFrom',
      'dateTo',
      'appliedMin',
      'appliedMax',
    ]) {
      nextParams.delete(k);
    }
    setDraftAccountNumber('');
    setDraftType('ALL');
    setDraftDirection('ALL');
    setDraftCurrency('ALL');
    setDraftDateFrom('');
    setDraftDateTo('');
    setDraftMin('');
    setDraftMax('');
    setTxPage(0);
    setSearchParams(nextParams, { replace: true });
  };

  const hasActiveTxFilters = Boolean(
    appliedAccountNumber ||
      appliedType !== 'ALL' ||
      appliedDirection !== 'ALL' ||
      appliedCurrency !== 'ALL' ||
      appliedDateFrom ||
      appliedDateTo ||
      appliedMin ||
      appliedMax,
  );

  const customerQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference],
    queryFn: () => adminApi.getCustomer(customerReference!),
    enabled: Boolean(customerReference),
  });

  // Tab 1: Accounts
  const depositAccountsQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'accounts'],
    queryFn: () => adminApi.getCustomerAccounts(customerReference!),
    enabled: Boolean(customerReference) && activeTab === 'accounts',
  });

  const creditAccountsQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'credit-accounts'],
    queryFn: () =>
      adminApi.getCustomerCreditAccounts(customerReference!, {
        page: 0,
        size: 50,
      }),
    enabled: Boolean(customerReference) && activeTab === 'accounts',
  });

  const statementsQuery = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'credit-accounts',
      expandedCreditAccount,
      'statements',
    ],
    queryFn: () =>
      adminApi.getCustomerCreditAccountStatements(
        customerReference!,
        expandedCreditAccount!,
        { page: 0, size: 24 },
      ),
    enabled:
      Boolean(customerReference) &&
      activeTab === 'accounts' &&
      Boolean(expandedCreditAccount),
  });

  const statementLinesQuery = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'credit-statements',
      expandedStatementRef,
      'lines',
    ],
    queryFn: () =>
      adminApi.getCustomerCreditStatementLines(
        customerReference!,
        expandedStatementRef!,
        { page: 0, size: 50 },
      ),
    enabled:
      Boolean(customerReference) &&
      activeTab === 'accounts' &&
      Boolean(expandedStatementRef),
  });

  // Tab 2: Cards
  const debitCardsQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'debit-cards'],
    queryFn: () =>
      adminApi.getCustomerDebitCards(customerReference!, {
        page: 0,
        size: 50,
      }),
    enabled: Boolean(customerReference) && activeTab === 'cards',
  });

  const creditCardsQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'credit-cards'],
    queryFn: () =>
      adminApi.getCustomerCreditCards(customerReference!, {
        page: 0,
        size: 50,
      }),
    enabled: Boolean(customerReference) && activeTab === 'cards',
  });

  // Tab 3: Loans
  const loansQuery = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'loans'],
    queryFn: () =>
      adminApi.getCustomerLoans(customerReference!, { page: 0, size: 50 }),
    enabled: Boolean(customerReference) && activeTab === 'loans',
  });

  const installmentsQuery = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'loans',
      expandedLoanRef,
      'installments',
    ],
    queryFn: () =>
      adminApi.getCustomerLoanInstallments(
        customerReference!,
        expandedLoanRef!,
        { page: 0, size: 60 },
      ),
    enabled:
      Boolean(customerReference) &&
      activeTab === 'loans' &&
      Boolean(expandedLoanRef),
  });

  // Tab 4: Transactions
  const txQueryParams = useMemo(
    () => ({
      accountNumber: appliedAccountNumber || undefined,
      type: appliedType === 'ALL' ? undefined : appliedType,
      direction: appliedDirection === 'ALL' ? undefined : appliedDirection,
      requestedCurrency:
        appliedCurrency === 'ALL' ? undefined : appliedCurrency,
      dateFrom: appliedDateFrom
        ? buildPastInstant(appliedDateFrom, false)
        : undefined,
      dateTo: appliedDateTo
        ? buildPastInstant(appliedDateTo, true)
        : undefined,
      appliedMin: appliedMin !== '' ? Number(appliedMin) : undefined,
      appliedMax: appliedMax !== '' ? Number(appliedMax) : undefined,
      page: txPage,
      size: TX_PAGE_SIZE,
      sort: 'createdAt,desc',
    }),
    [
      appliedAccountNumber,
      appliedType,
      appliedDirection,
      appliedCurrency,
      appliedDateFrom,
      appliedDateTo,
      appliedMin,
      appliedMax,
      txPage,
    ],
  );

  const txQuery = useQuery({
    queryKey: [
      'admin',
      'customers',
      customerReference,
      'transactions',
      txQueryParams,
    ],
    queryFn: () =>
      adminApi.getCustomerTransactions(customerReference!, txQueryParams),
    enabled: Boolean(customerReference) && activeTab === 'transactions',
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

  const customer = customerQuery.data;

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <Link
          to="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to customers
        </Link>
      </div>

      {customerQuery.isLoading ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : customerQuery.isError ? (
        <RetryCountdownAlert
          error={customerQuery.error}
          onRetry={() => void customerQuery.refetch()}
          isRetrying={customerQuery.isFetching}
        />
      ) : customer ? (
        <>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
              {customer.fullName || 'Customer'}
            </h1>
            <p className="text-xs text-[#94A3B8] tabular-nums break-words">
              {customer.email} · Ref{' '}
              <span className="font-mono text-[#CBD5E1] break-all">
                {customer.customerReference}
              </span>{' '}
              · Joined {formatTimestamp(customer.createdAt)}
            </p>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(next) => setActiveTab(next as InspectorTab)}
          >
            <TabsList className="flex w-fit max-w-full overflow-x-auto">
              <TabsTrigger value="accounts">Accounts</TabsTrigger>
              <TabsTrigger value="cards">Cards</TabsTrigger>
              <TabsTrigger value="loans">Loans</TabsTrigger>
              <TabsTrigger value="transactions">Transactions</TabsTrigger>
              <TabsTrigger value="underwriting">
                Credit History &amp; Cash Flow
              </TabsTrigger>
            </TabsList>

            {/* ─── ACCOUNTS TAB ─────────────────────────────────────────────── */}
            <TabsContent value="accounts" className="space-y-6">
              {/* Deposit Accounts */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Wallet
                      className="h-4 w-4 text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    Deposit accounts
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {depositAccountsQuery.isLoading ? (
                    <div className="p-6 space-y-2">
                      <Skeleton className="h-12 w-full rounded-lg" />
                    </div>
                  ) : depositAccountsQuery.isError ? (
                    <div className="p-6">
                      <RetryCountdownAlert
                        error={depositAccountsQuery.error}
                        onRetry={() => void depositAccountsQuery.refetch()}
                        isRetrying={depositAccountsQuery.isFetching}
                      />
                    </div>
                  ) : (depositAccountsQuery.data?.length ?? 0) === 0 ? (
                    <p className="px-6 pb-6 text-xs text-[#94A3B8]">
                      No deposit accounts.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Account</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Available</TableHead>
                          <TableHead className="text-right">Ledger</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {depositAccountsQuery.data?.map((acc) => (
                          <TableRow key={acc.accountNumber}>
                            <TableCell className="tabular-nums">
                              <div className="font-medium text-[#F8FAFC]">
                                {acc.accountNumber}
                              </div>
                              {acc.name && (
                                <div className="text-xs text-[#94A3B8]">
                                  {acc.name}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-[#CBD5E1]">
                              {getAccountTypeLabel(acc.accountType)} ·{' '}
                              {acc.currency}
                            </TableCell>
                            <TableCell>
                              {acc.status === 'ACTIVE' ? (
                                <span className="text-xs text-[#94A3B8]">
                                  Active
                                </span>
                              ) : (
                                <StatusBadge status={acc.status} />
                              )}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {formatCurrency(
                                acc.availableBalance,
                                acc.currency,
                              )}
                            </TableCell>
                            <TableCell className="text-right text-xs text-[#94A3B8] tabular-nums">
                              {formatCurrency(acc.balance, acc.currency)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* Credit Accounts with expandable Statements & Lines */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CreditCard
                      className="h-4 w-4 text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    Credit accounts &amp; statements
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Click a credit account to inspect its monthly statements and
                    itemized lines.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {creditAccountsQuery.isLoading ? (
                    <Skeleton className="h-24 w-full rounded-lg" />
                  ) : creditAccountsQuery.isError ? (
                    <RetryCountdownAlert
                      error={creditAccountsQuery.error}
                      onRetry={() => void creditAccountsQuery.refetch()}
                      isRetrying={creditAccountsQuery.isFetching}
                    />
                  ) : (creditAccountsQuery.data?.content.length ?? 0) === 0 ? (
                    <p className="text-xs text-[#94A3B8]">
                      No credit accounts.
                    </p>
                  ) : (
                    creditAccountsQuery.data?.content.map((ca) => {
                      const isExpanded =
                        expandedCreditAccount === ca.accountNumber;
                      return (
                        <div
                          key={ca.accountNumber}
                          className="rounded-xl border border-white/[0.08] bg-[#161F31] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedCreditAccount(
                                isExpanded ? null : (ca.accountNumber ?? null),
                              );
                              setExpandedStatementRef(null);
                            }}
                            className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-white/[0.03]"
                          >
                            <div className="space-y-0.5 tabular-nums">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[#F8FAFC]">
                                  {ca.accountNumber} ({ca.currency})
                                </span>
                                {ca.closedAt && <StatusBadge status="CLOSED" />}
                              </div>
                              <p className="text-xs text-[#94A3B8]">
                                Owed{' '}
                                {formatCurrency(
                                  Math.max(0, ca.balance ?? 0),
                                  ca.currency,
                                )}{' '}
                                · Available{' '}
                                {formatCurrency(
                                  ca.availableCredit,
                                  ca.currency,
                                )}{' '}
                                · Limit{' '}
                                {formatCurrency(ca.creditLimit, ca.currency)} ·{' '}
                                {formatPercent(
                                  (ca.annualInterestRate ?? 0) * 100,
                                )}{' '}
                                APR
                              </p>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="border-t border-white/[0.08] bg-[#0C1220] p-4 space-y-3">
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                                Statements
                              </h4>
                              {statementsQuery.isLoading ? (
                                <Skeleton className="h-16 w-full rounded-lg" />
                              ) : statementsQuery.isError ? (
                                <RetryCountdownAlert
                                  error={statementsQuery.error}
                                  onRetry={() => void statementsQuery.refetch()}
                                  isRetrying={statementsQuery.isFetching}
                                />
                              ) : (statementsQuery.data?.content.length ?? 0) ===
                                0 ? (
                                <p className="text-xs text-[#94A3B8]">
                                  No statements yet.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {statementsQuery.data?.content.map(
                                    (stmt: CreditStatementResponse) => {
                                      const stmtOpen =
                                        expandedStatementRef ===
                                        stmt.statementReference;
                                      return (
                                        <div
                                          key={stmt.statementReference}
                                          className="rounded-lg border border-white/[0.08] bg-[#111827] overflow-hidden"
                                        >
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedStatementRef(
                                                stmtOpen
                                                  ? null
                                                  : (stmt.statementReference ??
                                                      null),
                                              )
                                            }
                                            className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 p-3 text-left text-xs hover:bg-white/[0.03] tabular-nums"
                                          >
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="font-medium text-[#F8FAFC]">
                                                {formatDateOnly(
                                                  stmt.periodStart,
                                                )}{' '}
                                                –{' '}
                                                {formatDateOnly(
                                                  stmt.statementDate,
                                                )}
                                              </span>
                                              {stmt.paymentOutcome && (
                                                <StatusBadge
                                                  status={stmt.paymentOutcome}
                                                />
                                              )}
                                            </div>
                                            <span className="text-[#CBD5E1]">
                                              Closing{' '}
                                              {formatCurrency(
                                                stmt.closingBalance,
                                                stmt.currency,
                                              )}{' '}
                                              · Paid{' '}
                                              {formatCurrency(
                                                stmt.paymentsTowardStatement ??
                                                  0,
                                                stmt.currency,
                                              )}
                                            </span>
                                          </button>

                                          {stmtOpen && (
                                            <div className="border-t border-white/[0.08] bg-[#090D16] p-3">
                                              {statementLinesQuery.isLoading ? (
                                                <Skeleton className="h-12 w-full rounded" />
                                              ) : statementLinesQuery.isError ? (
                                                <RetryCountdownAlert
                                                  error={
                                                    statementLinesQuery.error
                                                  }
                                                  onRetry={() =>
                                                    void statementLinesQuery.refetch()
                                                  }
                                                  isRetrying={
                                                    statementLinesQuery.isFetching
                                                  }
                                                />
                                              ) : (statementLinesQuery.data
                                                  ?.content.length ?? 0) ===
                                                0 ? (
                                                <p className="text-xs text-[#94A3B8]">
                                                  No line items.
                                                </p>
                                              ) : (
                                                <div className="divide-y divide-white/[0.08]">
                                                  {statementLinesQuery.data?.content.map(
                                                    (line) => (
                                                      <TransactionRow
                                                        key={
                                                          line.entryReference
                                                        }
                                                        item={line}
                                                        onSelect={(sel) => {
                                                          if (
                                                            sel.transactionReference
                                                          ) {
                                                            setSelectedTxRef(
                                                              sel.transactionReference,
                                                            );
                                                          }
                                                        }}
                                                      />
                                                    ),
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    },
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ─── CARDS TAB ────────────────────────────────────────────────── */}
            <TabsContent value="cards" className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Debit cards</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {debitCardsQuery.isLoading ? (
                      <div className="p-6">
                        <Skeleton className="h-20 w-full rounded-lg" />
                      </div>
                    ) : debitCardsQuery.isError ? (
                      <div className="p-6">
                        <RetryCountdownAlert
                          error={debitCardsQuery.error}
                          onRetry={() => void debitCardsQuery.refetch()}
                          isRetrying={debitCardsQuery.isFetching}
                        />
                      </div>
                    ) : (debitCardsQuery.data?.content.length ?? 0) === 0 ? (
                      <p className="px-6 pb-6 text-xs text-[#94A3B8]">
                        No debit cards.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Card</TableHead>
                            <TableHead>Funding account</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {debitCardsQuery.data?.content.map((c) => (
                            <TableRow key={c.cardReference}>
                              <TableCell className="tabular-nums font-medium">
                                •••• {c.lastFourDigits} (
                                {formatCardExpiry(c.expirationYearMonth)})
                              </TableCell>
                              <TableCell className="tabular-nums text-xs text-[#94A3B8]">
                                {c.fundingAccountNumber}
                              </TableCell>
                              <TableCell>
                                {c.status === 'ACTIVE' ? (
                                  <span className="text-xs text-[#94A3B8]">
                                    Active
                                  </span>
                                ) : (
                                  <StatusBadge status={c.status} />
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Credit cards</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {creditCardsQuery.isLoading ? (
                      <div className="p-6">
                        <Skeleton className="h-20 w-full rounded-lg" />
                      </div>
                    ) : creditCardsQuery.isError ? (
                      <div className="p-6">
                        <RetryCountdownAlert
                          error={creditCardsQuery.error}
                          onRetry={() => void creditCardsQuery.refetch()}
                          isRetrying={creditCardsQuery.isFetching}
                        />
                      </div>
                    ) : (creditCardsQuery.data?.content.length ?? 0) === 0 ? (
                      <p className="px-6 pb-6 text-xs text-[#94A3B8]">
                        No credit cards.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Card</TableHead>
                            <TableHead>Credit account</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {creditCardsQuery.data?.content.map((c) => (
                            <TableRow key={c.cardReference}>
                              <TableCell className="tabular-nums font-medium">
                                •••• {c.lastFourDigits} (
                                {formatCardExpiry(c.expirationYearMonth)})
                              </TableCell>
                              <TableCell className="tabular-nums text-xs text-[#94A3B8]">
                                {c.creditAccountNumber}
                              </TableCell>
                              <TableCell>
                                {c.status === 'ACTIVE' ? (
                                  <span className="text-xs text-[#94A3B8]">
                                    Active
                                  </span>
                                ) : (
                                  <StatusBadge status={c.status} />
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* ─── LOANS TAB ────────────────────────────────────────────────── */}
            <TabsContent value="loans" className="space-y-4">
              {loansQuery.isLoading ? (
                <Skeleton className="h-32 w-full rounded-xl" />
              ) : loansQuery.isError ? (
                <RetryCountdownAlert
                  error={loansQuery.error}
                  onRetry={() => void loansQuery.refetch()}
                  isRetrying={loansQuery.isFetching}
                />
              ) : (loansQuery.data?.content.length ?? 0) === 0 ? (
                <EmptyState
                  icon={<Landmark className="h-5 w-5" />}
                  title="No loans"
                  description="This customer has no loans on record."
                />
              ) : (
                loansQuery.data?.content.map((loan) => {
                  const isExpanded = expandedLoanRef === loan.loanReference;
                  return (
                    <Card key={loan.loanReference} className="overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLoanRef(
                            isExpanded ? null : (loan.loanReference ?? null),
                          )
                        }
                        className="flex w-full cursor-pointer items-start justify-between gap-3 p-4 sm:p-5 text-left hover:bg-white/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F8FAFC]"
                      >
                        <div className="min-w-0 flex-1 space-y-1 tabular-nums">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold text-[#F8FAFC]">
                              {formatCurrency(loan.principal, loan.currency)} ·{' '}
                              {loan.termMonths}m @{' '}
                              {formatPercent(
                                (loan.annualInterestRate ?? 0) * 100,
                              )}
                            </span>
                            <LoanStatusIndicator
                              status={loan.status}
                              overdue={loan.overdue}
                            />
                          </div>
                          <p className="text-xs text-[#94A3B8]">
                            Outstanding{' '}
                            {formatCurrency(
                              loan.outstandingPrincipal,
                              loan.currency,
                            )}{' '}
                            · Ref {loan.loanReference?.slice(0, 12)}
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp
                            className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="border-t border-white/[0.08] bg-[#0C1220]">
                          {installmentsQuery.isLoading ? (
                            <div className="p-4">
                              <Skeleton className="h-24 w-full rounded-lg" />
                            </div>
                          ) : installmentsQuery.isError ? (
                            <div className="p-4">
                              <RetryCountdownAlert
                                error={installmentsQuery.error}
                                onRetry={() => void installmentsQuery.refetch()}
                                isRetrying={installmentsQuery.isFetching}
                              />
                            </div>
                          ) : (
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>#</TableHead>
                                  <TableHead>Due / Paid</TableHead>
                                  <TableHead className="text-right">
                                    Amount
                                  </TableHead>
                                  <TableHead className="text-right">
                                    Fees
                                  </TableHead>
                                  <TableHead className="text-right">
                                    Status
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {installmentsQuery.data?.content.map((inst) => {
                                  const fees =
                                    (inst.lateFee ?? 0) +
                                    (inst.penaltyInterest ?? 0);
                                  return (
                                    <TableRow key={inst.installmentNumber}>
                                      <TableCell className="tabular-nums">
                                        {inst.installmentNumber}
                                      </TableCell>
                                      <TableCell className="tabular-nums text-xs">
                                        <div>{formatDateOnly(inst.dueDate)}</div>
                                        {inst.paidOn && (
                                          <div className="text-xs text-[#94A3B8]">
                                            Paid {formatDateOnly(inst.paidOn)}
                                            {(inst.daysLate ?? 0) > 0 && (
                                              <span className="ml-1 text-[#FB7185]">
                                                ({inst.daysLate}d late)
                                              </span>
                                            )}
                                          </div>
                                        )}
                                        {!inst.paidOn &&
                                          (inst.daysLate ?? 0) > 0 && (
                                            <div className="text-xs text-[#FB7185]">
                                              {inst.daysLate}d late
                                            </div>
                                          )}
                                      </TableCell>
                                      <TableCell className="text-right font-medium tabular-nums">
                                        {formatCurrency(
                                          inst.amount,
                                          loan.currency,
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right tabular-nums text-xs">
                                        {fees > 0 ? (
                                          <span className="text-[#FB7185]">
                                            {formatCurrency(fees, loan.currency)}
                                          </span>
                                        ) : (
                                          <span className="text-[#94A3B8]">
                                            —
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right">
                                        <InstallmentStatusIndicator
                                          status={inst.status}
                                        />
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </TabsContent>

            {/* ─── TRANSACTIONS TAB ─────────────────────────────────────────── */}
            <TabsContent value="transactions" className="space-y-4">
              <Card>
                <CardContent className="p-4">
                  <form
                    onSubmit={applyTxFilters}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-account"
                          className="text-xs text-[#94A3B8]"
                        >
                          Account number
                        </Label>
                        <Input
                          id="admin-cust-tx-account"
                          placeholder="14-digit deposit account"
                          value={draftAccountNumber}
                          onChange={(e) =>
                            setDraftAccountNumber(e.target.value)
                          }
                          list={
                            depositAccountsQuery.data?.length
                              ? 'admin-cust-accounts-datalist'
                              : undefined
                          }
                          className="tabular-nums"
                        />
                        {depositAccountsQuery.data &&
                          depositAccountsQuery.data.length > 0 && (
                            <datalist id="admin-cust-accounts-datalist">
                              {depositAccountsQuery.data.map((acc) => (
                                <option
                                  key={acc.accountNumber}
                                  value={acc.accountNumber}
                                >
                                  {acc.name ? `${acc.name} · ` : ''}
                                  {acc.currency} ({acc.status})
                                </option>
                              ))}
                            </datalist>
                          )}
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-type"
                          className="text-xs text-[#94A3B8]"
                        >
                          Type
                        </Label>
                        <Select
                          value={draftType}
                          onValueChange={setDraftType}
                        >
                          <SelectTrigger id="admin-cust-tx-type">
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
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-direction"
                          className="text-xs text-[#94A3B8]"
                        >
                          Direction
                        </Label>
                        <Select
                          value={draftDirection}
                          onValueChange={setDraftDirection}
                        >
                          <SelectTrigger id="admin-cust-tx-direction">
                            <SelectValue placeholder="All directions" />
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
                          htmlFor="admin-cust-tx-currency"
                          className="text-xs text-[#94A3B8]"
                        >
                          Requested currency
                        </Label>
                        <Select
                          value={draftCurrency}
                          onValueChange={setDraftCurrency}
                        >
                          <SelectTrigger id="admin-cust-tx-currency">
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
                        <Label
                          htmlFor="admin-cust-tx-from"
                          className="text-xs text-[#94A3B8]"
                        >
                          From date (UTC)
                        </Label>
                        <Input
                          id="admin-cust-tx-from"
                          type="date"
                          value={draftDateFrom}
                          onChange={(e) => setDraftDateFrom(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-to"
                          className="text-xs text-[#94A3B8]"
                        >
                          To date (UTC)
                        </Label>
                        <Input
                          id="admin-cust-tx-to"
                          type="date"
                          value={draftDateTo}
                          onChange={(e) => setDraftDateTo(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-min"
                          className="text-xs text-[#94A3B8]"
                        >
                          Min amount
                        </Label>
                        <Input
                          id="admin-cust-tx-min"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="tabular-nums"
                          value={draftMin}
                          onChange={(e) => setDraftMin(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label
                          htmlFor="admin-cust-tx-max"
                          className="text-xs text-[#94A3B8]"
                        >
                          Max amount
                        </Label>
                        <Input
                          id="admin-cust-tx-max"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Any"
                          className="tabular-nums"
                          value={draftMax}
                          onChange={(e) => setDraftMax(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-xs text-[#94A3B8]">
                        Click Apply to run a filtered search (each search is
                        audit-logged).
                      </p>
                      <div className="flex items-center gap-2">
                        {hasActiveTxFilters && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={resetTxFilters}
                          >
                            <RotateCcw
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            Reset
                          </Button>
                        )}
                        <Button type="submit">
                          Apply
                        </Button>
                      </div>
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
                  <p className="p-6 text-sm text-[#94A3B8]">
                    {hasActiveTxFilters
                      ? 'No transactions match these filters.'
                      : 'No transactions for this customer.'}
                  </p>
                ) : (
                  <>
                    <div className="divide-y divide-white/[0.08]">
                      {txItems.map((item) => (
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

                    {txTotalPages > 1 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
                        <span className="tabular-nums">
                          Showing {txItems.length} of {txTotalElements} · Page{' '}
                          {txPage + 1} of {txTotalPages}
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
                    )}
                  </>
                )}
              </Card>
            </TabsContent>

            {/* ─── CREDIT HISTORY & CASH FLOW TAB ───────────────────────────── */}
            <TabsContent value="underwriting">
              {customerReference && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <CreditHistoryPanel
                    customerReference={customerReference}
                    enabled={activeTab === 'underwriting'}
                  />
                  <CashFlowPanel
                    customerReference={customerReference}
                    enabled={activeTab === 'underwriting'}
                  />
                </div>
              )}
            </TabsContent>
          </Tabs>

          <BankTransactionDrawer
            transactionReference={selectedTxRef}
            open={Boolean(selectedTxRef)}
            onOpenChange={(open) => {
              if (!open) setSelectedTxRef(null);
            }}
          />
        </>
      ) : (
        <div className="flex items-center gap-2 text-sm text-[#94A3B8]">
          <Users className="h-4 w-4" />
          Customer not found.
        </div>
      )}
    </div>
  );
}
