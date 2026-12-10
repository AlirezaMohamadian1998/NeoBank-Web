import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Landmark,
  Percent,
  RotateCcw,
} from 'lucide-react';
import type { TransactionHistoryItem } from '@/api/accounts';
import { getTransactionTypeLabel } from '@/lib/enums';
import { formatCurrency, formatSignedCurrency, formatTimestamp } from '@/lib/format';
import { cn } from '@/lib/utils';

export function getTransactionSummarySubtitle(item: TransactionHistoryItem): string {
  const anyItem = item as Record<string, unknown>;
  if (typeof anyItem.counterpartyName === 'string' && anyItem.counterpartyName) {
    return item.direction === 'CREDIT'
      ? `From ${anyItem.counterpartyName}`
      : `To ${anyItem.counterpartyName}`;
  }
  if (typeof anyItem.merchantName === 'string' && anyItem.merchantName) {
    const cardSuffix =
      typeof anyItem.cardLastFourDigits === 'string'
        ? ` · •••• ${anyItem.cardLastFourDigits}`
        : '';
    return `${anyItem.merchantName}${cardSuffix}`;
  }
  if (typeof anyItem.cardholderName === 'string' && anyItem.cardholderName) {
    const cardSuffix =
      typeof anyItem.cardLastFourDigits === 'string'
        ? ` · •••• ${anyItem.cardLastFourDigits}`
        : '';
    return `${anyItem.cardholderName}${cardSuffix}`;
  }
  if (typeof anyItem.loanReference === 'string' && anyItem.loanReference) {
    return `Loan ${anyItem.loanReference.slice(0, 8)}`;
  }
  if (item.accountNumber) {
    return `Account ${item.accountNumber}`;
  }
  return '';
}

function TransactionIcon({ item }: { item: TransactionHistoryItem }) {
  const isCredit = item.direction === 'CREDIT';
  const type = item.transactionType ?? '';

  let Icon = isCredit ? ArrowDownLeft : ArrowUpRight;
  if (type === 'CARD_PURCHASE') Icon = CreditCard;
  else if (type === 'CARD_REFUND') Icon = RotateCcw;
  else if (type.startsWith('LOAN_')) Icon = Landmark;
  else if (type === 'SAVINGS_INTEREST' || type.includes('INTEREST')) Icon = Percent;

  return (
    <div
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
        isCredit
          ? 'bg-[rgba(16,185,129,0.14)] text-[#10B981]'
          : 'bg-[#161F31] text-[#94A3B8]',
      )}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </div>
  );
}

interface TransactionRowProps {
  item: TransactionHistoryItem;
  accountStatus?: string;
  onSelect?: (item: TransactionHistoryItem) => void;
}

function StatusDot({ status }: { status?: string }) {
  if (!status) return null;
  const dotClass =
    status === 'ACTIVE'
      ? 'bg-[#10B981]'
      : status === 'FROZEN'
        ? 'bg-[#38BDF8]'
        : 'bg-[#FB7185]';
  const label =
    status === 'FROZEN' ? 'Frozen' : status === 'CLOSED' ? 'Closed' : null;

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className={cn('h-1.5 w-1.5 rounded-full', dotClass)}
        aria-hidden="true"
      />
      {label && <span className="text-[11px] text-[#94A3B8]">{label}</span>}
    </span>
  );
}

export function TransactionRow({
  item,
  accountStatus,
  onSelect,
}: TransactionRowProps) {
  const isCredit = item.direction === 'CREDIT';
  const label = getTransactionTypeLabel(item.transactionType);
  const subtitle = getTransactionSummarySubtitle(item);
  const formattedAmount = formatSignedCurrency(
    item.appliedAmount,
    item.accountCurrency ?? 'USD',
    isCredit ? 'CREDIT' : 'DEBIT',
  );
  const hasConversion =
    item.requestedCurrency &&
    item.accountCurrency &&
    item.requestedCurrency !== item.accountCurrency;

  const content = (
    <>
      {/* Desktop (>= 768px): scannable multi-column row */}
      <div className="hidden md:grid md:grid-cols-[auto_1.2fr_1.4fr_auto_auto] md:items-center md:gap-4 w-full text-left">
        <TransactionIcon item={item} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[#F8FAFC]">{label}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-[#94A3B8] tabular-nums">
            <StatusDot status={accountStatus} />
            <span className="truncate">{item.accountNumber}</span>
          </p>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm text-[#94A3B8]">{subtitle || '—'}</p>
        </div>
        <div className="text-right text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
          {formatTimestamp(item.createdAt)}
        </div>
        <div className="text-right tabular-nums whitespace-nowrap min-w-[110px]">
          <p
            className={cn(
              'text-sm font-semibold',
              isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]',
            )}
          >
            {formattedAmount}
          </p>
          {hasConversion && (
            <p className="text-xs text-[#94A3B8]">
              {formatCurrency(item.requestedAmount, item.requestedCurrency)}
            </p>
          )}
        </div>
      </div>

      {/* Mobile (< 768px): compact two-line row */}
      <div className="flex w-full items-center gap-3 md:hidden text-left">
        <TransactionIcon item={item} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-medium text-[#F8FAFC]">{label}</p>
            <p
              className={cn(
                'shrink-0 text-sm font-semibold tabular-nums',
                isCredit ? 'text-[#10B981]' : 'text-[#F8FAFC]',
              )}
            >
              {formattedAmount}
            </p>
          </div>
          <div className="flex items-baseline justify-between gap-2 text-xs text-[#94A3B8]">
            <p className="flex items-center gap-1.5 truncate min-w-0">
              <StatusDot status={accountStatus} />
              <span className="truncate">{subtitle || item.accountNumber}</span>
            </p>
            <p className="shrink-0 tabular-nums">{formatTimestamp(item.createdAt)}</p>
          </div>
        </div>
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="w-full cursor-pointer px-4 py-3.5 transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F8FAFC]"
      >
        {content}
      </button>
    );
  }

  return <div className="w-full px-4 py-3.5">{content}</div>;
}
