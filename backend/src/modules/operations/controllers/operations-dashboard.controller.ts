import { Request, Response, NextFunction } from 'express';
import { OperationsDashboardService } from '../services/operations-dashboard.service';
import { sendSuccess, sendError } from '../../../shared/response';

export class OperationsDashboardController {
  /**
   * GET /api/v1/operations/dashboard
   * Scoped operations overview dashboard (SRS lines 705-707, 854).
   */
  public static async getDashboard(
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

      const propertyId = req.query.propertyId as string | undefined;
      const data = await OperationsDashboardService.getDashboardData(userContext, propertyId);

      sendSuccess(res, data, 200);
    } catch (error) {
      next(error);
    }
  }
}
