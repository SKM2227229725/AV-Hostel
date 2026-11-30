
import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import {
  loadUserContextMiddleware,
  requireRole,
} from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { OwnerProfileController } from '../controllers/owner-profile.controller';
import {
  createOwnerProfileSchema,
  updateOwnerProfileSchema,
} from '../validation/owner.validation';

export const ownerRouter = Router();

// All Owner endpoints require verified Clerk authentication
// and a loaded user context.
ownerRouter.use(requireAuth);
ownerRouter.use(loadUserContextMiddleware);

// Admin & Platform Manager: Owner Onboarding and KYC Queue
ownerRouter.get(
  '/onboarding/queue',
  requireRole([
    ROLE_KEYS.SUPER_ADMIN,
    ROLE_KEYS.PLATFORM_MANAGER,
  ]),
  OwnerProfileController.listOnboardingQueue
);

ownerRouter.post(
  '/onboarding/:ownerProfileId/review',
  requireRole([
    ROLE_KEYS.SUPER_ADMIN,
    ROLE_KEYS.PLATFORM_MANAGER,
  ]),
  OwnerProfileController.reviewOwnerKyc
);

// Owner profile routes
// Authenticated students can create, read and update their own
// Owner application. The service must scope records using
// req.userContext.internalUserId.

ownerRouter.get(
  '/profile',
  OwnerProfileController.getProfile
);

ownerRouter.post(
  '/profile',
  validate({ body: createOwnerProfileSchema }),
  OwnerProfileController.initializeProfile
);

ownerRouter.patch(
  '/profile',
  validate({ body: updateOwnerProfileSchema }),
  OwnerProfileController.updateProfile
);

// Authenticated user can check their own onboarding status.
ownerRouter.get(
  '/onboarding/status',
  OwnerProfileController.getOnboardingStatus
);
