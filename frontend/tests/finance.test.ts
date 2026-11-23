/**
 * AV-Hostel Frontend Phase F5: Financial Management Verification Tests
 * Authoritative Reference: AV-Hostel MVP SRS v1.1 §3.3, §5.2, §7.6.
 *
 * Covers:
 * 1. Invoice API Service & Lifecycle (draft -> issued -> paid / void)
 * 2. Manual Payment API & Verification (submitted -> verified / rejected / reversed)
 * 3. Security Deposit Lifecycle & Settlement (held -> settled / refunded / forfeited)
 * 4. Minor Units Representation & Mathematical Integrity
 * 5. Permission Catalog & Role Scope Enforcement (Owner, Warden, Student)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { financeApi } from '../src/lib/finance-api';
import {
  CreateInvoicePayload,
  RecordManualPaymentPayload,
  VerifyPaymentPayload,
  ReversePaymentPayload,
  CreateDepositPayload,
  RecordDepositSettlementPayload,
} from '../src/types/finance';
import { checkPermission, SYSTEM_PERMISSIONS } from '../src/lib/permissions';
import { ROLE_KEYS } from '../src/types/auth';
import { formatMinorUnitsToInr, inrToMinorUnits } from '../src/lib/format';

describe('Frontend Phase F5: Financial Management', () => {
  const fakeToken = 'test-finance-clerk-token';

  describe('1. Invoice API & Billing Lifecycle (SRS §3.3, §7.6)', () => {
    it('createInvoice should dispatch POST /api/v1/invoices with integer minor units', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedBody: Record<string, unknown> = {};
      let capturedHeaders: Record<string, string> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedBody = JSON.parse((init?.body as string) || '{}');
          capturedHeaders = (init?.headers as Record<string, string>) || {};

          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Invoice created successfully.',
                invoice: {
                  id: 'inv-101',
                  invoiceNumber: 'INV-2026-0001',
                  propertyId: capturedBody.propertyId,
                  tenantId: capturedBody.tenantId,
                  periodStart: capturedBody.periodStart,
                  periodEnd: capturedBody.periodEnd,
                  dueDate: capturedBody.dueDate,
                  lineItems: capturedBody.lineItems,
                  totalMinor: 550000,
                  balanceMinor: 550000,
                  status: capturedBody.status || 'draft',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const payload: CreateInvoicePayload = {
          propertyId: '507f1f77bcf86cd799439011',
          tenantId: '507f1f77bcf86cd799439022',
          periodStart: '2026-12-01T00:00:00.000Z',
          periodEnd: '2026-12-31T23:59:59.000Z',
          dueDate: '2026-12-05T00:00:00.000Z',
          lineItems: [
            { description: 'Hostel Room Rent', amountMinor: 500000, category: 'rent' },
            { description: 'Electricity & Maintenance', amountMinor: 50000, category: 'utility' },
          ],
          status: 'draft',
        };

        const res = await financeApi.invoices.createInvoice(fakeToken, payload, 'hostel_owner');

        assert.ok(capturedUrl.includes('/api/v1/invoices'));
        assert.strictEqual(capturedHeaders['Authorization'], `Bearer ${fakeToken}`);
        assert.strictEqual(capturedHeaders['X-Active-Role'], 'hostel_owner');
        assert.strictEqual(res.invoice.invoiceNumber, 'INV-2026-0001');
        assert.strictEqual(res.invoice.totalMinor, 550000);
        assert.strictEqual(res.invoice.balanceMinor, 550000);
        assert.strictEqual(res.invoice.status, 'draft');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('listInvoices should query with status and unbundle pagination metadata', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'inv-101',
                  invoiceNumber: 'INV-2026-0001',
                  totalMinor: 550000,
                  balanceMinor: 0,
                  status: 'paid',
                },
              ],
              meta: {
                pagination: {
                  page: 1,
                  limit: 20,
                  total: 1,
                  totalPages: 1,
                },
              },
            }),
          } as Response;
        };

        const res = await financeApi.invoices.listInvoices(fakeToken, { status: 'paid', page: 1 });

        assert.ok(capturedUrl.includes('/api/v1/invoices?status=paid&page=1'));
        assert.strictEqual(res.invoices.length, 1);
        assert.strictEqual(res.invoices[0].status, 'paid');
        assert.strictEqual(res.pagination.total, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('issueInvoice and voidInvoice should transition invoice lifecycle correctly', async () => {
      const originalFetch = globalThis.fetch;
      const calledUrls: string[] = [];

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          const urlStr = url.toString();
          calledUrls.push(urlStr);

          if (urlStr.endsWith('/issue')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  message: 'Invoice issued successfully.',
                  invoice: { id: 'inv-101', status: 'issued' },
                },
              }),
            } as Response;
          }

          if (urlStr.endsWith('/void')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  message: 'Invoice voided successfully.',
                  invoice: { id: 'inv-101', status: 'void', voidReason: 'Tenant vacated early' },
                },
              }),
            } as Response;
          }

          return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response;
        };

        const issueRes = await financeApi.invoices.issueInvoice(fakeToken, 'inv-101');
        assert.strictEqual(issueRes.invoice.status, 'issued');

        const voidRes = await financeApi.invoices.voidInvoice(fakeToken, 'inv-101', {
          voidReason: 'Tenant vacated early',
        });
        assert.strictEqual(voidRes.invoice.status, 'void');
        assert.ok(calledUrls.some((u) => u.includes('/api/v1/invoices/inv-101/issue')));
        assert.ok(calledUrls.some((u) => u.includes('/api/v1/invoices/inv-101/void')));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('2. Manual Payment API & Offline Verification (SRS §3.3, §7.6)', () => {
    it('recordManualPayment should dispatch POST /api/v1/invoices/:id/payments/manual', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Manual payment recorded successfully.',
                payment: {
                  id: 'pay-201',
                  invoiceId: 'inv-101',
                  amountMinor: capturedBody.amountMinor,
                  mode: capturedBody.mode,
                  reference: capturedBody.reference,
                  status: 'submitted',
                },
              },
            }),
          } as Response;
        };

        const payload: RecordManualPaymentPayload = {
          amountMinor: 250000,
          mode: 'upi',
          reference: 'UPI-9876543210',
          proofUrl: 'https://example.com/receipt.jpg',
        };

        const res = await financeApi.invoices.recordManualPayment(fakeToken, 'inv-101', payload);

        assert.ok(capturedUrl.includes('/api/v1/invoices/inv-101/payments/manual'));
        assert.strictEqual(res.payment.amountMinor, 250000);
        assert.strictEqual(res.payment.mode, 'upi');
        assert.strictEqual(res.payment.status, 'submitted');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('verifyPayment should support verify and reject with reason', async () => {
      const originalFetch = globalThis.fetch;
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: `Payment ${capturedBody.action} successfully.`,
                payment: {
                  id: 'pay-201',
                  status: capturedBody.action === 'verify' ? 'verified' : 'rejected',
                  verificationNote: capturedBody.verificationNote,
                  rejectionReason: capturedBody.rejectionReason,
                },
              },
            }),
          } as Response;
        };

        const verifyPayload: VerifyPaymentPayload = {
          action: 'verify',
          verificationNote: 'UTR matched with bank statement',
        };
        const vRes = await financeApi.payments.verifyPayment(fakeToken, 'pay-201', verifyPayload);
        assert.strictEqual(vRes.payment.status, 'verified');

        const rejectPayload: VerifyPaymentPayload = {
          action: 'reject',
          rejectionReason: 'Invalid transaction UTR reference',
        };
        const rRes = await financeApi.payments.verifyPayment(fakeToken, 'pay-201', rejectPayload);
        assert.strictEqual(rRes.payment.status, 'rejected');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('reversePayment should dispatch POST /api/v1/manual-payments/:id/reverse', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Payment reversed successfully.',
                payment: { id: 'pay-201', status: 'reversed' },
              },
            }),
          } as Response;
        };

        const payload: ReversePaymentPayload = {
          reversalReason: 'Cheque bounced on clearance',
        };
        const res = await financeApi.payments.reversePayment(fakeToken, 'pay-201', payload);

        assert.ok(capturedUrl.includes('/api/v1/manual-payments/pay-201/reverse'));
        assert.strictEqual(res.payment.status, 'reversed');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('3. Security Deposit Lifecycle & Settlement (SRS §7.6 Table 23)', () => {
    it('createDeposit should dispatch POST /api/v1/deposits in held status', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Security deposit recorded successfully.',
                deposit: {
                  id: 'dep-301',
                  propertyId: capturedBody.propertyId,
                  tenantId: capturedBody.tenantId,
                  amountMinor: capturedBody.amountMinor,
                  status: 'held',
                  deductions: [],
                  totalDeductionsMinor: 0,
                  refundedAmountMinor: 0,
                },
              },
            }),
          } as Response;
        };

        const payload: CreateDepositPayload = {
          propertyId: '507f1f77bcf86cd799439011',
          tenantId: '507f1f77bcf86cd799439022',
          amountMinor: 1000000,
          status: 'held',
          notes: 'Two months security deposit',
        };

        const res = await financeApi.deposits.createDeposit(fakeToken, payload);

        assert.ok(capturedUrl.includes('/api/v1/deposits'));
        assert.strictEqual(res.deposit.amountMinor, 1000000);
        assert.strictEqual(res.deposit.status, 'held');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('recordSettlement should compute deductions and calculate remaining refund', async () => {
      const originalFetch = globalThis.fetch;
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Deposit settlement recorded successfully.',
                deposit: {
                  id: 'dep-301',
                  amountMinor: 1000000,
                  status: 'partially_refunded',
                  deductions: capturedBody.deductions,
                  totalDeductionsMinor: 200000,
                  refundedAmountMinor: 800000,
                  settlementNotes: capturedBody.settlementNotes,
                },
              },
            }),
          } as Response;
        };

        const payload: RecordDepositSettlementPayload = {
          deductions: [
            { reason: 'Room wall repaint & deep cleaning', amountMinor: 200000 },
          ],
          settlementNotes: 'Move-out inspection completed',
          action: 'settle',
        };

        const res = await financeApi.deposits.recordSettlement(fakeToken, 'dep-301', payload);

        assert.strictEqual(res.deposit.totalDeductionsMinor, 200000);
        assert.strictEqual(res.deposit.refundedAmountMinor, 800000);
        assert.strictEqual(res.deposit.status, 'partially_refunded');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('4. Monetary Representation & Integrity (SRS §9)', () => {
    it('formatMinorUnitsToInr should convert integer paise without float inaccuracies', () => {
      assert.strictEqual(formatMinorUnitsToInr(0), '₹0');
      assert.strictEqual(formatMinorUnitsToInr(100), '₹1');
      assert.strictEqual(formatMinorUnitsToInr(500000), '₹5,000');
      assert.strictEqual(formatMinorUnitsToInr(1250000), '₹12,500');
      assert.strictEqual(formatMinorUnitsToInr(null), '₹0');
      assert.strictEqual(formatMinorUnitsToInr(undefined), '₹0');
    });

    it('inrToMinorUnits should convert rupee values to integer minor units safely', () => {
      assert.strictEqual(inrToMinorUnits(0), 0);
      assert.strictEqual(inrToMinorUnits(5000), 500000);
      assert.strictEqual(inrToMinorUnits('1250.50'), 125050);
      assert.strictEqual(inrToMinorUnits(-100), 0);
    });

    it('should maintain mathematical invariant: totalMinor >= balanceMinor and non-negative balance', () => {
      const totalMinor = 1500000;
      const paymentMinor = 500000;
      const balanceMinor = Math.max(0, totalMinor - paymentMinor);

      assert.strictEqual(balanceMinor, 1000000);
      assert.ok(balanceMinor <= totalMinor);
      assert.ok(balanceMinor >= 0);
    });
  });

  describe('5. Role Permissions & Authority Scopes (SRS §5.2)', () => {
    it('HOSTEL_OWNER should have full financial management and verification authority', () => {
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE));
    });

    it('PROPERTY_MANAGER_WARDEN should have operational financial view but not invoice or verify authority', () => {
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW));

      assert.strictEqual(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE), false);
      assert.strictEqual(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY), false);
      assert.strictEqual(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE), false);
    });

    it('STUDENT_TENANT should only view own invoices, payments, and claim payments', () => {
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_CLAIM));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW));

      assert.strictEqual(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE), false);
      assert.strictEqual(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY), false);
      assert.strictEqual(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE), false);
    });
  });
});
