import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { AuditController } from '../controllers/audit.controller';
import {
  queryAuditLogsSchema,
  auditLogIdParamSchema,
} from '../validation/audit.validation';

export const auditRouter = Router();

auditRouter.use(requireAuth);
auditRouter.use(loadUserContextMiddleware);

// Search & list audit logs: Super Admin and Platform Manager (SRS Table 20 GET /api/v1/audit-logs)
auditRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.AUDIT_LOGS_VIEW),
  validate({ query: queryAuditLogsSchema }),
  AuditController.searchAuditLogs
);

// Get single audit log detail: Scoped read (SRS Table 20)
auditRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.AUDIT_LOGS_VIEW),
  validate({ params: auditLogIdParamSchema }),
  AuditController.getAuditLogById
);
