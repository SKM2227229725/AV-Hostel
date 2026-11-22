import { Router } from 'express';
import { requireAuth } from '../../../middleware/auth';
import { loadUserContextMiddleware, requirePermission } from '../../../authorization/middleware';
import { validate } from '../../../middleware/validate';
import { SYSTEM_PERMISSIONS } from '../../../authorization/permissions';
import { DepositController } from '../controllers/deposit.controller';
import {
  createDepositSchema,
  recordDepositSettlementSchema,
  depositQuerySchema,
  depositIdParamSchema,
} from '../validation/deposit.validation';

export const depositRouter = Router();

// All deposit routes require valid authentication and loaded user context
depositRouter.use(requireAuth);
depositRouter.use(loadUserContextMiddleware);

// Create Deposit: Owner / assigned staff grant (SRS §7.6 Table 23 POST /api/v1/deposits)
depositRouter.post(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE),
  validate({ body: createDepositSchema }),
  DepositController.createDeposit
);

// List Deposits: Scoped to caller role (SRS Table 23 GET /api/v1/deposits)
depositRouter.get(
  '/',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW),
  validate({ query: depositQuerySchema }),
  DepositController.listDeposits
);

// Get Deposit Detail: Scoped staff; student own record (SRS §5.3, §7.6 Table 23)
depositRouter.get(
  '/:id',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW),
  validate({ params: depositIdParamSchema }),
  DepositController.getDepositById
);

// Record Deduction/Settlement: Owner / reason/evidence audit (SRS §7.6 Table 23 POST /api/v1/deposits/:id/settlement)
depositRouter.post(
  '/:id/settlement',
  requirePermission(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE),
  validate({ params: depositIdParamSchema, body: recordDepositSettlementSchema }),
  DepositController.recordSettlement
);
