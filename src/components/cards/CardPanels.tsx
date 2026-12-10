import { Link } from 'react-router-dom';
import {
  Ban,
  ExternalLink,
  FileText,
  ShoppingBag,
  SlidersHorizontal,
  Snowflake,
  Trash2,
} from 'lucide-react';
import type {
  CreditCardRetrieveResponse,
  DebitCardRetrieveResponse,
} from '@/api/cards';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { VirtualCardVisual } from '@/components/cards/VirtualCardVisual';

const OPEN_STATUS_RANK: Record<string, number> = {
  ACTIVE: 0,
  FROZEN: 1,
  INACTIVE: 2,
  BLOCKED: 3,
};

export function sortOpenDebitCards(
  cards: DebitCardRetrieveResponse[],
): DebitCardRetrieveResponse[] {
  return cards
    .filter((c) => c.status !== 'CLOSED')
    .sort((a, b) => {
      const rankDiff =
        (OPEN_STATUS_RANK[a.status ?? ''] ?? 99) -
        (OPEN_STATUS_RANK[b.status ?? ''] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      return (
        (b.spendingLimits?.spentToday ?? 0) -
        (a.spendingLimits?.spentToday ?? 0)
      );
    });
}

export function sortOpenCreditCards(
  cards: CreditCardRetrieveResponse[],
): CreditCardRetrieveResponse[] {
  return cards
    .filter((c) => c.status !== 'CLOSED')
    .sort((a, b) => {
      const rankDiff =
        (OPEN_STATUS_RANK[a.status ?? ''] ?? 99) -
        (OPEN_STATUS_RANK[b.status ?? ''] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      const owedDiff =
        Math.max(0, b.balance ?? 0) - Math.max(0, a.balance ?? 0);
      if (owedDiff !== 0) return owedDiff;
      return (
        (b.spendingLimits?.spentToday ?? 0) -
        (a.spendingLimits?.spentToday ?? 0)
      );
    });
}

interface DebitCardPanelProps {
  card: DebitCardRetrieveResponse;
  currency: string;
  isUpdatingStatus: boolean;
  onActivate: () => void;
  onToggleFreeze: (freeze: boolean) => void;
  onPay: () => void;
  onEditLimits: () => void;
  onBlock: () => void;
  onClose: () => void;
}

export function DebitCardPanel({
  card,
  currency,
  isUpdatingStatus,
  onActivate,
  onToggleFreeze,
  onPay,
  onEditLimits,
  onBlock,
  onClose,
}: DebitCardPanelProps) {
  const isActive = card.status === 'ACTIVE';
  const isFrozen = card.status === 'FROZEN';
  const isBlocked = card.status === 'BLOCKED';
  const isClosed = card.status === 'CLOSED';
  const spendingDisabled = isBlocked || isClosed;

  const dailyLimit = card.spendingLimits?.dailyLimit ?? 0;
  const spentToday = card.spendingLimits?.spentToday ?? 0;
  const spendRatio =
    dailyLimit > 0 ? Math.min(100, (spentToday / dailyLimit) * 100) : 0;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5 space-y-4">
        <VirtualCardVisual
          kind="debit"
          lastFourDigits={card.lastFourDigits}
          expirationYearMonth={card.expirationYearMonth}
          currency={currency}
          status={card.status}
          isUpdatingStatus={isUpdatingStatus}
          onActivate={onActivate}
          onToggleFreeze={onToggleFreeze}
        />

        <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>Funding account</span>
          {card.fundingAccountNumber ? (
            <Link
              to={`/transactions?accountNumber=${encodeURIComponent(card.fundingAccountNumber)}`}
              className="inline-flex items-center gap-1 font-medium text-[#F8FAFC] tabular-nums hover:underline underline-offset-4"
            >
              {card.fundingAccountNumber}
              <ExternalLink className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />
            </Link>
          ) : (
            <span className="font-medium text-[#F8FAFC] tabular-nums">—</span>
          )}
        </div>

        {card.spendingLimits && !isClosed && (
          <div className="space-y-1.5 rounded-lg border border-white/[0.08] bg-[#161F31] p-3 text-xs">
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#94A3B8]">Spent today</span>
              <span className="font-medium text-[#F8FAFC]">
                {formatCurrency(spentToday, currency)} /{' '}
                {formatCurrency(dailyLimit, currency)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#F8FAFC]"
                style={{ width: `${spendRatio}%` }}
              />
            </div>
            <p className="text-[#94A3B8] tabular-nums">
              Per-transaction limit:{' '}
              <span className="font-medium text-[#F8FAFC]">
                {formatCurrency(card.spendingLimits.perTransactionLimit, currency)}
              </span>
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isActive && (
            <Button size="sm" onClick={onPay}>
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Pay
            </Button>
          )}

          {!spendingDisabled && (
            <Button size="sm" variant="outline" onClick={onEditLimits}>
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Limits
            </Button>
          )}

          {(isActive || isFrozen) && (
            <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs">
              <Snowflake className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span className="font-medium text-[#F8FAFC]">
                {isFrozen ? 'Frozen' : 'Freeze'}
              </span>
              <Switch
                aria-label={`Freeze debit card ending in ${card.lastFourDigits}`}
                checked={isFrozen}
                disabled={isUpdatingStatus}
                onCheckedChange={onToggleFreeze}
              />
            </div>
          )}

          {!isClosed && (
            <div className="ml-auto flex items-center gap-1">
              {!isBlocked && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                  onClick={onBlock}
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Block
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                onClick={onClose}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Close
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface CreditCardPanelProps {
  card: CreditCardRetrieveResponse;
  isUpdatingStatus: boolean;
  onActivate: () => void;
  onToggleFreeze: (freeze: boolean) => void;
  onPay: () => void;
  onRepay: () => void;
  onPayout: () => void;
  onStatements: () => void;
  onEditLimits: () => void;
  onBlock: () => void;
  onClose: () => void;
}

export function CreditCardPanel({
  card,
  isUpdatingStatus,
  onActivate,
  onToggleFreeze,
  onPay,
  onRepay,
  onPayout,
  onStatements,
  onEditLimits,
  onBlock,
  onClose,
}: CreditCardPanelProps) {
  const currency = card.currency || 'USD';
  const isActive = card.status === 'ACTIVE';
  const isFrozen = card.status === 'FROZEN';
  const isBlocked = card.status === 'BLOCKED';
  const isClosed = card.status === 'CLOSED';
  const spendingDisabled = isBlocked || isClosed;

  const rawBalance = card.balance ?? 0;
  const amountOwed = Math.max(0, rawBalance);
  const creditSurplus = rawBalance < 0 ? Math.abs(rawBalance) : 0;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5 space-y-4">
        <VirtualCardVisual
          kind="credit"
          lastFourDigits={card.lastFourDigits}
          expirationYearMonth={card.expirationYearMonth}
          currency={currency}
          status={card.status}
          isUpdatingStatus={isUpdatingStatus}
          onActivate={onActivate}
          onToggleFreeze={onToggleFreeze}
        />

        {/* Credit account number + quick link to transactions */}
        {card.creditAccountNumber && (
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>Credit account</span>
            <Link
              to={`/transactions?accountNumber=${encodeURIComponent(card.creditAccountNumber)}`}
              className="inline-flex items-center gap-1 font-medium text-[#F8FAFC] tabular-nums hover:underline underline-offset-4"
            >
              {card.creditAccountNumber}
              <ExternalLink className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Amount owed + Available credit (never a deposit-style "balance") */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.08] bg-[#161F31] p-3.5">
          <div>
            <p className="text-xs text-[#94A3B8]">Amount owed</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {formatCurrency(amountOwed, currency)}
            </p>
            {creditSurplus > 0 && (
              <p className="mt-0.5 text-xs font-medium text-[#10B981] tabular-nums">
                Credit balance: +{formatCurrency(creditSurplus, currency)}
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-[#94A3B8]">Available credit</p>
            <p className="mt-0.5 text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {formatCurrency(card.availableCredit, currency)}
            </p>
            <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
              Limit {formatCurrency(card.creditLimit, currency)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] tabular-nums">
          <span>
            APR:{' '}
            <strong className="font-medium text-[#F8FAFC]">
              {formatPercent((card.annualInterestRate ?? 0) * 100)}
            </strong>
          </span>
          {card.nextStatementDate && !isClosed && (
            <span>
              Next statement:{' '}
              <strong className="font-medium text-[#F8FAFC]">
                {formatDateOnly(card.nextStatementDate)}
              </strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {/* Card-spending controls: only when not BLOCKED and not CLOSED */}
          {isActive && (
            <Button size="sm" onClick={onPay}>
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Pay
            </Button>
          )}

          {/* Underlying credit-account actions: remain available on BLOCKED cards! */}
          {!isClosed && amountOwed > 0 && (
            <Button size="sm" variant="outline" onClick={onRepay}>
              Repay
            </Button>
          )}

          {!isClosed && creditSurplus > 0 && (
            <Button size="sm" variant="outline" onClick={onPayout}>
              Payout
            </Button>
          )}

          <Button size="sm" variant="outline" onClick={onStatements}>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Statements
          </Button>

          {!spendingDisabled && (
            <Button size="sm" variant="outline" onClick={onEditLimits}>
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Limits
            </Button>
          )}

          {(isActive || isFrozen) && (
            <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs">
              <Snowflake className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span className="font-medium text-[#F8FAFC]">
                {isFrozen ? 'Frozen' : 'Freeze'}
              </span>
              <Switch
                aria-label={`Freeze credit card ending in ${card.lastFourDigits}`}
                checked={isFrozen}
                disabled={isUpdatingStatus}
                onCheckedChange={onToggleFreeze}
              />
            </div>
          )}

          {!isClosed && (
            <div className="ml-auto flex items-center gap-1">
              {!isBlocked && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                  onClick={onBlock}
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Block
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                onClick={onClose}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Close
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
