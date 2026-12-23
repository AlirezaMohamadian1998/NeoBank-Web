import { lazy, Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  RefreshCw,
  RotateCcw,
  Server,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  type ScheduledJobResponse,
} from '@/api/admin';
import { isApiError } from '@/api/client';
import { formatTimestamp } from '@/lib/format';
import { getScheduledJobLabel } from '@/lib/enums';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { ConfirmModal } from '@/components/ConfirmModal';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const RUNS_PAGE_SIZE = 15;

const JobRunHistoryChart = lazy(
  () => import('@/components/admin/JobRunHistoryChart'),
);

function healthBadgeVariant(
  status?: string,
): 'emerald' | 'rose' | 'amber' | 'slate' {
  if (status === 'UP') return 'emerald';
  if (status === 'DOWN' || status === 'OUT_OF_SERVICE') return 'rose';
  if (status === 'DEGRADED' || status === 'UNKNOWN') return 'amber';
  return 'slate';
}

export function AdminOperationsPage() {
  const queryClient = useQueryClient();
  const [retryConfirmOpen, setRetryConfirmOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<ScheduledJobResponse | null>(
    null,
  );
  const [runsPage, setRunsPage] = useState(0);

  const healthQuery = useQuery({
    queryKey: ['admin', 'actuator', 'health'],
    queryFn: adminApi.getActuatorHealth,
    retry: false,
  });

  const infoQuery = useQuery({
    queryKey: ['admin', 'actuator', 'info'],
    queryFn: adminApi.getActuatorInfo,
    retry: false,
  });

  const outboxQuery = useQuery({
    queryKey: ['admin', 'outbox'],
    queryFn: () => adminApi.getOutbox(),
  });

  const deadLettersQuery = useQuery({
    queryKey: ['admin', 'dead-letters'],
    queryFn: adminApi.getDeadLetters,
    retry: false,
  });

  const jobsQuery = useQuery({
    queryKey: ['admin', 'jobs'],
    queryFn: adminApi.listJobs,
  });

  const jobRunsQuery = useQuery({
    queryKey: ['admin', 'jobs', selectedJob?.job, 'runs', runsPage],
    queryFn: () =>
      adminApi.listJobRuns(selectedJob!.job!, {
        page: runsPage,
        size: RUNS_PAGE_SIZE,
      }),
    enabled: Boolean(selectedJob?.job),
  });

  const retryDeadLettersMutation = useMutation({
    mutationFn: adminApi.retryDeadLetters,
    onSuccess: (res) => {
      toast.success(
        `Retried ${res.retriedEvents ?? 0} dead-letter ${res.retriedEvents === 1 ? 'event' : 'events'}.`,
      );
      setRetryConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin', 'dead-letters'] });
    },
    onError: (err) => {
      if (isApiError(err)) {
        toast.error(err.detail);
      } else {
        toast.error('Failed to retry dead letters.');
      }
      setRetryConfirmOpen(false);
    },
  });

  const isRefreshing =
    healthQuery.isFetching ||
    infoQuery.isFetching ||
    outboxQuery.isFetching ||
    deadLettersQuery.isFetching ||
    jobsQuery.isFetching;

  const handleRefreshAll = () => {
    void healthQuery.refetch();
    void infoQuery.refetch();
    void outboxQuery.refetch();
    void deadLettersQuery.refetch();
    void jobsQuery.refetch();
  };

  // Outbox lag warning (> 1 minute old)
  const oldestPendingMs = outboxQuery.data?.oldestPendingAt
    ? Date.now() - Date.parse(outboxQuery.data.oldestPendingAt)
    : 0;
  const isOutboxLagging =
    (outboxQuery.data?.pendingEvents ?? 0) > 0 && oldestPendingMs > 60_000;
  const isOutboxSevere =
    (outboxQuery.data?.pendingEvents ?? 0) > 0 && oldestPendingMs > 5 * 60_000;

  // Health components
  const components = healthQuery.data?.components ?? {};
  const featuredComponents = ['db', 'redis', 'kafka'].filter(
    (k) => k in components,
  );
  const otherComponents = Object.keys(components).filter(
    (k) => !featuredComponents.includes(k),
  );
  const orderedComponents = [...featuredComponents, ...otherComponents];

  const totalWaiting = deadLettersQuery.data?.totalWaiting ?? 0;
  const deadLetterTopics = deadLettersQuery.data?.topics ?? [];
  const jobs = jobsQuery.data ?? [];
  const jobRuns = jobRunsQuery.data?.content ?? [];
  const runsTotalPages = jobRunsQuery.data?.page?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Operations
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            System health, build info, transactional outbox, Kafka dead letters,
            and ShedLock scheduled jobs.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          disabled={isRefreshing}
          className="shrink-0 self-start sm:self-center"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      {/* Top row: System Health & Build Info */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Server className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                System health
              </CardTitle>
              {healthQuery.data?.status && (
                <Badge variant={healthBadgeVariant(healthQuery.data.status)}>
                  {healthQuery.data.status}
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Live probe via <code className="font-mono">/actuator/health</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {healthQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : healthQuery.isError ? (
              <p className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 text-xs text-[#94A3B8]">
                Actuator health endpoint is currently unreachable. Ensure{' '}
                <code className="font-mono">/actuator</code> is proxied to the
                running backend.
              </p>
            ) : orderedComponents.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Overall status: {healthQuery.data?.status ?? 'Unknown'} (no
                component breakdown exposed).
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {orderedComponents.map((key) => {
                  const comp = components[key];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#161F31] px-3 py-2 text-xs"
                    >
                      <span className="font-medium uppercase text-[#CBD5E1]">
                        {key}
                      </span>
                      <Badge
                        variant={healthBadgeVariant(comp?.status)}
                        className="text-xs px-2 py-0"
                      >
                        {comp?.status ?? 'UNKNOWN'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
              Build &amp; runtime info
            </CardTitle>
            <CardDescription className="text-xs">
              Deployment metadata via{' '}
              <code className="font-mono">/actuator/info</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {infoQuery.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : infoQuery.isError ? (
              <p className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3 text-xs text-[#94A3B8]">
                Actuator info endpoint is unavailable in this environment.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs tabular-nums">
                <div>
                  <p className="text-[#94A3B8]">Version</p>
                  <p className="mt-0.5 font-semibold text-[#F8FAFC]">
                    {infoQuery.data?.build?.version ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Build time</p>
                  <p className="mt-0.5 font-medium text-[#F8FAFC]">
                    {infoQuery.data?.build?.time
                      ? formatTimestamp(infoQuery.data.build.time)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Git commit</p>
                  <p className="mt-0.5 font-mono text-[#F8FAFC]">
                    {infoQuery.data?.git?.commit?.id
                      ? infoQuery.data.git.commit.id.slice(0, 10)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Branch</p>
                  <p className="mt-0.5 font-mono text-[#F8FAFC]">
                    {infoQuery.data?.git?.branch ?? '—'}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Second row: Outbox Status & Kafka Dead Letters */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Inbox className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                Transactional outbox
              </CardTitle>
              {isOutboxLagging ? (
                <Badge variant={isOutboxSevere ? 'rose' : 'amber'}>
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Lagging &gt;1m
                </Badge>
              ) : (
                <Badge variant="emerald">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Healthy
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Unpublished domain events waiting for the outbox relay to Kafka.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {outboxQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : outboxQuery.isError ? (
              <RetryCountdownAlert
                error={outboxQuery.error}
                onRetry={() => void outboxQuery.refetch()}
                isRetrying={outboxQuery.isFetching}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-4 text-xs tabular-nums">
                <div>
                  <p className="text-[#94A3B8]">Pending events</p>
                  <p className="mt-0.5 text-2xl font-semibold text-[#F8FAFC]">
                    {outboxQuery.data?.pendingEvents ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Oldest pending</p>
                  <p
                    className={`mt-1 font-medium ${
                      isOutboxSevere
                        ? 'text-[#FB7185]'
                        : isOutboxLagging
                          ? 'text-[#FBBF24]'
                          : 'text-[#F8FAFC]'
                    }`}
                  >
                    {outboxQuery.data?.oldestPendingAt
                      ? formatTimestamp(outboxQuery.data.oldestPendingAt)
                      : 'None'}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle
                  className="h-4 w-4 text-[#94A3B8]"
                  aria-hidden="true"
                />
                Kafka dead letters
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  totalWaiting === 0 ||
                  deadLettersQuery.isError ||
                  retryDeadLettersMutation.isPending
                }
                onClick={() => setRetryConfirmOpen(true)}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry all ({totalWaiting})
              </Button>
            </div>
            <CardDescription className="text-xs">
              Failed consumer messages parked on dead-letter topics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {deadLettersQuery.isLoading ? (
              <Skeleton className="h-20 w-full rounded-lg" />
            ) : deadLettersQuery.isError ? (
              <RetryCountdownAlert
                error={deadLettersQuery.error}
                onRetry={() => void deadLettersQuery.refetch()}
                isRetrying={deadLettersQuery.isFetching}
              />
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#161F31] px-4 py-3 text-xs tabular-nums">
                  <span className="text-[#94A3B8]">Total waiting</span>
                  <span
                    className={`text-lg font-semibold ${
                      totalWaiting > 0 ? 'text-[#FBBF24]' : 'text-[#10B981]'
                    }`}
                  >
                    {totalWaiting}
                  </span>
                </div>
                {deadLetterTopics.length > 0 && (
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#0C1220] text-xs tabular-nums">
                    {deadLetterTopics.map((t) => (
                      <div
                        key={t.topic}
                        className="flex items-center justify-between px-3 py-2"
                      >
                        <span className="font-mono text-xs text-[#CBD5E1]">
                          {t.topic}
                        </span>
                        <span
                          className={`font-semibold ${
                            (t.waiting ?? 0) > 0
                              ? 'text-[#FB7185]'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          {t.waiting ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scheduled Jobs Table */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            Scheduled jobs ({jobs.length})
          </CardTitle>
          <CardDescription className="text-xs">
            Click any job to inspect its historical run log, failed item counts,
            and error messages.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {jobsQuery.isLoading ? (
            <div className="p-6 space-y-2">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : jobsQuery.isError ? (
            <div className="p-6">
              <RetryCountdownAlert
                error={jobsQuery.error}
                onRetry={() => void jobsQuery.refetch()}
                isRetrying={jobsQuery.isFetching}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Last outcome</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead>Next scheduled</TableHead>
                  <TableHead className="text-right">Schedule</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow
                    key={job.job}
                    onClick={() => {
                      setSelectedJob(job);
                      setRunsPage(0);
                    }}
                    className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                  >
                    <TableCell>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedJob(job);
                          setRunsPage(0);
                        }}
                        className="cursor-pointer rounded-sm text-left font-medium text-[#F8FAFC] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
                      >
                        {getScheduledJobLabel(job.job)}
                      </button>
                    </TableCell>
                    <TableCell>
                      {job.lastRun?.outcome ? (
                        <StatusBadge status={job.lastRun.outcome} showSteady />
                      ) : (
                        <span className="text-xs text-[#94A3B8]">
                          Never run
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap text-xs text-[#94A3B8]">
                      {job.lastRun?.startedAt
                        ? formatTimestamp(job.lastRun.startedAt)
                        : '—'}
                    </TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap text-xs text-[#94A3B8]">
                      {job.nextRunAt ? formatTimestamp(job.nextRunAt) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {job.overdue ? (
                        <Badge variant="rose">Overdue</Badge>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">On time</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Job Run History Slide-Over */}
      <Sheet
        open={Boolean(selectedJob)}
        onOpenChange={(open) => {
          if (!open) setSelectedJob(null);
        }}
      >
        <SheetContent className="max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {getScheduledJobLabel(selectedJob?.job)} — Run history
            </SheetTitle>
            <SheetDescription>
              Recent execution outcomes, durations, failed item counts, and
              error traces.
            </SheetDescription>
          </SheetHeader>

          <div className="p-6 space-y-4">
            {jobRunsQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : jobRunsQuery.isError ? (
              <RetryCountdownAlert
                error={jobRunsQuery.error}
                onRetry={() => void jobRunsQuery.refetch()}
                isRetrying={jobRunsQuery.isFetching}
              />
            ) : jobRuns.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No runs recorded for this job yet.
              </p>
            ) : (
              <>
                <Suspense
                  fallback={<Skeleton className="h-44 w-full rounded-xl" />}
                >
                  <JobRunHistoryChart runs={jobRuns} />
                </Suspense>

                <div className="space-y-3">
                  {jobRuns.map((run, idx) => (
                    <div
                      key={`${run.startedAt}-${idx}`}
                      className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-2 text-xs tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={run.outcome} showSteady />
                        <span className="text-[#94A3B8]">
                          Started {formatTimestamp(run.startedAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#94A3B8]">
                        <span>
                          Finished:{' '}
                          <strong className="font-medium text-[#F8FAFC]">
                            {run.finishedAt
                              ? formatTimestamp(run.finishedAt)
                              : 'In progress'}
                          </strong>
                        </span>
                        {(run.failedItems ?? 0) > 0 && (
                          <span className="font-medium text-[#FB7185]">
                            Failed items: {run.failedItems}
                          </span>
                        )}
                      </div>
                      {run.error && (
                        <pre className="overflow-x-auto rounded-lg bg-[#090D16] p-2.5 font-mono text-xs text-[#FB7185] whitespace-pre-wrap">
                          {run.error}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>

                {runsTotalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-[#94A3B8] tabular-nums">
                    <span>
                      Page {runsPage + 1} of {runsTotalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={runsPage === 0}
                        onClick={() => setRunsPage((p) => Math.max(0, p - 1))}
                      >
                        <ChevronLeft
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={runsPage + 1 >= runsTotalPages}
                        onClick={() => setRunsPage((p) => p + 1)}
                      >
                        Next
                        <ChevronRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirm Retry Dead Letters Modal */}
      <ConfirmModal
        open={retryConfirmOpen}
        onOpenChange={setRetryConfirmOpen}
        title={`Retry all ${totalWaiting} dead-letter events?`}
        description="This republishes every message currently waiting on Kafka dead-letter topics back to its primary topic. Consumers are idempotent, so already-processed events are safely skipped."
        confirmLabel="Retry dead letters"
        intent="ink"
        isPending={retryDeadLettersMutation.isPending}
        onConfirm={() => retryDeadLettersMutation.mutate()}
      />
    </div>
  );
}
