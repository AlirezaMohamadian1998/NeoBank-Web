import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ScrollText,
} from 'lucide-react';
import { adminApi } from '@/api/admin';
import {
  formatAuditDetailsRaw,
  parseAuditDetails,
  type AuditEventResponse,
} from '@/api/audit';
import { buildPastInstant, formatTimestamp } from '@/lib/format';
import {
  AUDIT_EVENT_TYPE_LABELS,
  getAuditEventTypeLabel,
  getAuditTargetTypeLabel,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const PAGE_SIZE = 20;

export function AdminAuditLogPage() {
  const [customerRefInput, setCustomerRefInput] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [eventType, setEventType] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [appliedCustomerRef, setAppliedCustomerRef] = useState('');
  const [appliedAdminEmail, setAppliedAdminEmail] = useState('');
  const [page, setPage] = useState(0);
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);

  const query = useQuery({
    queryKey: [
      'admin',
      'audit-events',
      appliedCustomerRef,
      appliedAdminEmail,
      eventType,
      dateFrom,
      dateTo,
      page,
    ],
    queryFn: () =>
      adminApi.listAuditEvents({
        customerReference: appliedCustomerRef || undefined,
        adminEmail: appliedAdminEmail || undefined,
        eventType: eventType === 'ALL' ? undefined : eventType,
        dateFrom: dateFrom ? buildPastInstant(dateFrom, false) : undefined,
        dateTo: dateTo ? buildPastInstant(dateTo, true) : undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const items: AuditEventResponse[] = query.data?.content ?? [];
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
          Global Audit Log
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Immutable security, account lifecycle, underwriting, and admin-access
          events across NeoBank.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedCustomerRef(customerRefInput.trim());
              setAppliedAdminEmail(adminEmailInput.trim());
              setPage(0);
            }}
            className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="audit-filter-customer"
                className="text-xs text-[#94A3B8]"
              >
                Customer reference
              </Label>
              <Input
                id="audit-filter-customer"
                placeholder="Customer ref"
                value={customerRefInput}
                onChange={(e) => setCustomerRefInput(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="audit-filter-admin"
                className="text-xs text-[#94A3B8]"
              >
                Admin email
              </Label>
              <Input
                id="audit-filter-admin"
                placeholder="Admin email"
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="audit-filter-event"
                className="text-xs text-[#94A3B8]"
              >
                Event type
              </Label>
              <Select
                value={eventType}
                onValueChange={(v) => {
                  setEventType(v);
                  setPage(0);
                }}
              >
                <SelectTrigger id="audit-filter-event">
                  <SelectValue placeholder="All event types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All event types</SelectItem>
                  {Object.entries(AUDIT_EVENT_TYPE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="audit-filter-from"
                className="text-xs text-[#94A3B8]"
              >
                From
              </Label>
              <Input
                id="audit-filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="audit-filter-to"
                className="text-xs text-[#94A3B8]"
              >
                To
              </Label>
              <Input
                id="audit-filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" variant="outline" className="flex-1">
                Filter
              </Button>
              {(appliedCustomerRef ||
                appliedAdminEmail ||
                eventType !== 'ALL' ||
                dateFrom ||
                dateTo) && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setCustomerRefInput('');
                    setAdminEmailInput('');
                    setAppliedCustomerRef('');
                    setAppliedAdminEmail('');
                    setEventType('ALL');
                    setDateFrom('');
                    setDateTo('');
                    setPage(0);
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Events List */}
      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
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
              icon={<ScrollText className="h-5 w-5" />}
              title="No audit events match"
              description="Try adjusting or clearing your filters to see more audit events."
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/[0.08]">
              {items.map((ev, idx) => {
                const rowKey = `${ev.occurredAt}-${ev.eventType}-${idx}`;
                const isExpanded = expandedRowKey === rowKey;
                const detailEntries = parseAuditDetails(ev.details);
                const rawDetails = formatAuditDetailsRaw(ev.details);
                const hasDetails = rawDetails !== null;

                return (
                  <div key={rowKey} className="p-4 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC]">
                            {getAuditEventTypeLabel(ev.eventType)}
                          </span>
                          {ev.targetType && (
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-[#94A3B8]">
                              {getAuditTargetTypeLabel(ev.targetType)}
                              {ev.targetReference
                                ? ` · ${ev.targetReference.slice(0, 14)}`
                                : ''}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                          <span>
                            Actor:{' '}
                            <strong className="font-medium text-[#CBD5E1]">
                              {ev.adminEmail
                                ? `Admin (${ev.adminEmail})`
                                : ev.customerReference
                                  ? `Customer ${ev.customerReference.slice(0, 12)}`
                                  : 'System / Anonymous'}
                            </strong>
                          </span>
                          {ev.subjectCustomerReference && (
                            <span>
                              Subject:{' '}
                              <Link
                                to={`/admin/customers/${encodeURIComponent(ev.subjectCustomerReference)}`}
                                className="font-mono text-[#CBD5E1] hover:text-[#F8FAFC] hover:underline"
                              >
                                {ev.subjectCustomerReference.slice(0, 14)}
                              </Link>
                            </span>
                          )}
                          {ev.ip && <span>IP {ev.ip}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#94A3B8] tabular-nums">
                          {formatTimestamp(ev.occurredAt)}
                        </span>
                        {hasDetails && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-[#94A3B8]"
                            onClick={() =>
                              setExpandedRowKey(isExpanded ? null : rowKey)
                            }
                          >
                            Details
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && hasDetails && (
                      <div className="rounded-lg border border-white/[0.08] bg-[#0C1220] p-3 space-y-2 text-xs">
                        {detailEntries.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {detailEntries.map((entry) => (
                              <span
                                key={entry.key}
                                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#161F31] px-2.5 py-1 tabular-nums"
                              >
                                <span className="text-[#94A3B8]">
                                  {entry.label}:
                                </span>
                                {entry.from !== undefined ||
                                entry.to !== undefined ? (
                                  <span className="font-medium text-[#F8FAFC]">
                                    {entry.from ?? '—'} → {entry.to ?? '—'}
                                  </span>
                                ) : (
                                  <span className="font-medium text-[#F8FAFC]">
                                    {entry.value}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                        {ev.userAgent && (
                          <p className="text-xs text-[#94A3B8] break-all">
                            User-Agent: {ev.userAgent}
                          </p>
                        )}
                        <pre className="overflow-x-auto rounded-md bg-[#090D16] p-2.5 font-mono text-xs text-[#CBD5E1]">
                          {rawDetails}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Showing {items.length} of {totalElements} events · Page{' '}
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
