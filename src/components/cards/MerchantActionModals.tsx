import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { AccountResponse } from '@/api/accounts';
import { cardsApi, type CardAuthorizationListItem } from '@/api/cards';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency } from '@/lib/format';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

/* ─── Release Merchant Authorization Modal ─────────────────────────────────── */

export function ReleaseAuthorizationModal({
  authorization,
  merchantAccounts,
  defaultMerchantAccount,
  open,
  onOpenChange,
}: {
  authorization: CardAuthorizationListItem | null;
  merchantAccounts: AccountResponse[];
  defaultMerchantAccount?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [merchantAccountNumber, setMerchantAccountNumber] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    if (open && !wasOpen) {
      setMerchantAccountNumber(
        defaultMerchantAccount || merchantAccounts[0]?.accountNumber || '',
      );
    }
  }, [open, defaultMerchantAccount, merchantAccounts]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.authorizationReference) {
        throw new Error('No authorization selected');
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

          <div className="space-y-1.5">
            <Label htmlFor="release-merchant-account">Merchant deposit account</Label>
            <Select
              value={merchantAccountNumber}
              onValueChange={setMerchantAccountNumber}
            >
              <SelectTrigger id="release-merchant-account">
                <SelectValue placeholder="Select merchant account" />
              </SelectTrigger>
              <SelectContent>
                {merchantAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({acc.currency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
  merchantAccounts,
  defaultMerchantAccount,
  open,
  onOpenChange,
}: {
  authorization: CardAuthorizationListItem | null;
  merchantAccounts: AccountResponse[];
  defaultMerchantAccount?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();
  const [merchantAccountNumber, setMerchantAccountNumber] = useState('');
  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      setMerchantAccountNumber(
        defaultMerchantAccount || merchantAccounts[0]?.accountNumber || '',
      );
    }
  }, [open, defaultMerchantAccount, merchantAccounts, resetIdempotency]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.purchaseReference) {
        throw new Error('No captured purchase reference available');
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

  const locked = idempotency.hasUncertainFailure;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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

          <div className="space-y-1.5">
            <Label htmlFor="refund-merchant-account">Merchant deposit account</Label>
            <Select
              value={merchantAccountNumber}
              onValueChange={setMerchantAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="refund-merchant-account">
                <SelectValue placeholder="Select merchant account" />
              </SelectTrigger>
              <SelectContent>
                {merchantAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({acc.currency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
              {mutation.isPending
                ? 'Refunding...'
                : locked
                  ? 'Retry refund'
                  : 'Confirm refund'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
