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
  moneyIn: number;
  moneyOut: number;
}

interface CashFlowBarChartProps {
  data: CashFlowChartPoint[];
  currency?: string;
  onSelectMonth: (month: string) => void;
}

export default function CashFlowBarChart({
  data,
  currency,
  onSelectMonth,
}: CashFlowBarChartProps) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 6, right: 6, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.06)"
            vertical={false}
          />
          <XAxis
            dataKey="month"
            tick={{ fill: '#94A3B8', fontSize: 12 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
            tickLine={false}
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
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === 'moneyIn' ? 'Money in' : 'Money out',
            ]}
          />
          <Bar
            dataKey="moneyIn"
            name="moneyIn"
            fill="#10B981"
            radius={[3, 3, 0, 0]}
            cursor="pointer"
            onClick={(entry) => {
              const month = (entry as { month?: string })?.month;
              if (month) onSelectMonth(month);
            }}
          />
          <Bar
            dataKey="moneyOut"
            name="moneyOut"
            fill="#64748B"
            radius={[3, 3, 0, 0]}
            cursor="pointer"
            onClick={(entry) => {
              const month = (entry as { month?: string })?.month;
              if (month) onSelectMonth(month);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
