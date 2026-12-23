import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { accountsApi } from '@/api/accounts';
import {
  cardsApi,
  type ApplicationResponse,
  type CreditCardRetrieveResponse,
  type DebitCardRetrieveResponse,
} from '@/api/cards';
import {
  creditAccountsApi,
  type CreditAccountResponse,
} from '@/api/creditAccounts';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import {
  CURRENCIES,
  formatCurrency,
  formatDateOnly,
  formatPercent,
  type CurrencyCode,
} from '@/lib/format';
import { CURRENCY_LABELS } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IdempotentDialog } from '@/components/IdempotentDialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { StatusBadge } from '@/components/StatusBadge';
import {
  CreditCardPanel,
  DebitCardPanel,
  sortActiveCreditCards,
  sortActiveDebitCards,
} from '@/components/cards/CardPanels';
import { SpendingLimitsModal } from '@/components/cards/SpendingLimitsModal';
import {
  CardIssuedModal,
  type NewlyIssuedCard,
} from '@/components/cards/CardIssuedModal';
import {
  CreditCardPayoutModal,
  CreditCardRepayModal,
  CreditStatementsSheet,
  ReplaceCreditCardModal,
} from '@/components/cards/CreditCardModals';

export function CardsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();
  const debitIssueIdem = useIdempotencyKey();
  const creditApplyIdem = useIdempotencyKey();

  // Issue / apply & activation modals
  const [issueDebitOpen, setIssueDebitOpen] = useState(false);
  const [debitFundingAccount, setDebitFundingAccount] = useState('');
  const [applyCreditOpen, setApplyCreditOpen] = useState(false);
  const [creditCurrency, setCreditCurrency] = useState<CurrencyCode>('USD');
  const [submittedCreditApp, setSubmittedCreditApp] =
    useState<ApplicationResponse | null>(null);
  const [activationCard, setActivationCard] = useState<NewlyIssuedCard | null>(
    null,
  );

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
  const [closeCreditCardTarget, setCloseCreditCardTarget] =
    useState<CreditCardRetrieveResponse | null>(null);
  const [replaceCreditTarget, setReplaceCreditTarget] = useState<{
    cardReference: string;
    lastFourDigits?: string;
    currency?: string;
  } | null>(null);

  const [repayAccount, setRepayAccount] =
    useState<CreditAccountResponse | null>(null);
  const [payoutAccount, setPayoutAccount] =
    useState<CreditAccountResponse | null>(null);
  const [statementsAccount, setStatementsAccount] =
    useState<CreditAccountResponse | null>(null);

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

  const creditAccountsQuery = useQuery({
    queryKey: ['credit-accounts'],
    queryFn: () => creditAccountsApi.list({ page: 0, size: 100 }),
  });

  const creditCardTermsQuery = useQuery({
    queryKey: ['credit-cards', 'terms'],
    queryFn: cardsApi.getCreditCardTerms,
    enabled: applyCreditOpen,
    staleTime: 5 * 60 * 1000,
  });

  const selectedCreditCurrencyTerms = useMemo(
    () =>
      creditCardTermsQuery.data?.currencies?.find(
        (c) => c.currency === creditCurrency,
      ),
    [creditCardTermsQuery.data, creditCurrency],
  );

  const accounts = accountsQuery.data ?? [];
  const activeCurrentAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
      ),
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

  const creditAccountByNumber = useMemo(() => {
    const map = new Map<string, CreditAccountResponse>();
    for (const acc of creditAccountsQuery.data?.content ?? []) {
      if (acc.accountNumber) {
        map.set(acc.accountNumber, acc);
      }
    }
    return map;
  }, [creditAccountsQuery.data]);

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

  const applyCreditMutation = useMutation({
    mutationFn: () =>
      cardsApi.applyForCreditCard(
        { currency: creditCurrency },
        creditApplyIdem.getKey(),
      ),
    onSuccess: (application) => {
      creditApplyIdem.handleSuccess();
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setSubmittedCreditApp(application);
      toast.success('Credit card application submitted for review.');
    },
    onError: (err) => creditApplyIdem.handleError(err),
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
          vars.status === 'FROZEN' ? 'inactive_frozen' : 'blocked_closed';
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
              navigate(
                vars.kind === 'credit'
                  ? `/cards/all?tab=credit&status=${targetStatus}`
                  : `/cards/all?status=${targetStatus}`,
              ),
          },
        });
      }
      queryClient.invalidateQueries({
        queryKey: [vars.kind === 'debit' ? 'debit-cards' : 'credit-cards'],
      });
      if (vars.kind === 'credit') {
        queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      }
      setBlockTarget(null);
      setCloseDebitTarget(null);
      setCloseCreditCardTarget(null);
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
    () => sortActiveCreditCards(allCreditCards, creditAccountByNumber),
    [allCreditCards, creditAccountByNumber],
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
        const acc = c.creditAccountNumber
          ? creditAccountByNumber.get(c.creditAccountNumber)
          : undefined;
        list.push({
          kind: 'credit',
          cardReference: c.cardReference,
          lastFourDigits: c.lastFourDigits,
          expirationYearMonth: c.expirationYearMonth,
          currency: acc?.currency || c.spendingLimits?.currency || 'USD',
        });
      }
    }
    return list;
  }, [allDebitCards, allCreditCards, accountByNumber, creditAccountByNumber]);

  const totalCardsCount = allDebitCards.length + allCreditCards.length;
  const totalBlockedClosedCount =
    debitBlockedCount + debitClosedCount + creditBlockedCount + creditClosedCount;
  const totalFrozenInactiveCount =
    debitFrozenInactiveCount + creditFrozenInactiveCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Cards
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Your top active virtual debit and credit cards, spending limits, and
            statements.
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
          <Button asChild variant="outline" size="sm">
            <Link to="/merchant">
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              Merchant
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDebitFundingAccount(
                activeCurrentAccounts.length === 1
                  ? (activeCurrentAccounts[0]?.accountNumber ?? '')
                  : '',
              );
              setIssueDebitOpen(true);
            }}
            disabled={activeCurrentAccounts.length === 0}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Issue debit card
          </Button>
          <Button size="sm" onClick={() => setApplyCreditOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Apply for credit card
          </Button>
        </div>
      </div>

      {/* Calm 1-line "Pending activation" banner if any INACTIVE cards exist */}
      {pendingActivationCards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111827] px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#CBD5E1]">
            <ShieldCheck
              className="h-4 w-4 text-[#38BDF8] shrink-0"
              aria-hidden="true"
            />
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
              <Link
                to={
                  pendingActivationCards[0]?.kind === 'credit'
                    ? '/cards/all?tab=credit&status=inactive_frozen'
                    : '/cards/all?status=inactive_frozen'
                }
              >
                View
              </Link>
            </Button>
          </div>
        </div>
      )}

      <Tabs defaultValue="debit">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="debit">
              Debit cards ({activeDebitCards.length})
            </TabsTrigger>
            <TabsTrigger value="credit">
              Credit cards ({activeCreditCards.length})
            </TabsTrigger>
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
                  to="/cards/all?status=blocked_closed"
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
            <RetryCountdownAlert
              error={debitCardsQuery.error}
              onRetry={() => void debitCardsQuery.refetch()}
              isRetrying={debitCardsQuery.isFetching}
            />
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
                        activeCurrentAccounts.length === 1
                          ? (activeCurrentAccounts[0]?.accountNumber ?? '')
                          : '',
                      );
                      setIssueDebitOpen(true);
                    }}
                    disabled={activeCurrentAccounts.length === 0}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Issue debit card
                  </Button>
                  {allDebitCards.length > 0 && (
                    <Button asChild variant="outline">
                      <Link to="/cards/all">
                        View all debit cards ({allDebitCards.length})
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
                      statusMutation.variables?.cardReference ===
                        card.cardReference;

                    return (
                      <motion.div
                        key={card.cardReference}
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, scale: 0.96 }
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
                    Showing top {topActiveDebit.length} of{' '}
                    {activeDebitCards.length} active debit{' '}
                    {activeDebitCards.length === 1 ? 'card' : 'cards'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {debitFrozenInactiveCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Frozen / Inactive ({debitFrozenInactiveCount})
                      </span>
                    )}
                    {debitBlockedCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Blocked ({debitBlockedCount})
                      </span>
                    )}
                    {debitClosedCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Closed ({debitClosedCount})
                      </span>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link to="/cards/all">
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
            <RetryCountdownAlert
              error={creditCardsQuery.error}
              onRetry={() => void creditCardsQuery.refetch()}
              isRetrying={creditCardsQuery.isFetching}
            />
          ) : activeCreditCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No active credit cards"
              description={
                allCreditCards.length > 0
                  ? 'You have no active credit cards right now. Activate an inactive card, manage blocked credit accounts, or apply for a new card.'
                  : 'Apply for a NeoBank virtual credit card in USD, EUR, GBP, or TRY with monthly statements.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => setApplyCreditOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Apply for credit card
                  </Button>
                  {allCreditCards.length > 0 && (
                    <Button asChild variant="outline">
                      <Link to="/cards/all?tab=credit">
                        View all credit cards ({allCreditCards.length})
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
                    const account = card.creditAccountNumber
                      ? creditAccountByNumber.get(card.creditAccountNumber)
                      : undefined;
                    const currency =
                      account?.currency ||
                      card.spendingLimits?.currency ||
                      'USD';
                    const isUpdatingThis =
                      statusMutation.isPending &&
                      statusMutation.variables?.cardReference ===
                        card.cardReference;

                    return (
                      <motion.div
                        key={card.cardReference}
                        layout={!prefersReducedMotion}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, scale: 0.96 }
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
                          account={account}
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
                          onRepay={() => account && setRepayAccount(account)}
                          onPayout={() => account && setPayoutAccount(account)}
                          onStatements={() =>
                            account && setStatementsAccount(account)
                          }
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
                          onReplace={() =>
                            card.cardReference &&
                            setReplaceCreditTarget({
                              cardReference: card.cardReference,
                              lastFourDigits: card.lastFourDigits,
                              currency,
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
                          onCloseCard={() => setCloseCreditCardTarget(card)}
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
                    Showing top {topActiveCredit.length} of{' '}
                    {activeCreditCards.length} active credit{' '}
                    {activeCreditCards.length === 1 ? 'card' : 'cards'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {creditFrozenInactiveCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Frozen / Inactive ({creditFrozenInactiveCount})
                      </span>
                    )}
                    {creditBlockedCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Blocked ({creditBlockedCount})
                      </span>
                    )}
                    {creditClosedCount > 0 && (
                      <span className="text-[#94A3B8] tabular-nums">
                        Closed ({creditClosedCount})
                      </span>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link to="/cards/all?tab=credit">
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
      </Tabs>

      {/* Issue Debit Card Modal */}
      <IdempotentDialog
        open={issueDebitOpen}
        pending={issueDebitMutation.isPending}
        locked={debitIssueIdem.hasUncertainFailure}
        onOpenChange={(open) => {
          setIssueDebitOpen(open);
          if (!open) {
            debitIssueIdem.reset();
            issueDebitMutation.reset();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue a virtual debit card</DialogTitle>
            <DialogDescription>
              Choose the active Current account that will fund this debit card.
              You can activate it right away on the next screen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <RetryCountdownAlert
              error={issueDebitMutation.error}
              hasUncertainFailure={debitIssueIdem.hasUncertainFailure}
            />
            <div className="space-y-1.5">
              <Label htmlFor="issue-debit-account">
                Funding Current Account
              </Label>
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
                    <SelectItem
                      key={acc.accountNumber}
                      value={acc.accountNumber!}
                    >
                      {acc.name ? `${acc.name} · ` : ''}
                      {acc.accountNumber} ({acc.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={issueDebitMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              disabled={issueDebitMutation.isPending || !debitFundingAccount}
              onClick={() => issueDebitMutation.mutate()}
            >
              {issueDebitMutation.isPending
                ? 'Issuing...'
                : debitIssueIdem.hasUncertainFailure
                  ? 'Retry issuance'
                  : 'Issue debit card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </IdempotentDialog>

      {/* Apply for Credit Card Modal (creates PENDING Application) */}
      <IdempotentDialog
        open={applyCreditOpen}
        pending={applyCreditMutation.isPending}
        locked={creditApplyIdem.hasUncertainFailure}
        onOpenChange={(open) => {
          setApplyCreditOpen(open);
          if (!open) {
            setSubmittedCreditApp(null);
            creditApplyIdem.reset();
            applyCreditMutation.reset();
          }
        }}
      >
        <DialogContent>
          {submittedCreditApp ? (
            <>
              <DialogHeader>
                <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <DialogTitle>Credit card application submitted</DialogTitle>
                <DialogDescription>
                  Your application is now pending Admin underwriting review.
                  Once approved, your credit account and card will appear
                  automatically.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Status</span>
                  <StatusBadge status={submittedCreditApp.status ?? 'PENDING'} />
                </div>
                {submittedCreditApp.applicationReference && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Reference</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {submittedCreditApp.applicationReference}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Currency</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {submittedCreditApp.creditCard?.currency ?? creditCurrency}
                  </span>
                </div>
                {submittedCreditApp.expiresAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Expires</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatDateOnly(
                        submittedCreditApp.expiresAt.slice(0, 10),
                      )}
                    </span>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setApplyCreditOpen(false);
                    setSubmittedCreditApp(null);
                  }}
                >
                  Close
                </Button>
                <Button
                  asChild
                  onClick={() => {
                    setApplyCreditOpen(false);
                    setSubmittedCreditApp(null);
                  }}
                >
                  <Link to="/applications">View in Applications</Link>
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Apply for a virtual credit card</DialogTitle>
                <DialogDescription>
                  Select your credit card&apos;s billing currency and review the
                  published terms. Applications are reviewed by an administrator
                  before issuance.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <RetryCountdownAlert
                  error={applyCreditMutation.error}
                  hasUncertainFailure={creditApplyIdem.hasUncertainFailure}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="issue-credit-currency">Currency</Label>
                  <Select
                    value={creditCurrency}
                    onValueChange={(v) => setCreditCurrency(v as CurrencyCode)}
                    disabled={creditApplyIdem.hasUncertainFailure}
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

                {creditCardTermsQuery.isLoading ? (
                  <Skeleton className="h-36 w-full rounded-lg" />
                ) : creditCardTermsQuery.isError ? (
                  <RetryCountdownAlert
                    error={creditCardTermsQuery.error}
                    onRetry={() => void creditCardTermsQuery.refetch()}
                    isRetrying={creditCardTermsQuery.isFetching}
                  />
                ) : selectedCreditCurrencyTerms ? (
                  <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs">
                    <p className="font-semibold uppercase tracking-wider text-[#94A3B8]">
                      {creditCurrency} credit card terms
                    </p>
                    <div className="space-y-1.5 tabular-nums">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#94A3B8]">
                          Standard credit limit
                        </span>
                        <span className="font-semibold text-[#F8FAFC]">
                          {formatCurrency(
                            selectedCreditCurrencyTerms.creditLimit,
                            creditCurrency,
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#94A3B8]">
                          Annual interest rate (APR)
                        </span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatPercent(
                            (selectedCreditCurrencyTerms.annualInterestRate ??
                              0) * 100,
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#94A3B8]">Minimum payment</span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatPercent(
                            (creditCardTermsQuery.data?.minimumPaymentPercent ??
                              0) * 100,
                          )}{' '}
                          (min{' '}
                          {formatCurrency(
                            selectedCreditCurrencyTerms.minimumPaymentFloor,
                            creditCurrency,
                          )}
                          )
                        </span>
                      </div>
                      {creditCardTermsQuery.data?.paymentDueDays !==
                        undefined && (
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#94A3B8]">Payment due</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {creditCardTermsQuery.data.paymentDueDays} days
                            after statement
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#94A3B8]">Late fee</span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(
                            selectedCreditCurrencyTerms.lateFee,
                            creditCurrency,
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={applyCreditMutation.isPending}
                  >
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  disabled={applyCreditMutation.isPending}
                  onClick={() => applyCreditMutation.mutate()}
                >
                  {applyCreditMutation.isPending
                    ? 'Submitting...'
                    : creditApplyIdem.hasUncertainFailure
                      ? 'Retry application'
                      : 'Submit application'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </IdempotentDialog>

      {/* Post-Issuance Activation Modal */}
      <CardIssuedModal
        card={activationCard}
        open={Boolean(activationCard)}
        onOpenChange={(open) => {
          if (!open) setActivationCard(null);
        }}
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

      {/* Destructive Close Credit Card Modal (card only; credit account stays open) */}
      <ConfirmModal
        open={Boolean(closeCreditCardTarget)}
        onOpenChange={(open) => {
          if (!open) setCloseCreditCardTarget(null);
        }}
        title={`Close credit card ending in ${closeCreditCardTarget?.lastFourDigits ?? ''}?`}
        description="Closing this card is permanent and cannot be undone. Your credit account and any balance owed stay open (you can request a replacement card or close the full credit account from the Credit Account page)."
        confirmLabel="Close card permanently"
        intent="destructive"
        isPending={statusMutation.isPending}
        onConfirm={() => {
          if (closeCreditCardTarget?.cardReference) {
            statusMutation.mutate({
              kind: 'credit',
              cardReference: closeCreditCardTarget.cardReference,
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

      {/* Replace Credit Card Modal */}
      <ReplaceCreditCardModal
        cardReference={replaceCreditTarget?.cardReference ?? null}
        lastFourDigits={replaceCreditTarget?.lastFourDigits}
        currency={replaceCreditTarget?.currency}
        open={Boolean(replaceCreditTarget)}
        onOpenChange={(open) => {
          if (!open) setReplaceCreditTarget(null);
        }}
        onReplaced={(created) => {
          if (created.cardReference) {
            setActivationCard({
              kind: 'credit',
              cardReference: created.cardReference,
              lastFourDigits: created.lastFourDigits,
              expirationYearMonth: created.expirationYearMonth,
              currency: replaceCreditTarget?.currency || 'USD',
            });
          }
        }}
      />

      {/* Credit Account Modals */}
      <CreditCardRepayModal
        account={repayAccount}
        accounts={accounts}
        open={Boolean(repayAccount)}
        onOpenChange={(open) => {
          if (!open) setRepayAccount(null);
        }}
      />

      <CreditCardPayoutModal
        account={payoutAccount}
        accounts={accounts}
        open={Boolean(payoutAccount)}
        onOpenChange={(open) => {
          if (!open) setPayoutAccount(null);
        }}
      />

      <CreditStatementsSheet
        account={statementsAccount}
        open={Boolean(statementsAccount)}
        onOpenChange={(open) => {
          if (!open) setStatementsAccount(null);
        }}
      />
    </div>
  );
}
