import { Request, Response, NextFunction } from 'express';
import {
  SupportService,
  SupportTicketNotFoundError,
  UnauthorizedSupportActionError,
} from '../services/support.service';
import {
  CreateSupportTicketDto,
  UpdateSupportTicketDto,
  SupportTicketQueryDto,
} from '../types/support.types';
import { sendSuccess, sendError } from '../../../shared/response';

export class SupportController {
  /**
   * POST /api/v1/support-tickets
   * Create support ticket (SRS Table 14).
   */
  public static async createTicket(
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

      const dto = (req.validated?.body || req.body) as CreateSupportTicketDto;
      const ticket = await SupportService.createTicket(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Support ticket submitted successfully.',
          ticket,
        },
        201
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/support-tickets
   * List support tickets within caller's scope (SRS Table 14).
   */
  public static async listTickets(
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

      const query = (req.validated?.query || req.query) as SupportTicketQueryDto;
      const result = await SupportService.listTickets(userContext, query);

      sendSuccess(res, result.tickets, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/support-tickets/:id
   * Get single support ticket by ID.
   */
  public static async getTicketById(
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
      const ticket = await SupportService.getTicketById(userContext, id);

      sendSuccess(res, { ticket }, 200);
    } catch (error) {
      if (error instanceof SupportTicketNotFoundError) {
        sendError(res, 'SUPPORT_TICKET_NOT_FOUND', 'Support ticket not found.', 404);
        return;
      }
      next(error);
    }
  }

  /**
   * PATCH /api/v1/support-tickets/:id
   * Update support ticket.
   */
  public static async updateTicket(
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
      const dto = (req.validated?.body || req.body) as UpdateSupportTicketDto;
      const ticket = await SupportService.updateTicket(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Support ticket updated successfully.',
          ticket,
        },
        200
      );
    } catch (error) {
      if (error instanceof SupportTicketNotFoundError) {
        sendError(res, 'SUPPORT_TICKET_NOT_FOUND', 'Support ticket not found.', 404);
        return;
      }
      if (error instanceof UnauthorizedSupportActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }
      next(error);
    }
  }
}
