import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  accountsApi,
  type AccountResponse,
  type FxRateLockResponse,
} from '@/api/accounts';
import {
  applicationsApi,
  type ApplicationResponse,
} from '@/api/applications';
import {
  creditAccountsApi,
  type CreditAccountResponse,
  type CreditStatementResponse,
  type PayoffQuoteResponse,
} from '@/api/creditAccounts';
import { cardsApi, type CreditCardRetrieveResponse } from '@/api/cards';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency, formatDateOnly } from '@/lib/format';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { IdempotentDialog } from '@/components/IdempotentDialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { Skeleton } from '@/components/ui/skeleton';
import { ExpiryCountdownPill } from '@/components/ExpiryCountdownPill';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { TransactionRow } from '@/components/TransactionRow';

/* ─── Credit Account Repayment Modal ───────────────────────────────────────── */

export function CreditCardRepayModal({
  account,
  accounts,
  open,
  onOpenChange,
}: {
  account: CreditAccountResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const activeCurrentAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
      ),
    [accounts],
  );

  const [sourceAccountNumber, setSourceAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [fxLock, setFxLock] = useState<FxRateLockResponse | null>(null);
  const [fxExpired, setFxExpired] = useState(false);

  const selectedSource = activeCurrentAccounts.find(
    (a) => a.accountNumber === sourceAccountNumber,
  );
  const needsFx = Boolean(
    account?.currency &&
      selectedSource?.currency &&
      account.currency !== selectedSource.currency,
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
        setSourceAccountNumber('');
        setAmount('');
        setFxLock(null);
        setFxExpired(false);
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      setSourceAccountNumber(
        activeCurrentAccounts.length === 1
          ? (activeCurrentAccounts[0]?.accountNumber ?? '')
          : '',
      );
      if ((account?.balance ?? 0) > 0) {
        setAmount(String(account?.balance));
      }
    }
  }, [
    open,
    account?.currency,
    account?.balance,
    activeCurrentAccounts,
    resetIdempotency,
  ]);

  useEffect(() => {
    if (!open || !needsFx || !account?.currency) {
      setFxLock(null);
      setFxExpired(false);
      return;
    }
    fxMutation.mutate(account.currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, needsFx, account?.currency, sourceAccountNumber]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!account?.accountNumber) throw new Error('No credit account selected');
      return creditAccountsApi.repay(
        account.accountNumber,
        {
          sourceAccountNumber,
          amount: Number(amount),
          lockId: needsFx ? fxLock?.lockId : undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Credit account repayment posted.');
      queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetRepayMutation } = mutation;
  const { reset: resetRepayFx } = fxMutation;
  useEffect(() => {
    if (!open) {
      resetRepayMutation();
      resetRepayFx();
    }
  }, [open, resetRepayMutation, resetRepayFx]);

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};
  const locked = idempotency.hasUncertainFailure;

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={mutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Repay credit account · {account?.accountNumber}
          </DialogTitle>
          <DialogDescription>
            Current amount owed:{' '}
            <span className="font-medium text-[#F8FAFC] tabular-nums">
              {formatCurrency(Math.max(0, account?.balance ?? 0), account?.currency)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <RetryCountdownAlert
            error={mutation.error || fxMutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="cc-repay-source">Current Account to debit</Label>
            <Select
              value={sourceAccountNumber}
              onValueChange={setSourceAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="cc-repay-source">
                <SelectValue placeholder="Select an account..." />
              </SelectTrigger>
              <SelectContent>
                {activeCurrentAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} · {acc.currency} (
                    {formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.sourceAccountNumber} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cc-repay-amount">Amount ({account?.currency})</Label>
            <Input
              id="cc-repay-amount"
              type="number"
              step="0.01"
              min="0.01"
              className="tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={locked}
              aria-invalid={Boolean(fieldErrors.amount)}
              required
            />
            <FieldError message={fieldErrors.amount} />
          </div>

          {needsFx && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  FX rate lock ({account?.currency} → {selectedSource?.currency})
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
              ) : fxLock?.rates && selectedSource?.currency ? (
                <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                  <span>
                    1 {account?.currency} ={' '}
                    {fxLock.rates[selectedSource.currency]?.toFixed(4)}{' '}
                    {selectedSource.currency}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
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
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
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
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={
                mutation.isPending ||
                !sourceAccountNumber ||
                !amount ||
                (!locked &&
                  needsFx &&
                  (!fxLock || fxExpired || fxMutation.isPending))
              }
            >
              {mutation.isPending
                ? 'Processing...'
                : locked
                  ? 'Retry repayment'
                  : 'Repay'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}

/* ─── Credit Account Payout Modal (when balance < 0) ──────────────────────── */

export function CreditCardPayoutModal({
  account,
  accounts,
  open,
  onOpenChange,
}: {
  account: CreditAccountResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const activeCurrentAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
      ),
    [accounts],
  );

  const [destinationAccountNumber, setDestinationAccountNumber] = useState('');
  const [fxLock, setFxLock] = useState<FxRateLockResponse | null>(null);
  const [fxExpired, setFxExpired] = useState(false);

  const selectedDest = activeCurrentAccounts.find(
    (a) => a.accountNumber === destinationAccountNumber,
  );
  const needsFx = Boolean(
    account?.currency &&
      selectedDest?.currency &&
      account.currency !== selectedDest.currency,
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
        setDestinationAccountNumber('');
        setFxLock(null);
        setFxExpired(false);
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      setDestinationAccountNumber(
        activeCurrentAccounts.length === 1
          ? (activeCurrentAccounts[0]?.accountNumber ?? '')
          : '',
      );
    }
  }, [open, account?.currency, activeCurrentAccounts, resetIdempotency]);

  useEffect(() => {
    if (!open || !needsFx || !account?.currency) {
      setFxLock(null);
      setFxExpired(false);
      return;
    }
    fxMutation.mutate(account.currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, needsFx, account?.currency, destinationAccountNumber]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!account?.accountNumber) throw new Error('No credit account selected');
      return creditAccountsApi.payout(
        account.accountNumber,
        {
          destinationAccountNumber,
          lockId: needsFx ? fxLock?.lockId : undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Credit balance paid out to your Current account.');
      queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetPayoutMutation } = mutation;
  const { reset: resetPayoutFx } = fxMutation;
  useEffect(() => {
    if (!open) {
      resetPayoutMutation();
      resetPayoutFx();
    }
  }, [open, resetPayoutMutation, resetPayoutFx]);

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};
  const locked = idempotency.hasUncertainFailure;
  const creditBalance = Math.abs(Math.min(0, account?.balance ?? 0));

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={mutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Withdraw credit balance · {account?.accountNumber}
          </DialogTitle>
          <DialogDescription>
            Transfer your{' '}
            <span className="font-medium text-[#10B981] tabular-nums">
              {formatCurrency(creditBalance, account?.currency)}
            </span>{' '}
            credit balance into one of your active Current accounts.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <RetryCountdownAlert
            error={mutation.error || fxMutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="cc-payout-dest">Current Account to credit</Label>
            <Select
              value={destinationAccountNumber}
              onValueChange={setDestinationAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="cc-payout-dest">
                <SelectValue placeholder="Select an account..." />
              </SelectTrigger>
              <SelectContent>
                {activeCurrentAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} · {acc.currency} (
                    {formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.destinationAccountNumber} />
          </div>

          {needsFx && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  FX rate lock ({account?.currency} → {selectedDest?.currency})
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
              ) : fxLock?.rates && selectedDest?.currency ? (
                <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                  <span>
                    1 {account?.currency} ={' '}
                    {fxLock.rates[selectedDest.currency]?.toFixed(4)}{' '}
                    {selectedDest.currency}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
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
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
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
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={
                mutation.isPending ||
                !destinationAccountNumber ||
                (!locked &&
                  needsFx &&
                  (!fxLock || fxExpired || fxMutation.isPending))
              }
            >
              {mutation.isPending
                ? 'Processing...'
                : locked
                  ? 'Retry payout'
                  : 'Transfer payout'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}

/* ─── Unified Change Credit Limit Modal (Lower Immediately or Request Increase) */

type LimitChangeResult =
  | { kind: 'lowered'; previousLimit: number; newLimit: number }
  | { kind: 'application'; application: ApplicationResponse; requestedLimit: number };

export function ChangeCreditLimitModal({
  account,
  open,
  onOpenChange,
}: {
  account: CreditAccountResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();
  const [targetLimit, setTargetLimit] = useState('');
  const [result, setResult] = useState<LimitChangeResult | null>(null);
  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  const currentLimit = account?.creditLimit ?? 0;
  const currency = account?.currency;

  const lowerMutation = useMutation({
    mutationFn: (nextLimit: number) => {
      if (!account?.accountNumber) throw new Error('No credit account selected');
      return creditAccountsApi.lowerCreditLimit(account.accountNumber, {
        creditLimit: nextLimit,
      });
    },
    onSuccess: (updated, nextLimit) => {
      toast.success('Credit limit lowered immediately.');
      queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      setResult({
        kind: 'lowered',
        previousLimit: currentLimit,
        newLimit: updated.creditLimit ?? nextLimit,
      });
    },
  });

  const increaseMutation = useMutation({
    mutationFn: (nextLimit: number) => {
      if (!account?.accountNumber) throw new Error('No credit account selected');
      return applicationsApi.submitCreditLimitIncrease(
        account.accountNumber,
        { requestedCreditLimit: nextLimit },
        idempotency.getKey(),
      );
    },
    onSuccess: (application, nextLimit) => {
      idempotency.handleSuccess();
      toast.success('Credit limit increase application submitted.');
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setResult({
        kind: 'application',
        application,
        requestedLimit:
          application.creditLimitIncrease?.requestedCreditLimit ?? nextLimit,
      });
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetLower } = lowerMutation;
  const { reset: resetIncrease } = increaseMutation;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    if (!open && wasOpen) {
      setTargetLimit('');
      setResult(null);
      resetLower();
      resetIncrease();
      resetIdempotency();
    }
  }, [open, resetIdempotency, resetLower, resetIncrease]);

  const trimmed = targetLimit.trim();
  const hasInput = trimmed.length > 0;
  const parsedLimit = Number(trimmed);
  const isValidNumber = hasInput && Number.isFinite(parsedLimit) && parsedLimit > 0;
  const isEqual = isValidNumber && Math.abs(parsedLimit - currentLimit) < 0.0001;
  const isLower = isValidNumber && parsedLimit < currentLimit && !isEqual;
  const isHigher = isValidNumber && parsedLimit > currentLimit && !isEqual;

  const activeError = increaseMutation.error || lowerMutation.error;
  const fieldErrors = isApiError(activeError) ? activeError.errors : {};
  const locked = idempotency.hasUncertainFailure;
  const isPending = lowerMutation.isPending || increaseMutation.isPending;

  let inlineValidation: string | undefined;
  if (hasInput && !isValidNumber) {
    inlineValidation = 'Enter a positive credit limit amount.';
  } else if (isEqual) {
    inlineValidation = `Enter a limit lower or higher than your current limit of ${formatCurrency(currentLimit, currency)}.`;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidNumber || isEqual) return;
    if (isLower && !locked) {
      increaseMutation.reset();
      lowerMutation.mutate(parsedLimit);
    } else if (isHigher || locked) {
      lowerMutation.reset();
      increaseMutation.mutate(parsedLimit);
    }
  };

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={isPending}
      locked={locked}
    >
      <DialogContent>
        {result?.kind === 'lowered' ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle>Credit limit lowered immediately</DialogTitle>
              <DialogDescription>
                Your new credit limit is active right away on account{' '}
                <span className="font-medium text-[#F8FAFC] tabular-nums">
                  {account?.accountNumber}
                </span>
                .
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Previous limit</span>
                <span className="font-medium text-[#CBD5E1]">
                  {formatCurrency(result.previousLimit, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">New limit</span>
                <span className="font-semibold text-[#10B981]">
                  {formatCurrency(result.newLimit, currency)}
                </span>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : result?.kind === 'application' ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle>Limit increase application submitted</DialogTitle>
              <DialogDescription>
                Your request to increase your credit limit has been submitted
                for Admin review.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Status</span>
                <StatusBadge status={result.application.status ?? 'PENDING'} />
              </div>
              {result.application.applicationReference && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Reference</span>
                  <span className="font-mono font-medium text-[#F8FAFC] break-all text-right">
                    {result.application.applicationReference}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Requested limit</span>
                <span className="font-semibold text-[#F8FAFC]">
                  {formatCurrency(result.requestedLimit, currency)}
                </span>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button asChild onClick={() => onOpenChange(false)}>
                <Link to="/applications">View in Applications</Link>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Change my limit</DialogTitle>
              <DialogDescription>
                Current credit limit on account{' '}
                <span className="font-medium text-[#F8FAFC] tabular-nums">
                  {account?.accountNumber}
                </span>
                :{' '}
                <span className="font-medium text-[#F8FAFC] tabular-nums">
                  {formatCurrency(currentLimit, currency)}
                </span>
                . Lowering your limit takes effect immediately; increasing it
                submits an application for Admin review.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              <RetryCountdownAlert
                error={activeError}
                hasUncertainFailure={locked}
              />

              <div className="space-y-1.5">
                <Label htmlFor="change-credit-limit">
                  Target credit limit ({currency})
                </Label>
                <Input
                  id="change-credit-limit"
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder={`Current: ${currentLimit}`}
                  className="tabular-nums"
                  value={targetLimit}
                  onChange={(e) => setTargetLimit(e.target.value)}
                  disabled={locked}
                  aria-invalid={Boolean(
                    inlineValidation ||
                      fieldErrors.creditLimit ||
                      fieldErrors.requestedCreditLimit,
                  )}
                  required
                />
                <FieldError
                  message={
                    inlineValidation ||
                    fieldErrors.creditLimit ||
                    fieldErrors.requestedCreditLimit
                  }
                />
              </div>

              {isLower && (
                <div className="rounded-lg border border-[#10B981]/25 bg-[rgba(16,185,129,0.10)] p-3 text-xs text-[#CBD5E1] tabular-nums">
                  <p className="font-semibold text-[#10B981]">
                    Applies immediately
                  </p>
                  <p className="mt-0.5">
                    Your credit limit will drop from{' '}
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(currentLimit, currency)}
                    </span>{' '}
                    to{' '}
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(parsedLimit, currency)}
                    </span>{' '}
                    as soon as you confirm.
                  </p>
                </div>
              )}

              {isHigher && (
                <div className="rounded-lg border border-[#FBBF24]/25 bg-[rgba(251,191,36,0.10)] p-3 text-xs text-[#CBD5E1] tabular-nums">
                  <p className="font-semibold text-[#FBBF24]">
                    Submits an application for Admin review
                  </p>
                  <p className="mt-0.5">
                    Increasing your limit from{' '}
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(currentLimit, currency)}
                    </span>{' '}
                    to{' '}
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(parsedLimit, currency)}
                    </span>{' '}
                    creates a pending application you can track under
                    Applications.
                  </p>
                </div>
              )}

              <DialogFooter>
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  disabled={
                    isPending || (!locked && (!isValidNumber || isEqual))
                  }
                >
                  {isPending
                    ? isLower
                      ? 'Updating...'
                      : 'Submitting...'
                    : locked
                      ? 'Retry request'
                      : isLower
                        ? 'Lower limit immediately'
                        : isHigher
                          ? 'Submit increase request'
                          : 'Change limit'}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </IdempotentDialog>
  );
}

/* ─── Replace Credit Card Modal (Idempotent) ───────────────────────────────── */

export function ReplaceCreditCardModal({
  cardReference,
  lastFourDigits,
  currency,
  open,
  onOpenChange,
  onReplaced,
}: {
  cardReference: string | null;
  lastFourDigits?: string;
  currency?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReplaced?: (newCard: CreditCardRetrieveResponse) => void;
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

  const mutation = useMutation({
    mutationFn: () => {
      if (!cardReference) throw new Error('No card selected');
      return cardsApi.replaceCreditCard(cardReference, idempotency.getKey());
    },
    onSuccess: (created) => {
      idempotency.handleSuccess();
      toast.success('Replacement credit card issued.');
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      onOpenChange(false);
      onReplaced?.(created);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetReplaceMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetReplaceMutation();
    }
  }, [open, resetReplaceMutation]);

  const locked = idempotency.hasUncertainFailure;

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={mutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Replace credit card · •••• {lastFourDigits ?? '••••'}
          </DialogTitle>
          <DialogDescription>
            Issue a new virtual {currency || ''} credit card linked to the same
            credit account, credit limit, and balance. You can activate the
            replacement card right away.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <RetryCountdownAlert
            error={mutation.error}
            hasUncertainFailure={locked}
          />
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
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !cardReference}
          >
            {mutation.isPending
              ? 'Issuing replacement...'
              : locked
                ? 'Retry replacement'
                : 'Issue replacement card'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </IdempotentDialog>
  );
}

/* ─── Credit Account Payoff Quote & Close Modal (Destructive) ─────────────── */

export function CloseCreditCardModal({
  account,
  accounts,
  open,
  onOpenChange,
}: {
  account: CreditAccountResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const activeCurrentAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT',
      ),
    [accounts],
  );

  const [payoffAccountNumber, setPayoffAccountNumber] = useState('');
  const [quote, setQuote] = useState<PayoffQuoteResponse | null>(null);
  const [quoteExpired, setQuoteExpired] = useState(false);
  const [fxLock, setFxLock] = useState<FxRateLockResponse | null>(null);
  const [fxExpired, setFxExpired] = useState(false);

  const selectedAccount = activeCurrentAccounts.find(
    (a) => a.accountNumber === payoffAccountNumber,
  );
  const needsFx = Boolean(
    account?.currency &&
      selectedAccount?.currency &&
      account.currency !== selectedAccount.currency,
  );

  const quoteMutation = useMutation({
    mutationFn: (accountNumber: string) =>
      creditAccountsApi.createPayoffQuote(accountNumber),
    onSuccess: (data) => {
      setQuote(data);
      setQuoteExpired(false);
    },
  });

  const fxMutation = useMutation({
    mutationFn: (base: string) => accountsApi.createFxRateLock(base),
    onSuccess: (lock) => {
      setFxLock(lock);
      setFxExpired(false);
    },
  });

  useEffect(() => {
    if (!open || !account?.accountNumber) {
      setPayoffAccountNumber('');
      setQuote(null);
      setQuoteExpired(false);
      setFxLock(null);
      setFxExpired(false);
      idempotency.reset();
      return;
    }
    setPayoffAccountNumber(
      activeCurrentAccounts.length === 1
        ? (activeCurrentAccounts[0]?.accountNumber ?? '')
        : '',
    );
    quoteMutation.mutate(account.accountNumber);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account?.accountNumber]);

  useEffect(() => {
    if (!open || !needsFx || !account?.currency) {
      setFxLock(null);
      setFxExpired(false);
      return;
    }
    fxMutation.mutate(account.currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, needsFx, account?.currency, payoffAccountNumber]);

  const closeMutation = useMutation({
    mutationFn: () => {
      if (!account?.accountNumber || !quote?.quoteId) {
        throw new Error('Missing payoff quote');
      }
      return creditAccountsApi.close(
        account.accountNumber,
        {
          quoteId: quote.quoteId,
          payoffAccountNumber,
          lockId: needsFx ? fxLock?.lockId : undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Credit account paid off and closed.');
      queryClient.invalidateQueries({ queryKey: ['credit-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['credit-cards'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetCloseMutation } = closeMutation;
  const { reset: resetQuoteMutation } = quoteMutation;
  const { reset: resetCloseFx } = fxMutation;
  useEffect(() => {
    if (!open) {
      resetCloseMutation();
      resetQuoteMutation();
      resetCloseFx();
    }
  }, [open, resetCloseMutation, resetQuoteMutation, resetCloseFx]);

  const fieldErrors = isApiError(closeMutation.error)
    ? closeMutation.error.errors
    : {};
  const locked = idempotency.hasUncertainFailure;

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={closeMutation.isPending}
      locked={locked}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Close credit account · {account?.accountNumber}
          </DialogTitle>
          <DialogDescription>
            Closing this credit account is permanent and also closes all linked
            cards. Any balance owed plus accrued interest will be settled from the
            Current account below.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            closeMutation.mutate();
          }}
          className="space-y-4"
        >
          <RetryCountdownAlert
            error={closeMutation.error || quoteMutation.error || fxMutation.error}
            hasUncertainFailure={locked}
          />

          {/* Payoff Quote breakdown */}
          {quoteMutation.isPending ? (
            <Skeleton className="h-28 w-full rounded-lg" />
          ) : quote ? (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                  Payoff quote
                </span>
                {quote.expiresAt && (
                  <ExpiryCountdownPill
                    expiresAt={quote.expiresAt}
                    label="Quote valid"
                    onExpire={() => setQuoteExpired(true)}
                  />
                )}
              </div>
              <div className="space-y-1.5 tabular-nums text-xs">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Current balance</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {formatCurrency(quote.balance, quote.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Accrued interest</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {formatCurrency(quote.accruedInterest, quote.currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/[0.08] pt-1.5 text-sm font-semibold">
                  <span>
                    {(quote.payoffAmount ?? 0) < 0 ? 'Credit payout' : 'Total payoff'}
                  </span>
                  <span
                    className={
                      (quote.payoffAmount ?? 0) < 0
                        ? 'text-[#10B981]'
                        : 'text-[#F8FAFC]'
                    }
                  >
                    {formatCurrency(
                      Math.abs(quote.payoffAmount ?? 0),
                      quote.currency,
                    )}
                  </span>
                </div>
              </div>
              {quoteExpired && account?.accountNumber && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => quoteMutation.mutate(account.accountNumber!)}
                  disabled={quoteMutation.isPending || locked}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh payoff quote
                </Button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs text-[#94A3B8]">
              <span>Could not load payoff quote.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  account?.accountNumber &&
                  quoteMutation.mutate(account.accountNumber)
                }
                disabled={quoteMutation.isPending || locked || !account?.accountNumber}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry quote
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cc-close-account">
              {(quote?.payoffAmount ?? 0) < 0
                ? 'Current Account to receive credit payout'
                : 'Current Account to debit for payoff'}
            </Label>
            <Select
              value={payoffAccountNumber}
              onValueChange={setPayoffAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="cc-close-account">
                <SelectValue placeholder="Select an account..." />
              </SelectTrigger>
              <SelectContent>
                {activeCurrentAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} · {acc.currency} (
                    {formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.payoffAccountNumber} />
          </div>

          {needsFx && (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  FX rate lock ({account?.currency} → {selectedAccount?.currency})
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
              ) : fxLock?.rates && selectedAccount?.currency ? (
                <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                  <span>
                    1 {account?.currency} ={' '}
                    {fxLock.rates[selectedAccount.currency]?.toFixed(4)}{' '}
                    {selectedAccount.currency}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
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
                    onClick={() =>
                      account?.currency && fxMutation.mutate(account.currency)
                    }
                    disabled={fxMutation.isPending || locked}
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
                !quote ||
                (!locked && quoteExpired) ||
                !payoffAccountNumber ||
                (!locked &&
                  needsFx &&
                  (!fxLock || fxExpired || fxMutation.isPending))
              }
            >
              {closeMutation.isPending
                ? 'Closing...'
                : locked
                  ? 'Retry closing'
                  : 'Pay off & close account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
  );
}

/* ─── Credit Account Statements & Statement Lines Sheet ───────────────────── */

export function CreditStatementsSheet({
  account,
  open,
  onOpenChange,
}: {
  account: CreditAccountResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [selectedStatement, setSelectedStatement] =
    useState<CreditStatementResponse | null>(null);

  useEffect(() => {
    if (!open) setSelectedStatement(null);
  }, [open]);

  const statementsQuery = useQuery({
    queryKey: ['credit-accounts', account?.accountNumber, 'statements'],
    queryFn: () =>
      creditAccountsApi.listStatements(account!.accountNumber!, {
        page: 0,
        size: 20,
      }),
    enabled: open && Boolean(account?.accountNumber),
  });

  const linesQuery = useQuery({
    queryKey: [
      'credit-statements',
      selectedStatement?.statementReference,
      'lines',
    ],
    queryFn: () =>
      creditAccountsApi.listStatementLines(
        selectedStatement!.statementReference!,
        { page: 0, size: 50 },
      ),
    enabled: open && Boolean(selectedStatement?.statementReference),
  });

  const statements = statementsQuery.data?.content ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Statements · {account?.accountNumber}</SheetTitle>
          <SheetDescription>
            {selectedStatement
              ? `Statement period ${formatDateOnly(selectedStatement.periodStart)} – ${formatDateOnly(selectedStatement.statementDate)}`
              : 'Monthly statements and itemized charges for this credit account.'}
          </SheetDescription>
        </SheetHeader>

        <div className="p-6 space-y-4">
          {selectedStatement ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedStatement(null)}
                >
                  ← All statements
                </Button>
                {selectedStatement.paymentOutcome && (
                  <StatusBadge status={selectedStatement.paymentOutcome} />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums">
                <div>
                  <p className="text-[#94A3B8]">Closing balance</p>
                  <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                    {formatCurrency(
                      selectedStatement.closingBalance,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Minimum payment</p>
                  <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                    {formatCurrency(
                      selectedStatement.minimumPayment,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Payments toward statement</p>
                  <p className="mt-0.5 font-medium text-[#10B981]">
                    {formatCurrency(
                      selectedStatement.paymentsTowardStatement ?? 0,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Due date</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatDateOnly(selectedStatement.dueDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Opening balance</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(
                      selectedStatement.openingBalance,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Average daily balance</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(
                      selectedStatement.averageDailyBalance,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[#94A3B8]">Interest &amp; late fees</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {formatCurrency(
                      selectedStatement.interestCharged,
                      selectedStatement.currency,
                    )}{' '}
                    /{' '}
                    {formatCurrency(
                      selectedStatement.lateFeeCharged,
                      selectedStatement.currency,
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Statement lines
                </h4>
                {linesQuery.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-14 w-full rounded-lg" />
                    <Skeleton className="h-14 w-full rounded-lg" />
                  </div>
                ) : linesQuery.isError ? (
                  <RetryCountdownAlert
                    error={linesQuery.error}
                    onRetry={() => void linesQuery.refetch()}
                    isRetrying={linesQuery.isFetching}
                  />
                ) : (linesQuery.data?.content.length ?? 0) === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/[0.08] p-4 text-center text-xs text-[#94A3B8]">
                    No line items on this statement.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#111827]">
                    {linesQuery.data?.content.map((line) => (
                      <TransactionRow key={line.entryReference} item={line} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : statementsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full rounded-lg" />
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
          ) : statementsQuery.isError ? (
            <RetryCountdownAlert
              error={statementsQuery.error}
              onRetry={() => void statementsQuery.refetch()}
              isRetrying={statementsQuery.isFetching}
            />
          ) : statements.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No statements yet"
              description="Monthly statements appear here once your first billing cycle closes."
            />
          ) : (
            <div className="space-y-3">
              {statements.map((stmt) => (
                <button
                  key={stmt.statementReference}
                  type="button"
                  onClick={() => setSelectedStatement(stmt)}
                  className="w-full cursor-pointer rounded-xl border border-white/[0.08] bg-[#111827] p-4 text-left transition-colors hover:bg-[#161F31] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#F8FAFC]">
                          {formatDateOnly(stmt.periodStart)} –{' '}
                          {formatDateOnly(stmt.statementDate)}
                        </p>
                        {stmt.paymentOutcome && (
                          <StatusBadge status={stmt.paymentOutcome} />
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] tabular-nums">
                        Due {formatDateOnly(stmt.dueDate)} · Min{' '}
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(stmt.minimumPayment, stmt.currency)}
                        </span>
                        {(stmt.paymentsTowardStatement ?? 0) > 0 && (
                          <>
                            {' '}
                            · Paid{' '}
                            <span className="font-medium text-[#10B981]">
                              {formatCurrency(
                                stmt.paymentsTowardStatement,
                                stmt.currency,
                              )}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="text-sm font-semibold text-[#F8FAFC]">
                        {formatCurrency(stmt.closingBalance, stmt.currency)}
                      </p>
                      <p className="text-xs text-[#94A3B8]">Closing balance</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
