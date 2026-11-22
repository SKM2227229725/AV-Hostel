import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { AgreementController } from '../controllers/agreement.controller';
import {
  createAgreementSchema,
  updateAgreementSchema,
  terminateAgreementSchema,
  attachAgreementDocumentSchema,
  agreementQuerySchema,
  agreementIdParamSchema,
} from '../validation/agreement.validation';

export const agreementRouter = Router();

// All agreement routes require valid authentication and loaded user context
agreementRouter.use(requireAuth);
agreementRouter.use(loadUserContextMiddleware);

// Create Agreement: Owner / assigned staff grant (SRS Table 11, Table 26)
agreementRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ body: createAgreementSchema }),
  AgreementController.createAgreement
);

// List Agreements: Scoped to caller role (SRS Table 11)
agreementRouter.get(
  '/',
  validate({ query: agreementQuerySchema }),
  AgreementController.listAgreements
);

// Get Agreement Detail: Scoped staff; student own record (SRS §5.3)
agreementRouter.get(
  '/:id',
  validate({ params: agreementIdParamSchema }),
  AgreementController.getAgreementById
);

// Update Agreement: Owner / assigned staff grant
agreementRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: agreementIdParamSchema, body: updateAgreementSchema }),
  AgreementController.updateAgreement
);

// Terminate Agreement: Owner / assigned staff grant
agreementRouter.post(
  '/:id/terminate',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: agreementIdParamSchema, body: terminateAgreementSchema }),
  AgreementController.terminateAgreement
);

// Generate Cloudinary upload signature for agreement document (SRS Table 24)
agreementRouter.post(
  '/:id/upload-auth',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: agreementIdParamSchema }),
  AgreementController.getAgreementUploadAuth
);

// Attach uploaded signed agreement document (SRS Table 26)
agreementRouter.post(
  '/:id/document',
  requirePermission(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
  validate({ params: agreementIdParamSchema, body: attachAgreementDocumentSchema }),
  AgreementController.attachDocument
);

// Issue short-lived signed access URL for agreement document (SRS Table 24)
agreementRouter.get(
  '/:id/document-access',
  validate({ params: agreementIdParamSchema }),
  AgreementController.getDocumentAccess
);
