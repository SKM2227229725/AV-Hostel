import { Request, Response, NextFunction } from 'express';
import {
  NotificationService,
  NotificationNotFoundError,
} from '../services/notification.service';
import { NotificationQueryDto } from '../types/notification.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class NotificationController {
  /**
   * GET /api/v1/notifications
   * List current user's notifications (SRS Table 19).
   */
  public static async listNotifications(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const query = (req.validated?.query || req.query) as NotificationQueryDto;
      const result = await NotificationService.listUserNotifications(
        userContext.internalUserId,
        query
      );

      sendSuccess(res, result.notifications, 200, {
        pagination: result.pagination,
        unreadCount: result.unreadCount,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/notifications/unread-count
   * Get unread notification count for badge display (SRS Table 12).
   */
  public static async getUnreadCount(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const count = await NotificationService.getUnreadCount(userContext.internalUserId);
      sendSuccess(res, { unreadCount: count }, 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/v1/notifications/:id/read
   * Mark own notification read (SRS Table 19).
   */
  public static async markAsRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const id = req.params.id as string;
      const notification = await NotificationService.markAsRead(
        userContext.internalUserId,
        id
      );

      sendSuccess(res, { notification }, 200);
    } catch (error) {
      if (error instanceof NotificationNotFoundError) {
        sendError(res, 'NOTIFICATION_NOT_FOUND', 'Notification not found.', 404);
        return;
      }
      next(error);
    }
  }

  /**
   * PATCH /api/v1/notifications/read-all
   * Mark all notifications read for current user.
   */
  public static async markAllAsRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const result = await NotificationService.markAllAsRead(userContext.internalUserId);
      sendSuccess(res, { message: `Marked ${result.count} notifications as read.`, count: result.count }, 200);
    } catch (error) {
      next(error);
    }
  }
}
