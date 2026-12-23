import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  cardsApi,
  type MerchantCardAuthorizationResponse,
} from '@/api/cards';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency } from '@/lib/format';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IdempotentDialog } from '@/components/IdempotentDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface CaptureAuthorizationModalProps {
  authorization: MerchantCardAuthorizationResponse | null;
  merchantAccountName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CaptureAuthorizationModal({
  authorization,
  merchantAccountName,
  open,
  onOpenChange,
}: CaptureAuthorizationModalProps) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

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
      setAmount(
        authorization?.amount !== undefined ? String(authorization.amount) : '',
      );
    }
  }, [open, authorization?.amount, resetIdempotency]);

  const merchantAccountNumber = authorization?.merchantAccountNumber;

  const mutation = useMutation({
    mutationFn: () => {
      if (!authorization?.authorizationReference || !merchantAccountNumber) {
        throw new Error('No authorization or merchant account selected');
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

  const { reset: resetMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetMutation();
    }
  }, [open, resetMutation]);

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};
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

          {merchantAccountNumber && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs">
              <span className="text-[#94A3B8]">Merchant deposit account</span>
              <p className="mt-0.5 font-medium text-[#F8FAFC] tabular-nums">
                {merchantAccountName ? `${merchantAccountName} · ` : ''}
                {merchantAccountNumber}
              </p>
            </div>
          )}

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
                ? 'Capturing...'
                : locked
                  ? 'Retry capture'
                  : 'Capture'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}
