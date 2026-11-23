import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireSuperAdmin } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { AdminUserController } from '../controllers/admin-user.controller';
import { PlatformManagerController } from '../controllers/platform-manager.controller';
import { AdminDashboardController } from '../controllers/admin-dashboard.controller';
import {
  objectIdParamSchema,
  adminUserQuerySchema,
  updateUserStatusSchema,
  platformManagerQuerySchema,
  createPlatformManagerSchema,
  updatePlatformManagerSchema,
} from '../validation/admin.validation';

export const adminRouter = Router();

// All administrative endpoints require verified Clerk authentication,
// loaded application authorization context, and strictly Super Admin role with platform_all scope (SRS §2.1, §4.2, §5.1)
adminRouter.use(requireAuth);
adminRouter.use(loadUserContextMiddleware);
adminRouter.use(requireSuperAdmin);

// Super Admin Dashboard Routes (SRS §4.2, §6.2, §7.3)
adminRouter.get('/dashboard', AdminDashboardController.getDashboard);

// Admin User Management Routes (SRS §6.2, §7.3)
adminRouter.get(
  '/users',
  validate({ query: adminUserQuerySchema }),
  AdminUserController.listUsers
);

adminRouter.post(
  '/users/sync-clerk',
  AdminUserController.syncClerk
);

adminRouter.patch(
  '/users/:id/status',
  validate({ params: objectIdParamSchema, body: updateUserStatusSchema }),
  AdminUserController.updateStatus
);

adminRouter.post(
  '/users/:id/roles',
  AdminUserController.assignRole
);

adminRouter.delete(
  '/users/:id/roles/:roleKey',
  AdminUserController.removeRole
);

// Platform Manager Management Routes (SRS §4.2, §6.2, §7.3)
adminRouter.get(
  '/platform-managers',
  validate({ query: platformManagerQuerySchema }),
  PlatformManagerController.listPlatformManagers
);

adminRouter.post(
  '/platform-managers',
  validate({ body: createPlatformManagerSchema }),
  PlatformManagerController.createPlatformManager
);

adminRouter.patch(
  '/platform-managers/:id',
  validate({ params: objectIdParamSchema, body: updatePlatformManagerSchema }),
  PlatformManagerController.updatePlatformManager
);
