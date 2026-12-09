import { ShieldCheck, Snowflake } from 'lucide-react';
import { formatCardExpiry } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface VirtualCardVisualProps {
  kind: 'debit' | 'credit';
  lastFourDigits?: string;
  expirationYearMonth?: string;
  currency?: string;
  status?: string;
  isUpdatingStatus?: boolean;
  onActivate?: () => void;
  onToggleFreeze?: (freeze: boolean) => void;
}

export function VirtualCardVisual({
  kind,
  lastFourDigits = '••••',
  expirationYearMonth,
  currency = 'USD',
  status = 'ACTIVE',
  isUpdatingStatus = false,
  onActivate,
  onToggleFreeze,
}: VirtualCardVisualProps) {
  const isInactive = status === 'INACTIVE';
  const isFrozen = status === 'FROZEN';
  const isTerminal = status === 'BLOCKED' || status === 'CLOSED';

  return (
    <div
      className={cn(
        'relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl text-white shadow-sm ring-1 ring-slate-900/10 select-none',
        isTerminal && 'grayscale opacity-80',
      )}
    >
      {/* Background card art — ONLY this layer blurs when FROZEN */}
      <div
        className={cn(
          'absolute inset-0 transition-all duration-300',
          kind === 'debit' ? 'card-art-debit' : 'card-art-credit',
          isFrozen && 'blur-md scale-105',
        )}
        aria-hidden="true"
      />

      {/* Subtle dark scrim when frozen so foreground text & controls remain full contrast */}
      {isFrozen && (
        <div
          className="absolute inset-0 bg-slate-950/35"
          aria-hidden="true"
        />
      )}

      {/* Foreground content — always crisp, full contrast, full opacity */}
      <div className="relative z-10 flex h-full flex-col justify-between p-5">
        {/* Top row: NeoBank mark + card kind + status / currency */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-xs font-bold ring-1 ring-white/25">
              N
            </span>
            <div>
              <p className="text-sm font-semibold leading-none tracking-tight">
                NeoBank
              </p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-white/75">
                {kind === 'debit' ? 'Debit' : 'Credit'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={status} />
            <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold tracking-wide text-white ring-1 ring-white/20">
              {currency}
            </span>
          </div>
        </div>

        {/* Middle action strip for INACTIVE or FROZEN */}
        {isInactive && onActivate && (
          <div className="my-auto flex items-center justify-between gap-3 rounded-xl bg-slate-950/55 px-3.5 py-2.5 ring-1 ring-white/20 backdrop-blur-xs">
            <div className="text-xs text-white/90">
              <p className="font-semibold text-white">Card inactive</p>
              <p className="text-white/75">Activate to start spending</p>
            </div>
            <Button
              size="sm"
              className="bg-white text-[#0F172A] hover:bg-slate-100 shrink-0"
              disabled={isUpdatingStatus}
              onClick={onActivate}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {isUpdatingStatus ? 'Activating...' : 'Activate'}
            </Button>
          </div>
        )}

        {isFrozen && onToggleFreeze && (
          <div className="my-auto flex items-center justify-between gap-3 rounded-xl bg-slate-950/65 px-3.5 py-2.5 ring-1 ring-sky-300/35">
            <div className="flex items-center gap-2 text-xs">
              <Snowflake className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold text-white">Card frozen</p>
                <p className="text-white/80">Temporary hold on purchases</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-white">Unfreeze</span>
              <Switch
                aria-label="Unfreeze card"
                checked={false}
                disabled={isUpdatingStatus}
                onCheckedChange={() => onToggleFreeze(false)}
                className="data-[state=unchecked]:bg-sky-400/80"
              />
            </div>
          </div>
        )}

        {/* Bottom row: masked PAN + expiry */}
        <div className="flex items-end justify-between gap-4">
          <p className="font-medium tracking-[0.16em] text-base sm:text-lg tabular-nums text-white">
            •••• •••• •••• {lastFourDigits}
          </p>
          <div className="text-right shrink-0">
            <p className="text-[10px] uppercase tracking-wider text-white/65">
              Expires
            </p>
            <p className="text-sm font-semibold tabular-nums text-white">
              {formatCardExpiry(expirationYearMonth)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
