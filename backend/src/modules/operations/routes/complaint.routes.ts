import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { ComplaintController } from '../controllers/complaint.controller';
import {
  createComplaintSchema,
  updateComplaintSchema,
  addComplaintEventSchema,
  complaintQuerySchema,
  complaintIdParamSchema,
} from '../validation/complaint.validation';

export const complaintRouter = Router();

// All complaint routes require valid authentication and loaded user context
complaintRouter.use(requireAuth);
complaintRouter.use(loadUserContextMiddleware);

// Create Complaint: Scoped staff; student own record (SRS §7.6 Table 23 POST /api/v1/complaints)
complaintRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE),
  validate({ body: createComplaintSchema }),
  ComplaintController.createComplaint
);

// List Complaints: Scoped to caller role (SRS Table 23 GET /api/v1/complaints)
complaintRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.COMPLAINTS_VIEW),
  validate({ query: complaintQuerySchema }),
  ComplaintController.listComplaints
);

// Get Complaint Detail with events timeline: Scoped staff; student own record (SRS §5.3, Table 23)
complaintRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.COMPLAINTS_VIEW),
  validate({ params: complaintIdParamSchema }),
  ComplaintController.getComplaintById
);

// Assign/Update/Resolve/Reopen Complaint: Assigned staff / Owner / Student reopen (SRS line 354, Table 23)
complaintRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE),
  validate({ params: complaintIdParamSchema, body: updateComplaintSchema }),
  ComplaintController.updateComplaint
);

// Add event note to timeline (SRS line 685)
complaintRouter.post(
  '/:id/events',
  requirePermission(SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE),
  validate({ params: complaintIdParamSchema, body: addComplaintEventSchema }),
  ComplaintController.addEventNote
);
