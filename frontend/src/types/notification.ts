/**
 * AV-Hostel Notification Types
 * Aligned with backend/src/modules/notifications/types/notification.types.ts and SRS §13.2, Table 12, Table 19.
 */

export type NotificationType =
  | 'booking'
  | 'payment'
  | 'invoice'
  | 'complaint'
  | 'maintenance'
  | 'notice'
  | 'visitor'
  | 'attendance'
  | 'move_out'
  | 'support'
  | 'system';

export interface SanitizedNotification {
  id: string;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  readAt?: string | Date | null;
  isRead: boolean;
  createdAt: string | Date;
}

export interface NotificationPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NotificationQueryOptions {
  read?: boolean | 'true' | 'false';
  type?: NotificationType;
  page?: number;
  limit?: number;
}

export interface NotificationListResponse {
  notifications: SanitizedNotification[];
  unreadCount: number;
  pagination: NotificationPaginationInfo;
}

export interface UnreadCountResponse {
  unreadCount: number;
}
