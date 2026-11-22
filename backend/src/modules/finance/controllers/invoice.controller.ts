import { Request, Response, NextFunction } from 'express';
import {
  InvoiceService,
  InvoiceNotFoundError,
  IneligibleInvoiceTenantError,
  InvalidInvoiceStateError,
  UnauthorizedInvoiceAccessError,
} from '../services/invoice.service';
import {
  CreateInvoiceDto,
  UpdateInvoiceDto,
  VoidInvoiceDto,
  InvoiceQueryDto,
} from '../validation/invoice.validation';
import { sendSuccess, sendError } from '../../../shared/response';

export class InvoiceController {
  /**
   * POST /api/v1/invoices
   * Create a rent invoice (SRS Table 23, Table 26).
   */
  public static async createInvoice(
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

      const dto = (req.validated?.body || req.body) as CreateInvoiceDto;
      const invoice = await InvoiceService.createInvoice(userContext, dto);

      sendSuccess(
        res,
        {
          message: 'Invoice created successfully.',
          invoice,
        },
        201
      );
    } catch (error) {
      if (error instanceof IneligibleInvoiceTenantError) {
        sendError(res, 'INELIGIBLE_TENANT', error.message, 400);
        return;
      }

      if (error instanceof UnauthorizedInvoiceAccessError) {
        sendError(res, 'FORBIDDEN', error.message, 403);
        return;
      }

      if (error instanceof Error && error.message.includes('not match')) {
        sendError(res, 'INVALID_RELATIONSHIP', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * GET /api/v1/invoices
   * List rent invoices visible within caller's scope (SRS Table 23).
   */
  public static async listInvoices(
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

      const query = (req.validated?.query || req.query) as InvoiceQueryDto;
      const result = await InvoiceService.listInvoices(userContext, query);

      sendSuccess(res, result.invoices, 200, {
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/invoices/:id
   * Invoice detail with anti-probing 404 (SRS §5.3).
   */
  public static async getInvoiceById(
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
      const invoice = await InvoiceService.getInvoiceById(userContext, id);

      sendSuccess(res, { invoice }, 200);
    } catch (error) {
      if (error instanceof InvoiceNotFoundError) {
        sendError(res, 'INVOICE_NOT_FOUND', error.message, 404);
        return;
      }

      next(error);
    }
  }

  /**
   * PATCH /api/v1/invoices/:id
   * Update draft invoice terms / line items.
   */
  public static async updateDraftInvoice(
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
      const dto = (req.validated?.body || req.body) as UpdateInvoiceDto;
      const invoice = await InvoiceService.updateDraftInvoice(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Draft invoice updated successfully.',
          invoice,
        },
        200
      );
    } catch (error) {
      if (error instanceof InvoiceNotFoundError) {
        sendError(res, 'INVOICE_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidInvoiceStateError) {
        sendError(res, 'INVALID_INVOICE_STATE', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/invoices/:id/issue
   * Issue draft invoice.
   */
  public static async issueInvoice(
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
      const invoice = await InvoiceService.issueInvoice(userContext, id);

      sendSuccess(
        res,
        {
          message: 'Invoice issued successfully.',
          invoice,
        },
        200
      );
    } catch (error) {
      if (error instanceof InvoiceNotFoundError) {
        sendError(res, 'INVOICE_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidInvoiceStateError) {
        sendError(res, 'INVALID_INVOICE_STATE', error.message, 400);
        return;
      }

      next(error);
    }
  }

  /**
   * POST /api/v1/invoices/:id/void
   * Void invoice with reason (SRS line 350).
   */
  public static async voidInvoice(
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
      const dto = (req.validated?.body || req.body) as VoidInvoiceDto;
      const invoice = await InvoiceService.voidInvoice(userContext, id, dto);

      sendSuccess(
        res,
        {
          message: 'Invoice marked as void.',
          invoice,
        },
        200
      );
    } catch (error) {
      if (error instanceof InvoiceNotFoundError) {
        sendError(res, 'INVOICE_NOT_FOUND', error.message, 404);
        return;
      }

      if (error instanceof InvalidInvoiceStateError) {
        sendError(res, 'INVALID_INVOICE_STATE', error.message, 400);
        return;
      }

      next(error);
    }
  }
}
