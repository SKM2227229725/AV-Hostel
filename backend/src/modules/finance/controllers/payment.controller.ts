import { Request, Response, NextFunction } from 'express';
import {
  PaymentService,
  PaymentNotFoundError,
  InvalidPaymentStateError,
  PaymentOverpaymentError,
  UnauthorizedPaymentActionError,
} from '../services/payment.service';
import {
  RecordManualPaymentDto,
  VerifyPaymentDto,
  ReversePaymentDto,
  PaymentQueryDto,
} from '../validation/payment.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class PaymentController {
  /**
   * POST /api/v1/invoices/:id/payments/manual
   * Record offline manual payment (SRS §7.6 Table 23).
   */
  public static async recordManualPayment(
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
      const dto = (req.validated?.body || req.body) as RecordManualPaymentDto;
      const payment = await PaymentService.recordManualPayment(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Manual payment recorded successfully.',
          payment,
        },
        201
      );
    } catch (error) {
      if (error instanceof PaymentNotFoundError) {
        sendError(res, 'INVOICE_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidPaymentStateError) {
        sendError(res, 'INVALID_PAYMENT_STATE', error.message, 400);
        return;
      }

      if (error instanceof PaymentOverpaymentError) {
        sendError(res, 'OVERPAYMENT_NOT_ALLOWED', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/manual-payments/:id/verify
   * Verify or reject manual payment claim (SRS §7.6 Table 23).
   */
  public static async verifyPayment(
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
      const dto = (req.validated?.body || req.body) as VerifyPaymentDto;
      const payment = await PaymentService.verifyPayment(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: `Payment ${payment.status} successfully.`,
          payment,
        },
        200
      );
    } catch (error) {
      if (error instanceof UnauthorizedPaymentActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof PaymentNotFoundError) {
        sendError(res, 'PAYMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidPaymentStateError) {
        sendError(res, 'INVALID_PAYMENT_STATE', error.message, 400);
        return;
      }

      if (error instanceof PaymentOverpaymentError) {
        sendError(res, 'OVERPAYMENT_NOT_ALLOWED', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/manual-payments/:id/reverse
   * Reverse verified payment (SRS §3.3 & lines 279-280).
   */
  public static async reversePayment(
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
      const dto = (req.validated?.body || req.body) as ReversePaymentDto;
      const payment = await PaymentService.reversePayment(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Payment reversed successfully.',
          payment,
        },
        200
      );
    } catch (error) {
      if (error instanceof UnauthorizedPaymentActionError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof PaymentNotFoundError) {
        sendError(res, 'PAYMENT_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidPaymentStateError) {
        sendError(res, 'INVALID_PAYMENT_STATE', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/payments (and /api/v1/manual-payments)
   * List manual payment records visible within scope (SRS Table 23).
   */
  public static async listPayments(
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

      const query = (req.validated?.query || req.query) as PaymentQueryDto;
      const result = await PaymentService.listPayments(userContext, query);

      sendSuccess(res, result.payments, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/payments/:id (and /api/v1/manual-payments/:id)
   * Get single payment record with event history.
   */
  public static async getPaymentById(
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
      const payment = await PaymentService.getPaymentById(userContext, id);

      sendSuccess(res, { payment }, 200);
    } catch (error) {
      if (error instanceof PaymentNotFoundError) {
        sendError(res, 'PAYMENT_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }
}
