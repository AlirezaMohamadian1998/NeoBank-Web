import { apiRequest } from './client';
import type { Schema } from './types';

export type NotificationResponse = Schema<'NotificationResponse'>;
export type NotificationKind = Schema<'NotificationKind'>;
export type PagedNotifications = Schema<'PagedModelNotificationResponse'>;
export type UnreadCountResponse = Schema<'UnreadCountResponse'>;

export const inboxApi = {
  list: (query?: {
    unread?: boolean;
    page?: number;
    size?: number;
    sort?: string;
  }) =>
    apiRequest<PagedNotifications>('/api/customers/me/notifications', {
      method: 'GET',
      query,
    }),

  unreadCount: () =>
    apiRequest<UnreadCountResponse>(
      '/api/customers/me/notifications/unread-count',
      { method: 'GET' },
    ),

  markRead: (notificationReference: string) =>
    apiRequest<NotificationResponse>(
      `/api/customers/me/notifications/${encodeURIComponent(notificationReference)}/read`,
      { method: 'POST' },
    ),

  markAllRead: () =>
    apiRequest<void>('/api/customers/me/notifications/read-all', {
      method: 'POST',
    }),
};
