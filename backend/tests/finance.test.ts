import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  InvoiceService,
  InvoiceNotFoundError,
  IneligibleInvoiceTenantError,
  InvalidInvoiceStateError,
  UnauthorizedInvoiceAccessError,
} from '../src/modules/finance/services/invoice.service';
import {
  PaymentService,
  PaymentNotFoundError,
  InvalidPaymentStateError,
  PaymentOverpaymentError,
  UnauthorizedPaymentActionError,
} from '../src/modules/finance/services/payment.service';
import {
  DepositService,
  DepositNotFoundError,
  InvalidDepositStateError,
  DepositDeductionExceededError,
  UnauthorizedDepositActionError,
} from '../src/modules/finance/services/deposit.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Financial Management Implementation (Phase 5)', () => {
  function createTestApp(authConfig?: {
    userId?: string;
    userContext?: UserAuthorizationContext;
  }) {
    const app = express();
    app.use(express.json());

    if (authConfig?.userId) {
      app.use((req, res, next) => {
        req.auth = {
          userId: authConfig.userId!,
          sessionId: 'test_session_finance',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1', apiRouter);
    app.use(errorHandler);
    return app;
  }

  const studentUserId = '507f1f77bcf86cd799439011';
  const studentClerkId = 'clerk_student_fin_1';
  const ownerUserId = '609b1f77bcf86cd799439022';
  const ownerClerkId = 'clerk_owner_fin_1';
  const foreignOwnerId = '609b1f77bcf86cd799439099';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const validTenantId = '809b1f77bcf86cd799439044';
  const validInvoiceId = '909b1f77bcf86cd799439055';
  const validPaymentId = '909b1f77bcf86cd799439066';
  const validDepositId = '909b1f77bcf86cd799439077';

  function createStudentContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW, { effect: 'allow' });

    return {
      internalUserId: studentUserId,
      clerkUserId: studentClerkId,
      email: 'student.finance@example.com',
      displayName: 'Student Finance User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT_TENANT,
      activeRoleAssignment: {
        assignmentId: 'assign_student_fin',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_fin',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
      ],
      explicitGrants: grants,
    };
  }

  function createOwnerContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE, { effect: 'allow' });

    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner.finance@example.com',
      displayName: 'Owner Finance User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_fin',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [validPropertyId],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_owner_fin',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: [validPropertyId],
        },
      ],
      explicitGrants: grants,
    };
  }

  describe('1. Rent Invoice Management APIs (SRS §7.6 Table 23)', () => {
    it('should allow Owner to create a rent invoice (HTTP 201)', async () => {
      const originalCreate = InvoiceService.createInvoice;
      InvoiceService.createInvoice = async (ctx, dto) => ({
        id: validInvoiceId,
        tenantId: dto.tenantId,
        propertyId: dto.propertyId,
        invoiceNumber: 'INV-202611-1234',
        periodStart: new Date(dto.periodStart),
        periodEnd: new Date(dto.periodEnd),
        dueDate: new Date(dto.dueDate),
        lineItems: dto.lineItems.map((li) => ({
          description: li.description,
          amountMinor: li.amountMinor,
          category: li.category,
        })),
        totalMinor: 1200000,
        balanceMinor: 1200000,
        status: 'draft',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            periodStart: '2026-12-01T00:00:00.000Z',
            periodEnd: '2026-12-31T23:59:59.000Z',
            dueDate: '2026-12-05T00:00:00.000Z',
            lineItems: [
              { description: 'December Rent', amountMinor: 1000000, category: 'rent' },
              { description: 'Maintenance', amountMinor: 200000, category: 'maintenance' },
            ],
            status: 'draft',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.invoice.invoiceNumber, 'INV-202611-1234');
        assert.equal(data.data.invoice.totalMinor, 1200000);
        assert.equal(data.data.invoice.balanceMinor, 1200000);
      } finally {
        InvoiceService.createInvoice = originalCreate;
      }
    });

    it('should reject unauthenticated invoice creation with HTTP 401', async () => {
      const app = createTestApp();
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: validTenantId,
          propertyId: validPropertyId,
          periodStart: '2026-12-01T00:00:00.000Z',
          periodEnd: '2026-12-31T23:59:59.000Z',
          dueDate: '2026-12-05T00:00:00.000Z',
          lineItems: [{ description: 'Rent', amountMinor: 500000 }],
        }),
      });

      server.close();
      assert.equal(response.status, 401);
    });

    it('should reject unauthorized role (e.g. Student) from creating invoice with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: validTenantId,
          propertyId: validPropertyId,
          periodStart: '2026-12-01T00:00:00.000Z',
          periodEnd: '2026-12-31T23:59:59.000Z',
          dueDate: '2026-12-05T00:00:00.000Z',
          lineItems: [{ description: 'Rent', amountMinor: 500000 }],
        }),
      });

      server.close();
      assert.equal(response.status, 403);
    });

    it('should reject invalid dates (periodStart >= periodEnd) with HTTP 400', async () => {
      const app = createTestApp({
        userId: ownerUserId,
        userContext: createOwnerContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: validTenantId,
          propertyId: validPropertyId,
          periodStart: '2026-12-31T00:00:00.000Z',
          periodEnd: '2026-12-01T00:00:00.000Z', // Invalid: end before start
          dueDate: '2026-12-05T00:00:00.000Z',
          lineItems: [{ description: 'Rent', amountMinor: 500000 }],
        }),
      });

      server.close();
      assert.equal(response.status, 400);
    });
  });

  describe('2. Invoice Retrieval & Anti-Probing 404 (SRS §5.3, §7.6)', () => {
    it('should return invoice details for authorized owner (HTTP 200)', async () => {
      const originalGet = InvoiceService.getInvoiceById;
      InvoiceService.getInvoiceById = async () => ({
        id: validInvoiceId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        invoiceNumber: 'INV-202611-1234',
        periodStart: new Date('2026-12-01'),
        periodEnd: new Date('2026-12-31'),
        dueDate: new Date('2026-12-05'),
        lineItems: [{ description: 'Rent', amountMinor: 1000000, category: 'rent' }],
        totalMinor: 1000000,
        balanceMinor: 1000000,
        status: 'draft',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.invoice.id, validInvoiceId);
      } finally {
        InvoiceService.getInvoiceById = originalGet;
      }
    });

    it('should return anti-probing HTTP 404 when querying foreign invoice ID', async () => {
      const originalGet = InvoiceService.getInvoiceById;
      InvoiceService.getInvoiceById = async () => {
        throw new InvoiceNotFoundError('Invoice not found.');
      };

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const foreignId = '909b1f77bcf86cd799439099';
        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices/${foreignId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.success, false);
        assert.equal(data.error.code, 'INVOICE_NOT_FOUND');
      } finally {
        InvoiceService.getInvoiceById = originalGet;
      }
    });
  });

  describe('3. Invoice Lifecycle & State Transitions (SRS line 350)', () => {
    it('should update draft invoice terms (HTTP 200)', async () => {
      const originalUpdate = InvoiceService.updateDraftInvoice;
      InvoiceService.updateDraftInvoice = async (_ctx, id, dto) => ({
        id,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        invoiceNumber: 'INV-202611-1234',
        periodStart: new Date('2026-12-01'),
        periodEnd: new Date('2026-12-31'),
        dueDate: new Date('2026-12-05'),
        lineItems: [{ description: 'Adjusted Rent', amountMinor: 950000, category: 'rent' }],
        totalMinor: 950000,
        balanceMinor: 950000,
        status: 'draft',
        notes: dto.notes,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            notes: 'Discount applied',
            lineItems: [{ description: 'Adjusted Rent', amountMinor: 950000, category: 'rent' }],
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.invoice.totalMinor, 950000);
      } finally {
        InvoiceService.updateDraftInvoice = originalUpdate;
      }
    });

    it('should reject updating non-draft invoice with HTTP 400 INVALID_INVOICE_STATE', async () => {
      const originalUpdate = InvoiceService.updateDraftInvoice;
      InvoiceService.updateDraftInvoice = async () => {
        throw new InvalidInvoiceStateError('Only draft invoices can be modified.');
      };

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: 'Modification attempt' }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 400);
        assert.equal(data.error.code, 'INVALID_INVOICE_STATE');
      } finally {
        InvoiceService.updateDraftInvoice = originalUpdate;
      }
    });

    it('should allow Owner to mark invoice as void with audit reason (HTTP 200)', async () => {
      const originalVoid = InvoiceService.voidInvoice;
      InvoiceService.voidInvoice = async (_ctx, id, dto) => ({
        id,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        invoiceNumber: 'INV-202611-1234',
        periodStart: new Date('2026-12-01'),
        periodEnd: new Date('2026-12-31'),
        dueDate: new Date('2026-12-05'),
        lineItems: [{ description: 'Rent', amountMinor: 1000000 }],
        totalMinor: 1000000,
        balanceMinor: 1000000,
        status: 'void',
        voidedAt: new Date(),
        voidReason: dto.voidReason,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}/void`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voidReason: 'Billing error in line items' }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.invoice.status, 'void');
        assert.equal(data.data.invoice.voidReason, 'Billing error in line items');
      } finally {
        InvoiceService.voidInvoice = originalVoid;
      }
    });
  });

  describe('4. Manual Payment Recording & Verification (SRS §3.3, §7.6 Table 23)', () => {
    it('should record manual payment against an invoice (HTTP 201)', async () => {
      const originalRecord = PaymentService.recordManualPayment;
      PaymentService.recordManualPayment = async (_ctx, invoiceId, dto) => ({
        id: validPaymentId,
        invoiceId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        amountMinor: dto.amountMinor,
        mode: dto.mode,
        reference: dto.reference,
        status: 'submitted',
        recordedBy: studentUserId,
        paymentDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}/payments/manual`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amountMinor: 500000,
              mode: 'upi',
              reference: 'UPI1234567890',
              idempotencyKey: 'idemp_pay_001',
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.payment.amountMinor, 500000);
        assert.equal(data.data.payment.status, 'submitted');
      } finally {
        PaymentService.recordManualPayment = originalRecord;
      }
    });

    it('should reject payment overpayment exceeding invoice balance with HTTP 400', async () => {
      const originalRecord = PaymentService.recordManualPayment;
      PaymentService.recordManualPayment = async () => {
        throw new PaymentOverpaymentError('Payment amount exceeds invoice outstanding balance.');
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/invoices/${validInvoiceId}/payments/manual`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amountMinor: 2000000, // Excessive
              mode: 'bank_transfer',
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 400);
        assert.equal(data.error.code, 'OVERPAYMENT_NOT_ALLOWED');
      } finally {
        PaymentService.recordManualPayment = originalRecord;
      }
    });

    it('should allow Owner to verify payment claim, updating status to verified (HTTP 200)', async () => {
      const originalVerify = PaymentService.verifyPayment;
      PaymentService.verifyPayment = async (_ctx, paymentId, dto) => ({
        id: paymentId,
        invoiceId: validInvoiceId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        amountMinor: 500000,
        mode: 'upi',
        status: 'verified',
        verifiedBy: ownerUserId,
        verifiedAt: new Date(),
        verificationNote: dto.verificationNote,
        recordedBy: studentUserId,
        paymentDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/manual-payments/${validPaymentId}/verify`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'verify',
              verificationNote: 'Bank statement matched UTR',
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.payment.status, 'verified');
        assert.equal(data.data.payment.verifiedBy, ownerUserId);
      } finally {
        PaymentService.verifyPayment = originalVerify;
      }
    });

    it('should reject Student attempting to verify payment claim with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(
        `http://127.0.0.1:${port}/api/v1/manual-payments/${validPaymentId}/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
          }),
        }
      );

      server.close();
      assert.equal(response.status, 403);
    });

    it('should reject payment rejection missing mandatory rejectionReason with HTTP 400', async () => {
      const app = createTestApp({
        userId: ownerUserId,
        userContext: createOwnerContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(
        `http://127.0.0.1:${port}/api/v1/manual-payments/${validPaymentId}/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'reject',
            // missing rejectionReason
          }),
        }
      );

      server.close();
      assert.equal(response.status, 400);
    });
  });

  describe('5. Payment Reversal Workflow (SRS §3.3 & lines 279-280)', () => {
    it('should allow Owner to reverse verified payment with reversalReason (HTTP 200)', async () => {
      const originalReverse = PaymentService.reversePayment;
      PaymentService.reversePayment = async (_ctx, paymentId, dto) => ({
        id: paymentId,
        invoiceId: validInvoiceId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        amountMinor: 500000,
        mode: 'upi',
        status: 'reversed',
        reversedBy: ownerUserId,
        reversedAt: new Date(),
        reversalReason: dto.reversalReason,
        recordedBy: studentUserId,
        paymentDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/manual-payments/${validPaymentId}/reverse`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reversalReason: 'Duplicate bank entry discovered during audit',
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.payment.status, 'reversed');
        assert.equal(data.data.payment.reversalReason, 'Duplicate bank entry discovered during audit');
      } finally {
        PaymentService.reversePayment = originalReverse;
      }
    });

    it('should reject reversing non-verified payment with HTTP 400 INVALID_PAYMENT_STATE', async () => {
      const originalReverse = PaymentService.reversePayment;
      PaymentService.reversePayment = async () => {
        throw new InvalidPaymentStateError('Cannot reverse payment in submitted status.');
      };

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/manual-payments/${validPaymentId}/reverse`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reversalReason: 'Reason' }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 400);
        assert.equal(data.error.code, 'INVALID_PAYMENT_STATE');
      } finally {
        PaymentService.reversePayment = originalReverse;
      }
    });
  });

  describe('6. Security Deposit & Settlement APIs (SRS lines 624-625, §7.6 Table 23)', () => {
    it('should allow Owner to create security deposit in held status (HTTP 201)', async () => {
      const originalCreate = DepositService.createDeposit;
      DepositService.createDeposit = async (_ctx, dto) => ({
        id: validDepositId,
        tenantId: dto.tenantId,
        propertyId: dto.propertyId,
        amountMinor: dto.amountMinor,
        status: 'held',
        deductions: [],
        totalDeductionsMinor: 0,
        refundedAmountMinor: 0,
        evidenceRefs: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/deposits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            amountMinor: 2000000,
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.deposit.status, 'held');
        assert.equal(data.data.deposit.amountMinor, 2000000);
      } finally {
        DepositService.createDeposit = originalCreate;
      }
    });

    it('should record deposit settlement with deductions and refund tracking (HTTP 200)', async () => {
      const originalSettle = DepositService.recordSettlement;
      DepositService.recordSettlement = async (_ctx, depositId, dto) => ({
        id: depositId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        amountMinor: 2000000,
        status: 'partially_refunded',
        deductions: (dto.deductions || []).map((d, i) => ({
          deductionId: `DED-${i + 1}`,
          reason: d.reason,
          amountMinor: d.amountMinor,
          evidenceAssetId: d.evidenceAssetId,
          deductedAt: new Date(),
          recordedBy: ownerUserId,
        })),
        totalDeductionsMinor: 500000,
        refundedAmountMinor: 1500000,
        settlementDate: new Date(),
        settlementNotes: dto.settlementNotes,
        settledBy: ownerUserId,
        evidenceRefs: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/deposits/${validDepositId}/settlement`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              deductions: [
                {
                  reason: 'Room repaint and deep cleaning',
                  amountMinor: 500000,
                  evidenceAssetId: 'properties/709/deductions/wall_damage',
                },
              ],
              settlementNotes: 'Move-out inspection completed; balance refunded.',
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.deposit.status, 'partially_refunded');
        assert.equal(data.data.deposit.totalDeductionsMinor, 500000);
        assert.equal(data.data.deposit.refundedAmountMinor, 1500000);
      } finally {
        DepositService.recordSettlement = originalSettle;
      }
    });

    it('should reject deductions exceeding deposit amount with HTTP 400', async () => {
      const originalSettle = DepositService.recordSettlement;
      DepositService.recordSettlement = async () => {
        throw new DepositDeductionExceededError('Total deductions exceed deposit amount.');
      };

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/deposits/${validDepositId}/settlement`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              deductions: [
                {
                  reason: 'Severe structural damage',
                  amountMinor: 3000000, // Exceeds 2000000
                },
              ],
            }),
          }
        );

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 400);
        assert.equal(data.error.code, 'DEDUCTION_EXCEEDS_DEPOSIT');
      } finally {
        DepositService.recordSettlement = originalSettle;
      }
    });

    it('should reject Student attempting to settle deposit with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(
        `http://127.0.0.1:${port}/api/v1/deposits/${validDepositId}/settlement`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            settlementNotes: 'Unauthorized student request',
          }),
        }
      );

      server.close();
      assert.equal(response.status, 403);
    });
  });
});
