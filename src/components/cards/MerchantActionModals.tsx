import React, { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  cardsApi,
  type MerchantCardAuthorizationResponse,
} from '@/api/cards';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency } from '@/lib/format';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IdempotentDialog } from '@/components/IdempotentDialog';
import { Button } from '@/components/ui/button';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

/* ─── Release Merchant Authorization Modal ─────────────────────────────────── */

export function ReleaseAuthorizationModal({
  authorization,
  merchantAccountName,
  open,
  onOpenChange,
}: {
  authorization: MerchantCardAuthorizationResponse | null;
  merchantAccountName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const merchantAccountNumber = authorization?.merchantAccountNumber;

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.authorizationReference || !merchantAccountNumber) {
        throw new Error('No authorization or merchant account selected');
      }
      return cardsApi.releaseAuthorization(
        merchantAccountNumber,
        authorization.authorizationReference,
      );
    },
    onSuccess: () => {
      toast.success('Authorization released.');
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      onOpenChange(false);
    },
  });

  const { reset: resetReleaseMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetReleaseMutation();
    }
  }, [open, resetReleaseMutation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release authorization</DialogTitle>
          <DialogDescription>
            Release the{' '}
            <span className="font-medium text-[#F8FAFC] tabular-nums">
              {formatCurrency(authorization?.amount, authorization?.currency)}
            </span>{' '}
            hold from {authorization?.merchantName || 'this authorization'} (card ••••{' '}
            {authorization?.cardLastFourDigits}). The cardholder&apos;s funds will be
            freed immediately.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert error={mutation.error} />

          {merchantAccountNumber && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs">
              <span className="text-[#94A3B8]">Merchant deposit account</span>
              <p className="mt-0.5 font-medium text-[#F8FAFC] tabular-nums">
                {merchantAccountName ? `${merchantAccountName} · ` : ''}
                {merchantAccountNumber}
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || !merchantAccountNumber}
            >
              {mutation.isPending ? 'Releasing...' : 'Release hold'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Refund Captured Purchase Modal ───────────────────────────────────────── */

export function RefundPurchaseModal({
  authorization,
  merchantAccountName,
  open,
  onOpenChange,
}: {
  authorization: MerchantCardAuthorizationResponse | null;
  merchantAccountName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();
  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open && wasOpen) {
      resetIdempotency();
    }
  }, [open, resetIdempotency]);

  const merchantAccountNumber = authorization?.merchantAccountNumber;

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.purchaseReference || !merchantAccountNumber) {
        throw new Error('No captured purchase or merchant account available');
      }
      return cardsApi.refundCardPurchase(
        merchantAccountNumber,
        authorization.purchaseReference,
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Purchase refunded to the cardholder.');
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => {
      idempotency.handleError(err);
    },
  });

  const { reset: resetRefundMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetRefundMutation();
    }
  }, [open, resetRefundMutation]);

  const locked = idempotency.hasUncertainFailure;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={mutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund captured purchase</DialogTitle>
          <DialogDescription>
            Confirm refunding{' '}
            <span className="font-medium text-[#F8FAFC] tabular-nums">
              {formatCurrency(
                authorization?.capturedAmount ?? authorization?.amount,
                authorization?.currency,
              )}
            </span>{' '}
            from {authorization?.merchantName || 'this sale'} back to card ••••{' '}
            {authorization?.cardLastFourDigits}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert
            error={mutation.error}
            hasUncertainFailure={locked}
          />

          {merchantAccountNumber && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs">
              <span className="text-[#94A3B8]">Merchant deposit account</span>
              <p className="mt-0.5 font-medium text-[#F8FAFC] tabular-nums">
                {merchantAccountName ? `${merchantAccountName} · ` : ''}
                {merchantAccountNumber}
              </p>
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={mutation.isPending || !merchantAccountNumber}
            >
              {mutation.isPending
                ? 'Refunding...'
                : locked
                  ? 'Retry refund'
                  : 'Confirm refund'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}
