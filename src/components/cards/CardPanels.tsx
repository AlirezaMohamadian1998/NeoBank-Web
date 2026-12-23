import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Ban,
  ExternalLink,
  FileText,
  RefreshCw,
  SlidersHorizontal,
  Snowflake,
  Trash2,
} from 'lucide-react';
import type {
  CreditCardRetrieveResponse,
  DebitCardRetrieveResponse,
} from '@/api/cards';
import type { CreditAccountResponse } from '@/api/creditAccounts';
import { formatCurrency, formatDateOnly, formatPercent } from '@/lib/format';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { VirtualCardVisual } from '@/components/cards/VirtualCardVisual';

export function sortActiveDebitCards(
  cards: DebitCardRetrieveResponse[],
): DebitCardRetrieveResponse[] {
  return cards
    .filter((c) => c.status === 'ACTIVE')
    .sort(
      (a, b) =>
        (b.spendingLimits?.spentToday ?? 0) -
        (a.spendingLimits?.spentToday ?? 0),
    );
}

export function sortActiveCreditCards(
  cards: CreditCardRetrieveResponse[],
  creditAccountByNumber?: Map<string, CreditAccountResponse>,
): CreditCardRetrieveResponse[] {
  return cards
    .filter((c) => c.status === 'ACTIVE')
    .sort((a, b) => {
      if (creditAccountByNumber) {
        const accA = a.creditAccountNumber
          ? creditAccountByNumber.get(a.creditAccountNumber)
          : undefined;
        const accB = b.creditAccountNumber
          ? creditAccountByNumber.get(b.creditAccountNumber)
          : undefined;
        const owedDiff =
          Math.max(0, accB?.balance ?? 0) - Math.max(0, accA?.balance ?? 0);
        if (owedDiff !== 0) return owedDiff;
      }
      return (
        (b.spendingLimits?.spentToday ?? 0) -
        (a.spendingLimits?.spentToday ?? 0)
      );
    });
}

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
  creditAccountByNumber?: Map<string, CreditAccountResponse>,
): CreditCardRetrieveResponse[] {
  return cards
    .filter((c) => c.status !== 'CLOSED')
    .sort((a, b) => {
      const rankDiff =
        (OPEN_STATUS_RANK[a.status ?? ''] ?? 99) -
        (OPEN_STATUS_RANK[b.status ?? ''] ?? 99);
      if (rankDiff !== 0) return rankDiff;
      if (creditAccountByNumber) {
        const accA = a.creditAccountNumber
          ? creditAccountByNumber.get(a.creditAccountNumber)
          : undefined;
        const accB = b.creditAccountNumber
          ? creditAccountByNumber.get(b.creditAccountNumber)
          : undefined;
        const owedDiff =
          Math.max(0, accB?.balance ?? 0) - Math.max(0, accA?.balance ?? 0);
        if (owedDiff !== 0) return owedDiff;
      }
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
  onEditLimits,
  onBlock,
  onClose,
}: DebitCardPanelProps) {
  const isActive = card.status === 'ACTIVE';
  const isFrozen = card.status === 'FROZEN';
  const isBlocked = card.status === 'BLOCKED';
  const isClosed = card.status === 'CLOSED';
  const spendingDisabled = isBlocked || isClosed;
  const hasRow1Actions = !spendingDisabled || isFrozen;

  const dailyLimit = card.spendingLimits?.dailyLimit ?? 0;
  const spentToday = card.spendingLimits?.spentToday ?? 0;
  const spendRatio =
    dailyLimit > 0 ? Math.min(100, (spentToday / dailyLimit) * 100) : 0;

  return (
    <Card className="overflow-hidden flex flex-col">
      <CardContent className="p-5 flex-1 flex flex-col gap-4">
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

        {/* Two-row action layout */}
        <div className="mt-auto space-y-3 pt-1">
          {/* Row 1: Everyday card controls */}
          {hasRow1Actions && (
            <div className="flex flex-wrap items-center gap-2">
              {!spendingDisabled && (
                <Button size="sm" variant="outline" onClick={onEditLimits}>
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Limits
                </Button>
              )}

              {(isActive || isFrozen) && (
                <div className="inline-flex h-8 items-center gap-2 rounded-md border border-white/10 bg-[#161F31] px-2.5 text-xs">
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
            </div>
          )}

          {/* Row 2: Account link (left) + Block & Close lifecycle actions (right) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
            {card.fundingAccountNumber ? (
              <Link
                to={`/transactions?accountNumber=${encodeURIComponent(card.fundingAccountNumber)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
              >
                Account transactions
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}

            {!isClosed && (
              <div className="flex items-center gap-1 shrink-0">
                {!isBlocked && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2.5 text-xs text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                    onClick={onBlock}
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    Block
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 px-2.5 text-xs text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                  onClick={onClose}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Close
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface CreditCardPanelProps {
  card: CreditCardRetrieveResponse;
  account?: CreditAccountResponse;
  isUpdatingStatus: boolean;
  onActivate: () => void;
  onToggleFreeze: (freeze: boolean) => void;
  onRepay: () => void;
  onPayout: () => void;
  onStatements: () => void;
  onEditLimits: () => void;
  onReplace?: () => void;
  onBlock: () => void;
  onCloseCard: () => void;
}

export function CreditCardPanel({
  card,
  account,
  isUpdatingStatus,
  onActivate,
  onToggleFreeze,
  onRepay,
  onPayout,
  onStatements,
  onEditLimits,
  onReplace,
  onBlock,
  onCloseCard,
}: CreditCardPanelProps) {
  const location = useLocation();
  const currency = account?.currency || card.spendingLimits?.currency || 'USD';
  const isActive = card.status === 'ACTIVE';
  const isFrozen = card.status === 'FROZEN';
  const isBlocked = card.status === 'BLOCKED';
  const isCardClosed = card.status === 'CLOSED';
  const isAccountClosed = Boolean(account?.closedAt);
  const spendingDisabled = isBlocked || isCardClosed || isAccountClosed;
  const canReplace =
    Boolean(onReplace) && (isBlocked || isCardClosed) && !isAccountClosed;

  const rawBalance = account?.balance ?? 0;
  const amountOwed = Math.max(0, rawBalance);
  const creditSurplus = rawBalance < 0 ? Math.abs(rawBalance) : 0;

  const creditAccountPath = card.creditAccountNumber
    ? `/credit-accounts/${encodeURIComponent(card.creditAccountNumber)}`
    : null;

  return (
    <Card className="overflow-hidden flex flex-col">
      <CardContent className="p-5 flex-1 flex flex-col gap-4">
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

        {/* Credit account number linking to dedicated Credit Account view */}
        {card.creditAccountNumber && creditAccountPath && (
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>Credit account</span>
            <Link
              to={creditAccountPath}
              state={{ from: location.pathname + location.search }}
              className="inline-flex items-center gap-1 font-medium text-[#F8FAFC] tabular-nums hover:underline underline-offset-4"
            >
              {card.creditAccountNumber}
              <ExternalLink className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Amount owed + Available credit from CreditAccountResponse */}
        {account && (
          <>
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
                  {formatCurrency(account.availableCredit, currency)}
                </p>
                <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
                  Limit {formatCurrency(account.creditLimit, currency)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] tabular-nums">
              <span>
                APR:{' '}
                <strong className="font-medium text-[#F8FAFC]">
                  {formatPercent((account.annualInterestRate ?? 0) * 100)}
                </strong>
              </span>
              {account.nextStatementDate && !isAccountClosed && (
                <span>
                  Next statement:{' '}
                  <strong className="font-medium text-[#F8FAFC]">
                    {formatDateOnly(account.nextStatementDate)}
                  </strong>
                </span>
              )}
            </div>
          </>
        )}

        {/* Two-row action layout */}
        <div className="mt-auto space-y-3 pt-1">
          {/* Row 1: Everyday card & account actions */}
          <div className="flex flex-wrap items-center gap-2">
            {account && !isAccountClosed && amountOwed > 0 && (
              <Button size="sm" variant="outline" onClick={onRepay}>
                Repay
              </Button>
            )}

            {account && !isAccountClosed && creditSurplus > 0 && (
              <Button size="sm" variant="outline" onClick={onPayout}>
                Payout
              </Button>
            )}

            {account && (
              <Button size="sm" variant="outline" onClick={onStatements}>
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Statements
              </Button>
            )}

            {!spendingDisabled && (
              <Button size="sm" variant="outline" onClick={onEditLimits}>
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Limits
              </Button>
            )}

            {canReplace && (
              <Button size="sm" variant="outline" onClick={onReplace}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Replace card
              </Button>
            )}

            {(isActive || isFrozen) && !isAccountClosed && (
              <div className="inline-flex h-8 items-center gap-2 rounded-md border border-white/10 bg-[#161F31] px-2.5 text-xs">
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
          </div>

          {/* Row 2: View credit account (left) + Block & Close card lifecycle actions (right) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
            {creditAccountPath ? (
              <Link
                to={creditAccountPath}
                state={{ from: location.pathname + location.search }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] underline-offset-4 hover:underline"
              >
                View credit account
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}

            {!isCardClosed && !isAccountClosed && (
              <div className="flex items-center gap-1 shrink-0">
                {!isBlocked && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2.5 text-xs text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                    onClick={onBlock}
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    Block
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 px-2.5 text-xs text-[#FB7185] hover:bg-[rgba(251,113,133,0.14)] hover:text-[#FB7185]"
                  onClick={onCloseCard}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Close card
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
