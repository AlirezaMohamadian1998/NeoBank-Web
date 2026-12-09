import { cn } from '@/lib/utils';

interface NeoBankLogoProps {
  className?: string;
}

export function NeoBankLogo({ className }: NeoBankLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#090D16] font-bold text-sm tracking-tight shadow-xs"
        aria-hidden="true"
      >
        N
      </span>
      <span className="text-lg font-semibold tracking-tight text-[#F8FAFC]">
        NeoBank
      </span>
    </div>
  );
}
