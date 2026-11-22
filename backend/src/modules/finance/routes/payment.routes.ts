import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { PaymentController } from '../controllers/payment.controller';
import {
  paymentIdParamSchema,
  verifyPaymentSchema,
  reversePaymentSchema,
  paymentQuerySchema,
} from '../validation/payment.validation';

export const paymentRouter = Router();

// All payment routes require valid authentication and loaded user context
paymentRouter.use(requireAuth);
paymentRouter.use(loadUserContextMiddleware);

// List Payments: Scoped to caller role (SRS §7.6 Table 23 GET /api/v1/payments)
paymentRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW),
  validate({ query: paymentQuerySchema }),
  PaymentController.listPayments
);

// Get Payment Detail: Scoped staff; student own record (SRS §5.3, §7.6 Table 23)
paymentRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW),
  validate({ params: paymentIdParamSchema }),
  PaymentController.getPaymentById
);

// Verify/Reject Payment Claim: Owner / assigned staff grant (SRS §7.6 Table 23 POST /api/v1/manual-payments/:id/verify)
paymentRouter.post(
  '/:id/verify',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY),
  validate({ params: paymentIdParamSchema, body: verifyPaymentSchema }),
  PaymentController.verifyPayment
);

// Reverse Verified Payment (SRS lines 279-280 & §3.3)
paymentRouter.post(
  '/:id/reverse',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY),
  validate({ params: paymentIdParamSchema, body: reversePaymentSchema }),
  PaymentController.reversePayment
);
