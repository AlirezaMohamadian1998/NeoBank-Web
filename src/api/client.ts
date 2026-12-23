export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly errors: Record<string, string>;
  readonly retryAfterSeconds?: number;
  readonly isNetworkError: boolean;
  readonly isUncertain: boolean;

  constructor(options: {
    status: number;
    title?: string;
    detail?: string;
    errors?: Record<string, string>;
    retryAfterSeconds?: number;
    isNetworkError?: boolean;
    isUncertain?: boolean;
  }) {
    const message = options.detail || options.title || `Request failed (${options.status})`;
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.title = options.title || 'Request failed';
    this.detail = options.detail || message;
    this.errors = options.errors ?? {};
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isUncertain = options.isUncertain ?? false;
  }

  /** Definitive 4xx (excluding 429) where server confirmed the request was rejected. */
  get isDefinitiveClientError(): boolean {
    return this.status >= 400 && this.status < 500 && this.status !== 429;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Generates a 32-character lowercase hex Idempotency-Key using crypto.getRandomValues.
 */
export function generateIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }

  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    const diffSeconds = Math.ceil((parsedDate - Date.now()) / 1000);
    return Math.max(0, diffSeconds);
  }

  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

let csrfPromise: Promise<void> | null = null;

export async function ensureCsrfToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh) {
    const existing = getCookie('XSRF-TOKEN');
    if (existing) return existing;
  }

  if (!csrfPromise) {
    csrfPromise = fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'include',
    })
      .then(() => undefined)
      .finally(() => {
        csrfPromise = null;
      });
  }

  await csrfPromise;
  return getCookie('XSRF-TOKEN');
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized() {
  for (const listener of unauthorizedListeners) {
    listener();
  }
}

type ApiActivityListener = () => void;
const apiActivityListeners = new Set<ApiActivityListener>();
const ACTIVITY_EXCLUDED_PATHS = new Set(['/api/auth/logout', '/api/auth/csrf']);

export function onApiActivity(listener: ApiActivityListener): () => void {
  apiActivityListeners.add(listener);
  return () => {
    apiActivityListeners.delete(listener);
  };
}

function notifyApiActivity() {
  for (const listener of apiActivityListeners) {
    listener();
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<
    string,
    string | number | boolean | (string | number | boolean)[] | undefined | null
  >;
  headers?: Record<string, string>;
  /** Pass a caller-managed 32-char hex key for idempotent endpoints. */
  idempotencyKey?: string;
  /** If true and no idempotencyKey is provided, generates one automatically. */
  idempotent?: boolean;
  /** Skip the global 401 redirect handler (used on login / auth-probe). */
  skipUnauthorizedHandler?: boolean;
  signal?: AbortSignal;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function buildUrl(path: string, query?: ApiRequestOptions['query']): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          params.append(key, String(item));
        }
      }
    } else if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('Retry-After'));
  let problem: ProblemDetail | null = null;

  try {
    const contentType = response.headers.get('Content-Type') ?? '';
    if (contentType.includes('json')) {
      problem = (await response.json()) as ProblemDetail;
    }
  } catch {
    problem = null;
  }

  const status = problem?.status ?? response.status;
  const isServerError = status >= 500;

  const fallbackTitle = isServerError
    ? 'Server error'
    : status === 429
      ? 'Too many requests'
      : 'Request failed';

  const fallbackDetail =
    status === 429
      ? 'Too many requests. Please wait a moment and try again.'
      : status === 503
        ? 'The server is temporarily unavailable. Please try again in a moment.'
        : isServerError
          ? 'The server could not finish your request right now. Please try again in a moment.'
          : 'Something went wrong. Please try again.';

  return new ApiError({
    status,
    title: problem?.title || fallbackTitle,
    detail: problem?.detail || fallbackDetail,
    errors: problem?.errors ?? {},
    retryAfterSeconds,
    isNetworkError: false,
    isUncertain: isServerError,
  });
}

export async function apiRequest<T = void>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const url = buildUrl(path, options.query);
  const isMutating = MUTATING_METHODS.has(method);
  const idempotencyKey =
    options.idempotencyKey ?? (options.idempotent ? generateIdempotencyKey() : undefined);

  const execute = async (attempt: number): Promise<T> => {
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
      ...options.headers,
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    if (isMutating) {
      const xsrf = await ensureCsrfToken();
      if (xsrf) {
        headers['X-XSRF-TOKEN'] = xsrf;
      }
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        credentials: 'include',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: options.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      throw new ApiError({
        status: 0,
        title: 'Connection interrupted',
        detail:
          'We could not confirm whether your request reached NeoBank. Check your connection and try again.',
        isNetworkError: true,
        isUncertain: true,
      });
    }

    // Auto-refresh stale CSRF token once on 403 for mutating requests (preserving Idempotency-Key)
    if (response.status === 403 && isMutating && attempt === 0) {
      await ensureCsrfToken(true);
      return execute(1);
    }

    // Handle 503 with Retry-After: retry at most once quietly with the exact same Idempotency-Key.
    // On 503 WITHOUT Retry-After (e.g. FX provider unavailable), fail immediately.
    if (response.status === 503) {
      const retryAfterHeader = response.headers.get('Retry-After');
      if (retryAfterHeader !== null && attempt === 0) {
        const retrySeconds = parseRetryAfterSeconds(retryAfterHeader);
        const delayMs = Math.min(Math.max((retrySeconds ?? 1) * 1000, 300), 8000);
        await sleep(delayMs);
        return execute(1);
      }
      throw await parseErrorResponse(response);
    }

    if (response.status === 401) {
      const apiErr = await parseErrorResponse(response);
      if (!options.skipUnauthorizedHandler) {
        notifyUnauthorized();
      }
      throw apiErr;
    }

    if (response.status < 500 && !ACTIVITY_EXCLUDED_PATHS.has(path)) {
      notifyApiActivity();
    }

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    if (response.status === 204 || response.status === 202) {
      const text = await response.text();
      if (!text) return undefined as T;
      try {
        return JSON.parse(text) as T;
      } catch {
        return undefined as T;
      }
    }

    const contentType = response.headers.get('Content-Type') ?? '';
    if (!contentType.includes('json')) {
      return undefined as T;
    }

    return (await response.json()) as T;
  };

  return execute(0);
}
