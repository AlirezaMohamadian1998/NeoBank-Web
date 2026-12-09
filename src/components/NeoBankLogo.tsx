import { cn } from '@/lib/utils';

interface NeoBankLogoProps {
  className?: string;
  inverted?: boolean;
}

export function NeoBankLogo({ className, inverted = false }: NeoBankLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-lg font-bold text-sm tracking-tight',
          inverted
            ? 'bg-white/15 text-white ring-1 ring-white/25'
            : 'bg-[#0F172A] text-white',
        )}
        aria-hidden="true"
      >
        N
      </span>
      <span
        className={cn(
          'text-lg font-semibold tracking-tight',
          inverted ? 'text-white' : 'text-[#0F172A]',
        )}
      >
        NeoBank
      </span>
    </div>
  );
}
