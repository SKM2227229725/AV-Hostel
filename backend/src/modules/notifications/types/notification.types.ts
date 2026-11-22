import { NotificationType } from '../../../database/models/notifications/Notification';
import { z } from 'zod';
import {
  queryNotificationSchema,
  createNotificationSchema,
} from '../validation/notification.validation';

export type NotificationQueryDto = z.infer<typeof queryNotificationSchema>;
export type CreateNotificationDto = z.infer<typeof createNotificationSchema>;

export interface SanitizedNotification {
  id: string;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  readAt?: Date | null;
  isRead: boolean;
  createdAt: Date;
}

export interface NotificationListResponse {
  notifications: SanitizedNotification[];
  unreadCount: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
