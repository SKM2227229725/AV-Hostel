import { Request, Response, NextFunction } from 'express';
import {
  VisitorService,
  VisitorNotFoundError,
  UnauthorizedVisitorActionError,
} from '../services/visitor.service';
import {
  CreateVisitorDto,
  UpdateVisitorDto,
  VisitorQueryDto,
} from '../types/visitor.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class VisitorController {
  /**
   * POST /api/v1/visitors
   * Register a visitor (SRS §6.6, Table 23).
   */
  public static async createVisitor(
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

      const dto = (req.validated?.body || req.body) as CreateVisitorDto;
      const visitor = await VisitorService.createVisitor(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Visitor logged successfully.',
          visitor,
        },
        201
      );
    } catch (error) {
      if (error instanceof VisitorNotFoundError) {
        sendError(res, 'VISITOR_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof UnauthorizedVisitorActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      if (error instanceof Error && error.message.includes('does not belong')) {
        sendError(res, 'INVALID_RELATIONSHIP', error.message, 400);
        return;
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/visitors
   * List visitors visible within caller's scope (SRS Table 23).
   */
  public static async listVisitors(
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

      const query = (req.validated?.query || req.query) as VisitorQueryDto;
      const result = await VisitorService.listVisitors(userContext, query);

      sendSuccess(res, result.visitors, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/visitors/:id
   * Get single visitor record by ID (SRS Table 23).
   */
  public static async getVisitorById(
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
      const visitor = await VisitorService.getVisitorById(userContext, id);

      sendSuccess(res, { visitor }, 200);
    } catch (error) {
      if (error instanceof VisitorNotFoundError) {
        sendError(res, 'VISITOR_NOT_FOUND', 'Visitor record not found.', 404);
        return;
      }
      next(error);
    }
  }

  /**
   * PATCH /api/v1/visitors/:id
   * Update visitor record (check out, approve, cancel) (SRS Table 23).
   */
  public static async updateVisitor(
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
      const dto = (req.validated?.body || req.body) as UpdateVisitorDto;
      const visitor = await VisitorService.updateVisitor(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Visitor record updated successfully.',
          visitor,
        },
        200
      );
    } catch (error) {
      if (error instanceof VisitorNotFoundError) {
        sendError(res, 'VISITOR_NOT_FOUND', 'Visitor record not found.', 404);
        return;
      }
      if (error instanceof UnauthorizedVisitorActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }
}
