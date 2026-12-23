import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { accountsApi } from '@/api/accounts';
import {
  cardsApi,
  type CreditCardRetrieveResponse,
  type DebitCardRetrieveResponse,
} from '@/api/cards';
import {
  creditAccountsApi,
  type CreditAccountResponse,
} from '@/api/creditAccounts';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { CreditCardPanel, DebitCardPanel } from '@/components/cards/CardPanels';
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
import { cn } from '@/lib/utils';

type CardTab = 'debit' | 'credit';
type CardStatusSubFilter =
  | 'all'
  | 'active'
  | 'inactive_frozen'
  | 'blocked_closed';

const CARDS_PAGE_SIZE = 4;

const STATUS_SUB_FILTERS: {
  id: CardStatusSubFilter;
  label: string;
  statuses?: string[];
}[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active', statuses: ['ACTIVE'] },
  {
    id: 'inactive_frozen',
    label: 'Frozen / Inactive',
    statuses: ['FROZEN', 'INACTIVE'],
  },
  {
    id: 'blocked_closed',
    label: 'Blocked / Closed',
    statuses: ['BLOCKED', 'CLOSED'],
  },
];

function parseStatusSubFilter(raw: string | null): CardStatusSubFilter {
  if (raw === 'active') return 'active';
  if (raw === 'inactive_frozen') return 'inactive_frozen';
  if (raw === 'blocked_closed' || raw === 'blocked' || raw === 'closed') {
    return 'blocked_closed';
  }
  return 'all';
}

