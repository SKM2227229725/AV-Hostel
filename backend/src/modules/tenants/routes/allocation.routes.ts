import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { AllocationController } from '../controllers/allocation.controller';
import {
  createAllocationSchema,
  transferAllocationSchema,
  endAllocationSchema,
  allocationQuerySchema,
  allocationIdParamSchema,
} from '../validation/allocation.validation';

export const allocationRouter = Router();

// All allocation routes require valid authentication and loaded user context
allocationRouter.use(requireAuth);
allocationRouter.use(loadUserContextMiddleware);

// Allocate Bed to Tenant: Owner/warden grant (SRS Table 11, Table 23)
allocationRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ body: createAllocationSchema }),
  AllocationController.createAllocation
);

// Transfer Bed: Preserving old allocation history (SRS Table 23)
allocationRouter.post(
  '/:id/transfer',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: allocationIdParamSchema, body: transferAllocationSchema }),
  AllocationController.transferAllocation
);

// End / Checkout Allocation: Releases bed to available (SRS §4.7)
allocationRouter.post(
  '/:id/end',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: allocationIdParamSchema, body: endAllocationSchema }),
  AllocationController.endAllocation
);

// List Allocations: Role-scoped list (SRS Table 11, Table 23)
allocationRouter.get(
  '/',
  validate({ query: allocationQuerySchema }),
  AllocationController.listAllocations
);

// Get Allocation Detail: Scoped staff; student own record (SRS Table 23)
allocationRouter.get(
  '/:id',
  validate({ params: allocationIdParamSchema }),
  AllocationController.getAllocationById
);
