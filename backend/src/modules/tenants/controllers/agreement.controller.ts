import { Request, Response, NextFunction } from 'express';
import {
  AgreementService,
  AgreementNotFoundError,
  IneligibleTenantError,
  InvalidAgreementStateError,
  UnauthorizedAgreementAccessError,
  AgreementDocumentNotFoundError,
} from '../services/agreement.service';
import {
  CreateAgreementDto,
  UpdateAgreementDto,
  TerminateAgreementDto,
  AttachAgreementDocumentDto,
  AgreementQueryDto,
  AgreementIdParamDto,
} from '../validation/agreement.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class AgreementController {
  /**
   * POST /api/v1/agreements
   * Create an agreement record (SRS Table 26).
   */
  public static async createAgreement(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const dto = (req.validated?.body || req.body) as CreateAgreementDto;
      const agreement = await AgreementService.createAgreement(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Agreement created successfully.',
          agreement,
        },
        201
      );
    } catch (error) {
      if (error instanceof IneligibleTenantError) {
        sendError(res, 'INELIGIBLE_TENANT', error.message, 400);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/agreements
   * List agreements visible within caller's authorized scope (SRS Table 11).
   */
  public static async listAgreements(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const query = (req.validated?.query || req.query) as AgreementQueryDto;
      const result = await AgreementService.listAgreements(userContext, query);

      sendSuccess(res, result.agreements, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/agreements/:id
   * Retrieve single agreement detail with anti-probing 404 (SRS §5.3).
   */
  public static async getAgreementById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;

      const agreement = await AgreementService.getAgreementById(agreementId, userContext);
      sendSuccess(res, agreement, 200);
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/agreements/:id
   * Update agreement record.
   */
  public static async updateAgreement(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;
      const dto = (req.validated?.body || req.body) as UpdateAgreementDto;

      const agreement = await AgreementService.updateAgreement(agreementId, dto, userContext);

      sendSuccess(
        res,
        {
          message: 'Agreement updated successfully.',
          agreement,
        },
        200
      );
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/agreements/:id/terminate
   * Terminate active agreement with reason.
   */
  public static async terminateAgreement(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;
      const dto = (req.validated?.body || req.body) as TerminateAgreementDto;

      const agreement = await AgreementService.terminateAgreement(agreementId, dto, userContext);

      sendSuccess(
        res,
        {
          message: 'Agreement terminated successfully.',
          agreement,
        },
        200
      );
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidAgreementStateError) {
        sendError(res, 'INVALID_AGREEMENT_STATE', error.message, 400);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/agreements/:id/upload-auth
   * Generate Cloudinary upload signature for agreement document (SRS Table 24).
   */
  public static async getAgreementUploadAuth(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;

      const uploadAuth = await AgreementService.generateAgreementUploadAuth(agreementId, userContext);

      sendSuccess(
        res,
        {
          message: 'Agreement upload authorization generated successfully.',
          uploadAuth,
        },
        200
      );
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/agreements/:id/document
   * Attach signed document reference to agreement (SRS Table 26).
   */
  public static async attachDocument(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;
      const dto = (req.validated?.body || req.body) as AttachAgreementDocumentDto;

      const agreement = await AgreementService.attachAgreementDocument(agreementId, dto, userContext);

      sendSuccess(
        res,
        {
          message: 'Document attached to agreement successfully.',
          agreement,
        },
        200
      );
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/agreements/:id/document-access
   * Issue short-lived signed access URL for private agreement document (SRS Table 24).
   */
  public static async getDocumentAccess(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userContext = req.userContext;
      if (!userContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const params = (req.validated?.params || req.params) as AgreementIdParamDto;
      const agreementId = Array.isArray(params.id) ? params.id[0] : params.id;

      const accessResult = await AgreementService.getAgreementDocumentAccess(agreementId, userContext);

      sendSuccess(res, accessResult, 200);
    } catch (error) {
      if (error instanceof AgreementNotFoundError) {
        sendError(res, 'AGREEMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof AgreementDocumentNotFoundError) {
        sendError(res, 'DOCUMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof UnauthorizedAgreementAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }
}
