import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/api/admin';
import { isApiError } from '@/api/client';
import {
  formatCurrency,
  formatPercent,
  formatTimestamp,
} from '@/lib/format';
import { getApplicationKindLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import {
  CashFlowPanel,
  CreditHistoryPanel,
} from '@/components/admin/UnderwritingPanels';

export function AdminApplicationDetailPage() {
  const { applicationReference } = useParams<{
    applicationReference: string;
  }>();
  const queryClient = useQueryClient();

  const [creditLimitInput, setCreditLimitInput] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [autoDeclinedNotice, setAutoDeclinedNotice] = useState<string | null>(
    null,
  );
  const prefilledAppRef = useRef<string | null>(null);

  const appQuery = useQuery({
    queryKey: ['admin', 'applications', applicationReference],
    queryFn: () => adminApi.getApplication(applicationReference!),
    enabled: Boolean(applicationReference),
  });

  const app = appQuery.data;

  // Pre-fill suggested or requested credit limit once per application
  useEffect(() => {
    if (!app?.applicationReference) return;
    if (prefilledAppRef.current === app.applicationReference) return;
    prefilledAppRef.current = app.applicationReference;

    if (
      app.kind === 'CREDIT_CARD' &&
      app.suggestedCreditLimit !== undefined
    ) {
      setCreditLimitInput(String(app.suggestedCreditLimit));
    } else if (
      app.kind === 'CREDIT_LIMIT_INCREASE' &&
      app.creditLimitIncrease?.requestedCreditLimit !== undefined
    ) {
      setCreditLimitInput(String(app.creditLimitIncrease.requestedCreditLimit));
    } else {
      setCreditLimitInput('');
    }
  }, [app]);

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!applicationReference || !app) {
        throw new Error('Missing application');
      }
      if (app.kind === 'LOAN') {
        return adminApi.approveApplication(applicationReference, {});
      }
      return adminApi.approveApplication(applicationReference, {
        creditLimit: Number(creditLimitInput),
      });
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
      if (updated.declinedAutomatically) {
        const msg =
          updated.declineReason ||
          'This application was declined automatically because a required account was frozen or closed since submission.';
        setAutoDeclinedNotice(msg);
        toast.warning('Application was declined automatically.');
      } else {
        setAutoDeclinedNotice(null);
        toast.success('Application approved.');
      }
    },
    onError: (err) => {
      if (isApiError(err) && err.status === 409) {
        toast.error(err.detail);
        queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
      }
    },
  });

  const declineMutation = useMutation({
    mutationFn: () => {
      if (!applicationReference) throw new Error('Missing application');
      return adminApi.declineApplication(applicationReference, {
        reason: declineReason.trim(),
      });
    },
    onSuccess: () => {
      toast.success('Application declined.');
      setDeclineReason('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
    },
    onError: (err) => {
      if (isApiError(err) && err.status === 409) {
        toast.error(err.detail);
        queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] });
      }
    },
  });

  const isPending = app?.status === 'PENDING';
  const approveFieldErrors = isApiError(approveMutation.error)
    ? approveMutation.error.errors
    : {};
  const declineFieldErrors = isApiError(declineMutation.error)
    ? declineMutation.error.errors
    : {};

  const needsCreditLimit =
    app?.kind === 'CREDIT_CARD' || app?.kind === 'CREDIT_LIMIT_INCREASE';
  const parsedCreditLimit = Number(creditLimitInput);
  const creditLimitInvalid =
    needsCreditLimit &&
    (!creditLimitInput.trim() ||
      !Number.isFinite(parsedCreditLimit) ||
      parsedCreditLimit <= 0);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/applications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to applications queue
        </Link>
      </div>

      {appQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      ) : appQuery.isError ? (
        <RetryCountdownAlert
          error={appQuery.error}
          onRetry={() => void appQuery.refetch()}
          isRetrying={appQuery.isFetching}
        />
      ) : app ? (
        <>
          {/* Application header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                  {getApplicationKindLabel(app.kind)} application
                </h1>
                <StatusBadge status={app.status} showSteady />
              </div>
              <p className="text-xs text-[#94A3B8] tabular-nums">
                Ref <span className="font-mono">{app.applicationReference}</span>{' '}
                · Submitted {formatTimestamp(app.submittedAt)}
                {app.expiresAt && ` · Expires ${formatTimestamp(app.expiresAt)}`}
              </p>
            </div>

            {app.customerReference && (
              <Button asChild variant="outline" size="sm">
                <Link
                  to={`/admin/customers/${encodeURIComponent(app.customerReference)}`}
                >
                  Inspect customer
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>

          {/* Automatic decline alert (200 OK with declinedAutomatically: true) */}
          {(autoDeclinedNotice || app.declinedAutomatically) && (
            <div className="flex items-start gap-3 rounded-xl border border-[#FBBF24]/30 bg-[rgba(251,191,36,0.10)] p-4 text-sm text-[#FBBF24]">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">Declined automatically</p>
                <p className="text-xs text-[#F8FAFC]/90">
                  {autoDeclinedNotice ||
                    app.declineReason ||
                    'The linked account was frozen or closed after the customer submitted this application.'}
                </p>
              </div>
            </div>
          )}

          {/* Terms summary card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Application terms</CardTitle>
              <CardDescription className="text-xs tabular-nums">
                Applicant customer reference:{' '}
                <span className="font-mono text-[#F8FAFC]">
                  {app.customerReference}
                </span>
                {app.decidedAt && (
                  <>
                    {' '}
                    · Decided {formatTimestamp(app.decidedAt)}
                    {app.decidedBy ? ` by ${app.decidedBy}` : ''}
                  </>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {app.loan && (
                <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums sm:grid-cols-3 lg:grid-cols-5">
                  <div>
                    <p className="text-[#94A3B8]">Requested principal</p>
                    <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                      {formatCurrency(app.loan.principal, app.loan.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Term</p>
                    <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                      {app.loan.termMonths} months
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Fixed APR</p>
                    <p className="mt-0.5 font-medium text-[#F8FAFC]">
                      {formatPercent((app.loan.annualInterestRate ?? 0) * 100)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Disbursement account</p>
                    <p className="mt-0.5 font-medium text-[#F8FAFC]">
                      {app.loan.disbursementAccountNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Repayment account</p>
                    <p className="mt-0.5 font-medium text-[#F8FAFC]">
                      {app.loan.repaymentAccountNumber}
                    </p>
                  </div>
                </div>
              )}

              {app.creditCard && (
                <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <p className="text-[#94A3B8]">Billing currency</p>
                    <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                      {app.creditCard.currency}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">APR</p>
                    <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                      {formatPercent(
                        (app.creditCard.annualInterestRate ?? 0) * 100,
                      )}
                    </p>
                  </div>
                  {app.suggestedCreditLimit !== undefined && (
                    <div>
                      <p className="text-[#94A3B8]">Suggested standard limit</p>
                      <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                        {formatCurrency(
                          app.suggestedCreditLimit,
                          app.creditCard.currency,
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {app.creditLimitIncrease && (
                <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <p className="text-[#94A3B8]">Credit account</p>
                    <p className="mt-0.5 font-medium text-[#F8FAFC]">
                      {app.creditLimitIncrease.creditAccountNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Requested limit</p>
                    <p className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
                      {formatCurrency(
                        app.creditLimitIncrease.requestedCreditLimit,
                        app.creditLimitIncrease.currency,
                      )}
                    </p>
                  </div>
                  {app.creditLimitIncrease.approvedCreditLimit !== undefined &&
                    app.creditLimitIncrease.approvedCreditLimit !== null && (
                      <div>
                        <p className="text-[#94A3B8]">Approved limit</p>
                        <p className="mt-0.5 text-base font-semibold text-[#10B981]">
                          {formatCurrency(
                            app.creditLimitIncrease.approvedCreditLimit,
                            app.creditLimitIncrease.currency,
                          )}
                        </p>
                      </div>
                    )}
                </div>
              )}

              {app.status === 'DECLINED' &&
                app.declineReason &&
                !app.declinedAutomatically && (
                  <div className="rounded-lg border border-[#FB7185]/25 bg-[rgba(251,113,133,0.10)] px-3.5 py-2.5 text-xs text-[#FB7185]">
                    <span className="font-semibold">Decline reason: </span>
                    <span className="text-[#F8FAFC]">{app.declineReason}</span>
                  </div>
                )}
            </CardContent>
          </Card>

          {/* Decision panel (only when PENDING) */}
          {isPending && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Approve card */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CheckCircle2
                      className="h-4 w-4 text-[#10B981]"
                      aria-hidden="true"
                    />
                    Approve application
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {app.kind === 'LOAN'
                      ? 'Approving disburses the requested principal immediately into the disbursement Current account.'
                      : app.kind === 'CREDIT_CARD'
                        ? 'Set the approved credit limit to open the credit account and issue the virtual card.'
                        : 'Set an approved credit limit between the account’s current limit and the customer’s requested limit.'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      approveMutation.mutate();
                    }}
                    className="space-y-4"
                  >
                    <RetryCountdownAlert error={approveMutation.error} />

                    {needsCreditLimit && (
                      <div className="space-y-1.5">
                        <Label htmlFor="admin-approve-limit">
                          Approved credit limit (
                          {app.creditCard?.currency ||
                            app.creditLimitIncrease?.currency}
                          )
                        </Label>
                        <Input
                          id="admin-approve-limit"
                          type="number"
                          step="0.01"
                          min="1"
                          className="tabular-nums"
                          value={creditLimitInput}
                          onChange={(e) => setCreditLimitInput(e.target.value)}
                          aria-invalid={Boolean(approveFieldErrors.creditLimit)}
                          required
                        />
                        {app.kind === 'CREDIT_CARD' &&
                          app.suggestedCreditLimit !== undefined && (
                            <p className="text-xs text-[#94A3B8] tabular-nums">
                              Standard currency default:{' '}
                              {formatCurrency(
                                app.suggestedCreditLimit,
                                app.creditCard?.currency,
                              )}
                            </p>
                          )}
                        {app.kind === 'CREDIT_LIMIT_INCREASE' &&
                          app.creditLimitIncrease?.requestedCreditLimit !==
                            undefined && (
                            <p className="text-xs text-[#94A3B8] tabular-nums">
                              Customer requested up to{' '}
                              {formatCurrency(
                                app.creditLimitIncrease.requestedCreditLimit,
                                app.creditLimitIncrease.currency,
                              )}
                            </p>
                          )}
                        <FieldError message={approveFieldErrors.creditLimit} />
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={
                        approveMutation.isPending ||
                        declineMutation.isPending ||
                        creditLimitInvalid
                      }
                    >
                      {approveMutation.isPending
                        ? 'Approving...'
                        : 'Approve application'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Decline card */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <XCircle
                      className="h-4 w-4 text-[#FB7185]"
                      aria-hidden="true"
                    />
                    Decline application
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Provide a clear reason (1–500 characters). This reason is
                    shown directly to the customer.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      declineMutation.mutate();
                    }}
                    className="space-y-4"
                  >
                    <RetryCountdownAlert error={declineMutation.error} />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="admin-decline-reason">
                          Decline reason
                        </Label>
                        <span className="text-xs text-[#94A3B8] tabular-nums">
                          {declineReason.trim().length}/500
                        </span>
                      </div>
                      <textarea
                        id="admin-decline-reason"
                        rows={3}
                        maxLength={500}
                        placeholder="e.g. Recent missed credit card statements and high current utilization."
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        className="flex w-full rounded-lg border border-white/10 bg-[#090D16] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
                        aria-invalid={Boolean(declineFieldErrors.reason)}
                        required
                      />
                      <FieldError message={declineFieldErrors.reason} />
                    </div>

                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={
                        declineMutation.isPending ||
                        approveMutation.isPending ||
                        declineReason.trim().length === 0 ||
                        declineReason.trim().length > 500
                      }
                    >
                      {declineMutation.isPending
                        ? 'Declining...'
                        : 'Decline application'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Side-by-side Underwriting Evidence: Credit History + 12-Month Cash Flow */}
          {app.customerReference && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <CreditHistoryPanel customerReference={app.customerReference} />
              <CashFlowPanel customerReference={app.customerReference} />
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center gap-2 text-sm text-[#94A3B8]">
          <ClipboardList className="h-4 w-4" />
          Application not found.
        </div>
      )}
    </div>
  );
}
