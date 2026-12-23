export type StatusTone = 'none' | 'sky' | 'amber' | 'rose' | 'slate' | 'emerald';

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

export const APPLICATION_KIND_LABELS: Record<string, string> = {
  LOAN: 'Personal loan',
  CREDIT_CARD: 'Credit card',
  CREDIT_LIMIT_INCREASE: 'Credit limit increase',
};

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const STATEMENT_PAYMENT_OUTCOME_LABELS: Record<string, string> = {
  PAID_IN_FULL: 'Paid in full',
  OPEN: 'Open',
  PARTIALLY_PAID: 'Partially paid',
  MISSED: 'Missed',
};

export const NOTIFICATION_KIND_LABELS: Record<string, string> = {
  TRANSACTION: 'Transaction',
  CARD_AUTHORIZATION: 'Card authorization',
  CARD_AUTHORIZATION_REVERSED: 'Authorization reversed',
  STATEMENT_ISSUED: 'Statement issued',
  STATEMENT_DUE_SOON: 'Statement due soon',
  STATEMENT_DUE_TODAY: 'Statement due today',
  INSTALLMENT_DUE_SOON: 'Installment due soon',
  COLLECTION_FAILED: 'Collection failed',
};

export const AUDIT_EVENT_TYPE_LABELS: Record<string, string> = {
  SIGN_IN: 'Signed in',
  SIGN_OUT: 'Signed out',
  SIGN_IN_FAILED: 'Sign-in failed',
  LOGIN_LOCKOUT_STARTED: 'Login lockout started',
  PASSWORD_CHANGED: 'Password changed',
  PASSWORD_RESET: 'Password reset',
  SESSION_REVOKED: 'Session revoked',
  ACCOUNT_FROZEN: 'Account frozen',
  ACCOUNT_UNFROZEN: 'Account unfrozen',
  ACCOUNT_CLOSED: 'Account closed',
  CARD_STATUS_CHANGED: 'Card status changed',
  CARD_SPENDING_LIMITS_CHANGED: 'Card spending limits updated',
  CARD_REPLACED: 'Card replaced',
  CREDIT_ACCOUNT_CLOSED: 'Credit account closed',
  CREDIT_LIMIT_CHANGED: 'Credit limit updated',
  LOAN_REPAYMENT_ACCOUNT_CHANGED: 'Loan repayment account updated',
  APPLICATION_SUBMITTED: 'Application submitted',
  APPLICATION_CANCELLED: 'Application cancelled',
  APPLICATION_APPROVED: 'Application approved',
  APPLICATION_DECLINED: 'Application declined',
  RECORD_VIEWED: 'Record viewed',
  RECORDS_SEARCHED: 'Records searched',
  DEAD_LETTERS_RETRIED: 'Dead letters retried',
};

export const AUDIT_TARGET_TYPE_LABELS: Record<string, string> = {
  SESSION: 'Session',
  CUSTOMER: 'Customer',
  ACCOUNT: 'Deposit account',
  CREDIT_ACCOUNT: 'Credit account',
  DEBIT_CARD: 'Debit card',
  CREDIT_CARD: 'Credit card',
  CREDIT_STATEMENT: 'Credit statement',
  LOAN: 'Loan',
  LOAN_INSTALLMENT: 'Loan installment',
  TRANSACTION: 'Transaction',
  INTERNAL_ACCOUNT: 'Internal account',
  MONEY_SUMMARY: 'Money summary',
  AUDIT_EVENT: 'Audit event',
  APPLICATION: 'Application',
  CREDIT_HISTORY: 'Credit history',
  CASH_FLOW: 'Cash flow',
};

export const JOB_RUN_OUTCOME_LABELS: Record<string, string> = {
  RUNNING: 'Running',
  INTERRUPTED: 'Interrupted',
  SUCCEEDED: 'Succeeded',
  COMPLETED_WITH_FAILURES: 'Completed with failures',
  FAILED: 'Failed',
};

export const SCHEDULED_JOB_LABELS: Record<string, string> = {
  CREDIT_STATEMENTS: 'Credit statements',
  PAYMENT_REMINDERS: 'Payment reminders',
  LOAN_COLLECTIONS: 'Loan collections',
  SAVINGS_INTEREST: 'Savings interest',
  CARD_AUTHORIZATION_EXPIRY: 'Card authorization expiry',
  RECONCILIATION: 'Ledger reconciliation',
  IDEMPOTENCY_CLEANUP: 'Idempotency cleanup',
  OUTBOX_CLEANUP: 'Outbox cleanup',
  NOTIFICATION_CLEANUP: 'Notification cleanup',
  PROCESSED_NOTIFICATION_EVENT_CLEANUP: 'Processed event cleanup',
  JOB_RUN_CLEANUP: 'Job run cleanup',
};

export const INTERNAL_ACCOUNT_PURPOSE_LABELS: Record<string, string> = {
  SETTLEMENT: 'Settlement',
  INTEREST_INCOME: 'Interest income',
  FEE_INCOME: 'Fee income',
  INTEREST_EXPENSE: 'Interest expense',
  FX_CLEARING: 'FX clearing',
};

/**
 * Status metadata following NeoBank Design System:
 * - No badge for normal steady states (ACTIVE, COMPLETED, CAPTURED, PAID, SCHEDULED, PAID_OFF)
 * - FROZEN / RUNNING -> Sky
 * - PENDING / AUTHORIZED / DUE / PARTIALLY_PAID / COMPLETED_WITH_FAILURES / OPEN -> Amber
 * - BLOCKED / OVERDUE / DECLINED / MISSED / FAILED -> Rose
 * - CLOSED / INACTIVE / RELEASED / EXPIRED / REVERSED / REFUNDED / CANCELLED / INTERRUPTED -> Slate
 * - APPROVED / PAID_IN_FULL / SUCCEEDED -> Emerald
 */
