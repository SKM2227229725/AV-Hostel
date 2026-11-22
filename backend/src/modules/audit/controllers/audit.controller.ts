import { Request, Response, NextFunction } from 'express';
import { AuditService, AuditLogNotFoundError } from '../services/audit.service';
import { AuditLogQueryDto } from '../types/audit.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class AuditController {
  /**
   * GET /api/v1/audit-logs
   * Search and list audit events within caller's scope (SRS Table 20).
   */
  public static async searchAuditLogs(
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

      const query = (req.validated?.query || req.query) as AuditLogQueryDto;
      const result = await AuditService.queryAuditLogs(userContext, query);

      sendSuccess(res, result.logs, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/audit-logs/:id
   * Get single audit record detail (SRS Table 20).
   */
  public static async getAuditLogById(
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
      const log = await AuditService.getAuditLogById(userContext, id);

      sendSuccess(res, { log }, 200);
    } catch (error) {
      if (error instanceof AuditLogNotFoundError) {
        sendError(res, 'AUDIT_LOG_NOT_FOUND', 'Audit log not found.', 404);
        return;
      }
      next(error);
    }
  }
}
