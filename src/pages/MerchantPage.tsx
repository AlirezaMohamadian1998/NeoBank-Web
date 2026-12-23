import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { accountsApi } from '@/api/accounts';
import {
  cardsApi,
  type MerchantCardAuthorizationResponse,
} from '@/api/cards';
import {
  creditAccountsApi,
  type CreditAccountResponse,
} from '@/api/creditAccounts';
import { formatCurrency, formatShortDate, formatTimestamp } from '@/lib/format';
import {
  getAccountStatusDotClass,
  getAccountStatusSuffix,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import {
  CardPaymentModal,
  type ActiveCardOption,
} from '@/components/cards/CardPaymentModal';
import { CaptureAuthorizationModal } from '@/components/cards/CaptureAuthorizationModal';
import {
  RefundPurchaseModal,
  ReleaseAuthorizationModal,
} from '@/components/cards/MerchantActionModals';

const PAGE_SIZE = 20;

export function MerchantPage() {
  const [merchantStatus, setMerchantStatus] = useState<string>('ALL');
  const [merchantAccountFilter, setMerchantAccountFilter] =
    useState<string>('ALL');
  const [refundedFilter, setRefundedFilter] = useState<string>('ALL');
  const [page, setPage] = useState(0);

  const [simulatePurchaseOpen, setSimulatePurchaseOpen] = useState(false);
  const [captureTarget, setCaptureTarget] =
    useState<MerchantCardAuthorizationResponse | null>(null);
  const [releaseTarget, setReleaseTarget] =
    useState<MerchantCardAuthorizationResponse | null>(null);
  const [refundTarget, setRefundTarget] =
    useState<MerchantCardAuthorizationResponse | null>(null);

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

  const merchantAuthorizationsQuery = useQuery({
    queryKey: [
      'card-authorizations',
      'CREDIT',
      merchantStatus,
      merchantAccountFilter,
      refundedFilter,
      page,
    ],
    queryFn: () =>
      cardsApi.listAuthorizations({
        direction: 'CREDIT',
        status: merchantStatus === 'ALL' ? undefined : merchantStatus,
        accountNumber:
          merchantAccountFilter === 'ALL' ? undefined : merchantAccountFilter,
        purchaseRefunded:
          refundedFilter === 'ALL'
            ? undefined
            : refundedFilter === 'REFUNDED',
        page,
        size: PAGE_SIZE,
      }),
  });

  const accounts = accountsQuery.data ?? [];
  const sortedDepositAccounts = useMemo(() => {
    const rank: Record<string, number> = { ACTIVE: 0, FROZEN: 1, CLOSED: 2 };
    return [...accounts].sort(
      (a, b) => (rank[a.status ?? ''] ?? 99) - (rank[b.status ?? ''] ?? 99),
    );
  }, [accounts]);

  const accountByNumber = useMemo(() => {
    const map = new Map<string, (typeof accounts)[number]>();
    for (const acc of accounts) {
      if (acc.accountNumber) map.set(acc.accountNumber, acc);
    }
    return map;
  }, [accounts]);

  const creditAccountByNumber = useMemo(() => {
    const map = new Map<string, CreditAccountResponse>();
    for (const acc of creditAccountsQuery.data?.content ?? []) {
      if (acc.accountNumber) map.set(acc.accountNumber, acc);
    }
    return map;
  }, [creditAccountsQuery.data]);

  const activeCardOptions = useMemo<ActiveCardOption[]>(() => {
    const options: ActiveCardOption[] = [];
    for (const c of debitCardsQuery.data?.content ?? []) {
      if (c.status !== 'ACTIVE' || !c.cardReference) continue;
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
    for (const c of creditCardsQuery.data?.content ?? []) {
      if (c.status !== 'ACTIVE' || !c.cardReference) continue;
      const creditAcc = c.creditAccountNumber
        ? creditAccountByNumber.get(c.creditAccountNumber)
        : undefined;
      const currency =
        creditAcc?.currency || c.spendingLimits?.currency || 'USD';
      options.push({
        cardReference: c.cardReference,
        kind: 'credit',
        lastFourDigits: c.lastFourDigits ?? '••••',
        currency,
        availableLabel:
          creditAcc?.availableCredit !== undefined
            ? `Available credit ${formatCurrency(creditAcc.availableCredit, currency)}`
            : currency,
      });
    }
    return options;
  }, [
    debitCardsQuery.data,
    creditCardsQuery.data,
    accountByNumber,
    creditAccountByNumber,
  ]);

  const merchantAuthorizations = (merchantAuthorizationsQuery.data?.content ??
    []) as MerchantCardAuthorizationResponse[];
  const pageInfo = merchantAuthorizationsQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  const selectedFilterAccount =
    merchantAccountFilter !== 'ALL'
      ? accountByNumber.get(merchantAccountFilter)
      : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Merchant
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Simulate the merchant side of card payments — test checkout
            authorizations, captures, hold releases, and refunds.
          </p>
        </div>

        <Button
          size="sm"
          disabled={activeCardOptions.length === 0}
          onClick={() => setSimulatePurchaseOpen(true)}
          className="shrink-0 self-start sm:self-center"
        >
          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
          Simulate purchase
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={merchantStatus}
          onValueChange={(v) => {
            setMerchantStatus(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[160px]"
            aria-label="Filter by authorization status"
          >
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

        <Select
          value={refundedFilter}
          onValueChange={(v) => {
            setRefundedFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[170px]"
            aria-label="Filter by refund status"
          >
            <SelectValue placeholder="Refund status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All sales</SelectItem>
            <SelectItem value="NOT_REFUNDED">Not refunded</SelectItem>
            <SelectItem value="REFUNDED">Refunded</SelectItem>
          </SelectContent>
        </Select>

        {sortedDepositAccounts.length > 0 && (
          <Select
            value={merchantAccountFilter}
            onValueChange={(v) => {
              setMerchantAccountFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger
              className="w-[260px]"
              aria-label="Filter by merchant account"
            >
              <SelectValue placeholder="Merchant account" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All accounts</SelectItem>
              {sortedDepositAccounts.map((acc) => {
                const dotClass = getAccountStatusDotClass(acc.status);
                const statusSuffix = getAccountStatusSuffix(acc.status);
                return (
                  <SelectItem
                    key={acc.accountNumber}
                    value={acc.accountNumber!}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {acc.name ? `${acc.name} · ` : ''}
                        {acc.accountNumber} ({acc.currency})
                        {statusSuffix && (
                          <span className="text-[#94A3B8]">
                            {statusSuffix}
                          </span>
                        )}
                      </span>
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Selected Merchant Account Status Strip */}
      {selectedFilterAccount && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111827] px-3.5 py-2 text-xs text-[#94A3B8]">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${getAccountStatusDotClass(selectedFilterAccount.status)}`}
            aria-hidden="true"
          />
          <span className="font-medium text-[#F8FAFC] tabular-nums">
            {selectedFilterAccount.name ? `${selectedFilterAccount.name} · ` : ''}
            {selectedFilterAccount.accountNumber} ({selectedFilterAccount.currency})
          </span>
          {selectedFilterAccount.status === 'FROZEN' && (
            <span className="text-[#38BDF8]">· Frozen</span>
          )}
          {selectedFilterAccount.status === 'CLOSED' && (
            <span className="text-[#FB7185]">· Closed (read-only history)</span>
          )}
        </div>
      )}

      {/* Incoming Merchant Authorizations List */}
      {merchantAuthorizationsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : merchantAuthorizationsQuery.isError ? (
        <RetryCountdownAlert
          error={merchantAuthorizationsQuery.error}
          onRetry={() => void merchantAuthorizationsQuery.refetch()}
          isRetrying={merchantAuthorizationsQuery.isFetching}
        />
      ) : merchantAuthorizations.length === 0 ? (
        <EmptyState
          icon={<Store className="h-5 w-5" />}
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
              const isUnsettledEnd =
                item.status === 'RELEASED' || item.status === 'EXPIRED';
              const hasCapturedAmount =
                isCaptured && item.capturedAmount !== undefined;
              const isPartialCapture =
                hasCapturedAmount &&
                item.amount !== undefined &&
                item.capturedAmount! < item.amount;
              const rowAccount = item.merchantAccountNumber
                ? accountByNumber.get(item.merchantAccountNumber)
                : undefined;
              const isRowAccountClosed = rowAccount?.status === 'CLOSED';
              const canMutateRow =
                Boolean(item.merchantAccountNumber) && !isRowAccountClosed;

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
                      {item.purchaseRefunded && (
                        <StatusBadge status="REFUNDED" />
                      )}
                      <span className="text-xs text-[#94A3B8] tabular-nums">
                        Card •••• {item.cardLastFourDigits}
                      </span>
                      {item.merchantAccountNumber && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] tabular-nums">
                          {rowAccount?.status && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 ${getAccountStatusDotClass(rowAccount.status)}`}
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {rowAccount?.name ? `${rowAccount.name} · ` : ''}
                            {item.merchantAccountNumber}
                            {getAccountStatusSuffix(rowAccount?.status)}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                      <span>Authorized {formatTimestamp(item.authorizedAt)}</span>
                      {isAuthorized && item.expiresAt && (
                        <span className="font-medium text-[#FBBF24]">
                          Authorization expires {formatShortDate(item.expiresAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                    <div className="text-left sm:text-right tabular-nums">
                      <p
                        className={`text-sm font-semibold ${
                          isUnsettledEnd ? 'text-[#94A3B8]' : 'text-[#10B981]'
                        }`}
                      >
                        {isUnsettledEnd ? '' : '+'}
                        {formatCurrency(
                          hasCapturedAmount ? item.capturedAmount : item.amount,
                          item.currency,
                        )}
                      </p>
                      {isPartialCapture && (
                        <p className="text-xs text-[#94A3B8]">
                          of {formatCurrency(item.amount, item.currency)} authorized
                        </p>
                      )}
                    </div>

                    {isAuthorized && canMutateRow && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => setCaptureTarget(item)}
                        >
                          Capture
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReleaseTarget(item)}
                        >
                          Release
                        </Button>
                      </div>
                    )}

                    {isCaptured &&
                      item.purchaseReference &&
                      !item.purchaseRefunded &&
                      canMutateRow && (
                        <Button
                          size="sm"
                          variant="outline"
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
            <span className="tabular-nums">
              Showing {merchantAuthorizations.length} of {totalElements}{' '}
              authorizations · Page {page + 1} of {Math.max(1, totalPages)}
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
        </Card>
      )}

      {/* Simulate Purchase Modal */}
      <CardPaymentModal
        activeCards={activeCardOptions}
        open={simulatePurchaseOpen}
        onOpenChange={setSimulatePurchaseOpen}
      />

      {/* Capture, Release & Refund Modals */}
      <CaptureAuthorizationModal
        authorization={captureTarget}
        merchantAccountName={
          captureTarget?.merchantAccountNumber
            ? accountByNumber.get(captureTarget.merchantAccountNumber)?.name
            : undefined
        }
        open={Boolean(captureTarget)}
        onOpenChange={(open) => {
          if (!open) setCaptureTarget(null);
        }}
      />

      <ReleaseAuthorizationModal
        authorization={releaseTarget}
        merchantAccountName={
          releaseTarget?.merchantAccountNumber
            ? accountByNumber.get(releaseTarget.merchantAccountNumber)?.name
            : undefined
        }
        open={Boolean(releaseTarget)}
        onOpenChange={(open) => {
          if (!open) setReleaseTarget(null);
        }}
      />

      <RefundPurchaseModal
        authorization={refundTarget}
        merchantAccountName={
          refundTarget?.merchantAccountNumber
            ? accountByNumber.get(refundTarget.merchantAccountNumber)?.name
            : undefined
        }
        open={Boolean(refundTarget)}
        onOpenChange={(open) => {
          if (!open) setRefundTarget(null);
        }}
      />
    </div>
  );
}
