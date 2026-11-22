import { Request, Response, NextFunction } from 'express';
import { AdminDashboardService } from '../services/admin-dashboard.service';
import { sendSuccess } from '../../../shared/response';

export class AdminDashboardController {
  /**
   * GET /api/v1/admin/dashboard
   * Retrieve global platform KPIs and pending queue indicators (SRS §4.2, §6.2, §7.3).
   */
  public static async getDashboard(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const dashboardData = await AdminDashboardService.getDashboardData();
      sendSuccess(res, dashboardData);
    } catch (error) {
      next(error);
    }
  }
}
