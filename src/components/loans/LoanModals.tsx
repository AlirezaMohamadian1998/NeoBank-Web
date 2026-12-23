import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { AccountResponse } from '@/api/accounts';
import {
  loansApi,
  type ApplicationResponse,
  type LoanPayoffQuoteResponse,
  type LoanResponse,
} from '@/api/loans';
import { isApiError } from '@/api/client';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import {
  LOAN_REPAYMENT_SCOPE_DESCRIPTIONS,
  LOAN_REPAYMENT_SCOPE_LABELS,
} from '@/lib/enums';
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
import { StatusBadge } from '@/components/StatusBadge';

/* ─── Apply for Loan Modal ────────────────────────────────────────────────── */

export function ApplyLoanModal({
  accounts,
  open,
  onOpenChange,
  onSubmitted,
}: {
  accounts: AccountResponse[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmitted?: (application: ApplicationResponse) => void;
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
  const [submittedApp, setSubmittedApp] = useState<ApplicationResponse | null>(
    null,
  );

  const termsQuery = useQuery({
    queryKey: ['loans', 'terms'],
    queryFn: loansApi.getTerms,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const loanTerms = termsQuery.data;
  const minTermMonths = loanTerms?.minTermMonths ?? 1;
  const maxTermMonths = loanTerms?.maxTermMonths ?? 120;

  const selectedDisbursement = activeCurrentAccounts.find(
    (a) => a.accountNumber === disbursementAccountNumber,
  );
  const selectedCurrency = selectedDisbursement?.currency;

  const currencyTerms = useMemo(
    () =>
      selectedCurrency
        ? loanTerms?.currencies?.find((c) => c.currency === selectedCurrency)
        : undefined,
    [loanTerms?.currencies, selectedCurrency],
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
        setDisbursementAccountNumber('');
        setRepaymentAccountNumber('');
        setPrincipal('');
        setTermMonths('12');
        setSubmittedApp(null);
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      if (activeCurrentAccounts.length === 1 && activeCurrentAccounts[0]?.accountNumber) {
        const onlyAcc = activeCurrentAccounts[0].accountNumber;
        setDisbursementAccountNumber(onlyAcc);
        setRepaymentAccountNumber(onlyAcc);
      } else {
        setDisbursementAccountNumber('');
        setRepaymentAccountNumber('');
      }
    }
  }, [open, activeCurrentAccounts, resetIdempotency]);

  // Debounced live loan preview
  const parsedPrincipal = Number(principal);
  const parsedTerm = Number.parseInt(termMonths, 10);
  const isPrincipalValid =
    principal.trim() !== '' &&
    Number.isFinite(parsedPrincipal) &&
    parsedPrincipal > 0 &&
    (currencyTerms?.minPrincipal === undefined ||
      parsedPrincipal >= currencyTerms.minPrincipal) &&
    (currencyTerms?.maxPrincipal === undefined ||
      parsedPrincipal <= currencyTerms.maxPrincipal);
  const isTermValid =
    termMonths.trim() !== '' &&
    Number.isInteger(parsedTerm) &&
    String(parsedTerm) === termMonths.trim() &&
    parsedTerm >= minTermMonths &&
    parsedTerm <= maxTermMonths;

  const previewCandidate =
    open && selectedCurrency && isPrincipalValid && isTermValid
      ? {
          currency: selectedCurrency,
          principal: parsedPrincipal,
          termMonths: parsedTerm,
        }
      : null;

  const [debouncedPreview, setDebouncedPreview] = useState<{
    currency: string;
    principal: number;
    termMonths: number;
  } | null>(null);

  useEffect(() => {
    if (!previewCandidate) {
      setDebouncedPreview(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedPreview(previewCandidate);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    previewCandidate?.currency,
    previewCandidate?.principal,
    previewCandidate?.termMonths,
  ]);

  const previewQuery = useQuery({
    queryKey: [
      'loans',
      'preview',
      debouncedPreview?.currency,
      debouncedPreview?.principal,
      debouncedPreview?.termMonths,
    ],
    queryFn: ({ signal }) => loansApi.preview(debouncedPreview!, signal),
    enabled: Boolean(debouncedPreview),
    retry: false,
  });

  const rateBandLabels = useMemo(() => {
    const bands = currencyTerms?.rateBands ?? [];
    return bands.map((band, idx) => {
      const prevMax = idx === 0 ? minTermMonths : (bands[idx - 1]?.maxTermMonths ?? 0) + 1;
      const maxM = band.maxTermMonths ?? maxTermMonths;
      const range = prevMax === maxM ? `${maxM}m` : `${prevMax}–${maxM}m`;
      return `${range}: ${formatPercent((band.annualInterestRate ?? 0) * 100)}`;
    });
  }, [currencyTerms?.rateBands, minTermMonths, maxTermMonths]);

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
    onSuccess: (application) => {
      idempotency.handleSuccess();
      toast.success('Loan application submitted for Admin review.');
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      setSubmittedApp(application);
      onSubmitted?.(application);
    },
    onError: (err) => idempotency.handleError(err),
  });

  const { reset: resetApplyMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetApplyMutation();
    }
  }, [open, resetApplyMutation]);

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
        {submittedApp ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(16,185,129,0.14)] text-[#10B981]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle>Loan application submitted</DialogTitle>
              <DialogDescription>
                Your loan application is pending Admin underwriting review. Once
                approved, funds will be disbursed automatically into your chosen
                Current account.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#94A3B8]">Status</span>
                <StatusBadge status={submittedApp.status ?? 'PENDING'} />
              </div>
              {submittedApp.applicationReference && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Reference</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {submittedApp.applicationReference}
                  </span>
                </div>
              )}
              {submittedApp.loan?.principal !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Requested amount</span>
                  <span className="font-semibold text-[#F8FAFC]">
                    {formatCurrency(
                      submittedApp.loan.principal,
                      submittedApp.loan.currency,
                    )}
                  </span>
                </div>
              )}
              {submittedApp.loan?.termMonths !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Term</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {submittedApp.loan.termMonths} months
                  </span>
                </div>
              )}
              {submittedApp.expiresAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#94A3B8]">Expires</span>
                  <span className="font-medium text-[#F8FAFC]">
                    {formatDateOnly(submittedApp.expiresAt.slice(0, 10))}
                  </span>
                </div>
              )}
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
              <DialogTitle>Apply for a personal loan</DialogTitle>
              <DialogDescription>
                Choose your disbursement and repayment Current accounts (same
                currency), borrowing amount, and monthly term. Applications are
                reviewed by an administrator before disbursement.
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
                const sameCurrency = activeCurrentAccounts.filter(
                  (a) => a.currency === acc?.currency,
                );
                const rep = activeCurrentAccounts.find(
                  (a) => a.accountNumber === repaymentAccountNumber,
                );
                if (!rep || rep.currency !== acc?.currency) {
                  setRepaymentAccountNumber(
                    sameCurrency.length === 1 ? val : '',
                  );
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
              disabled={locked || !disbursementAccountNumber}
            >
              <SelectTrigger id="loan-repayment">
                <SelectValue
                  placeholder={
                    disbursementAccountNumber
                      ? 'Select a Current account'
                      : 'Choose disbursement account first'
                  }
                />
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
                Principal{selectedCurrency ? ` (${selectedCurrency})` : ''}
              </Label>
              <Input
                id="loan-principal"
                type="number"
                step="0.01"
                min={currencyTerms?.minPrincipal ?? 1}
                max={currencyTerms?.maxPrincipal}
                placeholder={
                  currencyTerms?.minPrincipal !== undefined
                    ? `e.g. ${currencyTerms.minPrincipal}`
                    : 'e.g. 5000'
                }
                className="tabular-nums"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(fieldErrors.principal)}
                required
              />
              {currencyTerms?.minPrincipal !== undefined &&
                currencyTerms?.maxPrincipal !== undefined && (
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    Range:{' '}
                    {formatCurrency(currencyTerms.minPrincipal, selectedCurrency)} –{' '}
                    {formatCurrency(currencyTerms.maxPrincipal, selectedCurrency)}
                  </p>
                )}
              <FieldError message={fieldErrors.principal} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loan-term">Term (months)</Label>
              <Input
                id="loan-term"
                type="number"
                min={minTermMonths}
                max={maxTermMonths}
                className="tabular-nums"
                value={termMonths}
                onChange={(e) => setTermMonths(e.target.value)}
                disabled={locked}
                aria-invalid={Boolean(fieldErrors.termMonths)}
                required
              />
              {loanTerms?.minTermMonths !== undefined &&
                loanTerms?.maxTermMonths !== undefined && (
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {loanTerms.minTermMonths}–{loanTerms.maxTermMonths} months
                  </p>
                )}
              <FieldError message={fieldErrors.termMonths} />
            </div>
          </div>

          {/* Rate bands summary for selected currency */}
          {rateBandLabels.length > 0 && (
            <div className="rounded-lg border border-white/[0.08] bg-[#0B1220] px-3.5 py-2.5 text-xs text-[#94A3B8] tabular-nums">
              <span className="font-medium text-[#CBD5E1]">
                {selectedCurrency} APR bands:
              </span>{' '}
              {rateBandLabels.join(' · ')}
            </div>
          )}

          {/* Live loan cost preview */}
          {previewCandidate && (
            previewQuery.isLoading || !debouncedPreview ? (
              <Skeleton className="h-32 w-full rounded-lg" />
            ) : previewQuery.isError ? (
              <RetryCountdownAlert error={previewQuery.error} />
            ) : previewQuery.data ? (
              <div className="rounded-lg border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs">
                <p className="font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Estimated repayment summary
                </p>
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">Fixed APR</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatPercent(
                        (previewQuery.data.annualInterestRate ?? 0) * 100,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">
                      Regular monthly installment
                    </span>
                    <span className="font-semibold text-[#F8FAFC]">
                      {formatCurrency(
                        previewQuery.data.installmentAmount,
                        previewQuery.data.currency,
                      )}
                    </span>
                  </div>
                  {previewQuery.data.lastInstallmentAmount !== undefined &&
                    previewQuery.data.lastInstallmentAmount !==
                      previewQuery.data.installmentAmount && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[#94A3B8]">Last installment</span>
                        <span className="font-medium text-[#F8FAFC]">
                          {formatCurrency(
                            previewQuery.data.lastInstallmentAmount,
                            previewQuery.data.currency,
                          )}
                        </span>
                      </div>
                    )}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#94A3B8]">Total interest</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {formatCurrency(
                        previewQuery.data.totalInterest,
                        previewQuery.data.currency,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-2 text-sm font-semibold text-[#F8FAFC]">
                    <span>Total repaid</span>
                    <span>
                      {formatCurrency(
                        previewQuery.data.totalRepayment,
                        previewQuery.data.currency,
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ) : null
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
                !disbursementAccountNumber ||
                !repaymentAccountNumber ||
                !principal
              }
            >
              {mutation.isPending
                ? 'Submitting...'
                : locked
                  ? 'Retry application'
                  : 'Submit application'}
            </Button>
          </DialogFooter>
        </form>
          </>
        )}
      </DialogContent>
    </IdempotentDialog>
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
  const dueAndOverdueAmount = loan?.dueAndOverdueAmount ?? 0;
  const dueOverdueAndCurrentAmount = loan?.dueOverdueAndCurrentAmount ?? 0;

  const [scope, setScope] = useState<'DUE_AND_OVERDUE' | 'DUE_OVERDUE_AND_CURRENT'>(
    'DUE_AND_OVERDUE',
  );

  const wasOpenRef = useRef(false);
  const { reset: resetIdempotency } = idempotency;

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;

    if (!open) {
      if (wasOpen) {
        setScope('DUE_AND_OVERDUE');
        resetIdempotency();
      }
      return;
    }

    if (!wasOpen) {
      if (dueAndOverdueAmount > 0) {
        setScope('DUE_AND_OVERDUE');
      } else if (dueOverdueAndCurrentAmount > 0) {
        setScope('DUE_OVERDUE_AND_CURRENT');
      } else {
        setScope('DUE_AND_OVERDUE');
      }
    }
  }, [open, dueAndOverdueAmount, dueOverdueAndCurrentAmount, resetIdempotency]);

  const scopeAmounts: Record<'DUE_AND_OVERDUE' | 'DUE_OVERDUE_AND_CURRENT', number> = {
    DUE_AND_OVERDUE: dueAndOverdueAmount,
    DUE_OVERDUE_AND_CURRENT: dueOverdueAndCurrentAmount,
  };
  const selectedScopeAmount = scopeAmounts[scope];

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

  const { reset: resetRepayMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetRepayMutation();
    }
  }, [open, resetRepayMutation]);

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
              (option) => {
                const optionAmount = scopeAmounts[option];
                const isZero = optionAmount <= 0;
                const isDisabled = locked || isZero;
                return (
                  <label
                    key={option}
                    className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                      isDisabled
                        ? 'cursor-not-allowed border-white/[0.06] opacity-55'
                        : scope === option
                          ? 'cursor-pointer border-[#F8FAFC] bg-[#161F31]'
                          : 'cursor-pointer border-white/[0.08] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="repayment-scope"
                        value={option}
                        checked={scope === option}
                        onChange={() => setScope(option)}
                        disabled={isDisabled}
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
                    </div>
                    <span
                      className={`shrink-0 text-right text-sm tabular-nums ${
                        isZero
                          ? 'text-xs font-medium text-[#94A3B8]'
                          : 'font-semibold text-[#F8FAFC]'
                      }`}
                    >
                      {isZero
                        ? 'Nothing due'
                        : formatCurrency(optionAmount, loan?.currency)}
                    </span>
                  </label>
                );
              },
            )}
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
              disabled={
                mutation.isPending || (!locked && selectedScopeAmount <= 0)
              }
            >
              {mutation.isPending
                ? 'Processing...'
                : locked
                  ? 'Retry repayment'
                  : selectedScopeAmount > 0
                    ? `Pay ${formatCurrency(selectedScopeAmount, loan?.currency)}`
                    : 'Pay now'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </IdempotentDialog>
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

  const { reset: resetChangeAccountMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetChangeAccountMutation();
    }
  }, [open, resetChangeAccountMutation]);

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

  const { reset: resetPayoffMutation } = payoffMutation;
  const { reset: resetQuoteMutation } = quoteMutation;
  useEffect(() => {
    if (!open) {
      resetPayoffMutation();
      resetQuoteMutation();
    }
  }, [open, resetPayoffMutation, resetQuoteMutation]);

  const fieldErrors = isApiError(payoffMutation.error)
    ? payoffMutation.error.errors
    : {};
  const locked = idempotency.hasUncertainFailure;

  return (
    <IdempotentDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={payoffMutation.isPending}
      locked={locked}
    >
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
                  loan?.loanReference && quoteMutation.mutate(loan.loanReference)
                }
                disabled={quoteMutation.isPending || locked || !loan?.loanReference}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry quote
              </Button>
            </div>
          )}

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
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={payoffMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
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
    </IdempotentDialog>
  );
}
