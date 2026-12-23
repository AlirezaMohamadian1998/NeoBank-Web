import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cardsApi } from '@/api/cards';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { CURRENCIES, type CurrencyCode } from '@/lib/format';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export interface ActiveCardOption {
  cardReference: string;
  kind: 'debit' | 'credit';
  lastFourDigits: string;
  currency: string;
  availableLabel: string;
}

interface CardPaymentModalProps {
  activeCards: ActiveCardOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CardPaymentModal({
  activeCards,
  open,
  onOpenChange,
}: CardPaymentModalProps) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const [cardReference, setCardReference] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [merchantAccountNumber, setMerchantAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [note, setNote] = useState('');

  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        setMerchantName('');
        setMerchantAccountNumber('');
        setAmount('');
        setNote('');
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      const first = activeCards[0];
      if (first) {
        setCardReference(first.cardReference);
        setCurrency((first.currency as CurrencyCode) || 'USD');
      } else {
        setCardReference('');
      }
    }
  }, [open, activeCards, resetIdempotency]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!cardReference) throw new Error('No card selected');
      return cardsApi.createCardPayment(
        cardReference,
        {
          merchantName: merchantName.trim(),
          merchantAccountNumber: merchantAccountNumber.trim() || undefined,
          amount: Number(amount),
          currency,
          note: note.trim() || undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: (auth) => {
      idempotency.handleSuccess();
      toast.success(
        auth.status === 'CAPTURED'
          ? 'Card purchase completed.'
          : 'Card purchase authorized. Awaiting merchant capture.',
      );
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['debit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['card-authorizations'] });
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
          <DialogTitle>Simulate a card purchase</DialogTitle>
          <DialogDescription>
            Simulate a physical or online card purchase at a merchant. Leave the
            merchant account blank for an external merchant (captured immediately), or
            enter an internal 14-digit NeoBank account to create an authorization hold.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert
            error={mutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="sim-card">Active card</Label>
            <Select
              value={cardReference}
              onValueChange={(val) => {
                setCardReference(val);
                const selected = activeCards.find((c) => c.cardReference === val);
                if (selected?.currency) {
                  setCurrency(selected.currency as CurrencyCode);
                }
              }}
              disabled={locked || activeCards.length === 0}
            >
              <SelectTrigger id="sim-card">
                <SelectValue placeholder="Select an active card" />
              </SelectTrigger>
              <SelectContent>
                {activeCards.map((c) => (
                  <SelectItem key={c.cardReference} value={c.cardReference}>
                    {c.kind === 'debit' ? 'Debit' : 'Credit'} •••• {c.lastFourDigits} ·{' '}
                    {c.currency} ({c.availableLabel})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-merchant">Merchant name</Label>
            <Input
              id="pay-merchant"
              placeholder="e.g. Corner Coffee"
              maxLength={128}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              disabled={locked}
              aria-invalid={Boolean(fieldErrors.merchantName)}
              required
            />
            <FieldError message={fieldErrors.merchantName} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_130px]">
            <div className="space-y-1.5">
              <Label htmlFor="pay-amount">Amount</Label>
              <Input
                id="pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                className="tabular-nums"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(fieldErrors.amount)}
                required
              />
              <FieldError message={fieldErrors.amount} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-currency">Currency</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as CurrencyCode)}
                disabled={locked}
              >
                <SelectTrigger id="pay-currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={fieldErrors.currency} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-merchant-account">
              Internal merchant account (optional)
            </Label>
            <Input
              id="pay-merchant-account"
              placeholder="14-digit account number (leave blank for outside merchant)"
              inputMode="numeric"
              maxLength={14}
              value={merchantAccountNumber}
              onChange={(e) => setMerchantAccountNumber(e.target.value)}
              disabled={locked}
              aria-invalid={Boolean(fieldErrors.merchantAccountNumber)}
            />
            <FieldError message={fieldErrors.merchantAccountNumber} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-note">Note (optional)</Label>
            <Input
              id="pay-note"
              placeholder="e.g. Lunch"
              maxLength={255}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={locked}
              aria-invalid={Boolean(fieldErrors.note)}
            />
            <FieldError message={fieldErrors.note} />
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
              disabled={mutation.isPending || !cardReference}
            >
              {mutation.isPending
                ? 'Processing...'
                : locked
                  ? 'Retry purchase'
                  : 'Simulate purchase'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}
