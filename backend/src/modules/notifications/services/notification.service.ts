import { Types } from 'mongoose';
import {
  NotificationModel,
  INotification,
} from '../../../database/models/notifications/Notification';
import {
  SanitizedNotification,
  NotificationListResponse,
  NotificationQueryDto,
  CreateNotificationDto,
} from '../types/notification.types';

export class NotificationNotFoundError extends Error {
  constructor(message = 'Notification not found.') {
    super(message);
    this.name = 'NotificationNotFoundError';
  }
}

export class NotificationService {
  /**
   * Format notification document into a sanitized DTO.
   */
  public static sanitizeNotification(notification: any): SanitizedNotification {
    return {
      id: notification._id.toString(),
      recipientUserId: notification.recipientUserId.toString(),
      type: notification.type,
      title: notification.title,
      body: notification.body,
      entityType: notification.entityType,
      entityId: notification.entityId ? notification.entityId.toString() : undefined,
      readAt: notification.readAt || null,
      isRead: !!notification.readAt,
      createdAt: notification.createdAt,
    };
  }

  /**
   * Create an in-app notification for a user.
   */
  public static async createNotification(
    dto: CreateNotificationDto
  ): Promise<SanitizedNotification> {
    const notification = await NotificationModel.create({
      recipientUserId: new Types.ObjectId(dto.recipientUserId),
      type: dto.type,
      title: dto.title.trim(),
      body: dto.body.trim(),
      entityType: dto.entityType?.trim(),
      entityId: dto.entityId ? new Types.ObjectId(dto.entityId) : undefined,
      readAt: null,
      isDeleted: false,
    });

    return this.sanitizeNotification(notification);
  }

  /**
   * Safe helper to send in-app notification without disrupting caller flow.
   */
  public static async notifyUser(
    recipientUserId: string | Types.ObjectId,
    type: any,
    title: string,
    body: string,
    entityType?: string,
    entityId?: string | Types.ObjectId
  ): Promise<SanitizedNotification | null> {
    try {
      return await this.createNotification({
        recipientUserId: recipientUserId.toString(),
        type,
        title,
        body,
        entityType,
        entityId: entityId ? entityId.toString() : undefined,
      });
    } catch {
      return null;
    }
  }

  /**
   * List notifications for a specific user (SRS Table 19 GET /api/v1/notifications).
   * Strict user isolation: users can only see notifications where recipientUserId matches their user ID.
   */
  public static async listUserNotifications(
    userId: string,
    query: NotificationQueryDto
  ): Promise<NotificationListResponse> {
    const userObjId = new Types.ObjectId(userId);
    const filter: Record<string, any> = {
      recipientUserId: userObjId,
      isDeleted: { $ne: true },
    };

    if (query.read !== undefined) {
      if (query.read === true) {
        filter.readAt = { $ne: null };
      } else {
        filter.readAt = null;
      }
    }

    if (query.type) {
      filter.type = query.type;
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({
        recipientUserId: userObjId,
        readAt: null,
        isDeleted: { $ne: true },
      }),
    ]);

    return {
      notifications: notifications.map(this.sanitizeNotification),
      unreadCount,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get unread notification count for a user (SRS Table 12).
   */
  public static async getUnreadCount(userId: string): Promise<number> {
    return NotificationModel.countDocuments({
      recipientUserId: new Types.ObjectId(userId),
      readAt: null,
      isDeleted: { $ne: true },
    });
  }

  /**
   * Mark single notification as read (SRS Table 19 PATCH /api/v1/notifications/:id/read).
   */
  public static async markAsRead(
    userId: string,
    notificationId: string
  ): Promise<SanitizedNotification> {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new NotificationNotFoundError();
    }

    const notification = await NotificationModel.findOne({
      _id: new Types.ObjectId(notificationId),
      recipientUserId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });

    if (!notification) {
      throw new NotificationNotFoundError(); // Anti-probing 404
    }

    if (!notification.readAt) {
      notification.readAt = new Date();
      await notification.save();
    }

    return this.sanitizeNotification(notification);
  }

  /**
   * Mark all unread notifications as read for current user.
   */
  public static async markAllAsRead(userId: string): Promise<{ count: number }> {
    const result = await NotificationModel.updateMany(
      {
        recipientUserId: new Types.ObjectId(userId),
        readAt: null,
        isDeleted: { $ne: true },
      },
      {
        $set: { readAt: new Date() },
      }
    );

    return { count: result.modifiedCount };
  }
}
