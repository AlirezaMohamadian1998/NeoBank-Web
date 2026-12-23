import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '@/lib/format';

export interface CashFlowChartPoint {
  month: string;
  label: string;
  shortLabel: string;
  moneyIn: number;
  moneyOut: number;
}

interface CashFlowBarChartProps {
  data: CashFlowChartPoint[];
  currency?: string;
  onSelectMonth: (month: string) => void;
}

function extractMonth(entry: unknown): string | undefined {
  if (!entry || typeof entry !== 'object') return undefined;
  const record = entry as {
    month?: unknown;
    payload?: { month?: unknown };
  };
  if (typeof record.month === 'string' && record.month) return record.month;
  if (typeof record.payload?.month === 'string' && record.payload.month) {
    return record.payload.month;
  }
  return undefined;
}

interface CashFlowTooltipEntry {
  dataKey?: string;
  value?: number | string;
  payload?: CashFlowChartPoint;
}

function CashFlowTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: CashFlowTooltipEntry[];
  currency?: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;

  return (
    <div className="rounded-lg border border-white/[0.12] bg-[#111827] px-3 py-2 text-xs shadow-xl tabular-nums">
      {point?.label && (
        <p className="mb-1.5 font-semibold text-[#F8FAFC]">{point.label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => {
          const isMoneyIn = entry.dataKey === 'moneyIn';
          return (
            <p
              key={entry.dataKey}
              className={isMoneyIn ? 'text-[#10B981]' : 'text-[#CBD5E1]'}
            >
              {isMoneyIn ? 'Money in' : 'Money out'}:{' '}
              <span className="font-medium">
                {formatCurrency(Number(entry.value ?? 0), currency)}
              </span>
            </p>
          );
        })}
      </div>
    </div>
  );
}

export default function CashFlowBarChart({
  data,
  currency,
  onSelectMonth,
}: CashFlowBarChartProps) {
  const useCompactAxis = data.length > 6;

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          barGap={6}
          barCategoryGap="24%"
          margin={{ top: 6, right: 6, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.06)"
            vertical={false}
          />
          <XAxis
            dataKey={useCompactAxis ? 'shortLabel' : 'label'}
            tick={{ fill: '#94A3B8', fontSize: 12 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
            minTickGap={16}
          />
          <YAxis
            tick={{ fill: '#94A3B8', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255, 255, 255, 0.04)', stroke: 'none' }}
            content={<CashFlowTooltip currency={currency} />}
          />
          <Bar
            dataKey="moneyIn"
            name="moneyIn"
            fill="#10B981"
            maxBarSize={32}
            radius={[3, 3, 0, 0]}
            cursor="pointer"
            onClick={(entry) => {
              const month = extractMonth(entry);
              if (month) onSelectMonth(month);
            }}
          />
          <Bar
            dataKey="moneyOut"
            name="moneyOut"
            fill="#64748B"
            maxBarSize={32}
            radius={[3, 3, 0, 0]}
            cursor="pointer"
            onClick={(entry) => {
              const month = extractMonth(entry);
              if (month) onSelectMonth(month);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
