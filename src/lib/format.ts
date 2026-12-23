export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'TRY';

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP', 'TRY'] as const;

export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = 'USD',
  options?: Intl.NumberFormatOptions,
): string {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    ...options,
  }).format(safeValue);
}

export function formatSignedCurrency(
  amount: number | string | null | undefined,
  currency: string = 'USD',
  direction: 'CREDIT' | 'DEBIT',
): string {
  const numeric = Math.abs(typeof amount === 'string' ? Number(amount) : (amount ?? 0));
  const formatted = formatCurrency(numeric, currency);
  return direction === 'CREDIT' ? `+${formatted}` : `−${formatted}`;
}

export function formatNumber(
  value: number | string | null | undefined,
  options?: Intl.NumberFormatOptions,
): string {
  const numeric = typeof value === 'string' ? Number(value) : (value ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', options).format(safeValue);
}

export function formatPercent(rate: number | string | null | undefined, fractionDigits = 2): string {
  const numeric = typeof rate === 'string' ? Number(rate) : (rate ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safeValue)}%`;
}

/**
 * Formats a date-only string ("2026-12-09") without local-timezone drift.
 * Always splits into (year, month, day) and formats with timeZone: 'UTC'.
 */
export function formatDateOnly(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/**
 * Formats an event timestamp in the user's local timezone with 24-hour clock.
 */
export function formatTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/**
 * Formats an authorization expiry timestamp as a plain short date (e.g. "Dec 12").
 */
export function formatShortDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Formats "YYYY-MM" (e.g. "2029-12") as "12/29".
 */
export function formatCardExpiry(yearMonth: string | null | undefined): string {
  if (!yearMonth) return '—';
  const match = /^(\d{4})-(\d{2})/.exec(yearMonth);
  if (!match) return yearMonth;
  return `${match[2]}/${match[1].slice(2)}`;
}

export function formatAccountNumber(accountNumber: string | null | undefined): string {
  if (!accountNumber) return '—';
  return accountNumber;
}

/**
 * Converts a YYYY-MM-DD date input to a UTC ISO instant (start or end of day),
 * clamped to the current time so APIs that reject future instants succeed.
 */
export function buildPastInstant(dateStr: string, endOfDay: boolean): string {
  const candidate = new Date(
    `${dateStr}T${endOfDay ? '23:59:59' : '00:00:00'}Z`,
  );
  const now = new Date();
  return (candidate > now ? now : candidate).toISOString();
}
