import { Request, Response, NextFunction } from 'express';
import {
  PlatformManagerService,
  PlatformManagerNotFoundError,
  DuplicateRoleAssignmentError,
  InvalidPermissionGrantError,
  ScopeValidationError,
  InvalidOperationError,
} from '../services/platform-manager.service';
import { sendSuccess, sendError } from '../../../shared/response';
import {
  CreatePlatformManagerDto,
  UpdatePlatformManagerDto,
  PlatformManagerQueryDto,
} from '../validation/admin.validation';

export class PlatformManagerController {
  /**
   * GET /api/v1/admin/platform-managers
   * List Platform Managers.
   */
  public static async listPlatformManagers(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = (req.validated?.query || req.query) as PlatformManagerQueryDto;
      const result = await PlatformManagerService.listPlatformManagers(query);

      sendSuccess(res, result.managers, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/platform-managers
   * Create or invite a Platform Manager and assign scope.
   */
  public static async createPlatformManager(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const dto = (req.validated?.body || req.body) as CreatePlatformManagerDto;
      const adminContext = req.userContext;

      if (!adminContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const manager = await PlatformManagerService.createPlatformManager(dto, adminContext);

      sendSuccess(
        res,
        {
          message: 'Platform Manager created successfully.',
          manager,
        },
        201
      );
    } catch (error) {
      if (error instanceof DuplicateRoleAssignmentError) {
        sendError(res, 'DUPLICATE_ROLE_ASSIGNMENT', error.message, 409);
        return;
      }

      if (error instanceof InvalidPermissionGrantError) {
        sendError(res, 'INVALID_PERMISSION_GRANT', error.message, 400);
        return;
      }

      if (error instanceof ScopeValidationError) {
        sendError(res, 'CITY_NOT_IN_SCOPE', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/admin/platform-managers/:id
   * Update a Platform Manager's scope, permissions or status.
   */
  public static async updatePlatformManager(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const managerId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const dto = (req.validated?.body || req.body) as UpdatePlatformManagerDto;
      const adminContext = req.userContext;

      if (!adminContext) {
        sendError(res, 'UNAUTHORIZED', 'Authentication and authorization context required.', 401);
        return;
      }

      const updated = await PlatformManagerService.updatePlatformManager(
        managerId,
        dto,
        adminContext
      );

      sendSuccess(res, {
        message: 'Platform Manager updated successfully.',
        manager: updated,
      });
    } catch (error) {
      if (error instanceof PlatformManagerNotFoundError) {
        sendError(res, 'PLATFORM_MANAGER_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidPermissionGrantError) {
        sendError(res, 'INVALID_PERMISSION_GRANT', error.message, 400);
        return;
      }

      if (error instanceof ScopeValidationError) {
        sendError(res, 'CITY_NOT_IN_SCOPE', error.message, 400);
        return;
      }

      if (error instanceof InvalidOperationError) {
        sendError(res, 'INVALID_OPERATION', error.message, 400);
        return;
      }

      next(error);
    }
  }
}
