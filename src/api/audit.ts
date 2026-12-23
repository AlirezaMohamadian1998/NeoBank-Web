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
  return JSON.stringify(value);
}

/**
 * Safely parses `AuditEventResponse.details` (JSON string) into human-readable
 * entries, highlighting `from -> to` transitions when present.
 */
export function parseAuditDetails(
  raw: string | null | undefined,
): ParsedAuditDetailEntry[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return [{ key: 'details', label: 'Details', value: formatDetailScalar(parsed) }];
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
  } catch {
    return [{ key: 'details', label: 'Details', value: raw }];
  }
}
