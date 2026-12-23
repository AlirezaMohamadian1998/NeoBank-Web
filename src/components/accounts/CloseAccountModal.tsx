import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  accountsApi,
  type AccountResponse,
  type FxRateLockResponse,
} from '@/api/accounts';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExpiryCountdownPill } from '@/components/ExpiryCountdownPill';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface CloseAccountModalProps {
  account: AccountResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CloseAccountModal({
  account,
  accounts,
  open,
  onOpenChange,
}: CloseAccountModalProps) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const eligiblePayoutAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.accountNumber !== account?.accountNumber &&
          a.status === 'ACTIVE',
      ),
    [accounts, account],
  );

  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [fxLock, setFxLock] = useState<FxRateLockResponse | null>(null);
  const [fxExpired, setFxExpired] = useState(false);

  const selectedPayout = eligiblePayoutAccounts.find(
    (a) => a.accountNumber === payoutAccountNumber,
  );

  const balance = account?.balance ?? 0;
  const accruedInterest = account?.savingsInterest?.accruedInterest ?? 0;
  const hasPayoutAmount = balance > 0 || accruedInterest > 0;

  const needsFx = Boolean(
    account &&
      selectedPayout &&
      account.currency &&
      selectedPayout.currency &&
      account.currency !== selectedPayout.currency &&
      hasPayoutAmount,
  );

  const fxMutation = useMutation({
    mutationFn: (base: string) => accountsApi.createFxRateLock(base),
    onSuccess: (lock) => {
      setFxLock(lock);
      setFxExpired(false);
    },
  });

  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        setPayoutAccountNumber('');
        setFxLock(null);
        setFxExpired(false);
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      setPayoutAccountNumber(
        eligiblePayoutAccounts.length === 1
          ? (eligiblePayoutAccounts[0]?.accountNumber ?? '')
          : '',
      );
    }
  }, [open, account?.currency, eligiblePayoutAccounts, resetIdempotency]);

  useEffect(() => {
    if (!open || !needsFx || !account?.currency) {
      setFxLock(null);
      setFxExpired(false);
      return;
    }
    fxMutation.mutate(account.currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, needsFx, account?.currency, payoutAccountNumber]);

  const closeMutation = useMutation({
    mutationFn: () => {
      if (!account?.accountNumber) throw new Error('No account selected');
      return accountsApi.close(
        account.accountNumber,
        {
          payoutAccountNumber,
          lockId: needsFx ? fxLock?.lockId : undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Account closed permanently.');
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => {
      idempotency.handleError(err);
    },
  });

  const { reset: resetCloseMutation } = closeMutation;
  const { reset: resetFxMutation } = fxMutation;
  useEffect(() => {
    if (!open) {
      resetCloseMutation();
      resetFxMutation();
    }
  }, [open, resetCloseMutation, resetFxMutation]);

  const fieldErrors = isApiError(closeMutation.error)
    ? closeMutation.error.errors
    : {};

  const conversionRate =
    needsFx && fxLock?.rates && selectedPayout?.currency
      ? fxLock.rates[selectedPayout.currency]
      : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    closeMutation.mutate();
  };

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={closeMutation.isPending}
      locked={idempotency.hasUncertainFailure}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close deposit account</DialogTitle>
          <DialogDescription>
            Closing{' '}
            <span className="font-medium text-[#F8FAFC]">
              {account?.name || account?.accountNumber}
            </span>{' '}
            is permanent and cannot be undone.{' '}
            {accruedInterest > 0 && balance <= 0 ? (
              <>
                Your{' '}
                <span className="font-medium tabular-nums text-[#F8FAFC]">
                  {formatCurrency(accruedInterest, account?.currency)}
                </span>{' '}
                in accrued interest will be paid out to the payout account below.
              </>
            ) : accruedInterest > 0 ? (
              <>
                Your remaining balance (
                <span className="font-medium tabular-nums text-[#F8FAFC]">
                  {formatCurrency(balance, account?.currency)}
                </span>
                ) plus{' '}
                <span className="font-medium tabular-nums text-[#F8FAFC]">
                  {formatCurrency(accruedInterest, account?.currency)}
                </span>{' '}
                in accrued interest will be sent to the payout account below.
              </>
            ) : (
              <>
                Any remaining balance (
                <span className="font-medium tabular-nums text-[#F8FAFC]">
                  {formatCurrency(balance, account?.currency)}
                </span>
                ) will be sent to the payout account below.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert
            error={closeMutation.error || fxMutation.error}
            hasUncertainFailure={idempotency.hasUncertainFailure}
          />

          <div className="space-y-1.5">
            <Label htmlFor="close-payout-account">Payout account</Label>
            {eligiblePayoutAccounts.length === 0 ? (
              <p className="rounded-lg border border-[#FBBF24]/25 bg-[rgba(251,191,36,0.12)] p-3 text-xs text-[#FBBF24]">
                You need another active deposit account to receive the closing payout.
                Open another account first.
              </p>
            ) : (
              <Select
                value={payoutAccountNumber}
                onValueChange={setPayoutAccountNumber}
                disabled={idempotency.hasUncertainFailure}
              >
                <SelectTrigger id="close-payout-account">
                  <SelectValue placeholder="Select payout account" />
                </SelectTrigger>
                <SelectContent>
                  {eligiblePayoutAccounts.map((acc) => (
                    <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                      {acc.name ? `${acc.name} · ` : ''}
                      {acc.accountNumber} ({acc.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <FieldError message={fieldErrors.payoutAccountNumber} />
          </div>

          {needsFx && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  Currency conversion rate
                </span>
                {fxLock?.expiresAt && (
                  <ExpiryCountdownPill
                    expiresAt={fxLock.expiresAt}
                    label="Rate locked"
                    onExpire={() => setFxExpired(true)}
                  />
                )}
              </div>
              {fxMutation.isPending ? (
                <p className="text-xs text-[#94A3B8]">Locking FX rate...</p>
              ) : conversionRate ? (
                <div className="flex items-center justify-between gap-2 text-sm tabular-nums">
                  <span className="text-[#94A3B8]">
                    1 {account?.currency} = {conversionRate.toFixed(4)}{' '}
                    {selectedPayout?.currency}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => account?.currency && fxMutation.mutate(account.currency)}
                    disabled={fxMutation.isPending || idempotency.hasUncertainFailure}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Refresh
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span>Could not lock exchange rate.</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => account?.currency && fxMutation.mutate(account.currency)}
                    disabled={fxMutation.isPending || idempotency.hasUncertainFailure}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Retry rate lock
                  </Button>
                </div>
              )}
              <FieldError message={fieldErrors.lockId} />
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={closeMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={
                closeMutation.isPending ||
                eligiblePayoutAccounts.length === 0 ||
                !payoutAccountNumber ||
                (!idempotency.hasUncertainFailure &&
                  needsFx &&
                  (!fxLock || fxExpired || fxMutation.isPending))
              }
            >
              {closeMutation.isPending
                ? 'Closing...'
                : idempotency.hasUncertainFailure
                  ? 'Retry closing'
                  : 'Close account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}
