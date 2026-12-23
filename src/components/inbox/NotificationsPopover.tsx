import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { inboxApi, type NotificationResponse } from '@/api/inbox';
import { formatDateOnly, formatTimestamp } from '@/lib/format';
import { getNotificationKindLabel } from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import {
  getNotificationKindIcon,
  NotificationDetailDrawers,
  NotificationUnreadDot,
  useNotificationActions,
} from '@/components/inbox/notificationShared';

const PANEL_PAGE_SIZE = 5;

export function formatUnreadBadgeCount(unreadCount: number): string {
  return unreadCount > 99 ? '99+' : String(unreadCount);
}

export function getNotificationsAriaLabel(unreadCount: number): string {
  return unreadCount > 0
    ? `Notifications (${unreadCount} unread)`
    : 'Notifications';
}

interface NotificationsPopoverProps {
  unreadCount: number;
}

export function NotificationsPopover({
  unreadCount,
}: NotificationsPopoverProps) {
  const [open, setOpen] = useState(false);
  const bellButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasDrawerOpenRef = useRef(false);
  const location = useLocation();
  const queryClient = useQueryClient();

  const { markAllReadMutation, openNotification, drawerProps } =
    useNotificationActions();

  const hasOpenDrawer = Boolean(
    drawerProps.selectedTxRef ||
      drawerProps.selectedAuthRef ||
      drawerProps.selectedStatementRef,
  );

  // Return keyboard focus to the desktop bell when a drawer opened from the panel closes
  useEffect(() => {
    const wasOpen = wasDrawerOpenRef.current;
    wasDrawerOpenRef.current = hasOpenDrawer;
    if (wasOpen && !hasOpenDrawer) {
      const frame = window.requestAnimationFrame(() => {
        bellButtonRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [hasOpenDrawer]);

  // Close the popover on any route or query-param change
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void queryClient.invalidateQueries({
        queryKey: ['inbox', 'unread-count'],
        refetchType: 'active',
      });
    }
  };

  const panelQuery = useQuery({
    queryKey: ['inbox', 'panel'],
    queryFn: () => inboxApi.list({ page: 0, size: PANEL_PAGE_SIZE }),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const items = panelQuery.data?.content ?? [];

  const handleSelectItem = (item: NotificationResponse) => {
    setOpen(false);
    openNotification(item);
  };

  return (
    <>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            ref={bellButtonRef}
            type="button"
            aria-label={getNotificationsAriaLabel(unreadCount)}
            className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C1220]"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#38BDF8] px-1 py-0.5 text-xs leading-none font-bold text-[#090D16] tabular-nums"
              >
                {formatUnreadBadgeCount(unreadCount)}
              </span>
            )}
          </button>
        </PopoverTrigger>

        <PopoverContent
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          aria-label="Notifications"
          className="flex max-h-[min(32rem,calc(100vh-1.5rem))] w-[380px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden p-0"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Notifications
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => markAllReadMutation.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {markAllReadMutation.isPending ? 'Marking...' : 'Mark all read'}
            </Button>
          </div>

          {/* Scrollable list area */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {panelQuery.isLoading ? (
              <div className="space-y-2 p-3">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : panelQuery.isError ? (
              <div className="p-3">
                <RetryCountdownAlert
                  error={panelQuery.error}
                  onRetry={() => void panelQuery.refetch()}
                  isRetrying={panelQuery.isFetching}
                />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#161F31] text-[#94A3B8]">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[#CBD5E1]">
                  No notifications yet
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {items.map((item) => {
                  const isUnread = !item.readAt;
                  return (
                    <button
                      key={item.notificationReference}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F8FAFC] ${
                        isUnread ? 'bg-[#161F31]/55' : ''
                      }`}
                    >
                      <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#161F31] text-[#CBD5E1]">
                        {getNotificationKindIcon(item.kind)}
                        {isUnread && <NotificationUnreadDot />}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p
                          className={`truncate text-sm ${
                            isUnread
                              ? 'font-semibold text-[#F8FAFC]'
                              : 'font-medium text-[#CBD5E1]'
                          }`}
                        >
                          {item.title || getNotificationKindLabel(item.kind)}
                        </p>

                        {item.message && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">
                            {item.message}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#94A3B8] tabular-nums">
                          <span>{formatTimestamp(item.createdAt)}</span>
                          {item.dueDate && (
                            <span className="font-medium text-[#FBBF24]">
                              Due {formatDateOnly(item.dueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-white/[0.08] px-4 py-2.5">
            <Link
              to="/inbox"
              onClick={() => setOpen(false)}
              className="block rounded-md py-1 text-center text-xs font-medium text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8FAFC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
            >
              See all
            </Link>
          </div>
        </PopoverContent>
      </Popover>

      <NotificationDetailDrawers {...drawerProps} />
    </>
  );
}
