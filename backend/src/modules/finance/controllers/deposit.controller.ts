import { Request, Response, NextFunction } from 'express';
import {
  DepositService,
  DepositNotFoundError,
  InvalidDepositStateError,
  DepositDeductionExceededError,
  UnauthorizedDepositActionError,
} from '../services/deposit.service';
import {
  CreateDepositDto,
  RecordDepositSettlementDto,
  DepositQueryDto,
} from '../validation/deposit.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class DepositController {
  /**
   * POST /api/v1/deposits
   * Create security deposit record (SRS §7.6 Table 23).
   */
  public static async createDeposit(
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

      const dto = (req.validated?.body || req.body) as CreateDepositDto;
      const deposit = await DepositService.createDeposit(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Security deposit recorded successfully.',
          deposit,
        },
        201
      );
    } catch (error) {
      if (error instanceof UnauthorizedDepositActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof Error && error.message.includes('not belong')) {
        sendError(res, 'INVALID_RELATIONSHIP', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/deposits
   * List deposit records visible within caller's scope (SRS Table 23).
   */
  public static async listDeposits(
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

      const query = (req.validated?.query || req.query) as DepositQueryDto;
      const result = await DepositService.listDeposits(userContext, query);

      sendSuccess(res, result.deposits, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/deposits/:id
   * Get single deposit detail with event history (anti-probing 404).
   */
  public static async getDepositById(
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
      const deposit = await DepositService.getDepositById(userContext, id);

      sendSuccess(res, { deposit }, 200);
    } catch (error) {
      if (error instanceof DepositNotFoundError) {
        sendError(res, 'DEPOSIT_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/deposits/:id/settlement
   * Record deduction/settlement (SRS §7.6 Table 23).
   */
  public static async recordSettlement(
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
      const dto = (req.validated?.body || req.body) as RecordDepositSettlementDto;
      const deposit = await DepositService.recordSettlement(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Deposit settlement recorded successfully.',
          deposit,
        },
        200
      );
    } catch (error) {
      if (error instanceof UnauthorizedDepositActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof DepositNotFoundError) {
        sendError(res, 'DEPOSIT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidDepositStateError) {
        sendError(res, 'INVALID_DEPOSIT_STATE', error.message, 400);
        return;
      }

      if (error instanceof DepositDeductionExceededError) {
        sendError(res, 'DEDUCTION_EXCEEDS_DEPOSIT', error.message, 400);
        return;
      }

      next(error);
    }
  }
}
