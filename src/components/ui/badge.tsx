import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#F8FAFC] text-[#090D16]',
        secondary: 'bg-[rgba(148,163,184,0.14)] text-[#CBD5E1]',
        sky: 'bg-[rgba(56,189,248,0.14)] text-[#38BDF8] ring-1 ring-inset ring-[#38BDF8]/25',
        amber: 'bg-[rgba(251,191,36,0.14)] text-[#FBBF24] ring-1 ring-inset ring-[#FBBF24]/25',
        rose: 'bg-[rgba(251,113,133,0.14)] text-[#FB7185] ring-1 ring-inset ring-[#FB7185]/25',
        slate: 'bg-[rgba(148,163,184,0.14)] text-[#CBD5E1] ring-1 ring-inset ring-white/10',
        emerald: 'bg-[rgba(16,185,129,0.14)] text-[#10B981] ring-1 ring-inset ring-[#10B981]/25',
        outline: 'border border-white/10 bg-transparent text-[#94A3B8]',
      },
    },
    defaultVariants: {
      variant: 'slate',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
