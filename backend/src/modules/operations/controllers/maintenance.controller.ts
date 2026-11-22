import { Request, Response, NextFunction } from 'express';
import {
  MaintenanceService,
  MaintenanceTaskNotFoundError,
  InvalidMaintenanceTaskStateError,
  UnauthorizedMaintenanceActionError,
} from '../services/maintenance.service';
import {
  CreateMaintenanceTaskDto,
  UpdateMaintenanceTaskDto,
  MaintenanceQueryDto,
} from '../validation/maintenance.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class MaintenanceController {
  /**
   * POST /api/v1/maintenance-tasks
   * Create a maintenance task (SRS §7.6 Table 23).
   */
  public static async createTask(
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

      const dto = (req.validated?.body || req.body) as CreateMaintenanceTaskDto;
      const task = await MaintenanceService.createTask(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Maintenance task created successfully.',
          task,
        },
        201
      );
    } catch (error) {
      if (error instanceof UnauthorizedMaintenanceActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof Error && error.message.includes('Complaint does not belong')) {
        sendError(res, 'INVALID_RELATIONSHIP', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/maintenance-tasks
   * List maintenance tasks visible within caller's scope (SRS Table 23).
   */
  public static async listTasks(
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

      const query = (req.validated?.query || req.query) as MaintenanceQueryDto;
      const result = await MaintenanceService.listTasks(userContext, query);

      sendSuccess(res, result.tasks, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/maintenance-tasks/:id
   * Get single maintenance task detail (anti-probing 404).
   */
  public static async getTaskById(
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
      const task = await MaintenanceService.getTaskById(userContext, id);

      sendSuccess(res, { task }, 200);
    } catch (error) {
      if (error instanceof MaintenanceTaskNotFoundError) {
        sendError(res, 'MAINTENANCE_TASK_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/maintenance-tasks/:id
   * Update maintenance task status, assignee, or proof (SRS line 356, Table 23).
   */
  public static async updateTask(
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
      const dto = (req.validated?.body || req.body) as UpdateMaintenanceTaskDto;
      const task = await MaintenanceService.updateTask(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Maintenance task updated successfully.',
          task,
        },
        200
      );
    } catch (error) {
      if (error instanceof UnauthorizedMaintenanceActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof MaintenanceTaskNotFoundError) {
        sendError(res, 'MAINTENANCE_TASK_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidMaintenanceTaskStateError) {
        sendError(res, 'INVALID_TASK_STATE', error.message, 400);
        return;
      }

      next(error);
    }
  }
}
