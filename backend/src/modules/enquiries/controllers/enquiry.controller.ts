import { Request, Response, NextFunction } from 'express';
import {
  EnquiryService,
  EnquiryNotFoundError,
  IneligiblePropertyError,
  InvalidEnquiryWorkflowStateError,
  UnauthorizedEnquiryAccessError,
} from '../services/enquiry.service';
import {
  CreateEnquiryDto,
  UpdateEnquiryDto,
  EnquiryQueryDto,
  EnquiryIdParamDto,
} from '../validation/enquiry.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class EnquiryController {
  /**
   * POST /api/v1/enquiries
   * Create an enquiry for a marketplace property (SRS Table 22).
   */
  public static async createEnquiry(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const studentUserId = req.userContext?.internalUserId;
      if (!studentUserId) {
        sendError(res, 'UNAUTHORIZED', 'Authentication context required.', 401);
        return;
      }

      const dto = (req.validated?.body || req.body) as CreateEnquiryDto;
      const enquiry = await EnquiryService.createEnquiry(studentUserId, dto);

      sendSuccess(
        res,
        {
          message: 'Enquiry submitted successfully.',
          enquiry,
        },
        201
      );
    } catch (error) {
      if (error instanceof EnquiryNotFoundError) {
        sendError(res, 'PROPERTY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof IneligiblePropertyError) {
        sendError(res, 'INELIGIBLE_PROPERTY', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/enquiries
   * List enquiries visible within the caller's authorized scope (SRS Table 11, Table 22).
   */
  public static async listEnquiries(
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

      const query = (req.validated?.query || req.query) as EnquiryQueryDto;
      const result = await EnquiryService.listEnquiries(userContext, query);

      sendSuccess(res, result.enquiries, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/enquiries/:id
   * Retrieve a single enquiry with scope enforcement and ID-probing mitigation (SRS Table 22).
   */
  public static async getEnquiry(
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

      const params = (req.validated?.params || req.params) as EnquiryIdParamDto;
      const enquiryId = Array.isArray(params.id) ? params.id[0] : params.id;

      const enquiry = await EnquiryService.getEnquiryById(enquiryId, userContext);
      sendSuccess(res, enquiry, 200);
    } catch (error) {
      if (error instanceof EnquiryNotFoundError) {
        sendError(res, 'ENQUIRY_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/enquiries/:id
   * Update enquiry status or response according to permitted workflow transitions (SRS Table 10, Table 22).
   */
  public static async updateEnquiry(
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

      const params = (req.validated?.params || req.params) as EnquiryIdParamDto;
      const enquiryId = Array.isArray(params.id) ? params.id[0] : params.id;

      const dto = (req.validated?.body || req.body) as UpdateEnquiryDto;
      const enquiry = await EnquiryService.updateEnquiry(enquiryId, dto, userContext);

      sendSuccess(
        res,
        {
          message: 'Enquiry updated successfully.',
          enquiry,
        },
        200
      );
    } catch (error) {
      if (error instanceof EnquiryNotFoundError) {
        sendError(res, 'ENQUIRY_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidEnquiryWorkflowStateError) {
        sendError(res, 'INVALID_WORKFLOW_STATE', error.message, 400);
        return;
      }

      if (error instanceof UnauthorizedEnquiryAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }
}
