import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, CreditCard, Search } from 'lucide-react';
import { toast } from 'sonner';
import { accountsApi } from '@/api/accounts';
import {
  cardsApi,
  type CreditCardRetrieveResponse,
  type DebitCardRetrieveResponse,
} from '@/api/cards';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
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
  CloseCreditCardModal,
  CreditCardPayoutModal,
  CreditCardRepayModal,
  CreditStatementsSheet,
} from '@/components/cards/CreditCardModals';
import { cn } from '@/lib/utils';

type CardTab = 'debit' | 'credit';
type CardStatusFilter = 'active' | 'inactive_frozen' | 'blocked' | 'closed';

const CARDS_PAGE_SIZE = 6;

function parseStatusParam(raw: string | null): CardStatusFilter {
  if (raw === 'inactive_frozen') return 'inactive_frozen';
  if (raw === 'blocked') return 'blocked';
  if (raw === 'closed') return 'closed';
  return 'active';
}

export function AllCardsPage() {
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab: CardTab =
    searchParams.get('tab') === 'credit' ? 'credit' : 'debit';
  const statusFilter: CardStatusFilter = parseStatusParam(
    searchParams.get('status'),
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [cardPage, setCardPage] = useState(0);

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

  const debitCardsQuery = useQuery({
    queryKey: ['debit-cards'],
    queryFn: () => cardsApi.listDebitCards({ page: 0, size: 100 }),
  });

  const creditCardsQuery = useQuery({
    queryKey: ['credit-cards'],
    queryFn: () => cardsApi.listCreditCards({ page: 0, size: 100 }),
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

  const allDebit = debitCardsQuery.data?.content ?? [];
  const allCredit = creditCardsQuery.data?.content ?? [];

  const debitBuckets = useMemo(
    () => ({
      active: sortActiveDebitCards(allDebit),
      inactive_frozen: allDebit.filter(
        (c) => c.status === 'FROZEN' || c.status === 'INACTIVE',
      ),
      blocked: allDebit.filter((c) => c.status === 'BLOCKED'),
      closed: allDebit.filter((c) => c.status === 'CLOSED'),
    }),
    [allDebit],
  );

  const creditBuckets = useMemo(
    () => ({
      active: sortActiveCreditCards(allCredit),
      inactive_frozen: allCredit.filter(
        (c) => c.status === 'FROZEN' || c.status === 'INACTIVE',
      ),
      blocked: allCredit.filter((c) => c.status === 'BLOCKED'),
      closed: allCredit.filter((c) => c.status === 'CLOSED'),
    }),
    [allCredit],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleDebit = useMemo(() => {
    const base = debitBuckets[statusFilter];
    if (!normalizedQuery) return base;
    return base.filter(
      (c) =>
        (c.lastFourDigits ?? '').toLowerCase().includes(normalizedQuery) ||
        (c.fundingAccountNumber ?? '').toLowerCase().includes(normalizedQuery),
    );
  }, [debitBuckets, statusFilter, normalizedQuery]);

  const visibleCredit = useMemo(() => {
    const base = creditBuckets[statusFilter];
    if (!normalizedQuery) return base;
    return base.filter(
      (c) =>
        (c.lastFourDigits ?? '').toLowerCase().includes(normalizedQuery) ||
        (c.creditAccountNumber ?? '').toLowerCase().includes(normalizedQuery),
    );
  }, [creditBuckets, statusFilter, normalizedQuery]);

  const setFilterParams = (nextTab: CardTab, nextStatus: CardStatusFilter) => {
    setCardPage(0);
    setSearchParams({ tab: nextTab, status: nextStatus }, { replace: true });
  };

  const activeVisibleCount = tab === 'debit' ? visibleDebit.length : visibleCredit.length;
  const totalPages = Math.max(1, Math.ceil(activeVisibleCount / CARDS_PAGE_SIZE));
  const safeCardPage = Math.min(cardPage, totalPages - 1);
  const pagedDebit = visibleDebit.slice(
    safeCardPage * CARDS_PAGE_SIZE,
    (safeCardPage + 1) * CARDS_PAGE_SIZE,
  );
  const pagedCredit = visibleCredit.slice(
    safeCardPage * CARDS_PAGE_SIZE,
    (safeCardPage + 1) * CARDS_PAGE_SIZE,
  );

  const activeBuckets = tab === 'debit' ? debitBuckets : creditBuckets;

  const isLoading =
    tab === 'debit' ? debitCardsQuery.isLoading : creditCardsQuery.isLoading;
  const queryError =
    tab === 'debit' ? debitCardsQuery.error : creditCardsQuery.error;

  const statusPills: { id: CardStatusFilter; label: string; count: number }[] = [
    { id: 'active', label: 'Active', count: activeBuckets.active.length },
    {
      id: 'inactive_frozen',
      label: 'Frozen / Inactive',
      count: activeBuckets.inactive_frozen.length,
    },
    { id: 'blocked', label: 'Blocked', count: activeBuckets.blocked.length },
    { id: 'closed', label: 'Closed', count: activeBuckets.closed.length },
  ];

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
            Browse, search, and manage every active, frozen, inactive, blocked, and
            closed card.
          </p>
        </div>
      </div>

      {/* Filters bar: Debit/Credit + 4 Status Pills + Search */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Debit / Credit switcher */}
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111827] p-1">
            <button
              type="button"
              onClick={() => setFilterParams('debit', statusFilter)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]',
                tab === 'debit'
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]',
              )}
            >
              Debit ({allDebit.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterParams('credit', statusFilter)}
              className={cn(
                'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]',
                tab === 'credit'
                  ? 'bg-[#F8FAFC] text-[#090D16]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]',
              )}
            >
              Credit ({allCredit.length})
            </button>
          </div>

          {/* 4 Status pills */}
          <div className="inline-flex flex-wrap rounded-lg border border-white/[0.08] bg-[#111827] p-1">
            {statusPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterParams(tab, pill.id)}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]',
                  statusFilter === pill.id
                    ? 'bg-[#161F31] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]',
                )}
              >
                {pill.label} ({pill.count})
              </button>
            ))}
          </div>
        </div>

        {/* Search by last 4 digits or account number */}
        <div className="relative w-full xl:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Search last 4 digits or account..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCardPage(0);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {/* Card grid with smooth exit animations */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : queryError ? (
        <RetryCountdownAlert error={queryError} />
      ) : tab === 'debit' ? (
        visibleDebit.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title={
              normalizedQuery
                ? 'No debit cards match your search'
                : `No ${statusPills.find((p) => p.id === statusFilter)?.label.toLowerCase()} debit cards`
            }
            description={
              normalizedQuery
                ? 'Try a different last 4 digits or account number.'
                : 'Switch status filters or return to Cards to issue a new virtual debit card.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {pagedDebit.map((card) => {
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
      ) : visibleCredit.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title={
            normalizedQuery
              ? 'No credit cards match your search'
              : `No ${statusPills.find((p) => p.id === statusFilter)?.label.toLowerCase()} credit cards`
          }
          description={
            normalizedQuery
              ? 'Try a different last 4 digits or credit account number.'
              : 'Switch status filters or return to Cards to issue a new virtual credit card.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {pagedCredit.map((card) => {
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

      {!isLoading && !queryError && totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
          <span className="tabular-nums">
            Page {safeCardPage + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safeCardPage === 0}
              onClick={() => setCardPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safeCardPage + 1 >= totalPages}
              onClick={() => setCardPage((p) => p + 1)}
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
