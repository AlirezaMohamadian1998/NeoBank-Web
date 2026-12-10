import { CheckCircle2 } from 'lucide-react';
import { getStatusMeta } from '@/lib/enums';

export function LoanStatusIndicator({
  status,
  overdue,
}: {
  status?: string;
  overdue?: boolean;
}) {
  if (status === 'PAID_OFF') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.08] bg-[#161F31] px-2.5 py-0.5 text-xs font-medium text-[#CBD5E1]">
        <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
        <span>Paid off</span>
      </span>
    );
  }

  if (overdue) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FB7185]/[0.14] px-2.5 py-0.5 text-xs font-medium text-[#FB7185]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#FB7185] shrink-0"
          aria-hidden="true"
        />
        <span>Overdue</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.08] bg-[#161F31] px-2.5 py-0.5 text-xs font-medium text-[#F8FAFC]">
      <span
        className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
        aria-hidden="true"
      />
      <span>Active</span>
    </span>
  );
}

export function InstallmentStatusIndicator({ status }: { status?: string }) {
  if (status === 'PAID') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#10B981]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
          aria-hidden="true"
        />
        <span>Paid</span>
      </span>
    );
  }

  if (status === 'DUE') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FBBF24]/[0.14] px-2 py-0.5 text-xs font-medium text-[#FBBF24]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#FBBF24] shrink-0"
          aria-hidden="true"
        />
        <span>Due</span>
      </span>
    );
  }

  if (status === 'OVERDUE') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FB7185]/[0.14] px-2 py-0.5 text-xs font-medium text-[#FB7185]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#FB7185] shrink-0"
          aria-hidden="true"
        />
        <span>Overdue</span>
      </span>
    );
  }

  if (status === 'SCHEDULED') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#94A3B8]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#64748B] shrink-0"
          aria-hidden="true"
        />
        <span>Scheduled</span>
      </span>
    );
  }

  const fallback = getStatusMeta(status);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#94A3B8]">
      <span
        className="h-1.5 w-1.5 rounded-full bg-[#64748B] shrink-0"
        aria-hidden="true"
      />
      <span>{fallback.label}</span>
    </span>
  );
}
