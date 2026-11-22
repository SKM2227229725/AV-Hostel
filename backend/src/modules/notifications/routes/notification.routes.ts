import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { NotificationController } from '../controllers/notification.controller';
import {
  notificationIdParamSchema,
  queryNotificationSchema,
} from '../validation/notification.validation';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);
notificationRouter.use(loadUserContextMiddleware);

// List Current User's Notifications (SRS Table 19 GET /api/v1/notifications)
notificationRouter.get(
  '/',
  validate({ query: queryNotificationSchema }),
  NotificationController.listNotifications
);

// Get Unread Count for badge (SRS Table 12)
notificationRouter.get('/unread-count', NotificationController.getUnreadCount);

// Mark All Notifications as Read
notificationRouter.patch('/read-all', NotificationController.markAllAsRead);

// Mark Single Notification as Read (SRS Table 19 PATCH /api/v1/notifications/:id/read)
notificationRouter.patch(
  '/:id/read',
  validate({ params: notificationIdParamSchema }),
  NotificationController.markAsRead
);
