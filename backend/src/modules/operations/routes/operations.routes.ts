import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireRole } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { OperationsController } from '../controllers/operations.controller';
import {
  verificationIdParamSchema,
  verificationQueueQuerySchema,
  verificationDecisionSchema,
} from '../validation/operations.validation';

export const operationsRouter = Router();

// All operational verification endpoints require verified authentication,
// loaded application authorization context, and Super Admin or Platform Manager role (SRS §2.1, §4.3, §7.3)
operationsRouter.use(requireAuth);
operationsRouter.use(loadUserContextMiddleware);
operationsRouter.use(requireRole([ROLE_KEYS.SUPER_ADMIN, ROLE_KEYS.PLATFORM_MANAGER]));

// Verification Queue: GET /api/v1/operations/verifications (SRS §7.3)
operationsRouter.get(
  '/verifications',
  validate({ query: verificationQueueQuerySchema }),
  OperationsController.getVerificationQueue
);

// Verification Review Detail: GET /api/v1/operations/verifications/:id (SRS §7.3)
operationsRouter.get(
  '/verifications/:id',
  validate({ params: verificationIdParamSchema }),
  OperationsController.getVerificationReviewDetail
);

// Verification Decision: POST /api/v1/operations/verifications/:id/decision (SRS §4.3, §4.7, §7.3)
operationsRouter.post(
  '/verifications/:id/decision',
  validate({ params: verificationIdParamSchema, body: verificationDecisionSchema }),
  OperationsController.makeVerificationDecision
);