export function AllCardsPage() {
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab: CardTab =
    searchParams.get('tab') === 'credit' ? 'credit' : 'debit';
  const statusFilter: CardStatusSubFilter = parseStatusSubFilter(
    searchParams.get('status'),
  );

  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [tab, statusFilter]);

  const activeStatusArray = STATUS_SUB_FILTERS.find(
    (f) => f.id === statusFilter,
  )?.statuses;

  // Action modals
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
  const [activationCard, setActivationCard] = useState<NewlyIssuedCard | null>(
    null,
  );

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

  const creditAccountsQuery = useQuery({
    queryKey: ['credit-accounts'],
    queryFn: () => creditAccountsApi.list({ page: 0, size: 100 }),
    enabled: tab === 'credit',
  });

  const debitCardsQuery = useQuery({
    queryKey: ['debit-cards', 'paged', statusFilter, page],
    queryFn: () =>
      cardsApi.listDebitCards({
        page,
        size: CARDS_PAGE_SIZE,
        status: activeStatusArray,
      }),
    enabled: tab === 'debit',
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards', 'paged', statusFilter, page],
    queryFn: () =>
      cardsApi.listCreditCards({
        page,
        size: CARDS_PAGE_SIZE,
        status: activeStatusArray,
      }),
    enabled: tab === 'credit',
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

  const accounts = accountsQuery.data ?? [];
  const accountCurrencyByNumber = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      if (acc.accountNumber && acc.currency) {
        map.set(acc.accountNumber, acc.currency);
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

  const debitCards = debitCardsQuery.data?.content ?? [];
  const creditCards = creditCardsQuery.data?.content ?? [];

  const activePageInfo =
    tab === 'debit' ? debitCardsQuery.data?.page : creditCardsQuery.data?.page;
  const totalPages = activePageInfo?.totalPages ?? 1;
  const totalElements = activePageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      activePageInfo?.totalPages !== undefined &&
      activePageInfo.totalPages > 0 &&
      page >= activePageInfo.totalPages
    ) {
      setPage(activePageInfo.totalPages - 1);
    }
  }, [page, activePageInfo?.totalPages]);

  const updateParams = (
    nextTab: CardTab,
    nextStatus: CardStatusSubFilter,
  ) => {
    setPage(0);
    const params: Record<string, string> = {};
    if (nextTab === 'credit') params.tab = 'credit';
    if (nextStatus !== 'all') params.status = nextStatus;
    setSearchParams(params, { replace: true });
  };

  const isLoading =
    tab === 'debit' ? debitCardsQuery.isLoading : creditCardsQuery.isLoading;
  const queryError =
    tab === 'debit' ? debitCardsQuery.error : creditCardsQuery.error;
  const activeCount = tab === 'debit' ? debitCards.length : creditCards.length;
  const activeFilterLabel =
    STATUS_SUB_FILTERS.find((f) => f.id === statusFilter)?.label.toLowerCase() ??
    'matching';

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/cards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Cards
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
          All cards
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Browse and manage all of your active, frozen, inactive, blocked, and
          closed cards.
        </p>
      </div>

      {/* Debit / Credit tabs + Status sub-filter pills */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Card type"
          className="inline-flex min-h-10 max-w-full items-center justify-start overflow-x-auto overflow-y-hidden rounded-lg border border-white/[0.08] bg-[#111827] p-1 text-[#94A3B8]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'debit'}
            onClick={() => updateParams('debit', statusFilter)}
            className={cn(
              'inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]',
              tab === 'debit'
                ? 'bg-[#161F31] text-[#F8FAFC] shadow-xs'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]',
            )}
          >
            Debit cards
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'credit'}
            onClick={() => updateParams('credit', statusFilter)}
            className={cn(
              'inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]',
              tab === 'credit'
                ? 'bg-[#161F31] text-[#F8FAFC] shadow-xs'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]',
            )}
          >
            Credit cards
          </button>
        </div>

        <div
          role="group"
          aria-label="Filter cards by status"
          className="inline-flex flex-wrap rounded-lg border border-white/[0.08] bg-[#111827] p-1"
        >
          {STATUS_SUB_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={statusFilter === filter.id}
              onClick={() => updateParams(tab, filter.id)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]',
                statusFilter === filter.id
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Card grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : queryError ? (
        <RetryCountdownAlert
          error={queryError}
          onRetry={() =>
            void (tab === 'debit'
              ? debitCardsQuery.refetch()
              : creditCardsQuery.refetch())
          }
          isRetrying={
            tab === 'debit'
              ? debitCardsQuery.isFetching
              : creditCardsQuery.isFetching
          }
        />
      ) : tab === 'debit' ? (
        debitCards.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title={
              statusFilter === 'all'
                ? 'No debit cards yet'
                : `No ${activeFilterLabel} debit cards`
            }
            description={
              statusFilter === 'all'
                ? 'Return to Cards to issue a new virtual debit card linked to an active Current account.'
                : 'Try switching to another status filter or return to Cards to issue a new virtual debit card.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {debitCards.map((card) => {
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
        )
      ) : creditCards.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title={
            statusFilter === 'all'
              ? 'No credit cards yet'
              : `No ${activeFilterLabel} credit cards`
          }
          description={
            statusFilter === 'all'
              ? 'Return to Cards to apply for a new virtual credit card in USD, EUR, GBP, or TRY.'
              : 'Try switching to another status filter or return to Cards to apply for a new virtual credit card.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {creditCards.map((card) => {
              const account = card.creditAccountNumber
                ? creditAccountByNumber.get(card.creditAccountNumber)
                : undefined;
              const currency =
                account?.currency || card.spendingLimits?.currency || 'USD';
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
      )}

      {!isLoading && !queryError && activeCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
          <span className="tabular-nums">
            Page {page + 1} of {Math.max(1, totalPages)} ({totalElements} total)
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
      )}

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

      {/* Destructive Close Credit Card Modal */}
      <ConfirmModal
        open={Boolean(closeCreditCardTarget)}
        onOpenChange={(open) => {
          if (!open) setCloseCreditCardTarget(null);
        }}
        title={`Close credit card ending in ${closeCreditCardTarget?.lastFourDigits ?? ''}?`}
        description="Closing this card is permanent and cannot be undone. Your credit account and any balance owed stay open."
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

      <CardIssuedModal
        card={activationCard}
        open={Boolean(activationCard)}
        onOpenChange={(open) => {
          if (!open) setActivationCard(null);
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
