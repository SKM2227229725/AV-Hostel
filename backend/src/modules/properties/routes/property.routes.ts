import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireRole } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { PropertyController } from '../controllers/property.controller';
import {
  propertyIdParamSchema,
  createPropertySchema,
  updatePropertySchema,
  propertyQuerySchema,
} from '../validation/property.validation';

export const propertyRouter = Router();

// All Property management endpoints require verified Clerk authentication and loaded application user context
propertyRouter.use(requireAuth);
propertyRouter.use(loadUserContextMiddleware);

// Property Creation: Restricted strictly to authenticated Hostel Owners (SRS §4.4, §7.4)
propertyRouter.post(
  '/',
  requireRole(ROLE_KEYS.HOSTEL_OWNER),
  validate({ body: createPropertySchema }),
  PropertyController.createProperty
);

// Property Listing: Visible based on caller's active role & scope isolation (SRS §5.3, §7.4)
propertyRouter.get(
  '/',
  requireRole([ROLE_KEYS.HOSTEL_OWNER, ROLE_KEYS.SUPER_ADMIN, ROLE_KEYS.PLATFORM_MANAGER]),
  validate({ query: propertyQuerySchema }),
  PropertyController.listProperties
);

// Property Details: Enforces owner/scope isolation with ID-guessing mitigation (SRS §5.3, §7.4)
propertyRouter.get(
  '/:propertyId',
  requireRole([ROLE_KEYS.HOSTEL_OWNER, ROLE_KEYS.SUPER_ADMIN, ROLE_KEYS.PLATFORM_MANAGER]),
  validate({ params: propertyIdParamSchema }),
  PropertyController.getProperty
);

// Property Update: Enforces property ownership before applying permitted field updates (SRS §4.4, §7.4)
propertyRouter.patch(
  '/:propertyId',
  requireRole([ROLE_KEYS.HOSTEL_OWNER, ROLE_KEYS.SUPER_ADMIN]),
  validate({ params: propertyIdParamSchema, body: updatePropertySchema }),
  PropertyController.updateProperty
);
