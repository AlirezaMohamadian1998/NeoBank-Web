import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Users,
} from 'lucide-react';
import { adminApi, type AdminCustomerResponse } from '@/api/admin';
import { formatTimestamp } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

const PAGE_SIZE = 15;

export function AdminCustomersPage() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(0);

  const query = useQuery({
    queryKey: ['admin', 'customers', appliedQuery, page],
    queryFn: () =>
      adminApi.searchCustomers({
        query: appliedQuery || undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const items: AdminCustomerResponse[] = query.data?.content ?? [];
  const pageInfo = query.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
          Customers
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Search customers by name, email, or reference to open a read-only
          account, card, loan, and credit-history inspector.
        </p>
      </div>

      {/* Search bar (explicit submit to avoid audit-logging every keystroke) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAppliedQuery(searchInput.trim());
          setPage(0);
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search customers by name, email, or reference"
            placeholder="Search by full name, email, or reference..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button type="submit" size="sm">
          Search
        </Button>
        {appliedQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('');
              setAppliedQuery('');
              setPage(0);
            }}
          >
            Clear
          </Button>
        )}
      </form>

      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        ) : query.isError ? (
          <div className="p-6">
            <RetryCountdownAlert
              error={query.error}
              onRetry={() => void query.refetch()}
              isRetrying={query.isFetching}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              className="border-0 py-8"
              icon={<Users className="h-5 w-5" />}
              title="No matching customers"
              description={
                appliedQuery
                  ? `No customers matched "${appliedQuery}".`
                  : 'Registered customers will appear here.'
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((cust) => (
                  <TableRow key={cust.customerReference}>
                    <TableCell className="font-medium text-[#F8FAFC]">
                      {cust.fullName || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-[#CBD5E1]">
                      {cust.email}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#94A3B8]">
                      {cust.customerReference}
                    </TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap text-xs text-[#94A3B8]">
                      {formatTimestamp(cust.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          to={`/admin/customers/${encodeURIComponent(cust.customerReference!)}`}
                        >
                          Inspect
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Showing {items.length} of {totalElements} customers · Page{' '}
                {page + 1} of {Math.max(1, totalPages)}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
