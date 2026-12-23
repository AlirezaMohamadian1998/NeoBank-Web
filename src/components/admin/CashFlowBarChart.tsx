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
            contentStyle={{
              backgroundColor: '#111827',
              borderColor: 'rgba(255,255,255,0.12)',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
            labelFormatter={(_, payload) => {
              const first = payload?.[0]?.payload as
                | CashFlowChartPoint
                | undefined;
              return first?.label ?? '';
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === 'moneyIn' ? 'Money in' : 'Money out',
            ]}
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
