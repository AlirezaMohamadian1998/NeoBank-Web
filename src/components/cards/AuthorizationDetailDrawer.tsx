import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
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

interface AuthorizationDetailDrawerProps {
  authorizationReference: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthorizationDetailDrawer({
  authorizationReference,
  open,
  onOpenChange,
}: AuthorizationDetailDrawerProps) {
  const query = useQuery({
    queryKey: ['card-authorizations', 'detail', authorizationReference],
    queryFn: () => cardsApi.getAuthorization(authorizationReference!),
    enabled: open && Boolean(authorizationReference),
  });

  const item = query.data;
  const debitItem = item as CardAuthorizationResponse | undefined;
  const merchantItem = item as MerchantCardAuthorizationResponse | undefined;
  const isCredit = item?.direction === 'CREDIT';
  const hasHeldConversion =
    !isCredit &&
    debitItem?.heldAmount !== undefined &&
    debitItem?.heldCurrency &&
    debitItem.heldCurrency !== item?.currency;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Card authorization</SheetTitle>
          <SheetDescription>
            Full authorization hold, settlement, and refund details.
          </SheetDescription>
        </SheetHeader>

        <div className="p-6 space-y-5">
          {query.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          ) : query.isError ? (
            <RetryCountdownAlert error={query.error} />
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
                    isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]'
                  }`}
                >
                  {isCredit ? '+' : '−'}
                  {formatCurrency(
                    isCredit
                      ? item.amount
                      : (debitItem?.heldAmount ?? item.amount),
                    isCredit
                      ? item.currency
                      : (debitItem?.heldCurrency ?? item.currency),
                  )}
                </p>

                {hasHeldConversion && (
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    Requested amount:{' '}
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(item.amount, item.currency)}
                    </span>
                  </p>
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
                    {isCredit ? 'Incoming merchant sale' : 'Outgoing card hold'}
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
                    <span className="font-mono text-[11px] text-[#CBD5E1]">
                      {item.authorizationReference}
                    </span>
                  </div>
                )}
                {item.purchaseReference && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[#94A3B8]">Purchase ref</span>
                    <span className="font-mono text-[11px] text-[#CBD5E1]">
                      {item.purchaseReference}
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
