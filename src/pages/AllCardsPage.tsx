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
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { CreditCardPanel, DebitCardPanel } from '@/components/cards/CardPanels';
import { SpendingLimitsModal } from '@/components/cards/SpendingLimitsModal';
import {
  CloseCreditCardModal,
  CreditCardPayoutModal,
  CreditCardRepayModal,
  CreditStatementsSheet,
} from '@/components/cards/CreditCardModals';
import { cn } from '@/lib/utils';

type CardTab = 'debit' | 'credit';

const CARDS_PAGE_SIZE = 4;

export function AllCardsPage() {
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab: CardTab =
    searchParams.get('tab') === 'credit' ? 'credit' : 'debit';

  const [page, setPage] = useState(0);

  // Reset page when switching between Debit and Credit tabs
  useEffect(() => {
    setPage(0);
  }, [tab]);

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

  const [repayCard, setRepayCard] = useState<CreditCardRetrieveResponse | null>(null);
  const [payoutCard, setPayoutCard] = useState<CreditCardRetrieveResponse | null>(null);
  const [closeCreditCard, setCloseCreditCard] =
    useState<CreditCardRetrieveResponse | null>(null);
  const [statementsCard, setStatementsCard] =
    useState<CreditCardRetrieveResponse | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: accountsApi.list,
  });

  const debitPage = tab === 'debit' ? page : 0;
  const creditPage = tab === 'credit' ? page : 0;

  const debitCardsQuery = useQuery({
    queryKey: ['debit-cards', 'paged', debitPage],
    queryFn: () =>
      cardsApi.listDebitCards({ page: debitPage, size: CARDS_PAGE_SIZE }),
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards', 'paged', creditPage],
    queryFn: () =>
      cardsApi.listCreditCards({ page: creditPage, size: CARDS_PAGE_SIZE }),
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

  const debitCards = debitCardsQuery.data?.content ?? [];
  const creditCards = creditCardsQuery.data?.content ?? [];
  const debitTotalElements = debitCardsQuery.data?.page?.totalElements;
  const creditTotalElements = creditCardsQuery.data?.page?.totalElements;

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

  const switchTab = (nextTab: CardTab) => {
    setPage(0);
    if (nextTab === 'credit') {
      setSearchParams({ tab: 'credit' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const isLoading =
    tab === 'debit' ? debitCardsQuery.isLoading : creditCardsQuery.isLoading;
  const queryError =
    tab === 'debit' ? debitCardsQuery.error : creditCardsQuery.error;
  const activeCount = tab === 'debit' ? debitCards.length : creditCards.length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          to="/cards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Cards
        </Link>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            All cards
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Browse and manage all of your active, frozen, inactive, blocked, and
            closed cards.
          </p>
        </div>
      </div>

      {/* Debit / Credit switcher */}
      <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111827] p-1">
        <button
          type="button"
          onClick={() => switchTab('debit')}
          className={cn(
            'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] tabular-nums',
            tab === 'debit'
              ? 'bg-[#F8FAFC] text-[#090D16]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]',
          )}
        >
          Debit{debitTotalElements !== undefined ? ` (${debitTotalElements})` : ''}
        </button>
        <button
          type="button"
          onClick={() => switchTab('credit')}
          className={cn(
            'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] tabular-nums',
            tab === 'credit'
              ? 'bg-[#F8FAFC] text-[#090D16]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]',
          )}
        >
          Credit{creditTotalElements !== undefined ? ` (${creditTotalElements})` : ''}
        </button>
      </div>

      {/* Card grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : queryError ? (
        <RetryCountdownAlert error={queryError} />
      ) : tab === 'debit' ? (
        debitCards.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title="No debit cards yet"
            description="Return to Cards to issue a new virtual debit card linked to an active Current account."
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
                          perTransactionLimit: card.spendingLimits?.perTransactionLimit,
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
          title="No credit cards yet"
          description="Return to Cards to issue a new virtual credit card in USD, EUR, GBP, or TRY."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {creditCards.map((card) => {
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
                        perTransactionLimit: card.spendingLimits?.perTransactionLimit,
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
    </div>
  );
}
