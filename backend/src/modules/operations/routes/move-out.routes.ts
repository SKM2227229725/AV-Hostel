import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { MoveOutController } from '../controllers/move-out.controller';
import {
  createMoveOutRequestSchema,
  reviewMoveOutRequestSchema,
  queryMoveOutRequestsSchema,
  moveOutRequestIdParamSchema,
} from '../validation/move-out.validation';

export const moveOutRouter = Router();

moveOutRouter.use(requireAuth);
moveOutRouter.use(loadUserContextMiddleware);

// Submit Move-Out Request: Resident own tenancy (SRS §7.6 Table 23 POST /api/v1/move-out-requests)
moveOutRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ body: createMoveOutRequestSchema }),
  MoveOutController.createMoveOutRequest
);

// List Move-Out Requests: Resident own / Owner or Warden scoped (SRS Table 23 GET /api/v1/move-out-requests)
moveOutRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ query: queryMoveOutRequestsSchema }),
  MoveOutController.listMoveOutRequests
);

// Get Move-Out Request by ID: Scoped read (SRS Table 23 GET /api/v1/move-out-requests/:id)
moveOutRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: moveOutRequestIdParamSchema }),
  MoveOutController.getMoveOutRequestById
);

// Review Move-Out Request: Owner/Warden review; Student cancel (SRS Table 23 PATCH /api/v1/move-out-requests/:id/review)
moveOutRouter.patch(
  '/:id/review',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
  validate({ params: moveOutRequestIdParamSchema, body: reviewMoveOutRequestSchema }),
  MoveOutController.reviewMoveOutRequest
);
