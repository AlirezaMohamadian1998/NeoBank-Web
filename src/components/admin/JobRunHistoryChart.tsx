import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { JobRunResponse } from '@/api/admin';
import { getJobRunOutcomeLabel } from '@/lib/enums';
import { formatTimestamp } from '@/lib/format';

interface JobRunChartPoint {
  label: string;
  startedAt: string;
  durationMs: number;
  durationDisplay: number;
  outcome: string;
  failedItems?: number;
  inProgress: boolean;
}

function outcomeColor(outcome?: string): string {
  switch (outcome) {
    case 'SUCCEEDED':
      return '#10B981';
    case 'COMPLETED_WITH_FAILURES':
      return '#FBBF24';
    case 'FAILED':
      return '#FB7185';
    case 'RUNNING':
      return '#38BDF8';
    default:
      return '#94A3B8';
  }
}

function formatShortRunLabel(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes}m ${seconds}s`;
}

export default function JobRunHistoryChart({
  runs,
}: {
  runs: JobRunResponse[];
}) {
  // Reverse so chronological order flows oldest -> newest left-to-right
  const ordered = [...runs].reverse();

  const rawPoints = ordered.map((run) => {
    const startMs = run.startedAt ? Date.parse(run.startedAt) : NaN;
    const endMs = run.finishedAt ? Date.parse(run.finishedAt) : NaN;
    const inProgress = !run.finishedAt;
    const durationMs =
      Number.isFinite(startMs) && Number.isFinite(endMs)
        ? Math.max(0, endMs - startMs)
        : 0;
    return {
      label: formatShortRunLabel(run.startedAt),
      startedAt: run.startedAt ?? '',
      durationMs,
      outcome: run.outcome ?? 'UNKNOWN',
      failedItems: run.failedItems,
      inProgress,
    };
  });

  const maxMs = rawPoints.reduce((acc, p) => Math.max(acc, p.durationMs), 0);
  const useSeconds = maxMs >= 1000;

  const points: JobRunChartPoint[] = rawPoints.map((p) => ({
    ...p,
    durationDisplay: useSeconds
      ? Number((p.durationMs / 1000).toFixed(2))
      : Math.max(p.durationMs, p.inProgress ? 0 : 1),
  }));

  const succeededCount = runs.filter((r) => r.outcome === 'SUCCEEDED').length;
  const partialCount = runs.filter(
    (r) => r.outcome === 'COMPLETED_WITH_FAILURES',
  ).length;
  const failedCount = runs.filter((r) => r.outcome === 'FAILED').length;
  const totalFailedItems = runs.reduce(
    (sum, r) => sum + (r.failedItems ?? 0),
    0,
  );

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#F8FAFC]">
          Duration &amp; outcome trend ({runs.length}{' '}
          {runs.length === 1 ? 'run' : 'runs'} on this page)
        </span>
        <div className="flex flex-wrap items-center gap-3 tabular-nums text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
            <span>{succeededCount} succeeded</span>
          </span>
          {partialCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[#FBBF24]">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24]" aria-hidden="true" />
              <span>{partialCount} partial</span>
            </span>
          )}
          {failedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-[#FB7185]">
              <span className="h-2 w-2 rounded-full bg-[#FB7185]" aria-hidden="true" />
              <span>{failedCount} failed</span>
            </span>
          )}
          {totalFailedItems > 0 && (
            <span className="font-medium text-[#FB7185]">
              · {totalFailedItems} failed items
            </span>
          )}
        </div>
      </div>

      <div className="h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            margin={{ top: 6, right: 6, left: -12, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.06)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: '#94A3B8', fontSize: 12 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: '#94A3B8', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              unit={useSeconds ? 's' : 'ms'}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const point = payload[0]?.payload as JobRunChartPoint | undefined;
                if (!point) return null;
                return (
                  <div className="rounded-lg border border-white/15 bg-[#111827] px-3 py-2 text-xs text-[#F8FAFC] shadow-xl space-y-1 tabular-nums">
                    <p className="font-semibold">
                      {getJobRunOutcomeLabel(point.outcome)}
                    </p>
                    <p className="text-[#94A3B8]">
                      Started: {formatTimestamp(point.startedAt)}
                    </p>
                    <p>
                      Duration:{' '}
                      <span className="font-medium">
                        {point.inProgress
                          ? 'In progress'
                          : formatDuration(point.durationMs)}
                      </span>
                    </p>
                    {point.failedItems !== undefined && (
                      <p
                        className={
                          point.failedItems > 0
                            ? 'font-medium text-[#FB7185]'
                            : 'text-[#94A3B8]'
                        }
                      >
                        Failed items: {point.failedItems}
                      </p>
                    )}
                  </div>
                );
              }}
            />
            <Bar dataKey="durationDisplay" radius={[3, 3, 0, 0]} maxBarSize={28}>
              {points.map((point, index) => (
                <Cell
                  key={`${point.startedAt}-${index}`}
                  fill={outcomeColor(point.outcome)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
