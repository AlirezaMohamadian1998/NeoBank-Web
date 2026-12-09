import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-lg border p-4 text-sm [&>svg~*]:pl-7 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:h-4 [&>svg]:w-4',
  {
    variants: {
      variant: {
        default: 'border-white/[0.08] bg-[#161F31] text-[#F8FAFC]',
        destructive:
          'border-[#FB7185]/25 bg-[rgba(251,113,133,0.12)] text-[#FB7185] [&>svg]:text-[#FB7185]',
        warning:
          'border-[#FBBF24]/25 bg-[rgba(251,191,36,0.12)] text-[#FBBF24] [&>svg]:text-[#FBBF24]',
        info: 'border-[#38BDF8]/25 bg-[rgba(56,189,248,0.12)] text-[#38BDF8] [&>svg]:text-[#38BDF8]',
        success:
          'border-[#10B981]/25 bg-[rgba(16,185,129,0.12)] text-[#10B981] [&>svg]:text-[#10B981]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = 'Alert';

export const AlertTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    className={cn('mb-1 font-semibold leading-none tracking-tight', className)}
    {...props}
  />
));
AlertTitle.displayName = 'AlertTitle';

export const AlertDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('text-sm leading-relaxed', className)} {...props} />
));
AlertDescription.displayName = 'AlertDescription';
