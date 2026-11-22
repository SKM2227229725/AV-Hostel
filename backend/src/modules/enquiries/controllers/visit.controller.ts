import { Request, Response, NextFunction } from 'express';
import {
  VisitService,
  VisitNotFoundError,
  InvalidVisitWorkflowStateError,
  UnauthorizedVisitAccessError,
} from '../services/visit.service';
import { IneligiblePropertyError } from '../services/enquiry.service';
import {
  CreateVisitDto,
  UpdateVisitDto,
  VisitQueryDto,
  VisitIdParamDto,
} from '../validation/visit.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class VisitController {
  /**
   * POST /api/v1/visits
   * Request a property visit (SRS Table 22).
   */
  public static async createVisit(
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

      const dto = (req.validated?.body || req.body) as CreateVisitDto;
      const visit = await VisitService.createVisit(studentUserId, dto);

      sendSuccess(
        res,
        {
          message: 'Visit requested successfully.',
          visit,
        },
        201
      );
    } catch (error) {
      if (error instanceof VisitNotFoundError) {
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
   * GET /api/v1/visits
   * List visit requests visible within the caller's authorized scope (SRS Table 11, Table 22).
   */
  public static async listVisits(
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

      const query = (req.validated?.query || req.query) as VisitQueryDto;
      const result = await VisitService.listVisits(userContext, query);

      sendSuccess(res, result.visits, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/visits/:id
   * Retrieve a single visit request with scope enforcement and ID-probing mitigation (SRS Table 22).
   */
  public static async getVisit(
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

      const params = (req.validated?.params || req.params) as VisitIdParamDto;
      const visitId = Array.isArray(params.id) ? params.id[0] : params.id;

      const visit = await VisitService.getVisitById(visitId, userContext);
      sendSuccess(res, visit, 200);
    } catch (error) {
      if (error instanceof VisitNotFoundError) {
        sendError(res, 'VISIT_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/visits/:id
   * Schedule, complete, or cancel a visit request according to permitted workflow transitions (SRS Table 10, Table 22).
   */
  public static async updateVisit(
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

      const params = (req.validated?.params || req.params) as VisitIdParamDto;
      const visitId = Array.isArray(params.id) ? params.id[0] : params.id;

      const dto = (req.validated?.body || req.body) as UpdateVisitDto;
      const visit = await VisitService.updateVisit(visitId, dto, userContext);

      sendSuccess(
        res,
        {
          message: 'Visit request updated successfully.',
          visit,
        },
        200
      );
    } catch (error) {
      if (error instanceof VisitNotFoundError) {
        sendError(res, 'VISIT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidVisitWorkflowStateError) {
        sendError(res, 'INVALID_WORKFLOW_STATE', error.message, 400);
        return;
      }

      if (error instanceof UnauthorizedVisitAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      next(error);
    }
  }
}
