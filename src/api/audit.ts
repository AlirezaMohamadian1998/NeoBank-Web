import { apiRequest } from './client';
import type { Schema } from './types';

export type AuditEventResponse = Schema<'AuditEventResponse'>;
export type AuditEventType = Schema<'AuditEventType'>;
export type AuditTargetType = Schema<'AuditTargetType'>;
export type PagedAuditEvents = Schema<'PagedModelAuditEventResponse'>;

export const auditApi = {
  listMyEvents: (query?: { page?: number; size?: number; sort?: string }) =>
    apiRequest<PagedAuditEvents>('/api/customers/me/audit-events', {
      method: 'GET',
      query,
    }),
};

export interface ParsedAuditDetailEntry {
  key: string;
  label: string;
  from?: string;
  to?: string;
  value?: string;
}

function humanizeKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatDetailScalar(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (
      entries.length > 0 &&
      entries.every(
        ([, v]) =>
          v === null ||
          v === undefined ||
          typeof v === 'string' ||
          typeof v === 'number' ||
          typeof v === 'boolean',
      )
    ) {
      return entries
        .map(([k, v]) => `${humanizeKey(k)}: ${v ?? '—'}`)
        .join(', ');
    }
  }
  return JSON.stringify(value);
}

/**
 * Formats `AuditEventResponse.details` into a pretty-printed string whether the
 * backend serialized it as a raw JSON object (`@JsonRawValue`) or as a JSON string.
 * Returns `null` when empty/missing.
 */
export function formatAuditDetailsRaw(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      return JSON.stringify(parsed, null, 2);
    } catch {
      return trimmed;
    }
  }
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw);
  }
}

/**
 * Safely parses `AuditEventResponse.details` (either a raw JSON object or a
 * JSON string) into human-readable entries, highlighting `from -> to`
 * transitions when present.
 */
export function parseAuditDetails(raw: unknown): ParsedAuditDetailEntry[] {
  if (raw === null || raw === undefined) return [];

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return [{ key: 'details', label: 'Details', value: trimmed }];
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return [
      { key: 'details', label: 'Details', value: formatDetailScalar(parsed) },
    ];
  }

  const obj = parsed as Record<string, unknown>;
  if ('from' in obj || 'to' in obj) {
    const entries: ParsedAuditDetailEntry[] = [
      {
        key: 'change',
        label: 'Change',
        from: formatDetailScalar(obj.from),
        to: formatDetailScalar(obj.to),
      },
    ];
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'from' || k === 'to') continue;
      entries.push({
        key: k,
        label: humanizeKey(k),
        value: formatDetailScalar(v),
      });
    }
    return entries;
  }

  return Object.entries(obj).map(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const nested = v as Record<string, unknown>;
      if ('from' in nested || 'to' in nested) {
        return {
          key: k,
          label: humanizeKey(k),
          from: formatDetailScalar(nested.from),
          to: formatDetailScalar(nested.to),
        };
      }
    }
    return {
      key: k,
      label: humanizeKey(k),
      value: formatDetailScalar(v),
    };
  });
}
