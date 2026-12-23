import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Search,
} from 'lucide-react';
import { adminApi, type AdminApplicationResponse } from '@/api/admin';
import { formatCurrency, formatTimestamp } from '@/lib/format';
import {
  APPLICATION_KIND_LABELS,
  APPLICATION_STATUS_LABELS,
  getApplicationKindLabel,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const PAGE_SIZE = 15;

function summarizeRequest(app: AdminApplicationResponse): string {
  if (app.loan) {
    return `${formatCurrency(app.loan.principal, app.loan.currency)} · ${app.loan.termMonths}m`;
  }
  if (app.creditCard) {
    return `${app.creditCard.currency} credit card${
      app.suggestedCreditLimit !== undefined
        ? ` (std ${formatCurrency(app.suggestedCreditLimit, app.creditCard.currency)})`
        : ''
    }`;
  }
  if (app.creditLimitIncrease) {
    return `Limit → ${formatCurrency(
      app.creditLimitIncrease.requestedCreditLimit,
      app.creditLimitIncrease.currency,
    )}`;
  }
  return '—';
}

export function AdminApplicationsPage() {
  const [statusFilter, setStatusFilter] = useState<string>('PENDING');
  const [kindFilter, setKindFilter] = useState<string>('ALL');
  const [customerRefInput, setCustomerRefInput] = useState('');
  const [appliedCustomerRef, setAppliedCustomerRef] = useState('');
  const [page, setPage] = useState(0);

  const query = useQuery({
    queryKey: [
      'admin',
      'applications',
      statusFilter,
      kindFilter,
      appliedCustomerRef,
      page,
    ],
    queryFn: () =>
      adminApi.listApplications({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        kind: kindFilter === 'ALL' ? undefined : kindFilter,
        customerReference: appliedCustomerRef || undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const items = query.data?.content ?? [];
  const pageInfo = query.data?.page;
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
          Applications Queue
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Review pending loan, credit card, and credit limit increase requests
          oldest first.
        </p>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAppliedCustomerRef(customerRefInput.trim());
          setPage(0);
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[175px]"
            aria-label="Filter applications by status"
          >
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {Object.entries(APPLICATION_STATUS_LABELS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={kindFilter}
          onValueChange={(v) => {
            setKindFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger
            className="w-[200px]"
            aria-label="Filter applications by kind"
          >
            <SelectValue placeholder="Kind" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All kinds</SelectItem>
            {Object.entries(APPLICATION_KIND_LABELS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <Input
            aria-label="Filter by customer reference"
            placeholder="Filter by customer ref..."
            value={customerRefInput}
            onChange={(e) => setCustomerRefInput(e.target.value)}
            className="pl-9"
          />
        </div>

        <Button type="submit" variant="outline" size="sm">
          Apply
        </Button>

        {(appliedCustomerRef ||
          statusFilter !== 'PENDING' ||
          kindFilter !== 'ALL') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter('PENDING');
              setKindFilter('ALL');
              setCustomerRefInput('');
              setAppliedCustomerRef('');
              setPage(0);
            }}
          >
            Reset
          </Button>
        )}
      </form>

      {/* Queue Table */}
      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        ) : query.isError ? (
          <div className="p-6">
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              className="border-0 py-8"
              icon={<ClipboardList className="h-5 w-5" />}
              title="No applications in this view"
              description={
                statusFilter === 'PENDING'
                  ? 'There are no pending applications awaiting underwriting review right now.'
                  : 'Try adjusting your status, kind, or customer reference filters.'
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Application</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((app) => (
                  <TableRow key={app.applicationReference}>
                    <TableCell>
                      <div className="font-medium text-[#F8FAFC]">
                        {getApplicationKindLabel(app.kind)}
                      </div>
                      <div className="text-xs font-mono text-[#94A3B8]">
                        {app.applicationReference?.slice(0, 12)}
                      </div>
                    </TableCell>
                    <TableCell>
                      {app.customerReference ? (
                        <Link
                          to={`/admin/customers/${encodeURIComponent(app.customerReference)}`}
                          className="font-mono text-xs text-[#CBD5E1] hover:text-[#F8FAFC] hover:underline underline-offset-4"
                        >
                          {app.customerReference.slice(0, 14)}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-xs text-[#F8FAFC]">
                      {summarizeRequest(app)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={app.status} showSteady />
                    </TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap text-xs text-[#94A3B8]">
                      {formatTimestamp(app.submittedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          to={`/admin/applications/${encodeURIComponent(app.applicationReference!)}`}
                        >
                          {app.status === 'PENDING' ? 'Review' : 'Inspect'}
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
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
          </>
        )}
      </Card>
    </div>
  );
}
