import { Request, Response, NextFunction } from 'express';
import {
  NoticeService,
  NoticeNotFoundError,
  UnauthorizedNoticeActionError,
} from '../services/notice.service';
import {
  CreateNoticeDto,
  UpdateNoticeDto,
  NoticeQueryDto,
} from '../types/notice.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class NoticeController {
  /**
   * POST /api/v1/notices
   * Create a notice (SRS §7.6 Table 23).
   */
  public static async createNotice(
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

      const dto = (req.validated?.body || req.body) as CreateNoticeDto;
      const notice = await NoticeService.createNotice(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Notice published successfully.',
          notice,
        },
        201
      );
    } catch (error) {
      if (error instanceof NoticeNotFoundError) {
        sendError(res, 'NOTICE_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof UnauthorizedNoticeActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/notices
   * List notices visible within caller's scope (SRS Table 23).
   */
  public static async listNotices(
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

      const query = (req.validated?.query || req.query) as NoticeQueryDto;
      const result = await NoticeService.listNotices(userContext, query);

      sendSuccess(res, result.notices, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/notices/:id
   * Get single notice by ID (SRS §5.3, Table 23).
   */
  public static async getNoticeById(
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
      const notice = await NoticeService.getNoticeById(userContext, id);

      sendSuccess(res, { notice }, 200);
    } catch (error) {
      if (error instanceof NoticeNotFoundError) {
        sendError(res, 'NOTICE_NOT_FOUND', 'Notice not found.', 404);
        return;
      }
      next(error);
    }
  }

  /**
   * PATCH /api/v1/notices/:id
   * Update notice by ID (SRS Table 23).
   */
  public static async updateNotice(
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
      const dto = (req.validated?.body || req.body) as UpdateNoticeDto;
      const notice = await NoticeService.updateNotice(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Notice updated successfully.',
          notice,
        },
        200
      );
    } catch (error) {
      if (error instanceof NoticeNotFoundError) {
        sendError(res, 'NOTICE_NOT_FOUND', 'Notice not found.', 404);
        return;
      }
      if (error instanceof UnauthorizedNoticeActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }

  /**
   * DELETE /api/v1/notices/:id
   * Soft-delete notice by ID (SRS §7.6 Table 23).
   */
  public static async deleteNotice(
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
      await NoticeService.deleteNotice(userContext, id);

      sendSuccess(res, { message: 'Notice deleted successfully.' }, 200);
    } catch (error) {
      if (error instanceof NoticeNotFoundError) {
        sendError(res, 'NOTICE_NOT_FOUND', 'Notice not found.', 404);
        return;
      }
      if (error instanceof UnauthorizedNoticeActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }
}
