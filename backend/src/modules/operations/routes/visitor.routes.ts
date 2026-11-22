import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { VisitorController } from '../controllers/visitor.controller';
import {
  createVisitorSchema,
  updateVisitorSchema,
  queryVisitorsSchema,
  visitorIdParamSchema,
} from '../validation/visitor.validation';

export const visitorRouter = Router();

visitorRouter.use(requireAuth);
visitorRouter.use(loadUserContextMiddleware);

// Register Visitor: Resident registers expected visitor; Staff/Owner logs entry (SRS §6.6, Table 23)
visitorRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ body: createVisitorSchema }),
  VisitorController.createVisitor
);

// List Visitors: Scoped to tenant or property (SRS Table 23 GET /api/v1/visitors)
visitorRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ query: queryVisitorsSchema }),
  VisitorController.listVisitors
);

// Get Visitor by ID: Scoped detail (SRS Table 23 GET /api/v1/visitors/:id)
visitorRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: visitorIdParamSchema }),
  VisitorController.getVisitorById
);

// Update Visitor (Check-out, approve, cancel): Scoped (SRS Table 23 PATCH /api/v1/visitors/:id)
visitorRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: visitorIdParamSchema, body: updateVisitorSchema }),
  VisitorController.updateVisitor
);
