import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { AccountResponse } from '@/api/accounts';
import {
  loansApi,
  type LoanPayoffQuoteResponse,
  type LoanResponse,
} from '@/api/loans';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency } from '@/lib/format';
import {
  LOAN_REPAYMENT_SCOPE_DESCRIPTIONS,
  LOAN_REPAYMENT_SCOPE_LABELS,
} from '@/lib/enums';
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
import { Skeleton } from '@/components/ui/skeleton';
import { ExpiryCountdownPill } from '@/components/ExpiryCountdownPill';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

/* ─── Apply for Loan Modal ────────────────────────────────────────────────── */

export function ApplyLoanModal({
  accounts,
  open,
  onOpenChange,
  onCreated,
}: {
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (loan: LoanResponse) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const activeCurrentAccounts = useMemo(
    () => accounts.filter((a) => a.status === 'ACTIVE' && a.accountType === 'CURRENT'),
    [accounts],
  );

  const [disbursementAccountNumber, setDisbursementAccountNumber] = useState('');
  const [repaymentAccountNumber, setRepaymentAccountNumber] = useState('');
  const [principal, setPrincipal] = useState('');
  const [termMonths, setTermMonths] = useState('12');

  const selectedDisbursement = activeCurrentAccounts.find(
    (a) => a.accountNumber === disbursementAccountNumber,
  );
  const sameCurrencyCurrentAccounts = useMemo(
    () =>
      activeCurrentAccounts.filter(
        (a) => a.currency === selectedDisbursement?.currency,
      ),
    [activeCurrentAccounts, selectedDisbursement],
  );

  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        setPrincipal('');
        setTermMonths('12');
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      const first = activeCurrentAccounts[0];
      if (first?.accountNumber) {
        setDisbursementAccountNumber(first.accountNumber);
        setRepaymentAccountNumber(first.accountNumber);
      }
    }
  }, [open, activeCurrentAccounts, resetIdempotency]);

  const mutation = useMutation({
    mutationFn: () =>
      loansApi.apply(
        {
          disbursementAccountNumber,
          repaymentAccountNumber,
          principal: Number(principal),
          termMonths: Number.parseInt(termMonths, 10),
        },
        idempotency.getKey(),
      ),
    onSuccess: (loan) => {
      idempotency.handleSuccess();
      toast.success('Loan approved and disbursed to your Current account.');
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
      onCreated?.(loan);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};
  const locked = idempotency.hasUncertainFailure;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply for a personal loan</DialogTitle>
          <DialogDescription>
            Choose your disbursement and repayment Current accounts (same currency),
            borrowing amount, and monthly term.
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
            error={mutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-1.5">
            <Label htmlFor="loan-disbursement">Disbursement Current Account</Label>
            <Select
              value={disbursementAccountNumber}
              onValueChange={(val) => {
                setDisbursementAccountNumber(val);
                const acc = activeCurrentAccounts.find((a) => a.accountNumber === val);
                const rep = activeCurrentAccounts.find(
                  (a) => a.accountNumber === repaymentAccountNumber,
                );
                if (!rep || rep.currency !== acc?.currency) {
                  setRepaymentAccountNumber(val);
                }
              }}
              disabled={locked}
            >
              <SelectTrigger id="loan-disbursement">
                <SelectValue placeholder="Select a Current account" />
              </SelectTrigger>
              <SelectContent>
                {activeCurrentAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({acc.currency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.disbursementAccountNumber} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="loan-repayment">Repayment Current Account</Label>
            <Select
              value={repaymentAccountNumber}
              onValueChange={setRepaymentAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="loan-repayment">
                <SelectValue placeholder="Select a Current account" />
              </SelectTrigger>
              <SelectContent>
                {sameCurrencyCurrentAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({acc.currency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.repaymentAccountNumber} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="loan-principal">
                Principal ({selectedDisbursement?.currency ?? 'USD'})
              </Label>
              <Input
                id="loan-principal"
                type="number"
                step="0.01"
                min="1"
                placeholder="e.g. 5000"
                className="tabular-nums"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(fieldErrors.principal)}
                required
              />
              <FieldError message={fieldErrors.principal} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loan-term">Term (months)</Label>
              <Input
                id="loan-term"
                type="number"
                min="1"
                max="120"
                className="tabular-nums"
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(fieldErrors.termMonths)}
                required
              />
              <FieldError message={fieldErrors.termMonths} />
            </div>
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
              disabled={
                mutation.isPending ||
                !disbursementAccountNumber ||
                !repaymentAccountNumber ||
                !principal
              }
            >
              {mutation.isPending ? 'Submitting...' : 'Apply for loan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Manual Loan Repayment Modal ─────────────────────────────────────────── */

export function LoanRepaymentModal({
  loan,
  open,
  onOpenChange,
}: {
  loan: LoanResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();
  const [scope, setScope] = useState<'DUE_AND_OVERDUE' | 'DUE_OVERDUE_AND_CURRENT'>(
    'DUE_AND_OVERDUE',
  );

  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    if (!open) {
      setScope('DUE_AND_OVERDUE');
      resetIdempotency();
    }
  }, [open, resetIdempotency]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!loan?.loanReference) throw new Error('No loan selected');
      return loansApi.repay(loan.loanReference, { scope }, idempotency.getKey());
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Loan repayment processed.');
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const locked = idempotency.hasUncertainFailure;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Make a loan repayment</DialogTitle>
          <DialogDescription>
            Collected from your repayment account{' '}
            <span className="font-medium text-[#F8FAFC] tabular-nums">
              {loan?.repaymentAccountNumber}
            </span>
            . Choose which installments to pay now.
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
            error={mutation.error}
            hasUncertainFailure={locked}
          />

          <div className="space-y-2.5">
            {(['DUE_AND_OVERDUE', 'DUE_OVERDUE_AND_CURRENT'] as const).map(
              (option) => (
                <label
                  key={option}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                    scope === option
                      ? 'border-[#F8FAFC] bg-[#161F31]'
                      : 'border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <input
                    type="radio"
                    name="repayment-scope"
                    value={option}
                    checked={scope === option}
                    onChange={() => setScope(option)}
                    disabled={locked}
                    className="mt-0.5 accent-[#F8FAFC]"
                  />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-[#F8FAFC]">
                      {LOAN_REPAYMENT_SCOPE_LABELS[option]}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      {LOAN_REPAYMENT_SCOPE_DESCRIPTIONS[option]}
                    </p>
                  </div>
                </label>
              ),
            )}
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
              {mutation.isPending ? 'Processing...' : 'Pay now'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Change Repayment Account Modal ──────────────────────────────────────── */

export function ChangeRepaymentAccountModal({
  loan,
  accounts,
  open,
  onOpenChange,
}: {
  loan: LoanResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();

  const eligibleAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.status === 'ACTIVE' &&
          a.accountType === 'CURRENT' &&
          a.currency === loan?.currency,
      ),
    [accounts, loan?.currency],
  );

  const [accountNumber, setAccountNumber] = useState('');

  useEffect(() => {
    if (open && loan?.repaymentAccountNumber) {
      setAccountNumber(loan.repaymentAccountNumber);
    }
  }, [open, loan?.repaymentAccountNumber]);

  const mutation = useMutation({
    mutationFn: () => {
      if (!loan?.loanReference) throw new Error('No loan selected');
      return loansApi.changeRepaymentAccount(loan.loanReference, {
        accountNumber,
      });
    },
    onSuccess: () => {
      toast.success('Repayment account updated.');
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      onOpenChange(false);
    },
  });

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change repayment account</DialogTitle>
          <DialogDescription>
            Select an active {loan?.currency} Current account for future scheduled and
            manual repayments.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <RetryCountdownAlert error={mutation.error} />

          <div className="space-y-1.5">
            <Label htmlFor="change-rep-account">Current Account ({loan?.currency})</Label>
            <Select value={accountNumber} onValueChange={setAccountNumber}>
              <SelectTrigger id="change-rep-account">
                <SelectValue placeholder="Select an account" />
              </SelectTrigger>
              <SelectContent>
                {eligibleAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.accountNumber} />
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
              disabled={mutation.isPending || !accountNumber}
            >
              {mutation.isPending ? 'Saving...' : 'Save account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Loan Early Payoff Modal (High-stakes non-destructive ink button) ────── */

export function LoanPayoffModal({
  loan,
  accounts,
  open,
  onOpenChange,
}: {
  loan: LoanResponse | null;
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const idempotency = useIdempotencyKey();

  const eligibleAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.status === 'ACTIVE' &&
          a.accountType === 'CURRENT' &&
          a.currency === loan?.currency,
      ),
    [accounts, loan?.currency],
  );

  const [payoffAccountNumber, setPayoffAccountNumber] = useState('');
  const [quote, setQuote] = useState<LoanPayoffQuoteResponse | null>(null);
  const [quoteExpired, setQuoteExpired] = useState(false);

  const quoteMutation = useMutation({
    mutationFn: (loanRef: string) => loansApi.createPayoffQuote(loanRef),
    onSuccess: (data) => {
      setQuote(data);
      setQuoteExpired(false);
    },
  });

  useEffect(() => {
    if (!open || !loan?.loanReference) {
      setPayoffAccountNumber('');
      setQuote(null);
      setQuoteExpired(false);
      idempotency.reset();
      return;
    }
    const repaymentIsEligible =
      Boolean(loan.repaymentAccountNumber) &&
      eligibleAccounts.some(
        (a) => a.accountNumber === loan.repaymentAccountNumber,
      );
    if (repaymentIsEligible && loan.repaymentAccountNumber) {
      setPayoffAccountNumber(loan.repaymentAccountNumber);
    } else if (eligibleAccounts.length === 1) {
      setPayoffAccountNumber(eligibleAccounts[0]?.accountNumber ?? '');
    } else {
      setPayoffAccountNumber('');
    }
    quoteMutation.mutate(loan.loanReference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loan?.loanReference]);

  const payoffMutation = useMutation({
    mutationFn: () => {
      if (!loan?.loanReference || !quote?.quoteId) {
        throw new Error('Missing payoff quote');
      }
      return loansApi.payoff(
        loan.loanReference,
        {
          quoteId: quote.quoteId,
          payoffAccountNumber: payoffAccountNumber || undefined,
        },
        idempotency.getKey(),
      );
    },
    onSuccess: () => {
      idempotency.handleSuccess();
      toast.success('Loan paid off in full.');
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onOpenChange(false);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const fieldErrors = isApiError(payoffMutation.error)
    ? payoffMutation.error.errors
    : {};
  const locked = idempotency.hasUncertainFailure;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pay off loan in full</DialogTitle>
          <DialogDescription>
            Review today&apos;s payoff breakdown and confirm the Current account to
            settle this loan in full.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            payoffMutation.mutate();
          }}
          className="space-y-4"
        >
          <RetryCountdownAlert
            error={payoffMutation.error || quoteMutation.error}
            hasUncertainFailure={locked}
          />

          {quoteMutation.isPending ? (
            <Skeleton className="h-36 w-full rounded-lg" />
          ) : quote ? (
            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold uppercase tracking-wider text-[#94A3B8]">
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

              <div className="space-y-1.5 tabular-nums">
                {(quote.overdueAmount ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Overdue installments</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(quote.overdueAmount, quote.currency)}
                    </span>
                  </div>
                )}
                {(quote.lateFees ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Late fees</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(quote.lateFees, quote.currency)}
                    </span>
                  </div>
                )}
                {(quote.penaltyInterest ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Penalty interest</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(quote.penaltyInterest, quote.currency)}
                    </span>
                  </div>
                )}
                {(quote.currentInstallmentAmount ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Current period installment</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(quote.currentInstallmentAmount, quote.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Remaining principal</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {formatCurrency(
                      quote.remainingPrincipalAfterInstallments,
                      quote.currency,
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/[0.08] pt-2 text-sm font-semibold text-[#F8FAFC]">
                  <span>Total payoff amount</span>
                  <span>{formatCurrency(quote.payoffAmount, quote.currency)}</span>
                </div>
              </div>

              {quoteExpired && loan?.loanReference && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => quoteMutation.mutate(loan.loanReference!)}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh payoff quote
                </Button>
              )}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="loan-payoff-account">Pay from Current Account</Label>
            <Select
              value={payoffAccountNumber}
              onValueChange={setPayoffAccountNumber}
              disabled={locked}
            >
              <SelectTrigger id="loan-payoff-account">
                <SelectValue placeholder="Select an account" />
              </SelectTrigger>
              <SelectContent>
                {eligibleAccounts.map((acc) => (
                  <SelectItem key={acc.accountNumber} value={acc.accountNumber!}>
                    {acc.name ? `${acc.name} · ` : ''}
                    {acc.accountNumber} ({formatCurrency(acc.availableBalance, acc.currency)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.payoffAccountNumber} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={payoffMutation.isPending}
            >
              Cancel
            </Button>
            {/* High-stakes non-destructive ink button (#0F172A), never rose */}
            <Button
              type="submit"
              variant="default"
              disabled={
                payoffMutation.isPending ||
                !quote ||
                (!locked && quoteExpired) ||
                !payoffAccountNumber
              }
            >
              {payoffMutation.isPending
                ? 'Paying off...'
                : locked
                  ? 'Retry payoff'
                  : 'Confirm full payoff'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
