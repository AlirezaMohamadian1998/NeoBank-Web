import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CreditCard,
  Plus,
  RotateCcw,
  ShoppingBag,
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
  formatShortDate,
  formatTimestamp,
  type CurrencyCode,
} from '@/lib/format';
import { CURRENCY_LABELS } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import {
  CreditCardPanel,
  DebitCardPanel,
  sortActiveCreditCards,
  sortActiveDebitCards,
} from '@/components/cards/CardPanels';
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

  const [closeDebitTarget, setCloseDebitTarget] =
    useState<DebitCardRetrieveResponse | null>(null);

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
    queryFn: () => cardsApi.listDebitCards({ page: 0, size: 100 }),
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards'],
    queryFn: () => cardsApi.listCreditCards({ page: 0, size: 100 }),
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
      toast.success(
        'Debit card issued as Inactive. Open Frozen / Inactive cards to activate it.',
      );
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
      toast.success(
        'Credit card issued as Inactive. Open Frozen / Inactive cards to activate it.',
      );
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
              : vars.status === 'CLOSED'
                ? 'Card closed permanently.'
                : 'Card status updated.';
      toast.success(msg);
      queryClient.invalidateQueries({
        queryKey: [vars.kind === 'debit' ? 'debit-cards' : 'credit-cards'],
      });
      setBlockTarget(null);
      setCloseDebitTarget(null);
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

  const allDebitCards = debitCardsQuery.data?.content ?? [];
  const allCreditCards = creditCardsQuery.data?.content ?? [];

  // Strictly ACTIVE cards on /cards overview (top 2 most used)
  const activeDebitCards = useMemo(
    () => sortActiveDebitCards(allDebitCards),
    [allDebitCards],
  );
  const topActiveDebit = activeDebitCards.slice(0, 2);
  const debitFrozenInactiveCount = useMemo(
    () =>
      allDebitCards.filter(
        (c) => c.status === 'FROZEN' || c.status === 'INACTIVE',
      ).length,
    [allDebitCards],
  );
  const debitBlockedCount = useMemo(
    () => allDebitCards.filter((c) => c.status === 'BLOCKED').length,
    [allDebitCards],
  );
  const debitClosedCount = useMemo(
    () => allDebitCards.filter((c) => c.status === 'CLOSED').length,
    [allDebitCards],
  );

  const activeCreditCards = useMemo(
    () => sortActiveCreditCards(allCreditCards),
    [allCreditCards],
  );
  const topActiveCredit = activeCreditCards.slice(0, 2);
  const creditFrozenInactiveCount = useMemo(
    () =>
      allCreditCards.filter(
        (c) => c.status === 'FROZEN' || c.status === 'INACTIVE',
      ).length,
    [allCreditCards],
  );
  const creditBlockedCount = useMemo(
    () => allCreditCards.filter((c) => c.status === 'BLOCKED').length,
    [allCreditCards],
  );
  const creditClosedCount = useMemo(
    () => allCreditCards.filter((c) => c.status === 'CLOSED').length,
    [allCreditCards],
  );

  const totalCardsCount = allDebitCards.length + allCreditCards.length;
  const totalBlockedClosedCount =
    debitBlockedCount + debitClosedCount + creditBlockedCount + creditClosedCount;
  const totalFrozenInactiveCount =
    debitFrozenInactiveCount + creditFrozenInactiveCount;

  const authorizations = authorizationsQuery.data?.content ?? [];

  const resolvedMerchantAccount =
    merchantAccountFilter !== 'ALL'
      ? merchantAccountFilter
      : activeDepositAccounts[0]?.accountNumber ?? '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Cards
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Your top active virtual debit and credit cards, spending limits,
            statements, and authorizations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {totalCardsCount > 0 && (
            <Button asChild variant="outline" size="sm">
              <Link to="/cards/all">
                All cards ({totalCardsCount})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDebitFundingAccount(activeCurrentAccounts[0]?.accountNumber ?? '');
              setIssueDebitOpen(true);
            }}
            disabled={activeCurrentAccounts.length === 0}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Issue debit card
          </Button>
          <Button size="sm" onClick={() => setIssueCreditOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Issue credit card
          </Button>
        </div>
      </div>

      <Tabs defaultValue="debit">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="debit">
              Debit cards ({activeDebitCards.length})
            </TabsTrigger>
            <TabsTrigger value="credit">
              Credit cards ({activeCreditCards.length})
            </TabsTrigger>
            <TabsTrigger value="authorizations">Authorizations</TabsTrigger>
          </TabsList>

          {(totalFrozenInactiveCount > 0 || totalBlockedClosedCount > 0) && (
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {totalFrozenInactiveCount > 0 && (
                <Link
                  to="/cards/all?status=inactive_frozen"
                  className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                >
                  Frozen / Inactive ({totalFrozenInactiveCount})
                </Link>
              )}
              {totalBlockedClosedCount > 0 && (
                <Link
                  to="/cards/all?status=blocked"
                  className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                >
                  Blocked / Closed ({totalBlockedClosedCount})
                </Link>
              )}
            </div>
          )}
        </div>

        {/* ─── DEBIT CARDS TAB (Top 2 ACTIVE only) ────────────────────────── */}
        <TabsContent value="debit" className="space-y-4">
          {debitCardsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Skeleton className="h-80 w-full rounded-xl" />
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          ) : debitCardsQuery.isError ? (
            <RetryCountdownAlert error={debitCardsQuery.error} />
          ) : activeDebitCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No active debit cards"
              description={
                allDebitCards.length > 0
                  ? 'You have no active debit cards right now. Activate an inactive card, unfreeze a frozen card, or issue a new one.'
                  : 'Issue a virtual debit card linked to any active Current account.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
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
                  {debitFrozenInactiveCount > 0 && (
                    <Button asChild variant="outline">
                      <Link to="/cards/all?tab=debit&status=inactive_frozen">
                        Frozen / Inactive ({debitFrozenInactiveCount})
                      </Link>
                    </Button>
                  )}
                  {debitBlockedCount + debitClosedCount > 0 && (
                    <Button asChild variant="outline">
                      <Link
                        to={`/cards/all?tab=debit&status=${debitBlockedCount > 0 ? 'blocked' : 'closed'}`}
                      >
                        Blocked / Closed ({debitBlockedCount + debitClosedCount})
                      </Link>
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {topActiveDebit.map((card) => {
                  const currency =
                    card.spendingLimits?.currency ||
                    (card.fundingAccountNumber
                      ? accountCurrencyByNumber.get(card.fundingAccountNumber)
                      : undefined) ||
                    'USD';
                  const isUpdatingThis =
                    statusMutation.isPending &&
                    statusMutation.variables?.cardReference === card.cardReference;

                  return (
                    <DebitCardPanel
                      key={card.cardReference}
                      card={card}
                      currency={currency}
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
                      onPay={() =>
                        card.cardReference &&
                        setPaymentTarget({
                          cardReference: card.cardReference,
                          lastFourDigits: card.lastFourDigits,
                          currency,
                        })
                      }
                      onEditLimits={() =>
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
                      onBlock={() =>
                        card.cardReference &&
                        setBlockTarget({
                          kind: 'debit',
                          cardReference: card.cardReference,
                          lastFourDigits: card.lastFourDigits,
                        })
                      }
                      onClose={() => setCloseDebitTarget(card)}
                    />
                  );
                })}
              </div>

              {(allDebitCards.length > topActiveDebit.length ||
                debitFrozenInactiveCount > 0 ||
                debitBlockedCount > 0 ||
                debitClosedCount > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-sm">
                  <span className="text-xs text-[#94A3B8] tabular-nums">
                    Showing top {topActiveDebit.length} of {activeDebitCards.length}{' '}
                    active debit {activeDebitCards.length === 1 ? 'card' : 'cards'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {debitFrozenInactiveCount > 0 && (
                      <Link
                        to="/cards/all?tab=debit&status=inactive_frozen"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Frozen / Inactive ({debitFrozenInactiveCount})
                      </Link>
                    )}
                    {debitBlockedCount > 0 && (
                      <Link
                        to="/cards/all?tab=debit&status=blocked"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Blocked ({debitBlockedCount})
                      </Link>
                    )}
                    {debitClosedCount > 0 && (
                      <Link
                        to="/cards/all?tab=debit&status=closed"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Closed ({debitClosedCount})
                      </Link>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link to="/cards/all?tab=debit&status=active">
                        Show all {allDebitCards.length} debit cards
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ─── CREDIT CARDS TAB (Top 2 ACTIVE only) ───────────────────────── */}
        <TabsContent value="credit" className="space-y-4">
          {creditCardsQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Skeleton className="h-96 w-full rounded-xl" />
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
          ) : creditCardsQuery.isError ? (
            <RetryCountdownAlert error={creditCardsQuery.error} />
          ) : activeCreditCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No active credit cards"
              description={
                allCreditCards.length > 0
                  ? 'You have no active credit cards right now. Activate an inactive card, manage blocked credit accounts, or issue a new card.'
                  : 'Issue a NeoBank virtual credit card in USD, EUR, GBP, or TRY with monthly statements.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => setIssueCreditOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Issue credit card
                  </Button>
                  {creditFrozenInactiveCount > 0 && (
                    <Button asChild variant="outline">
                      <Link to="/cards/all?tab=credit&status=inactive_frozen">
                        Frozen / Inactive ({creditFrozenInactiveCount})
                      </Link>
                    </Button>
                  )}
                  {creditBlockedCount + creditClosedCount > 0 && (
                    <Button asChild variant="outline">
                      <Link
                        to={`/cards/all?tab=credit&status=${creditBlockedCount > 0 ? 'blocked' : 'closed'}`}
                      >
                        Blocked / Closed ({creditBlockedCount + creditClosedCount})
                      </Link>
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {topActiveCredit.map((card) => {
                  const currency = card.currency || 'USD';
                  const isUpdatingThis =
                    statusMutation.isPending &&
                    statusMutation.variables?.cardReference === card.cardReference;

                  return (
                    <CreditCardPanel
                      key={card.cardReference}
                      card={card}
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
                      onPay={() =>
                        card.cardReference &&
                        setPaymentTarget({
                          cardReference: card.cardReference,
                          lastFourDigits: card.lastFourDigits,
                          currency,
                        })
                      }
                      onRepay={() => setRepayCard(card)}
                      onPayout={() => setPayoutCard(card)}
                      onStatements={() => setStatementsCard(card)}
                      onEditLimits={() =>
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
                      onBlock={() =>
                        card.cardReference &&
                        setBlockTarget({
                          kind: 'credit',
                          cardReference: card.cardReference,
                          lastFourDigits: card.lastFourDigits,
                        })
                      }
                      onClose={() => setCloseCreditCard(card)}
                    />
                  );
                })}
              </div>

              {(allCreditCards.length > topActiveCredit.length ||
                creditFrozenInactiveCount > 0 ||
                creditBlockedCount > 0 ||
                creditClosedCount > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-sm">
                  <span className="text-xs text-[#94A3B8] tabular-nums">
                    Showing top {topActiveCredit.length} of {activeCreditCards.length}{' '}
                    active credit {activeCreditCards.length === 1 ? 'card' : 'cards'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {creditFrozenInactiveCount > 0 && (
                      <Link
                        to="/cards/all?tab=credit&status=inactive_frozen"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Frozen / Inactive ({creditFrozenInactiveCount})
                      </Link>
                    )}
                    {creditBlockedCount > 0 && (
                      <Link
                        to="/cards/all?tab=credit&status=blocked"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Blocked ({creditBlockedCount})
                      </Link>
                    )}
                    {creditClosedCount > 0 && (
                      <Link
                        to="/cards/all?tab=credit&status=closed"
                        className="font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
                      >
                        Closed ({creditClosedCount})
                      </Link>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link to="/cards/all?tab=credit&status=active">
                        Show all {allCreditCards.length} credit cards
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </>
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

      {/* Destructive Close Debit Card Modal */}
      <ConfirmModal
        open={Boolean(closeDebitTarget)}
        onOpenChange={(open) => {
          if (!open) setCloseDebitTarget(null);
        }}
        title={`Close debit card ending in ${closeDebitTarget?.lastFourDigits ?? ''}?`}
        description="Closing this debit card is permanent and cannot be undone. Your funding Current account will remain open."
        confirmLabel="Close debit card"
        intent="destructive"
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (closeDebitTarget?.cardReference) {
            statusMutation.mutate({
              kind: 'debit',
              cardReference: closeDebitTarget.cardReference,
              status: 'CLOSED',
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
