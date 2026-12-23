import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Landmark,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  applicationsApi,
  type ApplicationResponse,
} from '@/api/applications';
import { isApiError } from '@/api/client';
import {
  formatCurrency,
  formatPercent,
  formatTimestamp,
} from '@/lib/format';
import {
  APPLICATION_KIND_LABELS,
  APPLICATION_STATUS_LABELS,
  getApplicationKindLabel,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const PAGE_SIZE = 10;

function getKindIcon(kind?: string) {
  if (kind === 'LOAN') return <Landmark className="h-4 w-4" aria-hidden="true" />;
  if (kind === 'CREDIT_CARD') {
    return <CreditCard className="h-4 w-4" aria-hidden="true" />;
  }
  return <TrendingUp className="h-4 w-4" aria-hidden="true" />;
}

export function ApplicationsPage() {
  const queryClient = useQueryClient();
  const [kindFilter, setKindFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<ApplicationResponse | null>(
    null,
  );

  const applicationsQuery = useQuery({
    queryKey: ['applications', kindFilter, statusFilter, page],
    queryFn: () =>
      applicationsApi.list({
        kind: kindFilter === 'ALL' ? undefined : kindFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page,
        size: PAGE_SIZE,
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: (applicationReference: string) =>
      applicationsApi.cancel(applicationReference),
    onSuccess: () => {
      toast.success('Application cancelled.');
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      setCancelTarget(null);
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const items = applicationsQuery.data?.content ?? [];
  const pageInfo = applicationsQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Applications
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Track pending and decided applications for personal loans, credit
            cards, and credit limit increases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button asChild variant="outline" size="sm">
            <Link to="/cards">Credit cards</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/loans">Loans</Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={kindFilter}
          onValueChange={(v) => {
            setKindFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[200px]"
            aria-label="Filter by application kind"
          >
            <SelectValue placeholder="All kinds" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All kinds</SelectItem>
            {Object.entries(APPLICATION_KIND_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[180px]"
            aria-label="Filter by application status"
          >
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {Object.entries(APPLICATION_STATUS_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      {applicationsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : applicationsQuery.isError ? (
        <RetryCountdownAlert
          error={applicationsQuery.error}
          onRetry={() => void applicationsQuery.refetch()}
          isRetrying={applicationsQuery.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No applications found"
          description={
            kindFilter !== 'ALL' || statusFilter !== 'ALL'
              ? 'No applications match your selected filters.'
              : 'When you apply for a personal loan, credit card, or credit limit increase, your request will appear here.'
          }
          action={
            kindFilter !== 'ALL' || statusFilter !== 'ALL' ? (
              <Button
                variant="outline"
                onClick={() => {
                  setKindFilter('ALL');
                  setStatusFilter('ALL');
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((app) => {
            const isPending = app.status === 'PENDING';
            const isApproved = app.status === 'APPROVED';
            const isDeclined = app.status === 'DECLINED';

            return (
              <Card key={app.applicationReference}>
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#161F31] text-[#CBD5E1]">
                        {getKindIcon(app.kind)}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-semibold text-[#F8FAFC]">
                            {getApplicationKindLabel(app.kind)}
                          </h2>
                          <StatusBadge status={app.status} showSteady />
                        </div>
                        <p className="text-xs text-[#94A3B8] tabular-nums">
                          Ref {app.applicationReference?.slice(0, 12)} · Submitted{' '}
                          {formatTimestamp(app.submittedAt)}
                          {isPending && app.expiresAt && (
                            <> · Expires {formatTimestamp(app.expiresAt)}</>
                          )}
                          {!isPending && app.decidedAt && (
                            <> · Decided {formatTimestamp(app.decidedAt)}</>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isPending && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-[#FB7185] border-[#FB7185]/25 hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                          onClick={() => setCancelTarget(app)}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      )}

                      {isApproved && app.loan?.loanReference && (
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/loans/${encodeURIComponent(app.loan.loanReference)}`}>
                            View loan
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}

                      {isApproved && app.creditCard?.cardReference && (
                        <Button asChild size="sm" variant="outline">
                          <Link to="/cards/all?tab=credit">
                            View credit card
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}

                      {app.creditLimitIncrease?.creditAccountNumber && (
                        <Button asChild size="sm" variant="outline">
                          <Link
                            to={`/credit-accounts/${encodeURIComponent(app.creditLimitIncrease.creditAccountNumber)}`}
                            state={{ from: '/applications' }}
                          >
                            View credit account
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Kind-specific terms breakdown */}
                  {app.loan && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs tabular-nums sm:grid-cols-4">
                      <div>
                        <p className="text-[#94A3B8]">Requested principal</p>
                        <p className="mt-0.5 font-semibold text-[#F8FAFC]">
                          {formatCurrency(app.loan.principal, app.loan.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#94A3B8]">Term</p>
                        <p className="mt-0.5 font-medium text-[#F8FAFC]">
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
                    </div>
                  )}

                  {app.creditCard && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs tabular-nums sm:grid-cols-3">
                      <div>
                        <p className="text-[#94A3B8]">Currency</p>
                        <p className="mt-0.5 font-semibold text-[#F8FAFC]">
                          {app.creditCard.currency}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#94A3B8]">Annual interest rate (APR)</p>
                        <p className="mt-0.5 font-medium text-[#F8FAFC]">
                          {formatPercent(
                            (app.creditCard.annualInterestRate ?? 0) * 100,
                          )}
                        </p>
                      </div>
                      {app.creditCard.cardReference && (
                        <div>
                          <p className="text-[#94A3B8]">Issued card reference</p>
                          <p className="mt-0.5 font-medium text-[#10B981]">
                            {app.creditCard.cardReference.slice(0, 12)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {app.creditLimitIncrease && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs tabular-nums sm:grid-cols-3">
                      <div>
                        <p className="text-[#94A3B8]">Credit account</p>
                        <p className="mt-0.5 font-medium text-[#F8FAFC]">
                          {app.creditLimitIncrease.creditAccountNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#94A3B8]">Requested limit</p>
                        <p className="mt-0.5 font-semibold text-[#F8FAFC]">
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
                            <p className="mt-0.5 font-semibold text-[#10B981]">
                              {formatCurrency(
                                app.creditLimitIncrease.approvedCreditLimit,
                                app.creditLimitIncrease.currency,
                              )}
                            </p>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Decline reason */}
                  {isDeclined && app.declineReason && (
                    <div className="rounded-lg border border-[#FB7185]/25 bg-[rgba(251,113,133,0.10)] px-3.5 py-2.5 text-xs text-[#FB7185]">
                      <span className="font-semibold">Decline reason: </span>
                      <span className="text-[#F8FAFC]">{app.declineReason}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111827] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Showing {items.length} of {totalElements} applications · Page{' '}
                {page + 1} of {Math.max(1, totalPages)}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cancel confirmation */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancel this application?"
        description={`This will withdraw your pending ${getApplicationKindLabel(cancelTarget?.kind).toLowerCase()} application. You can submit a new application later if needed.`}
        confirmLabel="Cancel application"
        intent="destructive"
        isPending={cancelMutation.isPending}
        onConfirm={() => {
          if (cancelTarget?.applicationReference) {
            cancelMutation.mutate(cancelTarget.applicationReference);
          }
        }}
      />
    </div>
  );
}