const STATUS_MAP: Record<string, StatusMeta> = {
  // Normal steady states — no badge in lists
  ACTIVE: { label: 'Active', tone: 'none', showBadge: false },
  COMPLETED: { label: 'Completed', tone: 'none', showBadge: false },
  CAPTURED: { label: 'Captured', tone: 'none', showBadge: false },
  PAID: { label: 'Paid', tone: 'none', showBadge: false },
  SCHEDULED: { label: 'Scheduled', tone: 'none', showBadge: false },
  PAID_OFF: { label: 'Paid off', tone: 'none', showBadge: false },

  // Positive / resolved outcomes
  APPROVED: { label: 'Approved', tone: 'emerald', showBadge: true },
  PAID_IN_FULL: { label: 'Paid in full', tone: 'emerald', showBadge: true },
  SUCCEEDED: { label: 'Succeeded', tone: 'emerald', showBadge: true },

  // Sky — temporary / active processing
  FROZEN: { label: 'Frozen', tone: 'sky', showBadge: true },
  RUNNING: { label: 'Running', tone: 'sky', showBadge: true },

  // Amber — pending / attention
  PENDING: { label: 'Pending', tone: 'amber', showBadge: true },
  AUTHORIZED: { label: 'Authorized', tone: 'amber', showBadge: true },
  DUE: { label: 'Due', tone: 'amber', showBadge: true },
  OPEN: { label: 'Open', tone: 'amber', showBadge: true },
  PARTIALLY_PAID: { label: 'Partially paid', tone: 'amber', showBadge: true },
  COMPLETED_WITH_FAILURES: {
    label: 'Partial failures',
    tone: 'amber',
    showBadge: true,
  },

  // Rose — urgent / negative / errors
  BLOCKED: { label: 'Blocked', tone: 'rose', showBadge: true },
  OVERDUE: { label: 'Overdue', tone: 'rose', showBadge: true },
  DECLINED: { label: 'Declined', tone: 'rose', showBadge: true },
  MISSED: { label: 'Missed', tone: 'rose', showBadge: true },
  FAILED: { label: 'Failed', tone: 'rose', showBadge: true },

  // Slate — neutral end-of-life / reversed
  CLOSED: { label: 'Closed', tone: 'slate', showBadge: true },
  INACTIVE: { label: 'Inactive', tone: 'slate', showBadge: true },
  RELEASED: { label: 'Released', tone: 'slate', showBadge: true },
  EXPIRED: { label: 'Expired', tone: 'slate', showBadge: true },
  REVERSED: { label: 'Reversed', tone: 'slate', showBadge: true },
  REFUNDED: { label: 'Refunded', tone: 'slate', showBadge: true },
  CANCELLED: { label: 'Cancelled', tone: 'slate', showBadge: true },
  INTERRUPTED: { label: 'Interrupted', tone: 'slate', showBadge: true },
};

function humanizeFallback(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function getStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) {
    return { label: 'Unknown', tone: 'slate', showBadge: false };
  }
  return (
    STATUS_MAP[status] ?? {
      label: humanizeFallback(status),
      tone: 'slate',
      showBadge: true,
    }
  );
}

export function getTransactionTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Transaction';
  return TRANSACTION_TYPE_LABELS[type] ?? humanizeFallback(type);
}

export function getAccountTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Account';
  return ACCOUNT_TYPE_LABELS[type] ?? humanizeFallback(type);
}

export function getRepaymentScopeLabel(scope: string | null | undefined): string {
  if (!scope) return '';
  return LOAN_REPAYMENT_SCOPE_LABELS[scope] ?? humanizeFallback(scope);
}

export function getApplicationKindLabel(kind: string | null | undefined): string {
  if (!kind) return 'Application';
  return APPLICATION_KIND_LABELS[kind] ?? humanizeFallback(kind);
}

export function getStatementOutcomeLabel(outcome: string | null | undefined): string {
  if (!outcome) return 'Open';
  return STATEMENT_PAYMENT_OUTCOME_LABELS[outcome] ?? humanizeFallback(outcome);
}

export function getNotificationKindLabel(kind: string | null | undefined): string {
  if (!kind) return 'Notification';
  return NOTIFICATION_KIND_LABELS[kind] ?? humanizeFallback(kind);
}

export function getAuditEventTypeLabel(eventType: string | null | undefined): string {
  if (!eventType) return 'Activity';
  return AUDIT_EVENT_TYPE_LABELS[eventType] ?? humanizeFallback(eventType);
}

export function getAuditTargetTypeLabel(targetType: string | null | undefined): string {
  if (!targetType) return '';
  return AUDIT_TARGET_TYPE_LABELS[targetType] ?? humanizeFallback(targetType);
}

export function getJobRunOutcomeLabel(outcome: string | null | undefined): string {
  if (!outcome) return 'Unknown';
  return JOB_RUN_OUTCOME_LABELS[outcome] ?? humanizeFallback(outcome);
}

export function getScheduledJobLabel(job: string | null | undefined): string {
  if (!job) return 'Job';
  return SCHEDULED_JOB_LABELS[job] ?? humanizeFallback(job);
}

export function getInternalAccountPurposeLabel(
  purpose: string | null | undefined,
): string {
  if (!purpose) return 'Internal account';
  return INTERNAL_ACCOUNT_PURPOSE_LABELS[purpose] ?? humanizeFallback(purpose);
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
