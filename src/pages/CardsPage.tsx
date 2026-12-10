import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CreditCard,
  Plus,
  RotateCcw,
  ShieldCheck,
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
import { isApiError } from '@/api/client';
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
import {
  CardPaymentModal,
  type ActiveCardOption,
} from '@/components/cards/CardPaymentModal';
import {
  CardIssuedModal,
  type NewlyIssuedCard,
} from '@/components/cards/CardIssuedModal';
import { CaptureAuthorizationModal } from '@/components/cards/CaptureAuthorizationModal';
import {
  RefundPurchaseModal,
  ReleaseAuthorizationModal,
} from '@/components/cards/MerchantActionModals';
import {
  CloseCreditCardModal,
  CreditCardPayoutModal,
  CreditCardRepayModal,
  CreditStatementsSheet,
} from '@/components/cards/CreditCardModals';

export function CardsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();
  const debitIssueIdem = useIdempotencyKey();
  const creditIssueIdem = useIdempotencyKey();

  // Issue & activation modals
  const [issueDebitOpen, setIssueDebitOpen] = useState(false);
  const [debitFundingAccount, setDebitFundingAccount] = useState('');
  const [issueCreditOpen, setIssueCreditOpen] = useState(false);
  const [creditCurrency, setCreditCurrency] = useState<CurrencyCode>('USD');
  const [activationCard, setActivationCard] = useState<NewlyIssuedCard | null>(null);

  // Purchase simulator modal
  const [simulatePurchaseOpen, setSimulatePurchaseOpen] = useState(false);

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

  // Pending holds (cardholder DEBIT) filters
  const [holdsStatus, setHoldsStatus] = useState<string>('ALL');
  const [holdsAccount, setHoldsAccount] = useState<string>('ALL');

  // Merchant authorizations (incoming CREDIT) filters & action targets
  const [merchantStatus, setMerchantStatus] = useState<string>('ALL');
  const [merchantAccountFilter, setMerchantAccountFilter] = useState<string>('ALL');
  const [captureTarget, setCaptureTarget] =
    useState<CardAuthorizationListItem | null>(null);
  const [releaseTarget, setReleaseTarget] =
    useState<CardAuthorizationListItem | null>(null);
  const [refundTarget, setRefundTarget] =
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

  const pendingHoldsQuery = useQuery({
    queryKey: ['card-authorizations', 'DEBIT', holdsStatus, holdsAccount],
    queryFn: () =>
      cardsApi.listAuthorizations({
        direction: 'DEBIT',
        status: holdsStatus === 'ALL' ? undefined : holdsStatus,
        accountNumber: holdsAccount === 'ALL' ? undefined : holdsAccount,
        page: 0,
        size: 50,
      }),
  });

  const merchantAuthorizationsQuery = useQuery({
    queryKey: [
      'card-authorizations',
      'CREDIT',
      merchantStatus,
      merchantAccountFilter,
    ],
    queryFn: () =>
      cardsApi.listAuthorizations({
        direction: 'CREDIT',
        status: merchantStatus === 'ALL' ? undefined : merchantStatus,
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

  const accountByNumber = useMemo(() => {
    const map = new Map<string, (typeof accounts)[number]>();
    for (const acc of accounts) {
      if (acc.accountNumber) {
        map.set(acc.accountNumber, acc);
      }
    }
    return map;
  }, [accounts]);

  // Mutations
  const issueDebitMutation = useMutation({
    mutationFn: () =>
      cardsApi.issueDebitCard(debitFundingAccount, debitIssueIdem.getKey()),
    onSuccess: (issued) => {
      debitIssueIdem.handleSuccess();
      queryClient.invalidateQueries({ queryKey: ['debit-cards'] });
      setIssueDebitOpen(false);
      if (issued.cardReference) {
        const fundingAcc = issued.fundingAccountNumber
          ? accountByNumber.get(issued.fundingAccountNumber)
          : undefined;
        setActivationCard({
          kind: 'debit',
          cardReference: issued.cardReference,
          lastFourDigits: issued.lastFourDigits,
          expirationYearMonth: issued.expirationYearMonth,
          currency: fundingAcc?.currency || 'USD',
        });
      }
    },
    onError: (err) => debitIssueIdem.handleError(err),
  });

  const issueCreditMutation = useMutation({
    mutationFn: () =>
      cardsApi.issueCreditCard({ currency: creditCurrency }, creditIssueIdem.getKey()),
    onSuccess: (issued) => {
      creditIssueIdem.handleSuccess();
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      setIssueCreditOpen(false);
      if (issued.cardReference) {
        setActivationCard({
          kind: 'credit',
          cardReference: issued.cardReference,
          lastFourDigits: issued.lastFourDigits,
          expirationYearMonth: issued.expirationYearMonth,
          currency: creditCurrency,
        });
      }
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
      if (vars.status === 'ACTIVE') {
        toast.success('Card is now active.');
      } else {
        const targetStatus =
          vars.status === 'FROZEN'
            ? 'inactive_frozen'
            : vars.status === 'BLOCKED'
              ? 'blocked'
              : 'closed';
        const message =
          vars.status === 'FROZEN'
            ? 'Card frozen.'
            : vars.status === 'BLOCKED'
              ? 'Card permanently blocked.'
              : 'Card closed permanently.';
        toast.success(message, {
          action: {
            label: 'View in All cards',
            onClick: () =>
              navigate(`/cards/all?tab=${vars.kind}&status=${targetStatus}`),
          },
        });
      }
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

  // Pending activation banner list (all INACTIVE debit & credit cards)
  const pendingActivationCards = useMemo<NewlyIssuedCard[]>(() => {
    const list: NewlyIssuedCard[] = [];
    for (const c of allDebitCards) {
      if (c.status === 'INACTIVE' && c.cardReference) {
        const funding = c.fundingAccountNumber
          ? accountByNumber.get(c.fundingAccountNumber)
          : undefined;
        list.push({
          kind: 'debit',
          cardReference: c.cardReference,
          lastFourDigits: c.lastFourDigits,
          expirationYearMonth: c.expirationYearMonth,
          currency: c.spendingLimits?.currency || funding?.currency || 'USD',
        });
      }
    }
    for (const c of allCreditCards) {
      if (c.status === 'INACTIVE' && c.cardReference) {
        list.push({
          kind: 'credit',
          cardReference: c.cardReference,
          lastFourDigits: c.lastFourDigits,
          expirationYearMonth: c.expirationYearMonth,
          currency: c.currency || 'USD',
        });
      }
    }
    return list;
  }, [allDebitCards, allCreditCards, accountByNumber]);

  // Active cards for the Simulate Purchase dropdown
  const activeCardOptions = useMemo<ActiveCardOption[]>(() => {
    const options: ActiveCardOption[] = [];
    for (const c of activeDebitCards) {
      if (!c.cardReference) continue;
      const funding = c.fundingAccountNumber
        ? accountByNumber.get(c.fundingAccountNumber)
        : undefined;
      const currency = c.spendingLimits?.currency || funding?.currency || 'USD';
      options.push({
        cardReference: c.cardReference,
        kind: 'debit',
        lastFourDigits: c.lastFourDigits ?? '••••',
        currency,
        availableLabel:
          funding?.availableBalance !== undefined
            ? `Available ${formatCurrency(funding.availableBalance, currency)}`
            : currency,
      });
    }
    for (const c of activeCreditCards) {
      if (!c.cardReference) continue;
      const currency = c.currency || 'USD';
      options.push({
        cardReference: c.cardReference,
        kind: 'credit',
        lastFourDigits: c.lastFourDigits ?? '••••',
        currency,
        availableLabel: `Available credit ${formatCurrency(c.availableCredit, currency)}`,
      });
    }
    return options;
  }, [activeDebitCards, activeCreditCards, accountByNumber]);

  const totalCardsCount = allDebitCards.length + allCreditCards.length;
  const totalBlockedClosedCount =
    debitBlockedCount + debitClosedCount + creditBlockedCount + creditClosedCount;
  const totalFrozenInactiveCount =
    debitFrozenInactiveCount + creditFrozenInactiveCount;

  const pendingHolds = pendingHoldsQuery.data?.content ?? [];
  const merchantAuthorizations = merchantAuthorizationsQuery.data?.content ?? [];

  const preselectedMerchantAccount =
    merchantAccountFilter !== 'ALL' ? merchantAccountFilter : undefined;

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
            disabled={activeCardOptions.length === 0}
            onClick={() => setSimulatePurchaseOpen(true)}
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            Simulate purchase
          </Button>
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

      {/* Calm 1-line "Pending activation" banner if any INACTIVE cards exist */}
      {pendingActivationCards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111827] px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#CBD5E1]">
            <ShieldCheck className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-[#F8FAFC] tabular-nums">
                {pendingActivationCards.length}
              </strong>{' '}
              {pendingActivationCards.length === 1
                ? 'card waiting to be activated'
                : 'cards waiting to be activated'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => setActivationCard(pendingActivationCards[0])}
            >
              Activate
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/cards/all?status=inactive_frozen">View</Link>
            </Button>
          </div>
        </div>
      )}

      <Tabs defaultValue="debit">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="debit">
              Debit cards ({activeDebitCards.length})
            </TabsTrigger>
            <TabsTrigger value="credit">
              Credit cards ({activeCreditCards.length})
            </TabsTrigger>
            <TabsTrigger value="holds">Pending holds</TabsTrigger>
            <TabsTrigger value="merchant">Merchant authorizations</TabsTrigger>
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
                <AnimatePresence mode="popLayout">
                  {topActiveDebit.map((card) => {
                    const funding = card.fundingAccountNumber
                      ? accountByNumber.get(card.fundingAccountNumber)
                      : undefined;
                    const currency =
                      card.spendingLimits?.currency || funding?.currency || 'USD';
                    const isUpdatingThis =
                      statusMutation.isPending &&
                      statusMutation.variables?.cardReference === card.cardReference;

                    return (
                      <motion.div
                        key={card.cardReference}
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.95, y: -8 }
                        }
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                      >
                        <DebitCardPanel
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
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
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
                <AnimatePresence mode="popLayout">
                  {topActiveCredit.map((card) => {
                    const currency = card.currency || 'USD';
                    const isUpdatingThis =
                      statusMutation.isPending &&
                      statusMutation.variables?.cardReference === card.cardReference;

                    return (
                      <motion.div
                        key={card.cardReference}
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }
                        }
                        animate={{ opacity: 1, scale: 1 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.95, y: -8 }
                        }
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                      >
                        <CreditCardPanel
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
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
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

        {/* ─── PENDING HOLDS TAB (Cardholder DEBIT, read-only) ────────────── */}
        <TabsContent value="holds" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={holdsStatus} onValueChange={setHoldsStatus}>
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

            {accounts.length > 0 && (
              <Select value={holdsAccount} onValueChange={setHoldsAccount}>
                <SelectTrigger className="w-[230px]">
                  <SelectValue placeholder="Filter by account" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All accounts</SelectItem>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                      {acc.name ? `${acc.name} · ` : ''}
                      {acc.accountNumber} ({acc.currency})
                    </SelectItem>
                  ))}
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
            <RetryCountdownAlert error={pendingHoldsQuery.error} />
          ) : pendingHolds.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No pending card holds"
              description="Outgoing authorizations and holds made with your debit and credit cards will appear here."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-white/[0.08]">
                {pendingHolds.map((item) => {
                  const isAuthorized = item.status === 'AUTHORIZED';
                  const isCaptured = item.status === 'CAPTURED';
                  const debitItem = item as {
                    heldAmount?: number;
                    heldCurrency?: string;
                  };
                  const hasHeldConversion =
                    debitItem.heldAmount !== undefined &&
                    debitItem.heldCurrency &&
                    debitItem.heldCurrency !== item.currency;

                  return (
                    <div
                      key={item.authorizationReference}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {item.merchantName || 'Card purchase'}
                          </span>
                          <StatusBadge status={item.status} />
                          <span className="text-xs text-[#94A3B8] tabular-nums">
                            Card •••• {item.cardLastFourDigits}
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

                      <div className="text-left sm:text-right tabular-nums shrink-0">
                        <p className="text-sm font-semibold text-[#F8FAFC]">
                          −
                          {formatCurrency(
                            debitItem.heldAmount ?? item.amount,
                            debitItem.heldCurrency ?? item.currency,
                          )}
                        </p>
                        {hasHeldConversion && (
                          <p className="text-xs text-[#94A3B8]">
                            {formatCurrency(item.amount, item.currency)} requested
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </TabsContent>

        {/* ─── MERCHANT AUTHORIZATIONS TAB (Incoming CREDIT console) ──────── */}
        <TabsContent value="merchant" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Select value={merchantStatus} onValueChange={setMerchantStatus}>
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
                  <SelectTrigger className="w-[240px]">
                    <SelectValue placeholder="Merchant account" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All accounts</SelectItem>
                    {activeDepositAccounts.map((acc) => (
                      <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                        {acc.name ? `${acc.name} · ` : ''}
                        {acc.accountNumber} ({acc.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <Button
              size="sm"
              disabled={activeCardOptions.length === 0}
              onClick={() => setSimulatePurchaseOpen(true)}
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Simulate purchase
            </Button>
          </div>

          {merchantAuthorizationsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : merchantAuthorizationsQuery.isError ? (
            <RetryCountdownAlert error={merchantAuthorizationsQuery.error} />
          ) : merchantAuthorizations.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
              title="No merchant authorizations"
              description="Incoming card authorizations sent to your NeoBank deposit accounts will appear here for capture, release, or refund."
              action={
                activeCardOptions.length > 0 ? (
                  <Button
                    variant="outline"
                    onClick={() => setSimulatePurchaseOpen(true)}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Simulate purchase
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-white/[0.08]">
                {merchantAuthorizations.map((item) => {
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
                            {item.merchantName || 'Merchant sale'}
                          </span>
                          <StatusBadge status={item.status} />
                          <span className="text-xs text-[#94A3B8] tabular-nums">
                            Card •••• {item.cardLastFourDigits}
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
                        <p className="text-sm font-semibold tabular-nums text-[#10B981]">
                          +{formatCurrency(item.amount, item.currency)}
                        </p>

                        {isAuthorized && (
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
                              disabled={activeDepositAccounts.length === 0}
                              onClick={() => setReleaseTarget(item)}
                            >
                              Release
                            </Button>
                          </div>
                        )}

                        {isCaptured && item.purchaseReference && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={activeDepositAccounts.length === 0}
                            onClick={() => setRefundTarget(item)}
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
              Choose the active Current account that will fund this debit card. You can
              activate it right away on the next screen.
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
              Select your credit card&apos;s billing currency. You can activate it right
              away on the next screen.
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

      {/* Post-Issuance Activation Modal */}
      <CardIssuedModal
        card={activationCard}
        open={Boolean(activationCard)}
        onOpenChange={(open) => {
          if (!open) setActivationCard(null);
        }}
      />

      {/* Simulate Purchase Modal */}
      <CardPaymentModal
        activeCards={activeCardOptions}
        open={simulatePurchaseOpen}
        onOpenChange={setSimulatePurchaseOpen}
      />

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

      {/* Merchant Capture, Release & Refund Modals */}
      <CaptureAuthorizationModal
        authorization={captureTarget}
        merchantAccounts={activeDepositAccounts}
        defaultMerchantAccount={preselectedMerchantAccount}
        open={Boolean(captureTarget)}
        onOpenChange={(open) => {
          if (!open) setCaptureTarget(null);
        }}
      />

      <ReleaseAuthorizationModal
        authorization={releaseTarget}
        merchantAccounts={activeDepositAccounts}
        defaultMerchantAccount={preselectedMerchantAccount}
        open={Boolean(releaseTarget)}
        onOpenChange={(open) => {
          if (!open) setReleaseTarget(null);
        }}
      />

      <RefundPurchaseModal
        authorization={refundTarget}
        merchantAccounts={activeDepositAccounts}
        defaultMerchantAccount={preselectedMerchantAccount}
        open={Boolean(refundTarget)}
        onOpenChange={(open) => {
          if (!open) setRefundTarget(null);
        }}
      />
    </div>
  );
}
