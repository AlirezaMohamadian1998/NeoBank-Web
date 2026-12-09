import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#0F172A] text-white',
        secondary: 'bg-[#F1F5F9] text-[#475569]',
        sky: 'bg-[#F0F9FF] text-[#0369A1] ring-1 ring-inset ring-sky-200/80',
        amber: 'bg-[#FFFBEB] text-[#B45309] ring-1 ring-inset ring-amber-200/80',
        rose: 'bg-[#FFF1F2] text-[#BE123C] ring-1 ring-inset ring-rose-200/80',
        slate: 'bg-[#F1F5F9] text-[#475569] ring-1 ring-inset ring-slate-200/80',
        emerald: 'bg-[#ECFDF5] text-[#047857] ring-1 ring-inset ring-emerald-200/80',
        outline: 'border border-[#E2E8F0] bg-white text-[#475569]',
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
