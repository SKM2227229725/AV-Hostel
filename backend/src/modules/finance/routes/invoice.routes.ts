import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { InvoiceController } from '../controllers/invoice.controller';
import { PaymentController } from '../controllers/payment.controller';
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  voidInvoiceSchema,
  invoiceQuerySchema,
  invoiceIdParamSchema,
} from '../validation/invoice.validation';
import { recordManualPaymentSchema } from '../validation/payment.validation';

export const invoiceRouter = Router();

// All invoice routes require valid authentication and loaded user context
invoiceRouter.use(requireAuth);
invoiceRouter.use(loadUserContextMiddleware);

// Create Rent Invoice: Owner / assigned staff grant (SRS §7.6 Table 23, Table 26)
invoiceRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE),
  validate({ body: createInvoiceSchema }),
  InvoiceController.createInvoice
);

// List Invoices: Scoped to caller role (SRS Table 23)
invoiceRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW),
  validate({ query: invoiceQuerySchema }),
  InvoiceController.listInvoices
);

// Get Invoice Detail: Scoped staff; student own record (SRS §5.3, §7.6 Table 23)
invoiceRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW),
  validate({ params: invoiceIdParamSchema }),
  InvoiceController.getInvoiceById
);

// Update Draft Invoice: Owner / assigned staff grant (SRS line 350)
invoiceRouter.patch(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE),
  validate({ params: invoiceIdParamSchema, body: updateInvoiceSchema }),
  InvoiceController.updateDraftInvoice
);

// Issue Draft Invoice: Owner / assigned staff grant
invoiceRouter.post(
  '/:id/issue',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE),
  validate({ params: invoiceIdParamSchema }),
  InvoiceController.issueInvoice
);

// Void Invoice: Owner / assigned staff grant (SRS line 350)
invoiceRouter.post(
  '/:id/void',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE),
  validate({ params: invoiceIdParamSchema, body: voidInvoiceSchema }),
  InvoiceController.voidInvoice
);

// Record Manual Payment against Invoice (SRS §7.6 Table 23 POST /api/v1/invoices/:id/payments/manual)
invoiceRouter.post(
  '/:id/payments/manual',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW),
  validate({ params: invoiceIdParamSchema, body: recordManualPaymentSchema }),
  PaymentController.recordManualPayment
);
