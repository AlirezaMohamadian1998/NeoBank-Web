import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import {
  creditAccountsApi,
  type CreditAccountCardResponse,
  type CreditStatementResponse,
} from '@/api/creditAccounts';
import {
  formatCurrency,
  formatDateOnly,
  formatPercent,
  formatTimestamp,
} from '@/lib/format';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionRow } from '@/components/TransactionRow';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import {
  CardIssuedModal,
  type NewlyIssuedCard,
} from '@/components/cards/CardIssuedModal';
import {
  ChangeCreditLimitModal,
  CloseCreditCardModal,
  CreditCardPayoutModal,
  CreditCardRepayModal,
  ReplaceCreditCardModal,
} from '@/components/cards/CreditCardModals';

const PAGE_SIZE = 20;

export function CreditAccountPage() {
  const { accountNumber } = useParams<{ accountNumber: string }>();
  const location = useLocation();
  const fromState = (location.state as { from?: string } | null)?.from;
  const backTarget =
    !fromState || fromState === '/accounts'
      ? '/accounts?tab=credit'
      : fromState;

  const [txPage, setTxPage] = useState(0);
  const [selectedStatement, setSelectedStatement] =
    useState<CreditStatementResponse | null>(null);
  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);

  const [repayOpen, setRepayOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [changeLimitOpen, setChangeLimitOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] =
    useState<CreditAccountCardResponse | null>(null);
  const [activationCard, setActivationCard] = useState<NewlyIssuedCard | null>(
    null,
  );

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const creditAccountQuery = useQuery({
    queryKey: ['credit-accounts', accountNumber],
    queryFn: () => creditAccountsApi.get(accountNumber!),
    enabled: Boolean(accountNumber),
  });

  const transactionsQuery = useQuery({
    queryKey: ['credit-accounts', accountNumber, 'transactions', txPage],
    queryFn: () =>
      creditAccountsApi.listTransactions(accountNumber!, {
        page: txPage,
        size: PAGE_SIZE,
        sort: 'createdAt,desc',
      }),
    enabled: Boolean(accountNumber),
  });

  const statementsQuery = useQuery({
    queryKey: ['credit-accounts', accountNumber, 'statements'],
    queryFn: () =>
      creditAccountsApi.listStatements(accountNumber!, { page: 0, size: 24 }),
    enabled: Boolean(accountNumber),
  });

  const statementLinesQuery = useQuery({
    queryKey: [
      'credit-statements',
      selectedStatement?.statementReference,
      'lines',
    ],
    queryFn: () =>
      creditAccountsApi.listStatementLines(
        selectedStatement!.statementReference!,
        { page: 0, size: 50 },
      ),
    enabled: Boolean(selectedStatement?.statementReference),
  });

  const creditAccount = creditAccountQuery.data;
  const accounts = accountsQuery.data ?? [];
  const currency = creditAccount?.currency || 'USD';
  const isClosed = Boolean(creditAccount?.closedAt);
  const rawBalance = creditAccount?.balance ?? 0;
  const amountOwed = Math.max(0, rawBalance);
  const creditSurplus = rawBalance < 0 ? Math.abs(rawBalance) : 0;

  const txItems = transactionsQuery.data?.content ?? [];
  const txPageInfo = transactionsQuery.data?.page;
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

  const statements = statementsQuery.data?.content ?? [];
  const linkedCards = creditAccount?.cards ?? [];
  const hasOpenCard = linkedCards.some(
    (c) => c.status !== 'BLOCKED' && c.status !== 'CLOSED',
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={backTarget}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
      </div>

      {creditAccountQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : creditAccountQuery.isError ? (
        <RetryCountdownAlert
          error={creditAccountQuery.error}
          onRetry={() => void creditAccountQuery.refetch()}
          isRetrying={creditAccountQuery.isFetching}
        />
      ) : creditAccount ? (
        <>
          {/* Header + Account-level actions */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                  Credit account · {creditAccount.accountNumber}
                </h1>
                {isClosed && <StatusBadge status="CLOSED" />}
              </div>
              <p className="text-sm text-[#94A3B8] tabular-nums">
                {currency}
                {linkedCards.length > 0
                  ? ` · ${linkedCards.length} linked ${linkedCards.length === 1 ? 'card' : 'cards'}`
                  : ''}
                {isClosed && creditAccount.closedAt
                  ? ` · Closed ${formatTimestamp(creditAccount.closedAt)}`
                  : ''}
              </p>
            </div>

            {!isClosed && (
              <div className="flex flex-wrap items-center gap-2">
                {amountOwed > 0 && (
                  <Button onClick={() => setRepayOpen(true)}>Repay</Button>
                )}
                {creditSurplus > 0 && (
                  <Button variant="outline" onClick={() => setPayoutOpen(true)}>
                    Payout credit balance
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setChangeLimitOpen(true)}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  Change my limit
                </Button>
                <Button
                  variant="outline"
                  className="text-[#FB7185] border-[#FB7185]/25 hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                  onClick={() => setCloseOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Close credit account
                </Button>
              </div>
            )}
          </div>

          {/* Key credit account figures */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Amount owed
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                  {formatCurrency(amountOwed, currency)}
                </p>
                {creditSurplus > 0 && (
                  <p className="mt-1 text-xs font-medium text-[#10B981] tabular-nums break-words">
                    Credit balance: +{formatCurrency(creditSurplus, currency)}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Available credit
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums break-words">
                  {formatCurrency(creditAccount.availableCredit, currency)}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8] tabular-nums break-words">
                  Credit limit: {formatCurrency(creditAccount.creditLimit, currency)}
                </p>
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Annual interest rate
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {formatPercent((creditAccount.annualInterestRate ?? 0) * 100)}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">APR</p>
              </CardContent>
            </Card>

            <Card className="min-w-0 overflow-hidden">
              <CardHeader className="p-3.5 pb-1.5 sm:p-6 sm:pb-2">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Next statement date
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
                <p className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {!isClosed && creditAccount.nextStatementDate
                    ? formatDateOnly(creditAccount.nextStatementDate)
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {isClosed ? 'Account closed' : 'Monthly billing cycle'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Linked cards section (with Replace Card for BLOCKED/CLOSED cards on open account) */}
          {linkedCards.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Linked cards</CardTitle>
                <CardDescription className="text-xs">
                  Cards connected to this credit account. Blocked or closed cards can
                  be replaced while the account remains open.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-white/[0.08] p-0">
                {linkedCards.map((c) => {
                  const isCardTerminal =
                    c.status === 'BLOCKED' || c.status === 'CLOSED';
                  const canReplace = !isClosed && isCardTerminal && !hasOpenCard;
                  return (
                    <div
                      key={c.cardReference}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#161F31] text-[#CBD5E1]">
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#F8FAFC] tabular-nums">
                            •••• {c.lastFourDigits}
                          </span>
                          <StatusBadge status={c.status} showSteady />
                        </div>
                      </div>

                      {canReplace && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReplaceTarget(c)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Replace card
                        </Button>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Transactions & Statements tabs */}
          <Tabs defaultValue="transactions">
            <TabsList>
              <TabsTrigger value="transactions">Transactions</TabsTrigger>
              <TabsTrigger value="statements">
                Statements ({statements.length})
              </TabsTrigger>
            </TabsList>

            {/* Transactions Tab */}
            <TabsContent value="transactions">
              <Card className="overflow-hidden">
                {transactionsQuery.isLoading ? (
                  <div className="divide-y divide-white/[0.08]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="p-4">
                        <Skeleton className="h-10 w-full rounded-lg" />
                      </div>
                    ))}
                  </div>
                ) : transactionsQuery.isError ? (
                  <div className="p-4">
                    <RetryCountdownAlert
                      error={transactionsQuery.error}
                      onRetry={() => void transactionsQuery.refetch()}
                      isRetrying={transactionsQuery.isFetching}
                    />
                  </div>
                ) : txItems.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      className="border-0 py-8"
                      icon={<ArrowLeftRight className="h-5 w-5" />}
                      title="No credit account transactions yet"
                      description="Purchases, repayments, refunds, interest, and fees on this credit account will appear here."
                    />
                  </div>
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
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={txPage + 1 >= txTotalPages}
                            onClick={() => setTxPage((p) => p + 1)}
                          >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Card>
            </TabsContent>

            {/* Statements Tab */}
            <TabsContent value="statements" className="space-y-4">
              {selectedStatement ? (
                <div className="space-y-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedStatement(null)}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    All statements
                  </Button>

                  <Card>
                    <CardContent className="p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base font-semibold text-[#F8FAFC]">
                            Statement · {formatDateOnly(selectedStatement.periodStart)}{' '}
                            – {formatDateOnly(selectedStatement.statementDate)}
                          </h2>
                          {selectedStatement.paymentOutcome && (
                            <StatusBadge status={selectedStatement.paymentOutcome} />
                          )}
                        </div>
                        <span className="text-xs text-[#94A3B8]">
                          Due {formatDateOnly(selectedStatement.dueDate)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums sm:grid-cols-3">
                        <div>
                          <p className="text-[#94A3B8]">Closing balance</p>
                          <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                            {formatCurrency(
                              selectedStatement.closingBalance,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#94A3B8]">Minimum payment</p>
                          <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                            {formatCurrency(
                              selectedStatement.minimumPayment,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#94A3B8]">Payments toward statement</p>
                          <p className="mt-0.5 text-base font-semibold text-[#10B981]">
                            {formatCurrency(
                              selectedStatement.paymentsTowardStatement ?? 0,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#94A3B8]">Opening balance</p>
                          <p className="mt-0.5 font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              selectedStatement.openingBalance,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#94A3B8]">Average daily balance</p>
                          <p className="mt-0.5 font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              selectedStatement.averageDailyBalance,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#94A3B8]">Interest / Late fee</p>
                          <p className="mt-0.5 font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              selectedStatement.interestCharged,
                              selectedStatement.currency,
                            )}{' '}
                            /{' '}
                            {formatCurrency(
                              selectedStatement.lateFeeCharged,
                              selectedStatement.currency,
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                          Statement lines
                        </h3>
                        {statementLinesQuery.isLoading ? (
                          <div className="space-y-2">
                            <Skeleton className="h-14 w-full rounded-lg" />
                            <Skeleton className="h-14 w-full rounded-lg" />
                          </div>
                        ) : statementLinesQuery.isError ? (
                          <RetryCountdownAlert
                            error={statementLinesQuery.error}
                            onRetry={() => void statementLinesQuery.refetch()}
                            isRetrying={statementLinesQuery.isFetching}
                          />
                        ) : (statementLinesQuery.data?.content.length ?? 0) === 0 ? (
                          <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-[#94A3B8]">
                            No line items on this statement.
                          </p>
                        ) : (
                          <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#090D16]/60">
                            {statementLinesQuery.data?.content.map((line) => (
                              <TransactionRow
                                key={line.entryReference}
                                item={line}
                                onSelect={(selected) => {
                                  if (selected.transactionReference) {
                                    setSelectedTxRef(selected.transactionReference);
                                  }
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : statementsQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                </div>
              ) : statementsQuery.isError ? (
                <RetryCountdownAlert
                  error={statementsQuery.error}
                  onRetry={() => void statementsQuery.refetch()}
                  isRetrying={statementsQuery.isFetching}
                />
              ) : statements.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="No statements yet"
                  description="Monthly statements appear here once your first billing cycle closes."
                />
              ) : (
                <div className="space-y-3">
                  {statements.map((stmt) => (
                    <button
                      key={stmt.statementReference}
                      type="button"
                      onClick={() => setSelectedStatement(stmt)}
                      className="w-full cursor-pointer rounded-xl border border-white/[0.08] bg-[#111827] p-4 text-left transition-colors hover:bg-[#161F31] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#F8FAFC]">
                              {formatDateOnly(stmt.periodStart)} –{' '}
                              {formatDateOnly(stmt.statementDate)}
                            </p>
                            {stmt.paymentOutcome && (
                              <StatusBadge status={stmt.paymentOutcome} />
                            )}
                          </div>
                          <p className="text-xs text-[#94A3B8] tabular-nums">
                            Due {formatDateOnly(stmt.dueDate)} · Min{' '}
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(stmt.minimumPayment, stmt.currency)}
                            </span>
                            {(stmt.paymentsTowardStatement ?? 0) > 0 && (
                              <>
                                {' '}
                                · Paid{' '}
                                <span className="font-medium text-[#10B981]">
                                  {formatCurrency(
                                    stmt.paymentsTowardStatement,
                                    stmt.currency,
                                  )}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <p className="text-sm font-semibold text-[#F8FAFC]">
                            {formatCurrency(stmt.closingBalance, stmt.currency)}
                          </p>
                          <p className="text-xs text-[#94A3B8]">Closing balance</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* Modals & Drawers */}
          <CreditCardRepayModal
            account={creditAccount}
            accounts={accounts}
            open={repayOpen}
            onOpenChange={setRepayOpen}
          />

          <CreditCardPayoutModal
            account={creditAccount}
            accounts={accounts}
            open={payoutOpen}
            onOpenChange={setPayoutOpen}
          />

          <ChangeCreditLimitModal
            account={creditAccount}
            open={changeLimitOpen}
            onOpenChange={setChangeLimitOpen}
          />

          <CloseCreditCardModal
            account={creditAccount}
            accounts={accounts}
            open={closeOpen}
            onOpenChange={setCloseOpen}
          />

          <ReplaceCreditCardModal
            cardReference={replaceTarget?.cardReference ?? null}
            lastFourDigits={replaceTarget?.lastFourDigits}
            currency={currency}
            open={Boolean(replaceTarget)}
            onOpenChange={(open) => {
              if (!open) setReplaceTarget(null);
            }}
            onReplaced={(created) => {
              if (created.cardReference) {
                setActivationCard({
                  kind: 'credit',
                  cardReference: created.cardReference,
                  lastFourDigits: created.lastFourDigits,
                  expirationYearMonth: created.expirationYearMonth,
                  currency,
                });
              }
            }}
          />

          <CardIssuedModal
            card={activationCard}
            open={Boolean(activationCard)}
            onOpenChange={(open) => {
              if (!open) setActivationCard(null);
            }}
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
          <CreditCard className="h-4 w-4" />
          Credit account not found.
        </div>
      )}
    </div>
  );
}
