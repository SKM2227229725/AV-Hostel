import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireRole } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { OperationsController } from '../controllers/operations.controller';
import { OperationsDashboardController } from '../controllers/operations-dashboard.controller';
import {
  verificationIdParamSchema,
  verificationQueueQuerySchema,
  verificationDecisionSchema,
} from '../validation/operations.validation';

export const operationsRouter = Router();

// All operational endpoints require verified authentication and loaded user context
operationsRouter.use(requireAuth);
operationsRouter.use(loadUserContextMiddleware);

// Operations Dashboard: GET /api/v1/operations/dashboard (SRS lines 705-707, 854)
// Accessible by Super Admin, Platform Manager, Hostel Owner, and Property Manager / Warden
operationsRouter.get(
  '/dashboard',
  requireRole([
    ROLE_KEYS.SUPER_ADMIN,
    ROLE_KEYS.PLATFORM_MANAGER,
    ROLE_KEYS.HOSTEL_OWNER,
    ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
  ]),
  OperationsDashboardController.getDashboard
);

// Property Verification Review & Decision endpoints:
// Restricted to Super Admin or Platform Manager role (SRS §2.1, §4.3, §7.3)
const verificationRouter = Router();
verificationRouter.use(requireRole([ROLE_KEYS.SUPER_ADMIN, ROLE_KEYS.PLATFORM_MANAGER]));

// Verification Queue: GET /api/v1/operations/verifications (SRS §7.3)
verificationRouter.get(
  '/',
  validate({ query: verificationQueueQuerySchema }),
  OperationsController.getVerificationQueue
);

// Verification Review Detail: GET /api/v1/operations/verifications/:id (SRS §7.3)
verificationRouter.get(
  '/:id',
  validate({ params: verificationIdParamSchema }),
  OperationsController.getVerificationReviewDetail
);

// Verification Decision: POST /api/v1/operations/verifications/:id/decision (SRS §4.3, §4.7, §7.3)
verificationRouter.post(
  '/:id/decision',
  validate({ params: verificationIdParamSchema, body: verificationDecisionSchema }),
  OperationsController.makeVerificationDecision
);

operationsRouter.use('/verifications', verificationRouter);
