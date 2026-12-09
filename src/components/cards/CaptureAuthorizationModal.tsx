import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cardsApi, type CardAuthorizationListItem } from '@/api/cards';
import type { AccountResponse } from '@/api/accounts';
import { isApiError } from '@/api/client';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface CaptureAuthorizationModalProps {
  authorization: CardAuthorizationListItem | null;
  merchantAccounts: AccountResponse[];
  defaultMerchantAccount?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CaptureAuthorizationModal({
  authorization,
  merchantAccounts,
  defaultMerchantAccount,
  open,
  onOpenChange,
}: CaptureAuthorizationModalProps) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const [merchantAccountNumber, setMerchantAccountNumber] = useState('');
  const [amount, setAmount] = useState('');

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
      setAmount(authorization?.amount !== undefined ? String(authorization.amount) : '');
      setMerchantAccountNumber(
        defaultMerchantAccount || merchantAccounts[0]?.accountNumber || '',
      );
    }
  }, [open, authorization?.amount, defaultMerchantAccount, merchantAccounts, resetIdempotency]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.authorizationReference) {
        throw new Error('No authorization selected');
      }
      return cardsApi.captureAuthorization(
        merchantAccountNumber,
        authorization.authorizationReference,
        { amount: Number(amount) },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Authorization captured.');
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => {
      idempotency.handleError(err);
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};
  const locked = idempotency.hasUncertainFailure;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Capture authorization</DialogTitle>
          <DialogDescription>
            Claim up to{' '}
            <span className="font-medium text-[#F8FAFC] tabular-nums">
              {formatCurrency(authorization?.amount, authorization?.currency)}
            </span>{' '}
            from {authorization?.merchantName || 'this authorization'}. Any uncaptured
            remainder of the hold is released automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert
            error={mutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="capture-merchant-account">Merchant deposit account</Label>
            <Select
              value={merchantAccountNumber}
              onValueChange={setMerchantAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="capture-merchant-account">
                <SelectValue placeholder="Select account" />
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

          <div className="space-y-1.5">
            <Label htmlFor="capture-amount">
              Capture amount ({authorization?.currency})
            </Label>
            <Input
              id="capture-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={authorization?.amount}
              className="tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={locked}
              aria-invalid={Boolean(fieldErrors.amount)}
              required
            />
            <FieldError message={fieldErrors.amount} />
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
              {mutation.isPending ? 'Capturing...' : 'Capture'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
