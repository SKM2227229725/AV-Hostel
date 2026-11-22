import { Request, Response, NextFunction } from 'express';
import {
  MoveOutService,
  MoveOutRequestNotFoundError,
  InvalidMoveOutStateError,
  UnauthorizedMoveOutActionError,
} from '../services/move-out.service';
import {
  CreateMoveOutRequestDto,
  ReviewMoveOutRequestDto,
  MoveOutRequestQueryDto,
} from '../types/move-out.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class MoveOutController {
  /**
   * POST /api/v1/move-out-requests
   * Submit move-out request (SRS §7.6 Table 23).
   */
  public static async createMoveOutRequest(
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

      const dto = (req.validated?.body || req.body) as CreateMoveOutRequestDto;
      const request = await MoveOutService.createMoveOutRequest(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Move-out request submitted successfully.',
          request,
        },
        201
      );
    } catch (error) {
      if (error instanceof MoveOutRequestNotFoundError) {
        sendError(res, 'MOVE_OUT_REQUEST_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof InvalidMoveOutStateError) {
        sendError(res, 'INVALID_STATE', error.message, 400);
        return;
      }
      if (error instanceof UnauthorizedMoveOutActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      if (error instanceof Error && error.message.includes('active tenancy record')) {
        sendError(res, 'INELIGIBLE_TENANT', error.message, 400);
        return;
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/move-out-requests
   * List move-out requests visible within caller's scope (SRS Table 23).
   */
  public static async listMoveOutRequests(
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

      const query = (req.validated?.query || req.query) as MoveOutRequestQueryDto;
      const result = await MoveOutService.listMoveOutRequests(userContext, query);

      sendSuccess(res, result.requests, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/move-out-requests/:id
   * Get single move-out request by ID (SRS Table 23).
   */
  public static async getMoveOutRequestById(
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

      const id = req.params.id as string;
      const request = await MoveOutService.getMoveOutRequestById(userContext, id);

      sendSuccess(res, { request }, 200);
    } catch (error) {
      if (error instanceof MoveOutRequestNotFoundError) {
        sendError(res, 'MOVE_OUT_REQUEST_NOT_FOUND', 'Move-out request not found.', 404);
        return;
      }
      next(error);
    }
  }

  /**
   * PATCH /api/v1/move-out-requests/:id/review
   * Review move-out request (approve, reject, complete, cancel) (SRS Table 23).
   */
  public static async reviewMoveOutRequest(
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

      const id = req.params.id as string;
      const dto = (req.validated?.body || req.body) as ReviewMoveOutRequestDto;
      const request = await MoveOutService.reviewMoveOutRequest(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: `Move-out request successfully updated with action '${dto.action}'.`,
          request,
        },
        200
      );
    } catch (error) {
      if (error instanceof MoveOutRequestNotFoundError) {
        sendError(res, 'MOVE_OUT_REQUEST_NOT_FOUND', 'Move-out request not found.', 404);
        return;
      }
      if (error instanceof InvalidMoveOutStateError) {
        sendError(res, 'INVALID_STATE', error.message, 400);
        return;
      }
      if (error instanceof UnauthorizedMoveOutActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }
}
