import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Calendar,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { inboxApi, type NotificationResponse } from '@/api/inbox';
import { isApiError } from '@/api/client';
import { formatDateOnly, formatTimestamp } from '@/lib/format';
import { getNotificationKindLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import { AuthorizationDetailDrawer } from '@/components/cards/AuthorizationDetailDrawer';
import { StatementDetailDrawer } from '@/components/cards/StatementDetailDrawer';

const PAGE_SIZE = 15;

function getKindIcon(kind?: string) {
  switch (kind) {
    case 'TRANSACTION':
      return <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />;
    case 'CARD_AUTHORIZATION':
    case 'CARD_AUTHORIZATION_REVERSED':
      return <CreditCard className="h-4 w-4" aria-hidden="true" />;
    case 'STATEMENT_ISSUED':
    case 'STATEMENT_DUE_SOON':
    case 'STATEMENT_DUE_TODAY':
      return <FileText className="h-4 w-4" aria-hidden="true" />;
    case 'INSTALLMENT_DUE_SOON':
      return <Calendar className="h-4 w-4" aria-hidden="true" />;
    case 'COLLECTION_FAILED':
      return (
        <AlertTriangle className="h-4 w-4 text-[#FB7185]" aria-hidden="true" />
      );
    default:
      return <Bell className="h-4 w-4" aria-hidden="true" />;
  }
}

export function InboxPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(0);

  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);
  const [selectedAuthRef, setSelectedAuthRef] = useState<string | null>(null);
  const [selectedStatementRef, setSelectedStatementRef] = useState<
    string | null
  >(null);

  const unreadCountQuery = useQuery({
    queryKey: ['inbox', 'unread-count'],
    queryFn: inboxApi.unreadCount,
  });

  const notificationsQuery = useQuery({
    queryKey: ['inbox', 'list', tab, page],
    queryFn: () =>
      inboxApi.list({
        unread: tab === 'unread' ? true : undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const markReadMutation = useMutation({
    mutationFn: (ref: string) => inboxApi.markRead(ref),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: inboxApi.markAllRead,
    onSuccess: () => {
      toast.success('All notifications marked as read.');
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const items = notificationsQuery.data?.content ?? [];
  const pageInfo = notificationsQuery.data?.page;
  const totalPages = pageInfo?.totalPages ?? 1;
  const totalElements = pageInfo?.totalElements ?? 0;
  const unreadCount = unreadCountQuery.data?.unreadCount ?? 0;

  useEffect(() => {
    if (
      pageInfo?.totalPages !== undefined &&
      pageInfo.totalPages > 0 &&
      page >= pageInfo.totalPages
    ) {
      setPage(pageInfo.totalPages - 1);
    }
  }, [page, pageInfo?.totalPages]);

  const handleOpenNotification = (item: NotificationResponse) => {
    if (!item.readAt && item.notificationReference) {
      markReadMutation.mutate(item.notificationReference);
    }
    const target = item.targetReference;
    if (!target) return;

    switch (item.kind) {
      case 'TRANSACTION':
        setSelectedTxRef(target);
        break;
      case 'CARD_AUTHORIZATION':
      case 'CARD_AUTHORIZATION_REVERSED':
        setSelectedAuthRef(target);
        break;
      case 'STATEMENT_ISSUED':
      case 'STATEMENT_DUE_SOON':
      case 'STATEMENT_DUE_TODAY':
        setSelectedStatementRef(target);
        break;
      case 'INSTALLMENT_DUE_SOON':
      case 'COLLECTION_FAILED':
        navigate(`/loans/${encodeURIComponent(target)}`);
        break;
      default:
        break;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Inbox
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Payment alerts, card authorizations, monthly statements, and due-date
            reminders.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || markAllReadMutation.isPending}
          onClick={() => markAllReadMutation.mutate()}
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {markAllReadMutation.isPending ? 'Marking...' : 'Mark all read'}
        </Button>
      </div>

      <div
        role="group"
        aria-label="Filter notifications"
        className="inline-flex h-10 max-w-full items-center justify-start rounded-lg border border-white/[0.08] bg-[#111827] p-1 text-[#94A3B8]"
      >
        <button
          type="button"
          aria-pressed={tab === 'all'}
          onClick={() => {
            setTab('all');
            setPage(0);
          }}
          className={`inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16] ${
            tab === 'all'
              ? 'bg-[#161F31] text-[#F8FAFC] shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          All
        </button>
        <button
          type="button"
          aria-pressed={tab === 'unread'}
          onClick={() => {
            setTab('unread');
            setPage(0);
          }}
          className={`inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16] ${
            tab === 'unread'
              ? 'bg-[#161F31] text-[#F8FAFC] shadow-xs'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
        </button>
      </div>

      <section aria-label="Notifications">

      {notificationsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : notificationsQuery.isError ? (
        <RetryCountdownAlert
          error={notificationsQuery.error}
          onRetry={() => void notificationsQuery.refetch()}
          isRetrying={notificationsQuery.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={
            tab === 'unread' ? 'No unread notifications' : 'Your inbox is empty'
          }
          description={
            tab === 'unread'
              ? 'You are all caught up on alerts, statements, and reminders.'
              : 'Account activity alerts, card authorizations, statements, and loan reminders will appear here.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-white/[0.08]">
            {items.map((item) => {
              const isUnread = !item.readAt;
              return (
                <div
                  key={item.notificationReference}
                  className={`flex flex-col gap-3 p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-start sm:justify-between ${
                    isUnread ? 'bg-[#161F31]/55' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="flex flex-1 min-w-0 cursor-pointer items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
                  >
                    <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#161F31] text-[#CBD5E1]">
                      {getKindIcon(item.kind)}
                      {isUnread && (
                        <span
                          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#38BDF8] ring-2 ring-[#111827]"
                          aria-label="Unread"
                        />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm ${
                            isUnread
                              ? 'font-semibold text-[#F8FAFC]'
                              : 'font-medium text-[#CBD5E1]'
                          }`}
                        >
                          {item.title || getNotificationKindLabel(item.kind)}
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-[#94A3B8]">
                          {getNotificationKindLabel(item.kind)}
                        </span>
                      </div>

                      {item.message && (
                        <p className="text-xs text-[#94A3B8] leading-relaxed">
                          {item.message}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                        <span>{formatTimestamp(item.createdAt)}</span>
                        {item.dueDate && (
                          <span className="font-medium text-[#FBBF24]">
                            Due {formatDateOnly(item.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {isUnread && item.notificationReference && (
                    <div className="shrink-0 sm:ml-4">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                        onClick={() => {
                          markReadMutation.mutate(item.notificationReference!);
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark read
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Showing {items.length} of {totalElements} notifications · Page{' '}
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
          )}
        </Card>
      )}
      </section>

      {/* Deep-link drawers */}
      <TransactionDetailDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedTxRef(null);
        }}
        onSelectReference={(ref) => setSelectedTxRef(ref)}
      />

      <AuthorizationDetailDrawer
        authorizationReference={selectedAuthRef}
        open={Boolean(selectedAuthRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedAuthRef(null);
        }}
        onSelectTransaction={(txRef) => {
          setSelectedAuthRef(null);
          setSelectedTxRef(txRef);
        }}
      />

      <StatementDetailDrawer
        statementReference={selectedStatementRef}
        open={Boolean(selectedStatementRef)}
        onOpenChange={(open) => {
          if (!open) setSelectedStatementRef(null);
        }}
        onSelectTransaction={(txRef) => {
          setSelectedStatementRef(null);
          setSelectedTxRef(txRef);
        }}
      />
    </div>
  );
}
