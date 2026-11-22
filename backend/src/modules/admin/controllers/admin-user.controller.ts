import { Request, Response, NextFunction } from 'express';
import {
  AdminUserService,
  UserNotFoundError,
  SelfSuspensionError,
} from '../services/admin-user.service';
import { sendSuccess, sendError } from '../../../shared/response';
import { AdminUserQueryDto, UpdateUserStatusDto } from '../validation/admin.validation';

export class AdminUserController {
  /**
   * GET /api/v1/admin/users
   * Search and filter platform users.
   */
  public static async listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.validated?.query || req.query) as AdminUserQueryDto;
      const result = await AdminUserService.listUsers(query);

      sendSuccess(res, result.users, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/v1/admin/users/:id/status
   * Suspend or reactivate an account.
   */
  public static async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status } = (req.validated?.body || req.body) as UpdateUserStatusDto;
      const adminContext = req.userContext;

      if (!adminContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const updatedUser = await AdminUserService.updateUserStatus(userId, status, adminContext);

      sendSuccess(res, {
        message: `Account status updated to ${status}.`,
        user: updatedUser,
      });
    } catch (error) {
      if (error instanceof UserNotFoundError) {
        sendError(res, 'USER_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof SelfSuspensionError) {
        sendError(res, 'CANNOT_SUSPEND_SELF', error.message, 400);
        return;
      }

      next(error);
    }
  }
}
