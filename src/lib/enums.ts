export type StatusTone = 'none' | 'sky' | 'amber' | 'rose' | 'slate';

export interface StatusMeta {
  label: string;
  tone: StatusTone;
  /** True only for statuses that need attention (normal steady states return false). */
  showBadge: boolean;
}

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  CURRENT: 'Current',
  SAVINGS: 'Savings',
};

export const CURRENCY_LABELS: Record<string, string> = {
  USD: 'US Dollar (USD)',
  EUR: 'Euro (EUR)',
  GBP: 'British Pound (GBP)',
  TRY: 'Turkish Lira (TRY)',
};

export const ENTRY_DIRECTION_LABELS: Record<string, string> = {
  CREDIT: 'Money in',
  DEBIT: 'Money out',
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  TRANSFER: 'Transfer',
  LOAN_DISBURSEMENT: 'Loan disbursement',
  LOAN_REPAYMENT: 'Loan repayment',
  LOAN_INTEREST: 'Loan interest',
  LOAN_LATE_FEE: 'Loan late fee',
  LOAN_PENALTY_INTEREST: 'Loan penalty interest',
  LOAN_PAYOFF: 'Loan payoff',
  CARD_PURCHASE: 'Card purchase',
  CARD_REFUND: 'Card refund',
  CREDIT_CARD_REPAYMENT: 'Credit card repayment',
  CREDIT_CARD_INTEREST: 'Credit card interest',
  CREDIT_CARD_PAYOUT: 'Credit card payout',
  CREDIT_CARD_LATE_FEE: 'Credit card late fee',
  SAVINGS_INTEREST: 'Savings interest',
  ACCOUNT_CLOSING_PAYOUT: 'Account closing payout',
};

export const LOAN_REPAYMENT_SCOPE_LABELS: Record<string, string> = {
  DUE_AND_OVERDUE: 'Due and overdue installments',
  DUE_OVERDUE_AND_CURRENT: 'Due, overdue, and current installment',
};

export const LOAN_REPAYMENT_SCOPE_DESCRIPTIONS: Record<string, string> = {
  DUE_AND_OVERDUE: 'Covers past-due fees, overdue installments, and any installment due today.',
  DUE_OVERDUE_AND_CURRENT: 'Also applies toward the current upcoming installment.',
};

/**
 * Status metadata following NeoBank Design System:
 * - No badge for normal steady states (ACTIVE, COMPLETED, CAPTURED, PAID, SCHEDULED, PAID_OFF)
 * - FROZEN -> Sky
 * - PENDING / AUTHORIZED / DUE -> Amber
 * - BLOCKED / OVERDUE -> Rose
 * - CLOSED / INACTIVE / RELEASED / EXPIRED / REVERSED / REFUNDED -> Slate
 */
const STATUS_MAP: Record<string, StatusMeta> = {
  // Normal steady states — no badge in lists
  ACTIVE: { label: 'Active', tone: 'none', showBadge: false },
  COMPLETED: { label: 'Completed', tone: 'none', showBadge: false },
  CAPTURED: { label: 'Captured', tone: 'none', showBadge: false },
  PAID: { label: 'Paid', tone: 'none', showBadge: false },
  SCHEDULED: { label: 'Scheduled', tone: 'none', showBadge: false },
  PAID_OFF: { label: 'Paid off', tone: 'none', showBadge: false },

  // Attention states
  FROZEN: { label: 'Frozen', tone: 'sky', showBadge: true },

  PENDING: { label: 'Pending', tone: 'amber', showBadge: true },
  AUTHORIZED: { label: 'Authorized', tone: 'amber', showBadge: true },
  DUE: { label: 'Due', tone: 'amber', showBadge: true },

  BLOCKED: { label: 'Blocked', tone: 'rose', showBadge: true },
  OVERDUE: { label: 'Overdue', tone: 'rose', showBadge: true },

  CLOSED: { label: 'Closed', tone: 'slate', showBadge: true },
  INACTIVE: { label: 'Inactive', tone: 'slate', showBadge: true },
  RELEASED: { label: 'Released', tone: 'slate', showBadge: true },
  EXPIRED: { label: 'Expired', tone: 'slate', showBadge: true },
  REVERSED: { label: 'Reversed', tone: 'slate', showBadge: true },
  REFUNDED: { label: 'Refunded', tone: 'slate', showBadge: true },
};

export function getStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) {
    return { label: 'Unknown', tone: 'slate', showBadge: false };
  }
  return (
    STATUS_MAP[status] ?? {
      label: status
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/^\w/, (c) => c.toUpperCase()),
      tone: 'slate',
      showBadge: true,
    }
  );
}

export function getTransactionTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Transaction';
  return TRANSACTION_TYPE_LABELS[type] ?? type.toLowerCase().replace(/_/g, ' ');
}

export function getAccountTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Account';
  return ACCOUNT_TYPE_LABELS[type] ?? type;
}

export function getRepaymentScopeLabel(scope: string | null | undefined): string {
  if (!scope) return '';
  return LOAN_REPAYMENT_SCOPE_LABELS[scope] ?? scope;
}

export function getAccountStatusDotClass(status: string | null | undefined): string {
  if (status === 'ACTIVE') return 'bg-[#10B981]';
  if (status === 'FROZEN') return 'bg-[#38BDF8]';
  return 'bg-[#FB7185]';
}

export function getAccountStatusSuffix(status: string | null | undefined): string {
  if (status === 'FROZEN') return ' · Frozen';
  if (status === 'CLOSED') return ' · Closed';
  return '';
}
