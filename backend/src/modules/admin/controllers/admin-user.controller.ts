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

  /**
   * POST /api/v1/admin/users/sync-clerk
   * Synchronize all registered users from Clerk into MongoDB.
   */
  public static async syncClerk(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await AdminUserService.syncClerkUsers();
      sendSuccess(res, {
        message: `Successfully synchronized ${result.totalClerkUsers} users from Clerk.`,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/users/:id/roles
   * Assign a role to a user.
   */
  public static async assignRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { roleKey, scopeType, scopeIds } = req.body;
      const adminContext = req.userContext;

      if (!adminContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      if (!roleKey) {
        sendError(res, 'INVALID_PAYLOAD', 'roleKey is required.', 400);
        return;
      }

      const updatedUser = await AdminUserService.assignRole(
        userId,
        roleKey,
        scopeType,
        scopeIds,
        adminContext
      );

      sendSuccess(res, {
        message: `Role "${roleKey}" assigned successfully.`,
        user: updatedUser,
      });
    } catch (error) {
      if (error instanceof UserNotFoundError) {
        sendError(res, 'USER_NOT_FOUND', error.message, 404);
        return;
      }
      next(error);
    }
  }

  /**
   * DELETE /api/v1/admin/users/:id/roles/:roleKey
   * Revoke a role from a user.
   */
  public static async removeRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const roleKey = Array.isArray(req.params.roleKey) ? req.params.roleKey[0] : req.params.roleKey;
      const adminContext = req.userContext;

      if (!adminContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const updatedUser = await AdminUserService.removeRole(userId, roleKey, adminContext);

      sendSuccess(res, {
        message: `Role "${roleKey}" revoked successfully.`,
        user: updatedUser,
      });
    } catch (error) {
      if (error instanceof UserNotFoundError) {
        sendError(res, 'USER_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof Error && error.message.includes('Self-lockout safeguard')) {
        sendError(res, 'CANNOT_REVOKE_SELF_SUPER_ADMIN', error.message, 400);
        return;
      }
      next(error);
    }
  }
}
