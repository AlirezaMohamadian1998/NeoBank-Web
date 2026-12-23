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
import { CURRENCIES, formatCurrency, type CurrencyCode } from '@/lib/format';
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
import { ExpiryCountdownPill } from '@/components/ExpiryCountdownPill';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

export type MoneyMovementKind = 'deposit' | 'withdrawal' | 'transfer';

const MAX_DEPOSIT_AMOUNT = 10_000_000;
const MAX_DEPOSIT_ERROR = 'Amount must not exceed 10,000,000.00';

interface MoneyMovementModalProps {
  kind: MoneyMovementKind;
  accounts: AccountResponse[];
  defaultAccountNumber?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MODAL_COPY: Record<
  MoneyMovementKind,
  { title: string; description: string; submitLabel: string }
> = {
  deposit: {
    title: 'Deposit funds',
    description: 'Add money to one of your active deposit accounts.',
    submitLabel: 'Deposit',
  },
  withdrawal: {
    title: 'Withdraw funds',
    description: 'Withdraw available money from one of your active deposit accounts.',
    submitLabel: 'Withdraw',
  },
  transfer: {
    title: 'Transfer money',
    description: 'Send money to another NeoBank account (yours or someone else’s).',
    submitLabel: 'Send transfer',
  },
};

export function MoneyMovementModal({
  kind,
  accounts,
  defaultAccountNumber,
  open,
  onOpenChange,
}: MoneyMovementModalProps) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'ACTIVE'),
    [accounts],
  );

  const [accountNumber, setAccountNumber] = useState('');
  const [destinationMode, setDestinationMode] = useState<'own' | 'external'>('own');
  const [destinationAccountNumber, setDestinationAccountNumber] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [manualExternalFx, setManualExternalFx] = useState(false);

  const [fxLock, setFxLock] = useState<FxRateLockResponse | null>(null);
  const [fxExpired, setFxExpired] = useState(false);

  const selectedAccount = activeAccounts.find(
    (a) => a.accountNumber === accountNumber,
  );
  const ownDestinationOptions = activeAccounts.filter(
    (a) => a.accountNumber !== accountNumber,
  );
  const selectedOwnDestination = ownDestinationOptions.find(
    (a) => a.accountNumber === destinationAccountNumber,
  );

  const needsFx = useMemo(() => {
    if (!selectedAccount?.currency) return false;
    if (kind === 'deposit' || kind === 'withdrawal') {
      return currency !== selectedAccount.currency;
    }
    // Transfer: FX needed if requested currency differs from source OR destination currency
    if (currency !== selectedAccount.currency) return true;
    if (
      destinationMode === 'own' &&
      selectedOwnDestination?.currency &&
      selectedOwnDestination.currency !== currency
    ) {
      return true;
    }
    if (destinationMode === 'external' && manualExternalFx) {
      return true;
    }
    return false;
  }, [
    kind,
    currency,
    selectedAccount,
    destinationMode,
    selectedOwnDestination,
    manualExternalFx,
  ]);

  const fxMutation = useMutation({
    mutationFn: (base: string) => accountsApi.createFxRateLock(base),
    onSuccess: (lock) => {
      setFxLock(lock);
      setFxExpired(false);
    },
  });

  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  // Initialize form only when dialog transitions closed -> open, and clean up on close
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        setAccountNumber('');
        setDestinationAccountNumber('');
        setAmount('');
        setNote('');
        setFxLock(null);
        setFxExpired(false);
        setManualExternalFx(false);
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      const explicitDefault = defaultAccountNumber
        ? activeAccounts.find((a) => a.accountNumber === defaultAccountNumber)
        : undefined;
      const initialAccount =
        explicitDefault ??
        (activeAccounts.length === 1 ? activeAccounts[0] : undefined);

      if (initialAccount?.accountNumber) {
        setAccountNumber(initialAccount.accountNumber);
        if (initialAccount.currency) {
          setCurrency(initialAccount.currency as CurrencyCode);
        }
      } else {
        setAccountNumber('');
        setCurrency((activeAccounts[0]?.currency as CurrencyCode) || 'USD');
      }

      const canTransferToOwn = activeAccounts.length > 1;
      const otherOwn = initialAccount?.accountNumber
        ? activeAccounts.filter(
            (a) => a.accountNumber !== initialAccount.accountNumber,
          )
        : activeAccounts;

      if (canTransferToOwn) {
        setDestinationMode('own');
        setDestinationAccountNumber(
          initialAccount?.accountNumber && otherOwn.length === 1
            ? (otherOwn[0].accountNumber ?? '')
            : '',
        );
      } else {
        setDestinationMode('external');
        setDestinationAccountNumber('');
      }
    }
  }, [open, defaultAccountNumber, activeAccounts, resetIdempotency]);

  // Automatically fetch FX rate lock whenever conversion is needed
  useEffect(() => {
    if (!open || !needsFx) {
      setFxLock(null);
      setFxExpired(false);
      return;
    }
    fxMutation.mutate(currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, needsFx, currency]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const numericAmount = Number(amount);
      const key = idempotency.getKey();

      if (kind === 'deposit') {
        return accountsApi.deposit(
          accountNumber,
          {
            amount: numericAmount,
            requestedCurrency: currency,
            note: note.trim() || undefined,
            lockId: needsFx ? fxLock?.lockId : undefined,
          },
          key,
        );
      }

      if (kind === 'withdrawal') {
        return accountsApi.withdraw(
          accountNumber,
          {
            amount: numericAmount,
            requestedCurrency: currency,
            note: note.trim() || undefined,
            lockId: needsFx ? fxLock?.lockId : undefined,
          },
          key,
        );
      }

      return accountsApi.transfer(
        accountNumber,
        {
          destinationAccountNumber: destinationAccountNumber.trim(),
          amount: numericAmount,
          currency,
          note: note.trim() || undefined,
          lockId: needsFx ? fxLock?.lockId : undefined,
        },
        key,
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      const label =
        kind === 'deposit'
          ? 'Deposit completed.'
          : kind === 'withdrawal'
            ? 'Withdrawal completed.'
            : 'Transfer sent.';
      toast.success(label);
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => {
      idempotency.handleError(err);
    },
  });

  const { reset: resetSubmitMutation } = submitMutation;
  const { reset: resetFxMutation } = fxMutation;
  useEffect(() => {
    if (!open) {
      resetSubmitMutation();
      resetFxMutation();
    }
  }, [open, resetSubmitMutation, resetFxMutation]);

  const fieldErrors = isApiError(submitMutation.error)
    ? submitMutation.error.errors
    : {};

  const numericAmount = Number(amount);
  const depositExceedsMax =
    kind === 'deposit' &&
    amount.trim() !== '' &&
    Number.isFinite(numericAmount) &&
    numericAmount > MAX_DEPOSIT_AMOUNT;
  const amountError = depositExceedsMax ? MAX_DEPOSIT_ERROR : fieldErrors.amount;

  const sourceRate =
    needsFx && fxLock?.rates && selectedAccount?.currency
      ? fxLock.rates[selectedAccount.currency]
      : undefined;
  const destRate =
    needsFx &&
    kind === 'transfer' &&
    destinationMode === 'own' &&
    fxLock?.rates &&
    selectedOwnDestination?.currency
      ? fxLock.rates[selectedOwnDestination.currency]
      : undefined;

  const locked = idempotency.hasUncertainFailure;
  const copy = MODAL_COPY[kind];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountNumber) return;
    if (!(numericAmount > 0)) return;
    if (!locked && depositExceedsMax) return;
    if (
      kind === 'transfer' &&
      (!destinationAccountNumber.trim() ||
        destinationAccountNumber.trim() === accountNumber)
    ) {
      return;
    }
    submitMutation.mutate();
  };

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={submitMutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <RetryCountdownAlert
            error={submitMutation.error || fxMutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="mm-account">
              {kind === 'transfer' ? 'From account' : 'Account'}
            </Label>
            <Select
              value={accountNumber}
              onValueChange={(val) => {
                setAccountNumber(val);
                const acc = activeAccounts.find((a) => a.accountNumber === val);
                if (acc?.currency) setCurrency(acc.currency as CurrencyCode);
                if (val === destinationAccountNumber) {
                  const remainingOwn = activeAccounts.filter(
                    (a) => a.accountNumber !== val,
                  );
                  setDestinationAccountNumber(
                    destinationMode === 'own' && remainingOwn.length === 1
                      ? (remainingOwn[0].accountNumber ?? '')
                      : '',
                  );
                }
              }}
              disabled={locked}
            >
              <SelectTrigger id="mm-account">
                <SelectValue placeholder="Select an account..." />
              </SelectTrigger>
              <SelectContent>
                {activeAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {kind === 'transfer' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="mm-destination">To account</Label>
                {activeAccounts.length > 1 && (
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      const nextMode = destinationMode === 'own' ? 'external' : 'own';
                      setDestinationMode(nextMode);
                      setManualExternalFx(false);
                      setDestinationAccountNumber(
                        nextMode === 'own' &&
                          Boolean(accountNumber) &&
                          ownDestinationOptions.length === 1
                          ? (ownDestinationOptions[0]?.accountNumber ?? '')
                          : '',
                      );
                    }}
                    className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline cursor-pointer"
                  >
                    {destinationMode === 'own'
                      ? 'Send to another customer'
                      : 'Transfer between my accounts'}
                  </button>
                )}
              </div>

              {destinationMode === 'own' && activeAccounts.length > 1 ? (
                <Select
                  value={destinationAccountNumber}
                  onValueChange={setDestinationAccountNumber}
                  disabled={locked}
                >
                  <SelectTrigger id="mm-destination">
                    <SelectValue placeholder="Select destination account..." />
                  </SelectTrigger>
                  <SelectContent>
                    {ownDestinationOptions.map((acc) => (
                      <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                        {acc.name ? `${acc.name} · ` : ''}
                        {acc.accountNumber} ({acc.currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="space-y-2">
                  <Input
                    id="mm-destination"
                    placeholder="14-digit account number"
                    inputMode="numeric"
                    maxLength={14}
                    value={destinationAccountNumber}
                    onChange={(e) => setDestinationAccountNumber(e.target.value)}
                    disabled={locked}
                    aria-invalid={Boolean(fieldErrors.destinationAccountNumber)}
                    required
                  />
                  {!needsFx && (
                    <label className="flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={manualExternalFx}
                        onChange={(e) => setManualExternalFx(e.target.checked)}
                        disabled={locked}
                        className="rounded border-white/[0.08]"
                      />
                      Recipient account uses a different currency (lock FX rate)
                    </label>
                  )}
                </div>
              )}
              <FieldError message={fieldErrors.destinationAccountNumber} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
            <div className="space-y-1.5">
              <Label htmlFor="mm-amount">Amount</Label>
              <Input
                id="mm-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={kind === 'deposit' ? MAX_DEPOSIT_AMOUNT : undefined}
                placeholder="0.00"
                className="tabular-nums"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(amountError)}
                required
              />
              <FieldError message={amountError} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mm-currency">Currency</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as CurrencyCode)}
                disabled={locked}
              >
                <SelectTrigger id="mm-currency">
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
              <FieldError message={fieldErrors.requestedCurrency || fieldErrors.currency} />
            </div>
          </div>

          {needsFx && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  FX rate lock ({currency} base)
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
                <p className="text-xs text-[#94A3B8]">Fetching live exchange rate...</p>
              ) : fxLock ? (
                <div className="space-y-1 text-xs text-[#94A3B8] tabular-nums">
                  {sourceRate && selectedAccount?.currency && selectedAccount.currency !== currency && (
                    <p>
                      Source conversion: 1 {currency} = {sourceRate.toFixed(4)}{' '}
                      {selectedAccount.currency}
                      {Number.isFinite(numericAmount) && numericAmount > 0 && (
                        <>
                          {' '}
                          (≈{' '}
                          <span className="font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              numericAmount * sourceRate,
                              selectedAccount.currency,
                            )}
                          </span>
                          )
                        </>
                      )}
                    </p>
                  )}
                  {destRate &&
                    selectedOwnDestination?.currency &&
                    selectedOwnDestination.currency !== currency && (
                      <p>
                        Recipient conversion: 1 {currency} = {destRate.toFixed(4)}{' '}
                        {selectedOwnDestination.currency}
                        {Number.isFinite(numericAmount) && numericAmount > 0 && (
                          <>
                            {' '}
                            (≈{' '}
                            <span className="font-medium text-[#F8FAFC]">
                              {formatCurrency(
                                numericAmount * destRate,
                                selectedOwnDestination.currency,
                              )}
                            </span>
                            )
                          </>
                        )}
                      </p>
                    )}
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => fxMutation.mutate(currency)}
                      disabled={fxMutation.isPending || locked}
                      className="h-7 px-2 text-xs"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Refresh rate
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span>Could not lock exchange rate.</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fxMutation.mutate(currency)}
                    disabled={fxMutation.isPending || locked}
                    className="h-7 px-2 text-xs"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Retry rate lock
                  </Button>
                </div>
              )}
              <FieldError message={fieldErrors.lockId} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mm-note">Note (optional)</Label>
            <Input
              id="mm-note"
              maxLength={255}
              placeholder={
                kind === 'deposit'
                  ? 'e.g. Salary'
                  : kind === 'withdrawal'
                    ? 'e.g. Cash'
                    : 'e.g. Rent'
              }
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
                disabled={submitMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={
                submitMutation.isPending ||
                !accountNumber ||
                !amount ||
                !(numericAmount > 0) ||
                (!locked && depositExceedsMax) ||
                (kind === 'transfer' &&
                  (!destinationAccountNumber.trim() ||
                    destinationAccountNumber.trim() === accountNumber)) ||
                (!locked && needsFx && (!fxLock || fxExpired || fxMutation.isPending))
              }
            >
              {submitMutation.isPending
                ? 'Processing...'
                : locked
                  ? 'Retry submission'
                  : copy.submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}
