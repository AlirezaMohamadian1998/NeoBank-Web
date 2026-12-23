import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Snowflake,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getStatusMeta } from '@/lib/enums';

interface StatusBadgeProps {
  status: string | null | undefined;
  /**
   * By default, normal steady states (ACTIVE, COMPLETED, CAPTURED, PAID, SCHEDULED, PAID_OFF)
   * render nothing so lists stay calm and scannable. Set `showSteady` only on detail headers
   * where an explicit status label is helpful.
   */
  showSteady?: boolean;
  className?: string;
}

export function StatusBadge({ status, showSteady = false, className }: StatusBadgeProps) {
  if (status === 'ACTIVE') {
    return null;
  }
  const meta = getStatusMeta(status);
  if (!meta.showBadge && !showSteady) {
    return null;
  }

  const variant = meta.tone === 'none' ? 'slate' : meta.tone;

  const icon =
    status === 'FROZEN' ? (
      <Snowflake className="h-3 w-3" aria-hidden="true" />
    ) : status === 'APPROVED' ||
      status === 'PAID_IN_FULL' ||
      status === 'SUCCEEDED' ? (
      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
    ) : status === 'BLOCKED' ||
      status === 'OVERDUE' ||
      status === 'DECLINED' ||
      status === 'MISSED' ||
      status === 'FAILED' ? (
      <AlertCircle className="h-3 w-3" aria-hidden="true" />
    ) : status === 'PENDING' ||
      status === 'AUTHORIZED' ||
      status === 'DUE' ||
      status === 'OPEN' ||
      status === 'PARTIALLY_PAID' ||
      status === 'RUNNING' ||
      status === 'COMPLETED_WITH_FAILURES' ? (
      <Clock className="h-3 w-3" aria-hidden="true" />
    ) : status === 'CLOSED' ||
      status === 'EXPIRED' ||
      status === 'CANCELLED' ||
      status === 'INTERRUPTED' ? (
      <XCircle className="h-3 w-3" aria-hidden="true" />
    ) : status === 'INACTIVE' ? (
      <Lock className="h-3 w-3" aria-hidden="true" />
    ) : null;

  return (
    <Badge variant={variant} className={className}>
      {icon}
      <span>{meta.label}</span>
    </Badge>
  );
}
