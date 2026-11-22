import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requireRole } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { ROLE_KEYS } from '../../../authorization/types';
import { SavedPropertyController } from '../controllers/saved-property.controller';
import {
  savedPropertyParamSchema,
  savedPropertiesQuerySchema,
} from '../validation/saved-property.validation';

export const savedPropertyRouter = Router();

// Authentication and user context loading required for all Saved Properties endpoints
savedPropertyRouter.use(requireAuth);
savedPropertyRouter.use(loadUserContextMiddleware);

// Restricted strictly to Student/Tenant role per SRS Table 22 ('Student; own record')
savedPropertyRouter.use(requireRole(ROLE_KEYS.STUDENT_TENANT));

// Save / Bookmark Property (SRS Table 22)
savedPropertyRouter.post(
  '/:propertyId',
  validate({ params: savedPropertyParamSchema }),
  SavedPropertyController.saveProperty
);

// Remove Saved Property (SRS Table 22)
savedPropertyRouter.delete(
  '/:propertyId',
  validate({ params: savedPropertyParamSchema }),
  SavedPropertyController.removeSavedProperty
);

// Check if Property is Saved
savedPropertyRouter.get(
  '/:propertyId',
  validate({ params: savedPropertyParamSchema }),
  SavedPropertyController.checkIsSaved
);

// Retrieve Paginated Saved Properties (SRS Table 16)
savedPropertyRouter.get(
  '/',
  validate({ query: savedPropertiesQuerySchema }),
  SavedPropertyController.listSavedProperties
);
