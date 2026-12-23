import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cardsApi } from '@/api/cards';
import { isApiError } from '@/api/client';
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
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface SpendingLimitsModalProps {
  kind: 'debit' | 'credit';
  cardReference: string | null;
  lastFourDigits?: string;
  currency?: string;
  currentPerTransaction?: number;
  currentDaily?: number;
  spentToday?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SpendingLimitsModal({
  kind,
  cardReference,
  lastFourDigits,
  currency = 'USD',
  currentPerTransaction,
  currentDaily,
  spentToday,
  open,
  onOpenChange,
}: SpendingLimitsModalProps) {
  const queryClient = useQueryClient();
  const [perTransactionLimit, setPerTransactionLimit] = useState('');
  const [dailyLimit, setDailyLimit] = useState('');

  useEffect(() => {
    if (open) {
      setPerTransactionLimit(
        currentPerTransaction !== undefined ? String(currentPerTransaction) : '',
      );
      setDailyLimit(currentDaily !== undefined ? String(currentDaily) : '');
    }
  }, [open, currentPerTransaction, currentDaily]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!cardReference) throw new Error('No card selected');
      const body = {
        perTransactionLimit: Number(perTransactionLimit),
        dailyLimit: Number(dailyLimit),
      };
      return kind === 'debit'
        ? cardsApi.updateDebitCardLimits(cardReference, body)
        : cardsApi.updateCreditCardLimits(cardReference, body);
    },
    onSuccess: () => {
      toast.success('Spending limits updated.');
      queryClient.invalidateQueries({
        queryKey: [kind === 'debit' ? 'debit-cards' : 'credit-cards'],
      });
      onOpenChange(false);
    },
  });

  const { reset: resetMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetMutation();
    }
  }, [open, resetMutation]);

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Spending limits · •••• {lastFourDigits}</DialogTitle>
          <DialogDescription>
            Adjust per-transaction and daily (UTC) spending limits in {currency}.
            {spentToday !== undefined && (
              <>
                {' '}
                Spent today:{' '}
                <span className="font-medium text-[#F8FAFC] tabular-nums">
                  {formatCurrency(spentToday, currency)}
                </span>
                .
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert error={mutation.error} />

          <div className="space-y-1.5">
            <Label htmlFor="limit-per-tx">Per-transaction limit ({currency})</Label>
            <Input
              id="limit-per-tx"
              type="number"
              step="0.01"
              min="0.01"
              className="tabular-nums"
              value={perTransactionLimit}
              onChange={(e) => setPerTransactionLimit(e.target.value)}
              aria-invalid={Boolean(fieldErrors.perTransactionLimit)}
              required
            />
            <FieldError message={fieldErrors.perTransactionLimit} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="limit-daily">Daily limit ({currency})</Label>
            <Input
              id="limit-daily"
              type="number"
              step="0.01"
              min="0.01"
              className="tabular-nums"
              value={dailyLimit}
              onChange={(e) => setDailyLimit(e.target.value)}
              aria-invalid={Boolean(fieldErrors.dailyLimit)}
              required
            />
            <FieldError message={fieldErrors.dailyLimit} />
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
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save limits'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
