import { Request, Response, NextFunction } from 'express';
import {
  AttendanceService,
  AttendanceNotFoundError,
  UnauthorizedAttendanceActionError,
} from '../services/attendance.service';
import {
  MarkAttendanceDto,
  BulkMarkAttendanceDto,
  AttendanceQueryDto,
} from '../types/attendance.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class AttendanceController {
  /**
   * POST /api/v1/attendance
   * Mark individual attendance record (SRS §6.6, Table 23).
   */
  public static async markAttendance(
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

      const dto = (req.validated?.body || req.body) as MarkAttendanceDto;
      const record = await AttendanceService.markAttendance(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Attendance recorded successfully.',
          record,
        },
        201
      );
    } catch (error) {
      if (error instanceof AttendanceNotFoundError) {
        sendError(res, 'ATTENDANCE_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof UnauthorizedAttendanceActionError) {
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
   * POST /api/v1/attendance/bulk
   * Bulk mark attendance for multiple tenants (SRS §6.6, Table 23).
   */
  public static async bulkMarkAttendance(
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

      const dto = (req.validated?.body || req.body) as BulkMarkAttendanceDto;
      const result = await AttendanceService.bulkMarkAttendance(userContext, dto);

      sendSuccess(
        res,
        {
          message: `Successfully marked attendance for ${result.count} residents.`,
          data: result,
        },
        200
      );
    } catch (error) {
      if (error instanceof AttendanceNotFoundError) {
        sendError(res, 'ATTENDANCE_NOT_FOUND', error.message, 404);
        return;
      }
      if (error instanceof UnauthorizedAttendanceActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/attendance
   * List attendance records visible within caller's scope (SRS Table 23).
   */
  public static async listAttendance(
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

      const query = (req.validated?.query || req.query) as AttendanceQueryDto;
      const result = await AttendanceService.listAttendance(userContext, query);

      sendSuccess(res, result.records, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/attendance/:id
   * Get single attendance record by ID (SRS Table 23).
   */
  public static async getAttendanceById(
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
      const record = await AttendanceService.getAttendanceById(userContext, id);

      sendSuccess(res, { record }, 200);
    } catch (error) {
      if (error instanceof AttendanceNotFoundError) {
        sendError(res, 'ATTENDANCE_NOT_FOUND', 'Attendance record not found.', 404);
        return;
      }
      next(error);
    }
  }
}
