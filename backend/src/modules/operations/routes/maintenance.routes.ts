import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { MaintenanceController } from '../controllers/maintenance.controller';
import {
  createMaintenanceTaskSchema,
  updateMaintenanceTaskSchema,
  maintenanceQuerySchema,
  taskIdParamSchema,
} from '../validation/maintenance.validation';

export const maintenanceRouter = Router();

// All maintenance task routes require valid authentication and loaded user context
maintenanceRouter.use(requireAuth);
maintenanceRouter.use(loadUserContextMiddleware);

// Create Maintenance Task: Owner / assigned staff grant (SRS §7.6 Table 23 POST /api/v1/maintenance-tasks)
maintenanceRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.MAINTENANCE_MANAGE),
  validate({ body: createMaintenanceTaskSchema }),
  MaintenanceController.createTask
);

// List Maintenance Tasks: Scoped to caller role (SRS Table 23 GET /api/v1/maintenance-tasks)
maintenanceRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.MAINTENANCE_VIEW),
  validate({ query: maintenanceQuerySchema }),
  MaintenanceController.listTasks
);

// Get Maintenance Task Detail: Scoped staff; student own record (SRS §5.3, Table 23)
maintenanceRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.MAINTENANCE_VIEW),
  validate({ params: taskIdParamSchema }),
  MaintenanceController.getTaskById
);

// Update Maintenance Task Status/Assignee: Assigned staff / Owner (SRS line 356, Table 23)
maintenanceRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.MAINTENANCE_MANAGE),
  validate({ params: taskIdParamSchema, body: updateMaintenanceTaskSchema }),
  MaintenanceController.updateTask
);
