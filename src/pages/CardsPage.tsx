import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CreditCard,
  FileText,
  Plus,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { accountsApi } from '@/api/accounts';
import {
  cardsApi,
  type CardAuthorizationListItem,
  type CreditCardRetrieveResponse,
  type DebitCardRetrieveResponse,
} from '@/api/cards';
import { generateIdempotencyKey, isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import {
  CURRENCIES,
  formatCurrency,
  formatDateOnly,
  formatPercent,
  formatShortDate,
  formatTimestamp,
  type CurrencyCode,
} from '@/lib/format';
import { CURRENCY_LABELS } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { VirtualCardVisual } from '@/components/cards/VirtualCardVisual';
import { SpendingLimitsModal } from '@/components/cards/SpendingLimitsModal';
import { CardPaymentModal } from '@/components/cards/CardPaymentModal';
import { CaptureAuthorizationModal } from '@/components/cards/CaptureAuthorizationModal';
import {
  CloseCreditCardModal,
  CreditCardPayoutModal,
  CreditCardRepayModal,
  CreditStatementsSheet,
} from '@/components/cards/CreditCardModals';

export function CardsPage() {
  const queryClient = useQueryClient();
  const debitIssueIdem = useIdempotencyKey();
  const creditIssueIdem = useIdempotencyKey();

  // Issue modals
  const [issueDebitOpen, setIssueDebitOpen] = useState(false);
  const [debitFundingAccount, setDebitFundingAccount] = useState('');
  const [issueCreditOpen, setIssueCreditOpen] = useState(false);
  const [creditCurrency, setCreditCurrency] = useState<CurrencyCode>('USD');

  // Card action modals
  const [limitsTarget, setLimitsTarget] = useState<{
    kind: 'debit' | 'credit';
    cardReference: string;
    lastFourDigits?: string;
    currency?: string;
    perTransactionLimit?: number;
    dailyLimit?: number;
    spentToday?: number;
  } | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<{
    cardReference: string;
    lastFourDigits?: string;
    currency?: string;
  } | null>(null);

  const [blockTarget, setBlockTarget] = useState<{
    kind: 'debit' | 'credit';
    cardReference: string;
    lastFourDigits?: string;
  } | null>(null);

  const [repayCard, setRepayCard] = useState<CreditCardRetrieveResponse | null>(null);
  const [payoutCard, setPayoutCard] = useState<CreditCardRetrieveResponse | null>(null);
  const [closeCreditCard, setCloseCreditCard] =
    useState<CreditCardRetrieveResponse | null>(null);
  const [statementsCard, setStatementsCard] =
    useState<CreditCardRetrieveResponse | null>(null);

  // Authorizations filters & actions
  const [authDirection, setAuthDirection] = useState<string>('ALL');
  const [authStatus, setAuthStatus] = useState<string>('ALL');
  const [merchantAccountFilter, setMerchantAccountFilter] = useState<string>('ALL');
  const [captureTarget, setCaptureTarget] =
    useState<CardAuthorizationListItem | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const debitCardsQuery = useQuery({
    queryKey: ['debit-cards'],
    queryFn: () => cardsApi.listDebitCards({ page: 0, size: 50 }),
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards'],
    queryFn: () => cardsApi.listCreditCards({ page: 0, size: 50 }),
  });

  const authorizationsQuery = useQuery({
    queryKey: [
      'card-authorizations',
      authDirection,
      authStatus,
      merchantAccountFilter,
    ],
    queryFn: () =>
      cardsApi.listAuthorizations({
        direction: authDirection === 'ALL' ? undefined : authDirection,
        status: authStatus === 'ALL' ? undefined : authStatus,
        accountNumber:
          merchantAccountFilter === 'ALL' ? undefined : merchantAccountFilter,
        page: 0,
        size: 50,
      }),
  });

  const accounts = accountsQuery.data ?? [];
  const activeCurrentAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT'),
    [accounts],
  );
  const activeDepositAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'ACTIVE'),
    [accounts],
  );

  const accountCurrencyByNumber = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      if (acc.accountNumber && acc.currency) {
        map.set(acc.accountNumber, acc.currency);
      }
    }
    return map;
  }, [accounts]);

  // Mutations
  const issueDebitMutation = useMutation({
    mutationFn: () =>
      cardsApi.issueDebitCard(debitFundingAccount, debitIssueIdem.getKey()),
    onSuccess: () => {
      debitIssueIdem.handleSuccess();
      toast.success('Debit card issued. Activate it when you are ready to spend.');
      queryClient.invalidateQueries({ queryKey: ['debit-cards'] });
      setIssueDebitOpen(false);
    },
    onError: (err) => debitIssueIdem.handleError(err),
  });

  const issueCreditMutation = useMutation({
    mutationFn: () =>
      cardsApi.issueCreditCard({ currency: creditCurrency }, creditIssueIdem.getKey()),
    onSuccess: () => {
      creditIssueIdem.handleSuccess();
      toast.success('Credit card issued. Activate it when you are ready to spend.');
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      setIssueCreditOpen(false);
    },
    onError: (err) => creditIssueIdem.handleError(err),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      kind,
      cardReference,
      status,
    }: {
      kind: 'debit' | 'credit';
      cardReference: string;
      status: string;
    }) =>
      kind === 'debit'
        ? cardsApi.updateDebitCardStatus(cardReference, status)
        : cardsApi.updateCreditCardStatus(cardReference, status),
    onSuccess: (_, vars) => {
      const msg =
        vars.status === 'ACTIVE'
          ? 'Card is now active.'
          : vars.status === 'FROZEN'
            ? 'Card frozen. You can unfreeze it anytime.'
            : vars.status === 'BLOCKED'
              ? 'Card permanently blocked.'
              : 'Card status updated.';
      toast.success(msg);
      queryClient.invalidateQueries({
        queryKey: [vars.kind === 'debit' ? 'debit-cards' : 'credit-cards'],
      });
      setBlockTarget(null);
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const releaseAuthMutation = useMutation({
    mutationFn: ({
      merchantAccountNumber,
      authorizationReference,
    }: {
      merchantAccountNumber: string;
      authorizationReference: string;
    }) =>
      cardsApi.releaseAuthorization(merchantAccountNumber, authorizationReference),
    onSuccess: () => {
      toast.success('Authorization released.');
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const refundPurchaseMutation = useMutation({
    mutationFn: ({
      merchantAccountNumber,
      purchaseReference,
    }: {
      merchantAccountNumber: string;
      purchaseReference: string;
    }) =>
      cardsApi.refundCardPurchase(
        merchantAccountNumber,
        purchaseReference,
        generateIdempotencyKey(),
      ),
    onSuccess: () => {
      toast.success('Purchase refunded to the cardholder.');
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const debitCards = debitCardsQuery.data?.content ?? [];
  const creditCards = creditCardsQuery.data?.content ?? [];
  const authorizations = authorizationsQuery.data?.content ?? [];

  const resolvedMerchantAccount =
    merchantAccountFilter !== 'ALL'
      ? merchantAccountFilter
      : activeDepositAccounts[0]?.accountNumber ?? '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Cards
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage virtual debit and credit cards, spending limits, statements, and
            card authorizations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setDebitFundingAccount(activeCurrentAccounts[0]?.accountNumber ?? '');
              setIssueDebitOpen(true);
            }}
            disabled={activeCurrentAccounts.length === 0}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Issue debit card
          </Button>
          <Button onClick={() => setIssueCreditOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Issue credit card
          </Button>
        </div>
      </div>

      <Tabs defaultValue="debit">
        <TabsList>
          <TabsTrigger value="debit">
            Debit cards ({debitCards.length})
          </TabsTrigger>
          <TabsTrigger value="credit">
            Credit cards ({creditCards.length})
          </TabsTrigger>
          <TabsTrigger value="authorizations">Authorizations</TabsTrigger>
        </TabsList>

        {/* ─── DEBIT CARDS TAB ─────────────────────────────────────────────── */}
        <TabsContent value="debit" className="space-y-4">
          {debitCardsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Skeleton className="h-80 w-full rounded-xl" />
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          ) : debitCardsQuery.isError ? (
            <RetryCountdownAlert error={debitCardsQuery.error} />
          ) : debitCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No debit cards yet"
              description="Issue a virtual debit card linked to any active Current account."
              action={
                <Button
                  onClick={() => {
                    setDebitFundingAccount(
                      activeCurrentAccounts[0]?.accountNumber ?? '',
                    );
                    setIssueDebitOpen(true);
                  }}
                  disabled={activeCurrentAccounts.length === 0}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Issue debit card
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {debitCards.map((card: DebitCardRetrieveResponse) => {
                const currency =
                  card.spendingLimits?.currency ||
                  (card.fundingAccountNumber
                    ? accountCurrencyByNumber.get(card.fundingAccountNumber)
                    : undefined) ||
                  'USD';
                const isTerminal =
                  card.status === 'BLOCKED' || card.status === 'CLOSED';
                const isActive = card.status === 'ACTIVE';
                const isFrozen = card.status === 'FROZEN';
                const isUpdatingThis =
                  statusMutation.isPending &&
                  statusMutation.variables?.cardReference === card.cardReference;

                const dailyLimit = card.spendingLimits?.dailyLimit ?? 0;
                const spentToday = card.spendingLimits?.spentToday ?? 0;
                const spendRatio =
                  dailyLimit > 0 ? Math.min(100, (spentToday / dailyLimit) * 100) : 0;

                return (
                  <Card key={card.cardReference} className="overflow-hidden">
                    <CardContent className="p-5 space-y-4">
                      <VirtualCardVisual
                        kind="debit"
                        lastFourDigits={card.lastFourDigits}
                        expirationYearMonth={card.expirationYearMonth}
                        currency={currency}
                        status={card.status}
                        isUpdatingStatus={isUpdatingThis}
                        onActivate={() =>
                          card.cardReference &&
                          statusMutation.mutate({
                            kind: 'debit',
                            cardReference: card.cardReference,
                            status: 'ACTIVE',
                          })
                        }
                        onToggleFreeze={(freeze) =>
                          card.cardReference &&
                          statusMutation.mutate({
                            kind: 'debit',
                            cardReference: card.cardReference,
                            status: freeze ? 'FROZEN' : 'ACTIVE',
                          })
                        }
                      />

                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span>Funding account</span>
                        <span className="font-medium text-[#F8FAFC] tabular-nums">
                          {card.fundingAccountNumber}
                        </span>
                      </div>

                      {card.spendingLimits && (
                        <div className="space-y-1.5 rounded-lg border border-white/[0.08] bg-[#161F31] p-3 text-xs">
                          <div className="flex items-center justify-between tabular-nums">
                            <span className="text-[#94A3B8]">Spent today</span>
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(spentToday, currency)} /{' '}
                              {formatCurrency(dailyLimit, currency)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#F8FAFC]"
                              style={{ width: `${spendRatio}%` }}
                            />
                          </div>
                          <p className="text-[#94A3B8] tabular-nums">
                            Per-transaction limit:{' '}
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(
                                card.spendingLimits.perTransactionLimit,
                                currency,
                              )}
                            </span>
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {isActive && (
                          <Button
                            size="sm"
                            onClick={() =>
                              card.cardReference &&
                              setPaymentTarget({
                                cardReference: card.cardReference,
                                lastFourDigits: card.lastFourDigits,
                                currency,
                              })
                            }
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isTerminal}
                          onClick={() =>
                            card.cardReference &&
                            setLimitsTarget({
                              kind: 'debit',
                              cardReference: card.cardReference,
                              lastFourDigits: card.lastFourDigits,
                              currency,
                              perTransactionLimit:
                                card.spendingLimits?.perTransactionLimit,
                              dailyLimit: card.spendingLimits?.dailyLimit,
                              spentToday: card.spendingLimits?.spentToday,
                            })
                          }
                        >
                          <SlidersHorizontal
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Limits
                        </Button>

                        {(isActive || isFrozen) && (
                          <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs">
                            <Snowflake
                              className="h-3.5 w-3.5 text-[#38BDF8]"
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#F8FAFC]">
                              {isFrozen ? 'Frozen' : 'Freeze'}
                            </span>
                            <Switch
                              aria-label={`Freeze debit card ending in ${card.lastFourDigits}`}
                              checked={isFrozen}
                              disabled={isUpdatingThis}
                              onCheckedChange={(checked) =>
                                card.cardReference &&
                                statusMutation.mutate({
                                  kind: 'debit',
                                  cardReference: card.cardReference,
                                  status: checked ? 'FROZEN' : 'ACTIVE',
                                })
                              }
                            />
                          </div>
                        )}

                        {!isTerminal && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="ml-auto text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                            onClick={() =>
                              card.cardReference &&
                              setBlockTarget({
                                kind: 'debit',
                                cardReference: card.cardReference,
                                lastFourDigits: card.lastFourDigits,
                              })
                            }
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            Block
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ─── CREDIT CARDS TAB ────────────────────────────────────────────── */}
        <TabsContent value="credit" className="space-y-4">
          {creditCardsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Skeleton className="h-96 w-full rounded-xl" />
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
          ) : creditCardsQuery.isError ? (
            <RetryCountdownAlert error={creditCardsQuery.error} />
          ) : creditCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No credit cards yet"
              description="Issue a NeoBank virtual credit card in USD, EUR, GBP, or TRY with monthly statements."
              action={
                <Button onClick={() => setIssueCreditOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Issue credit card
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {creditCards.map((card: CreditCardRetrieveResponse) => {
                const currency = card.currency || 'USD';
                const isTerminal =
                  card.status === 'BLOCKED' || card.status === 'CLOSED';
                const isActive = card.status === 'ACTIVE';
                const isFrozen = card.status === 'FROZEN';
                const isUpdatingThis =
                  statusMutation.isPending &&
                  statusMutation.variables?.cardReference === card.cardReference;

                const rawBalance = card.balance ?? 0;
                const amountOwed = Math.max(0, rawBalance);
                const creditSurplus = rawBalance < 0 ? Math.abs(rawBalance) : 0;

                return (
                  <Card key={card.cardReference} className="overflow-hidden">
                    <CardContent className="p-5 space-y-4">
                      <VirtualCardVisual
                        kind="credit"
                        lastFourDigits={card.lastFourDigits}
                        expirationYearMonth={card.expirationYearMonth}
                        currency={currency}
                        status={card.status}
                        isUpdatingStatus={isUpdatingThis}
                        onActivate={() =>
                          card.cardReference &&
                          statusMutation.mutate({
                            kind: 'credit',
                            cardReference: card.cardReference,
                            status: 'ACTIVE',
                          })
                        }
                        onToggleFreeze={(freeze) =>
                          card.cardReference &&
                          statusMutation.mutate({
                            kind: 'credit',
                            cardReference: card.cardReference,
                            status: freeze ? 'FROZEN' : 'ACTIVE',
                          })
                        }
                      />

                      {/* Amount owed + Available credit (never a deposit-style "balance") */}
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
                            {formatCurrency(card.availableCredit, currency)}
                          </p>
                          <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                            Limit {formatCurrency(card.creditLimit, currency)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] tabular-nums">
                        <span>
                          APR:{' '}
                          <strong className="font-medium text-[#F8FAFC]">
                            {formatPercent((card.annualInterestRate ?? 0) * 100)}
                          </strong>
                        </span>
                        {card.nextStatementDate && (
                          <span>
                            Next statement:{' '}
                            <strong className="font-medium text-[#F8FAFC]">
                              {formatDateOnly(card.nextStatementDate)}
                            </strong>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {isActive && (
                          <Button
                            size="sm"
                            onClick={() =>
                              card.cardReference &&
                              setPaymentTarget({
                                cardReference: card.cardReference,
                                lastFourDigits: card.lastFourDigits,
                                currency,
                              })
                            }
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay
                          </Button>
                        )}

                        {!isTerminal && amountOwed > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRepayCard(card)}
                          >
                            Repay
                          </Button>
                        )}

                        {!isTerminal && creditSurplus > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPayoutCard(card)}
                          >
                            Payout
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setStatementsCard(card)}
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Statements
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isTerminal}
                          onClick={() =>
                            card.cardReference &&
                            setLimitsTarget({
                              kind: 'credit',
                              cardReference: card.cardReference,
                              lastFourDigits: card.lastFourDigits,
                              currency,
                              perTransactionLimit:
                                card.spendingLimits?.perTransactionLimit,
                              dailyLimit: card.spendingLimits?.dailyLimit,
                              spentToday: card.spendingLimits?.spentToday,
                            })
                          }
                        >
                          <SlidersHorizontal
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Limits
                        </Button>

                        {(isActive || isFrozen) && (
                          <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs">
                            <Snowflake
                              className="h-3.5 w-3.5 text-[#38BDF8]"
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#F8FAFC]">
                              {isFrozen ? 'Frozen' : 'Freeze'}
                            </span>
                            <Switch
                              aria-label={`Freeze credit card ending in ${card.lastFourDigits}`}
                              checked={isFrozen}
                              disabled={isUpdatingThis}
                              onCheckedChange={(checked) =>
                                card.cardReference &&
                                statusMutation.mutate({
                                  kind: 'credit',
                                  cardReference: card.cardReference,
                                  status: checked ? 'FROZEN' : 'ACTIVE',
                                })
                              }
                            />
                          </div>
                        )}

                        {!isTerminal && (
                          <div className="ml-auto flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                              onClick={() =>
                                card.cardReference &&
                                setBlockTarget({
                                  kind: 'credit',
                                  cardReference: card.cardReference,
                                  lastFourDigits: card.lastFourDigits,
                                })
                              }
                            >
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              Block
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                              onClick={() => setCloseCreditCard(card)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Close
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ─── AUTHORIZATIONS TAB ──────────────────────────────────────────── */}
        <TabsContent value="authorizations" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={authDirection} onValueChange={setAuthDirection}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Direction" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All directions</SelectItem>
                <SelectItem value="DEBIT">My card payments</SelectItem>
                <SelectItem value="CREDIT">Merchant incoming</SelectItem>
              </SelectContent>
            </Select>

            <Select value={authStatus} onValueChange={setAuthStatus}>
              <SelectTrigger className="w-[160px]">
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

            {activeDepositAccounts.length > 0 && (
              <Select
                value={merchantAccountFilter}
                onValueChange={setMerchantAccountFilter}
              >
                <SelectTrigger className="w-[230px]">
                  <SelectValue placeholder="Filter by account" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All accounts</SelectItem>
                  {activeDepositAccounts.map((acc) => (
                    <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                      {acc.name ? `${acc.name} · ` : ''}
                      {acc.accountNumber}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {authorizationsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : authorizationsQuery.isError ? (
            <RetryCountdownAlert error={authorizationsQuery.error} />
          ) : authorizations.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
              title="No card authorizations"
              description="Card purchases and incoming merchant authorizations will appear here."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-white/[0.08]">
                {authorizations.map((item) => {
                  const isMerchantIncoming = item.direction === 'CREDIT';
                  const isAuthorized = item.status === 'AUTHORIZED';
                  const isCaptured = item.status === 'CAPTURED';

                  return (
                    <div
                      key={item.authorizationReference}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {item.merchantName || 'Card payment'}
                          </span>
                          <StatusBadge status={item.status} />
                          <span className="text-xs text-[#94A3B8]">
                            {isMerchantIncoming ? 'Merchant sale' : 'Card purchase'} ·
                            •••• {item.cardLastFourDigits}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                          <span>Authorized {formatTimestamp(item.authorizedAt)}</span>
                          {/* Plain date for multi-day authorizations (never a ticking pill) */}
                          {isAuthorized && item.expiresAt && (
                            <span className="font-medium text-[#FBBF24]">
                              Authorization expires {formatShortDate(item.expiresAt)}
                            </span>
                          )}
                          {isCaptured && item.capturedAmount !== undefined && (
                            <span>
                              Captured{' '}
                              {formatCurrency(item.capturedAmount, item.currency)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                        <p
                          className={`text-sm font-semibold tabular-nums ${
                            isMerchantIncoming ? 'text-[#10B981]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {isMerchantIncoming ? '+' : '−'}
                          {formatCurrency(item.amount, item.currency)}
                        </p>

                        {isMerchantIncoming && isAuthorized && (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => setCaptureTarget(item)}
                              disabled={activeDepositAccounts.length === 0}
                            >
                              Capture
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={
                                releaseAuthMutation.isPending || !resolvedMerchantAccount
                              }
                              onClick={() =>
                                item.authorizationReference &&
                                releaseAuthMutation.mutate({
                                  merchantAccountNumber: resolvedMerchantAccount,
                                  authorizationReference: item.authorizationReference,
                                })
                              }
                            >
                              Release
                            </Button>
                          </div>
                        )}

                        {isMerchantIncoming &&
                          isCaptured &&
                          item.purchaseReference &&
                          resolvedMerchantAccount && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={refundPurchaseMutation.isPending}
                              onClick={() =>
                                refundPurchaseMutation.mutate({
                                  merchantAccountNumber: resolvedMerchantAccount,
                                  purchaseReference: item.purchaseReference!,
                                })
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Refund
                            </Button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Issue Debit Card Modal */}
      <Dialog
        open={issueDebitOpen}
        onOpenChange={(open) => {
          setIssueDebitOpen(open);
          if (!open) debitIssueIdem.reset();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue a virtual debit card</DialogTitle>
            <DialogDescription>
              Choose the active Current account that will fund this debit card. New
              cards start inactive until you activate them.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <RetryCountdownAlert
              error={issueDebitMutation.error}
              hasUncertainFailure={debitIssueIdem.hasUncertainFailure}
            />
            <div className="space-y-1.5">
              <Label htmlFor="issue-debit-account">Funding Current Account</Label>
              <Select
                value={debitFundingAccount}
                onValueChange={setDebitFundingAccount}
                disabled={debitIssueIdem.hasUncertainFailure}
              >
                <SelectTrigger id="issue-debit-account">
                  <SelectValue placeholder="Select a Current account" />
                </SelectTrigger>
                <SelectContent>
                  {activeCurrentAccounts.map((acc) => (
                    <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                      {acc.name ? `${acc.name} · ` : ''}
                      {acc.accountNumber} ({acc.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIssueDebitOpen(false)}
              disabled={issueDebitMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              disabled={issueDebitMutation.isPending || !debitFundingAccount}
              onClick={() => issueDebitMutation.mutate()}
            >
              {issueDebitMutation.isPending ? 'Issuing...' : 'Issue debit card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issue Credit Card Modal */}
      <Dialog
        open={issueCreditOpen}
        onOpenChange={(open) => {
          setIssueCreditOpen(open);
          if (!open) creditIssueIdem.reset();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue a virtual credit card</DialogTitle>
            <DialogDescription>
              Select your credit card&apos;s billing currency. The currency cannot be
              changed later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <RetryCountdownAlert
              error={issueCreditMutation.error}
              hasUncertainFailure={creditIssueIdem.hasUncertainFailure}
            />
            <div className="space-y-1.5">
              <Label htmlFor="issue-credit-currency">Currency</Label>
              <Select
                value={creditCurrency}
                onValueChange={(v) => setCreditCurrency(v as CurrencyCode)}
                disabled={creditIssueIdem.hasUncertainFailure}
              >
                <SelectTrigger id="issue-credit-currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {CURRENCY_LABELS[code]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIssueCreditOpen(false)}
              disabled={issueCreditMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              disabled={issueCreditMutation.isPending}
              onClick={() => issueCreditMutation.mutate()}
            >
              {issueCreditMutation.isPending ? 'Issuing...' : 'Issue credit card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Destructive Block Card Modal */}
      <ConfirmModal
        open={Boolean(blockTarget)}
        onOpenChange={(open) => {
          if (!open) setBlockTarget(null);
        }}
        title={`Block card ending in ${blockTarget?.lastFourDigits ?? ''}?`}
        description="Blocking a card is permanent and cannot be undone (use Freeze instead if you want a temporary pause). All future purchases on this card will be declined."
        confirmLabel="Block card permanently"
        intent="destructive"
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (blockTarget) {
            statusMutation.mutate({
              kind: blockTarget.kind,
              cardReference: blockTarget.cardReference,
              status: 'BLOCKED',
            });
          }
        }}
      />

      {/* Spending Limits Modal */}
      <SpendingLimitsModal
        kind={limitsTarget?.kind ?? 'debit'}
        cardReference={limitsTarget?.cardReference ?? null}
        lastFourDigits={limitsTarget?.lastFourDigits}
        currency={limitsTarget?.currency}
        currentPerTransaction={limitsTarget?.perTransactionLimit}
        currentDaily={limitsTarget?.dailyLimit}
        spentToday={limitsTarget?.spentToday}
        open={Boolean(limitsTarget)}
        onOpenChange={(open) => {
          if (!open) setLimitsTarget(null);
        }}
      />

      {/* Card Payment Modal */}
      <CardPaymentModal
        cardReference={paymentTarget?.cardReference ?? null}
        lastFourDigits={paymentTarget?.lastFourDigits}
        defaultCurrency={paymentTarget?.currency}
        open={Boolean(paymentTarget)}
        onOpenChange={(open) => {
          if (!open) setPaymentTarget(null);
        }}
      />

      {/* Credit Card Modals */}
      <CreditCardRepayModal
        card={repayCard}
        accounts={accounts}
        open={Boolean(repayCard)}
        onOpenChange={(open) => {
          if (!open) setRepayCard(null);
        }}
      />

      <CreditCardPayoutModal
        card={payoutCard}
        accounts={accounts}
        open={Boolean(payoutCard)}
        onOpenChange={(open) => {
          if (!open) setPayoutCard(null);
        }}
      />

      <CloseCreditCardModal
        card={closeCreditCard}
        accounts={accounts}
        open={Boolean(closeCreditCard)}
        onOpenChange={(open) => {
          if (!open) setCloseCreditCard(null);
        }}
      />

      <CreditStatementsSheet
        card={statementsCard}
        open={Boolean(statementsCard)}
        onOpenChange={(open) => {
          if (!open) setStatementsCard(null);
        }}
      />

      {/* Merchant Capture Modal */}
      <CaptureAuthorizationModal
        authorization={captureTarget}
        merchantAccounts={activeDepositAccounts}
        defaultMerchantAccount={resolvedMerchantAccount}
        open={Boolean(captureTarget)}
        onOpenChange={(open) => {
          if (!open) setCaptureTarget(null);
        }}
      />
    </div>
  );
}
