import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireRole } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { OwnerProfileController } from '../controllers/owner-profile.controller';
import {
  createOwnerProfileSchema,
  updateOwnerProfileSchema,
} from '../validation/owner.validation';

export const ownerRouter = Router();

// All Owner endpoints require verified Clerk authentication,
// loaded application authorization context, and strictly the active Hostel Owner role (SRS §2.1, §4.4, §5.1)
ownerRouter.use(requireAuth);
ownerRouter.use(loadUserContextMiddleware);
ownerRouter.use(requireRole(ROLE_KEYS.HOSTEL_OWNER));

// Owner Profile & Onboarding Routes (SRS §4.4, §7.4, §9)
ownerRouter.get('/profile', OwnerProfileController.getProfile);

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

ownerRouter.get('/onboarding/status', OwnerProfileController.getOnboardingStatus);
