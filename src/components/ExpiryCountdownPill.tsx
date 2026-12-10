import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ExpiryCountdownPillProps {
  expiresAt: string;
  label?: string;
  onExpire?: () => void;
  className?: string;
}

function getRemainingSeconds(expiresAt: string): number {
  const target = Date.parse(expiresAt);
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - Date.now()) / 1000));
}

export function ExpiryCountdownPill({
  expiresAt,
  label = 'Quote valid for',
  onExpire,
  className,
}: ExpiryCountdownPillProps) {
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(expiresAt));

  useEffect(() => {
    setRemaining(getRemainingSeconds(expiresAt));
    let expiredFired = false;

    const timer = window.setInterval(() => {
      const next = getRemainingSeconds(expiresAt);
      setRemaining(next);
      if (next === 0 && !expiredFired) {
        expiredFired = true;
        onExpire?.();
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expiresAt, onExpire]);

  let formatted: string;
  if (remaining >= 3600) {
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    formatted = `${hours}h ${String(minutes).padStart(2, '0')}m`;
  } else {
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  const isExpired = remaining === 0;
  const isUrgent = remaining > 0 && remaining <= 30;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums ring-1 ring-inset',
        isExpired
          ? 'bg-[rgba(251,113,133,0.14)] text-[#FB7185] ring-[#FB7185]/25'
          : isUrgent
            ? 'bg-[rgba(251,191,36,0.14)] text-[#FBBF24] ring-[#FBBF24]/25'
            : 'bg-white/[0.08] text-[#F8FAFC] ring-white/10',
        className,
      )}
    >
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      {isExpired ? (
        <span>Expired</span>
      ) : (
        <span>
          {label} <strong className="font-semibold">{formatted}</strong>
        </span>
      )}
    </span>
  );
}
