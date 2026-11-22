import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { AttendanceController } from '../controllers/attendance.controller';
import {
  markAttendanceSchema,
  bulkMarkAttendanceSchema,
  queryAttendanceSchema,
  attendanceIdParamSchema,
} from '../validation/attendance.validation';

export const attendanceRouter = Router();

attendanceRouter.use(requireAuth);
attendanceRouter.use(loadUserContextMiddleware);

// Mark Attendance: Staff / Owner / Admin (SRS §6.6, Table 23 POST /api/v1/attendance)
attendanceRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ body: markAttendanceSchema }),
  AttendanceController.markAttendance
);

// Bulk Mark Attendance: Staff / Owner / Admin (SRS §6.6, Table 23 POST /api/v1/attendance/bulk)
attendanceRouter.post(
  '/bulk',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ body: bulkMarkAttendanceSchema }),
  AttendanceController.bulkMarkAttendance
);

// List Attendance: Scoped to resident (own) or staff/owner (property) (SRS Table 23 GET /api/v1/attendance)
attendanceRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ query: queryAttendanceSchema }),
  AttendanceController.listAttendance
);

// Get Attendance Record by ID: Scoped (SRS Table 23 GET /api/v1/attendance/:id)
attendanceRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: attendanceIdParamSchema }),
  AttendanceController.getAttendanceById
);
