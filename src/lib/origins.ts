function normalizeOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

function normalizePath(path: string): string {
  if (!path) return '/';
  return path.startsWith('/') ? path : `/${path}`;
}

export const ADMIN_ORIGIN = normalizeOrigin(import.meta.env.VITE_ADMIN_ORIGIN);
export const CUSTOMER_ORIGIN = normalizeOrigin(
  import.meta.env.VITE_CUSTOMER_ORIGIN,
);

const CURRENT_ORIGIN =
  typeof window !== 'undefined' ? window.location.origin : '';

/**
 * True when `VITE_ADMIN_ORIGIN` is configured and the app is currently loaded
 * on that Admin origin.
 */
export const isAdminOrigin = Boolean(
  ADMIN_ORIGIN && CURRENT_ORIGIN === ADMIN_ORIGIN,
);

/**
 * True when `VITE_ADMIN_ORIGIN` is configured and differs from the current
 * origin (i.e., we are on the Customer origin with an isolated Admin origin).
 */
export const hasSeparateAdminOrigin = Boolean(
  ADMIN_ORIGIN && CURRENT_ORIGIN !== ADMIN_ORIGIN,
);

/**
 * True when `VITE_CUSTOMER_ORIGIN` is configured and differs from the current
 * origin.
 */
export const hasSeparateCustomerOrigin = Boolean(
  CUSTOMER_ORIGIN && CURRENT_ORIGIN !== CUSTOMER_ORIGIN,
);

export function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Returns `${VITE_ADMIN_ORIGIN}${path}` when `VITE_ADMIN_ORIGIN` is set and
 * different from the current origin; otherwise returns `path`.
 */
export function adminUrl(path: string): string {
  const normalized = normalizePath(path);
  if (ADMIN_ORIGIN && CURRENT_ORIGIN !== ADMIN_ORIGIN) {
    return `${ADMIN_ORIGIN}${normalized}`;
  }
  return normalized;
}

/**
 * Returns `${VITE_CUSTOMER_ORIGIN}${path}` when `VITE_CUSTOMER_ORIGIN` is set
 * and different from the current origin; otherwise returns `path`.
 */
export function customerUrl(path: string): string {
  const normalized = normalizePath(path);
  if (CUSTOMER_ORIGIN && CURRENT_ORIGIN !== CUSTOMER_ORIGIN) {
    return `${CUSTOMER_ORIGIN}${normalized}`;
  }
  return normalized;
}
