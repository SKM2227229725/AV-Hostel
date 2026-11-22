import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { NoticeController } from '../controllers/notice.controller';
import {
  createNoticeSchema,
  updateNoticeSchema,
  noticeQuerySchema,
  noticeIdParamSchema,
} from '../validation/notice.validation';

export const noticeRouter = Router();

noticeRouter.use(requireAuth);
noticeRouter.use(loadUserContextMiddleware);

// Create Notice: Owner/Warden/Admin (SRS §7.6 Table 23 POST /api/v1/notices)
noticeRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ body: createNoticeSchema }),
  NoticeController.createNotice
);

// List Notices: Resident read; Owner/Warden/Admin read (SRS Table 23 GET /api/v1/notices)
noticeRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ query: noticeQuerySchema }),
  NoticeController.listNotices
);

// Get Notice Detail: Scoped read (SRS Table 23 GET /api/v1/notices/:id)
noticeRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: noticeIdParamSchema }),
  NoticeController.getNoticeById
);

// Update Notice: Owner/Warden/Admin (SRS Table 23 PATCH /api/v1/notices/:id)
noticeRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: noticeIdParamSchema, body: updateNoticeSchema }),
  NoticeController.updateNotice
);

// Delete Notice: Owner/Warden/Admin soft delete (SRS Table 23 DELETE /api/v1/notices/:id)
noticeRouter.delete(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: noticeIdParamSchema }),
  NoticeController.deleteNotice
);
