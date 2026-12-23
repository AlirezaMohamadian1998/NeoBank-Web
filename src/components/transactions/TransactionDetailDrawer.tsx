import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { transactionsApi } from '@/api/transactions';
import type { Schema } from '@/api/types';
import {
  formatCurrency,
  formatDateOnly,
  formatPercent,
  formatSignedCurrency,
  formatTimestamp,
} from '@/lib/format';
import { getTransactionTypeLabel } from '@/lib/enums';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

type Entry = Schema<'TransactionEntryResponse'>;
type LoanInstallment = Schema<'LoanInstallmentResponse'>;
type InterestBreakdownLine = Schema<'InterestBreakdownLineResponse'>;

interface TransactionDetailDrawerProps {
  transactionReference: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectReference?: (reference: string) => void;
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <span className="text-[#94A3B8] shrink-0">{label}</span>
      <span
        className={`text-right font-medium text-[#F8FAFC] break-all ${
          mono ? 'tabular-nums' : ''
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export function TransactionDetailDrawer({
  transactionReference,
  open,
  onOpenChange,
  onSelectReference,
}: TransactionDetailDrawerProps) {
  const detailQuery = useQuery({
    queryKey: ['transactions', 'detail', transactionReference],
    queryFn: () => transactionsApi.getDetail(transactionReference!),
    enabled: open && Boolean(transactionReference),
  });

  const detail = detailQuery.data as Record<string, unknown> | undefined;
  const entries = (detail?.entries as Entry[] | undefined) ?? [];
  const fx = detail?.fx as Schema<'FxRatesResponse'> | undefined;
  const counterparty = detail?.counterparty as
    | Schema<'CounterpartyResponse'>
    | undefined;
  const installment = detail?.installment as LoanInstallment | undefined;
  const installments = detail?.installments as LoanInstallment[] | undefined;
  const breakdown = detail?.breakdown as InterestBreakdownLine[] | undefined;

  const requestedCurrency = (detail?.requestedCurrency as string | undefined) ?? 'USD';
  const requestedAmount = detail?.requestedAmount as number | undefined;
  const transactionType = detail?.transactionType as string | undefined;
  const status = detail?.status as string | undefined;
  const createdAt = detail?.createdAt as string | undefined;
  const note = detail?.note as string | undefined;

  const merchantName = detail?.merchantName as string | undefined;
  const cardholderName = detail?.cardholderName as string | undefined;
  const cardLastFourDigits = detail?.cardLastFourDigits as string | undefined;
  const authorizedAt = detail?.authorizedAt as string | undefined;
  const refundReference = detail?.refundReference as string | undefined;
  const purchaseReference = detail?.purchaseReference as string | undefined;

  const loanReference = detail?.loanReference as string | undefined;
  const payoffPrincipal = detail?.principal as number | undefined;
  const payoffInterest = detail?.interest as number | undefined;
  const payoffLateFee = detail?.lateFee as number | undefined;
  const payoffPenalty = detail?.penaltyInterest as number | undefined;

  const statementReference = detail?.statementReference as string | undefined;
  const periodStart = detail?.periodStart as string | undefined;
  const periodEnd = detail?.periodEnd as string | undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-lg overflow-y-auto">
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>
              {transactionType
                ? getTransactionTypeLabel(transactionType)
                : 'Transaction details'}
            </SheetTitle>
            {status && <StatusBadge status={status} showSteady />}
          </div>
          <SheetDescription className="tabular-nums">
            {createdAt ? formatTimestamp(createdAt) : transactionReference}
          </SheetDescription>
        </SheetHeader>

        <div className="p-6 space-y-6">
          {detailQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ) : detailQuery.isError ? (
            <RetryCountdownAlert
              error={detailQuery.error}
              onRetry={() => void detailQuery.refetch()}
              isRetrying={detailQuery.isFetching}
            />
          ) : detail ? (
            <>
              {/* Primary amount summary */}
              <div className="rounded-xl border border-white/[0.08] bg-[#161F31] p-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                  Requested amount
                </p>
                <p className="text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
                  {formatCurrency(requestedAmount, requestedCurrency)}
                </p>
                {note && (
                  <p className="pt-1 text-sm text-[#94A3B8]">Note: {note}</p>
                )}
              </div>

              {/* Reference & general metadata */}
              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
                  Summary
                </h3>
                <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] px-3.5 py-1">
                  <DetailRow
                    label="Reference"
                    value={transactionReference}
                    mono
                  />
                  <DetailRow
                    label="Posted at"
                    value={formatTimestamp(createdAt)}
                    mono
                  />
                  {counterparty && (
                    <>
                      <DetailRow
                        label="Counterparty"
                        value={counterparty.fullName || '—'}
                      />
                      <DetailRow
                        label="Counterparty account"
                        value={counterparty.accountNumber || '—'}
                        mono
                      />
                    </>
                  )}
                  {merchantName && (
                    <DetailRow label="Merchant" value={merchantName} />
                  )}
                  {cardholderName && (
                    <DetailRow label="Cardholder" value={cardholderName} />
                  )}
                  {cardLastFourDigits && (
                    <DetailRow
                      label="Card"
                      value={`•••• ${cardLastFourDigits}`}
                      mono
                    />
                  )}
                  {authorizedAt && (
                    <DetailRow
                      label="Authorized at"
                      value={formatTimestamp(authorizedAt)}
                      mono
                    />
                  )}
                  {statementReference && (
                    <DetailRow
                      label="Statement"
                      value={statementReference}
                      mono
                    />
                  )}
                  {loanReference && (
                    <DetailRow
                      label="Loan"
                      value={
                        <Link
                          to={`/loans/${loanReference}`}
                          onClick={() => onOpenChange(false)}
                          className="inline-flex items-center gap-1 text-[#F8FAFC] underline underline-offset-2"
                        >
                          {loanReference.slice(0, 12)}…
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      }
                    />
                  )}
                  {refundReference && (
                    <DetailRow
                      label="Refund transaction"
                      value={
                        onSelectReference ? (
                          <button
                            type="button"
                            onClick={() => onSelectReference(refundReference)}
                            className="cursor-pointer font-medium text-[#F8FAFC] underline underline-offset-2 tabular-nums"
                          >
                            {refundReference.slice(0, 14)}…
                          </button>
                        ) : (
                          refundReference
                        )
                      }
                    />
                  )}
                  {purchaseReference && (
                    <DetailRow
                      label="Original purchase"
                      value={
                        onSelectReference ? (
                          <button
                            type="button"
                            onClick={() => onSelectReference(purchaseReference)}
                            className="cursor-pointer font-medium text-[#F8FAFC] underline underline-offset-2 tabular-nums"
                          >
                            {purchaseReference.slice(0, 14)}…
                          </button>
                        ) : (
                          purchaseReference
                        )
                      }
                    />
                  )}
                </div>
              </section>

              {/* Account Entries */}
              {entries.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Account entries
                  </h3>
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08]">
                    {entries.map((entry) => {
                      const isCredit = entry.direction === 'CREDIT';
                      return (
                        <div
                          key={entry.entryReference}
                          className="flex items-center justify-between gap-3 p-3.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#F8FAFC] tabular-nums">
                              Account {entry.accountNumber}
                            </p>
                            <p className="text-xs text-[#94A3B8] tabular-nums">
                              Balance after:{' '}
                              {formatCurrency(entry.balanceAfter, entry.currency)}
                            </p>
                          </div>
                          <p
                            className={`font-semibold tabular-nums shrink-0 ${
                              isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]'
                            }`}
                          >
                            {formatSignedCurrency(
                              entry.amount,
                              entry.currency,
                              isCredit ? 'CREDIT' : 'DEBIT',
                            )}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* FX Snapshot */}
              {fx && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Exchange rate snapshot
                  </h3>
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] px-3.5 py-1">
                    {fx.sourceCurrency && fx.sourceRate !== undefined && (
                      <DetailRow
                        label={`Rate to ${fx.sourceCurrency}`}
                        value={`1 ${requestedCurrency} = ${fx.sourceRate} ${fx.sourceCurrency}`}
                        mono
                      />
                    )}
                    {fx.destinationCurrency && fx.destinationRate !== undefined && (
                      <DetailRow
                        label={`Rate to ${fx.destinationCurrency}`}
                        value={`1 ${requestedCurrency} = ${fx.destinationRate} ${fx.destinationCurrency}`}
                        mono
                      />
                    )}
                  </div>
                </section>
              )}

              {/* Loan Installment Detail */}
              {installment && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Installment #{installment.installmentNumber}
                  </h3>
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] px-3.5 py-1">
                    <DetailRow
                      label="Due date"
                      value={formatDateOnly(installment.dueDate)}
                    />
                    <DetailRow
                      label="Principal"
                      value={formatCurrency(
                        installment.principalAmount,
                        requestedCurrency,
                      )}
                      mono
                    />
                    <DetailRow
                      label="Interest"
                      value={formatCurrency(
                        installment.interestAmount,
                        requestedCurrency,
                      )}
                      mono
                    />
                    {(installment.lateFee ?? 0) > 0 && (
                      <DetailRow
                        label="Late fee"
                        value={formatCurrency(installment.lateFee, requestedCurrency)}
                        mono
                      />
                    )}
                    {(installment.penaltyInterest ?? 0) > 0 && (
                      <DetailRow
                        label="Penalty interest"
                        value={formatCurrency(
                          installment.penaltyInterest,
                          requestedCurrency,
                        )}
                        mono
                      />
                    )}
                  </div>
                </section>
              )}

              {/* Loan Payoff Breakdown */}
              {payoffPrincipal !== undefined && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Loan payoff breakdown
                  </h3>
                  <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] px-3.5 py-1">
                    <DetailRow
                      label="Principal paid"
                      value={formatCurrency(payoffPrincipal, requestedCurrency)}
                      mono
                    />
                    {payoffInterest !== undefined && (
                      <DetailRow
                        label="Interest settled"
                        value={formatCurrency(payoffInterest, requestedCurrency)}
                        mono
                      />
                    )}
                    {(payoffLateFee ?? 0) > 0 && (
                      <DetailRow
                        label="Late fees"
                        value={formatCurrency(payoffLateFee, requestedCurrency)}
                        mono
                      />
                    )}
                    {(payoffPenalty ?? 0) > 0 && (
                      <DetailRow
                        label="Penalty interest"
                        value={formatCurrency(payoffPenalty, requestedCurrency)}
                        mono
                      />
                    )}
                    {installments && installments.length > 0 && (
                      <DetailRow
                        label="Installments settled"
                        value={installments
                          .map((i) => `#${i.installmentNumber}`)
                          .join(', ')}
                        mono
                      />
                    )}
                  </div>
                </section>
              )}

              {/* Savings Interest Breakdown */}
              {(periodStart || (breakdown && breakdown.length > 0)) && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Savings interest breakdown
                  </h3>
                  <div className="rounded-lg border border-white/[0.08] p-3.5 space-y-2 text-xs">
                    {periodStart && periodEnd && (
                      <p className="text-[#94A3B8]">
                        Interest period:{' '}
                        <span className="font-medium text-[#F8FAFC]">
                          {formatDateOnly(periodStart)} – {formatDateOnly(periodEnd)}
                        </span>
                      </p>
                    )}
                    {breakdown && breakdown.length > 0 && (
                      <div className="divide-y divide-white/[0.08] border-t border-white/[0.08] pt-1">
                        {breakdown.map((line, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between py-1.5 tabular-nums"
                          >
                            <span className="text-[#94A3B8]">
                              From {formatCurrency(line.lowerLimit, requestedCurrency)} @{' '}
                              {formatPercent((line.annualRate ?? 0) * 100)}
                            </span>
                            <span className="font-medium text-[#10B981]">
                              +{formatCurrency(line.amount, requestedCurrency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
