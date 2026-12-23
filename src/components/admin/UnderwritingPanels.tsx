import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CreditCard, Landmark, TrendingUp } from 'lucide-react';
import { adminApi, type AccountCashFlowResponse } from '@/api/admin';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { getAccountTypeLabel } from '@/lib/enums';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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

/* ─── Credit History Panel ─────────────────────────────────────────────────── */

export function CreditHistoryPanel({
  customerReference,
  enabled = true,
}: {
  customerReference: string;
  enabled?: boolean;
}) {
  const query = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'credit-history'],
    queryFn: () => adminApi.getCustomerCreditHistory(customerReference),
    enabled: enabled && Boolean(customerReference),
  });

  const loans = query.data?.loans ?? [];
  const creditAccounts = query.data?.creditAccounts ?? [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Landmark className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          Credit history
        </CardTitle>
        <CardDescription className="text-xs">
          Loan repayment track record and monthly credit-card statement
          outcomes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {query.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : query.isError ? (
          <RetryCountdownAlert error={query.error} />
        ) : loans.length === 0 && creditAccounts.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<CreditCard className="h-5 w-5" />}
            title="No prior credit history"
            description="This customer has no existing loans or credit accounts on file."
          />
        ) : (
          <>
            {/* Loans */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Loans ({loans.length})
              </h3>
              {loans.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No loans on record.</p>
              ) : (
                <div className="space-y-2.5">
                  {loans.map((loan) => (
                    <div
                      key={loan.loanReference}
                      className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs space-y-2 tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {formatCurrency(loan.principal, loan.currency)} ·{' '}
                          {loan.termMonths}m @{' '}
                          {formatPercent((loan.annualInterestRate ?? 0) * 100)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {(loan.overdueInstallments ?? 0) > 0 && (
                            <StatusBadge status="OVERDUE" />
                          )}
                          <StatusBadge status={loan.status} showSteady />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[#94A3B8] sm:grid-cols-4">
                        <div>
                          <span className="block text-[11px]">Outstanding</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {formatCurrency(
                              loan.outstandingPrincipal,
                              loan.currency,
                            )}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">Paid / Late</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {loan.installmentsPaid ?? 0} paid ·{' '}
                            <span
                              className={
                                (loan.lateInstallments ?? 0) > 0
                                  ? 'text-[#FBBF24]'
                                  : ''
                              }
                            >
                              {loan.lateInstallments ?? 0} late
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">
                            Overdue / DPD
                          </span>
                          <span
                            className={`font-medium ${
                              (loan.overdueInstallments ?? 0) > 0 ||
                              (loan.daysPastDue ?? 0) > 0
                                ? 'text-[#FB7185]'
                                : 'text-[#F8FAFC]'
                            }`}
                          >
                            {loan.overdueInstallments ?? 0} ({loan.daysPastDue ?? 0}d)
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">Disbursed</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {loan.disbursedOn
                              ? formatDateOnly(loan.disbursedOn)
                              : '—'}
                          </span>
                        </div>
                      </div>
                      {((loan.lateFees ?? 0) > 0 ||
                        (loan.penaltyInterestCharges ?? 0) > 0) && (
                        <p className="text-[11px] text-[#FB7185]">
                          Late fees: {loan.lateFees ?? 0} · Penalty interest
                          charges: {loan.penaltyInterestCharges ?? 0}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Credit Accounts */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Credit accounts ({creditAccounts.length})
              </h3>
              {creditAccounts.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No credit accounts on record.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {creditAccounts.map((acc) => (
                    <div
                      key={acc.creditAccountNumber}
                      className="rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5 text-xs space-y-2 tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {acc.creditAccountNumber} ({acc.currency})
                        </span>
                        <StatusBadge status={acc.status} showSteady />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[#94A3B8] sm:grid-cols-3">
                        <div>
                          <span className="block text-[11px]">Limit</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {formatCurrency(acc.creditLimit, acc.currency)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">Owed</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {formatCurrency(acc.owed, acc.currency)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">Available</span>
                          <span className="font-medium text-[#F8FAFC]">
                            {formatCurrency(acc.availableCredit, acc.currency)}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-white/[0.08] pt-2 text-[11px] text-[#94A3B8]">
                        <span>Statements: {acc.statementCount ?? 0}</span>
                        <span className="text-[#10B981]">
                          Paid in full: {acc.statementsPaidInFull ?? 0}
                        </span>
                        <span className="text-[#FBBF24]">
                          Partial: {acc.statementsPartiallyPaid ?? 0}
                        </span>
                        <span
                          className={
                            (acc.statementsMissed ?? 0) > 0
                              ? 'text-[#FB7185] font-medium'
                              : ''
                          }
                        >
                          Missed: {acc.statementsMissed ?? 0}
                        </span>
                        <span>Open: {acc.statementsOpen ?? 0}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── 12-Month Cash Flow Panel ─────────────────────────────────────────────── */

export function CashFlowPanel({
  customerReference,
  enabled = true,
}: {
  customerReference: string;
  enabled?: boolean;
}) {
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0);

  const query = useQuery({
    queryKey: ['admin', 'customers', customerReference, 'cash-flow'],
    queryFn: () => adminApi.getCustomerCashFlow(customerReference),
    enabled: enabled && Boolean(customerReference),
  });

  const accounts: AccountCashFlowResponse[] = query.data ?? [];
  const safeIdx = Math.min(selectedAccountIdx, Math.max(0, accounts.length - 1));
  const selectedAccount = accounts[safeIdx];
  const chartData = (selectedAccount?.months ?? []).map((m) => ({
    month: m.month ?? '',
    moneyIn: m.moneyIn ?? 0,
    moneyOut: m.moneyOut ?? 0,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          12-month cash flow
        </CardTitle>
        <CardDescription className="text-xs">
          Monthly inflows and outflows per deposit account (never summed across
          currencies).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-48 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : query.isError ? (
          <RetryCountdownAlert error={query.error} />
        ) : accounts.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<TrendingUp className="h-5 w-5" />}
            title="No deposit account cash flow"
            description="No deposit accounts with cash-flow activity were found for this customer."
          />
        ) : (
          <>
            {/* Account selector pills (keeps each currency distinct) */}
            <div className="flex flex-wrap gap-2">
              {accounts.map((acc, idx) => (
                <button
                  key={acc.accountNumber ?? idx}
                  type="button"
                  onClick={() => setSelectedAccountIdx(idx)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                    idx === safeIdx
                      ? 'border-[#F8FAFC] bg-[#F8FAFC] text-[#090D16]'
                      : 'border-white/[0.08] bg-[#161F31] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {getAccountTypeLabel(acc.accountType)} · {acc.accountNumber} (
                  {acc.currency})
                </button>
              ))}
            </div>

            {selectedAccount && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#161F31] px-3.5 py-2.5 text-xs tabular-nums">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#F8FAFC]">
                      {selectedAccount.accountNumber} ({selectedAccount.currency})
                    </span>
                    <StatusBadge status={selectedAccount.status} showSteady />
                  </div>
                  <span className="text-[#94A3B8]">
                    Balance:{' '}
                    <strong className="font-semibold text-[#F8FAFC]">
                      {formatCurrency(
                        selectedAccount.balance,
                        selectedAccount.currency,
                      )}
                    </strong>
                  </span>
                </div>

                {/* Recharts Bar Chart */}
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 6, right: 6, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#94A3B8', fontSize: 11 }}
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
                          formatCurrency(
                            Number(value ?? 0),
                            selectedAccount.currency,
                          ),
                          name === 'moneyIn' ? 'Money in' : 'Money out',
                        ]}
                      />
                      <Bar
                        dataKey="moneyIn"
                        name="moneyIn"
                        fill="#10B981"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="moneyOut"
                        name="moneyOut"
                        fill="#64748B"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Compact monthly table */}
                <div className="max-h-56 overflow-y-auto rounded-lg border border-white/[0.08]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Money in</TableHead>
                        <TableHead className="text-right">Money out</TableHead>
                        <TableHead className="text-right">Net</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {chartData.map((row) => {
                        const net = row.moneyIn - row.moneyOut;
                        return (
                          <TableRow key={row.month}>
                            <TableCell className="tabular-nums font-medium">
                              {row.month}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-[#10B981]">
                              +
                              {formatCurrency(
                                row.moneyIn,
                                selectedAccount.currency,
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-[#CBD5E1]">
                              −
                              {formatCurrency(
                                row.moneyOut,
                                selectedAccount.currency,
                              )}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums font-medium ${
                                net > 0
                                  ? 'text-[#10B981]'
                                  : net < 0
                                    ? 'text-[#FB7185]'
                                    : 'text-[#94A3B8]'
                              }`}
                            >
                              {net > 0 ? '+' : ''}
                              {formatCurrency(net, selectedAccount.currency)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
