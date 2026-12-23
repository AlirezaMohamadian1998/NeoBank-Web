import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CreditCard } from 'lucide-react';
import {
  cardsApi,
  type CardAuthorizationResponse,
  type MerchantCardAuthorizationResponse,
} from '@/api/cards';
import {
  formatCurrency,
  formatShortDate,
  formatTimestamp,
} from '@/lib/format';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';

interface AuthorizationDetailDrawerProps {
  authorizationReference: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTransaction?: (transactionReference: string) => void;
}

export function AuthorizationDetailDrawer({
  authorizationReference,
  open,
  onOpenChange,
  onSelectTransaction,
}: AuthorizationDetailDrawerProps) {
  const [internalTxRef, setInternalTxRef] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['card-authorizations', 'detail', authorizationReference],
    queryFn: () => cardsApi.getAuthorization(authorizationReference!),
    enabled: open && Boolean(authorizationReference),
  });

  const item = query.data;
  const debitItem = item as CardAuthorizationResponse | undefined;
  const merchantItem = item as MerchantCardAuthorizationResponse | undefined;
  const isCredit = item?.direction === 'CREDIT';
  const isCaptured = item?.status === 'CAPTURED';
  const isUnsettledEnd =
    item?.status === 'RELEASED' || item?.status === 'EXPIRED';
  const hasCapturedAmount =
    isCaptured &&
    item?.capturedAmount !== undefined &&
    item?.capturedAmount !== null;
  const isPartialCapture =
    hasCapturedAmount &&
    item?.amount !== undefined &&
    item.capturedAmount! < item.amount;
  const hasHeldConversion =
    !isCredit &&
    !isCaptured &&
    debitItem?.heldAmount !== undefined &&
    debitItem?.heldCurrency &&
    debitItem.heldCurrency !== item?.currency;

  const handleOpenPurchaseTransaction = (purchaseRef: string) => {
    if (onSelectTransaction) {
      onSelectTransaction(purchaseRef);
    } else {
      onOpenChange(false);
      setInternalTxRef(purchaseRef);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Card authorization</SheetTitle>
            <SheetDescription>
              Full authorization hold, capture, and refund details.
            </SheetDescription>
          </SheetHeader>

          <div className="p-6 space-y-5">
            {query.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-40 w-full rounded-xl" />
              </div>
            ) : query.isError ? (
              <RetryCountdownAlert
                error={query.error}
                onRetry={() => void query.refetch()}
                isRetrying={query.isFetching}
              />
            ) : item ? (
              <>
                <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CreditCard
                        className="h-4 w-4 text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[#F8FAFC]">
                        {item.merchantName || 'Card authorization'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={item.status} showSteady />
                      {item.purchaseRefunded && (
                        <StatusBadge status="REFUNDED" />
                      )}
                    </div>
                  </div>

                  <p
                    className={`text-2xl font-semibold tracking-tight tabular-nums ${
                      isUnsettledEnd
                        ? 'text-[#94A3B8]'
                        : isCredit
                          ? 'text-[#10B981]'
                          : 'text-[#F8FAFC]'
                    }`}
                  >
                    {isUnsettledEnd ? '' : isCredit ? '+' : '−'}
                    {hasCapturedAmount
                      ? formatCurrency(item.capturedAmount, item.currency)
                      : formatCurrency(
                          isCredit
                            ? item.amount
                            : (debitItem?.heldAmount ?? item.amount),
                          isCredit
                            ? item.currency
                            : (debitItem?.heldCurrency ?? item.currency),
                        )}
                  </p>

                  {isPartialCapture ? (
                    <p className="text-xs text-[#94A3B8] tabular-nums">
                      of {formatCurrency(item.amount, item.currency)} authorized
                    </p>
                  ) : (
                    hasHeldConversion && (
                      <p className="text-xs text-[#94A3B8] tabular-nums">
                        Requested amount:{' '}
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(item.amount, item.currency)}
                        </span>
                      </p>
                    )
                  )}

                  {item.status === 'AUTHORIZED' && item.expiresAt && (
                    <p className="text-xs font-medium text-[#FBBF24]">
                      Authorization expires {formatShortDate(item.expiresAt)}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#111827] divide-y divide-white/[0.08] text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[#94A3B8]">Direction</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {isCredit
                        ? 'Incoming merchant sale'
                        : 'Outgoing card hold'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[#94A3B8]">Card</span>
                    <span className="font-medium text-[#F8FAFC]">
                      •••• {item.cardLastFourDigits}
                    </span>
                  </div>
                  {(debitItem?.linkedAccountNumber ||
                    merchantItem?.merchantAccountNumber) && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="text-[#94A3B8]">
                        {isCredit ? 'Merchant account' : 'Linked account'}
                      </span>
                      <span className="font-medium text-[#F8FAFC]">
                        {isCredit
                          ? merchantItem?.merchantAccountNumber
                          : debitItem?.linkedAccountNumber}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[#94A3B8]">Authorized at</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatTimestamp(item.authorizedAt)}
                    </span>
                  </div>
                  {item.capturedAmount !== undefined &&
                    item.capturedAmount !== null && (
                      <div className="flex items-center justify-between gap-3 px-4 py-3">
                        <span className="text-[#94A3B8]">Captured amount</span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(item.capturedAmount, item.currency)}
                        </span>
                      </div>
                    )}
                  {item.authorizationReference && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="text-[#94A3B8]">Authorization ref</span>
                      <span className="font-mono text-xs text-[#CBD5E1] break-all text-right">
                        {item.authorizationReference}
                      </span>
                    </div>
                  )}
                  {item.purchaseReference && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="text-[#94A3B8]">Purchase transaction</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPurchaseTransaction(item.purchaseReference!)
                        }
                        className="inline-flex cursor-pointer items-center gap-1 font-mono text-xs text-[#38BDF8] hover:text-[#7DD3FC] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] rounded-sm break-all text-right"
                      >
                        <span>{item.purchaseReference}</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      {!onSelectTransaction && (
        <TransactionDetailDrawer
          transactionReference={internalTxRef}
          open={Boolean(internalTxRef)}
          onOpenChange={(next) => {
            if (!next) setInternalTxRef(null);
          }}
          onSelectReference={(ref) => setInternalTxRef(ref)}
        />
      )}
    </>
  );
}
