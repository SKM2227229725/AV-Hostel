/**
 * Financial Management API Client
 * Interfaces with backend /api/v1/invoices, /api/v1/payments, /api/v1/deposits
 * Adheres strictly to SRS v1.1 §3.3, §7.6.
 */

import { apiFetch, API_BASE_URL, ApiError } from './api-client';
import {
  SanitizedInvoice,
  CreateInvoicePayload,
  UpdateInvoicePayload,
  VoidInvoicePayload,
  InvoiceQueryOptions,
  InvoiceListResponse,
  SanitizedManualPayment,
  RecordManualPaymentPayload,
  VerifyPaymentPayload,
  ReversePaymentPayload,
  PaymentQueryOptions,
  PaymentListResponse,
  SanitizedDeposit,
  CreateDepositPayload,
  RecordDepositSettlementPayload,
  DepositQueryOptions,
  DepositListResponse,
} from '../types/finance';

export const financeApi = {
  invoices: {
    /**
     * POST /api/v1/invoices
     * Generates a new rent invoice.
     */
    async createInvoice(
      token: string,
      payload: CreateInvoicePayload,
      activeRole?: string
    ): Promise<{ message: string; invoice: SanitizedInvoice }> {
      return apiFetch<{ message: string; invoice: SanitizedInvoice }>(
        '/api/v1/invoices',
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },

    /**
     * GET /api/v1/invoices
     * Lists visible invoices scoped to the active role.
     */
    async listInvoices(
      token: string,
      options: InvoiceQueryOptions = {},
      activeRole?: string
    ): Promise<InvoiceListResponse> {
      const params = new URLSearchParams();
      if (options.tenantId) params.append('tenantId', options.tenantId);
      if (options.propertyId) params.append('propertyId', options.propertyId);
      if (options.status) params.append('status', options.status);
      if (options.dueDate) params.append('dueDate', options.dueDate);
      if (options.page) params.append('page', options.page.toString());
      if (options.limit) params.append('limit', options.limit.toString());

      const qs = params.toString() ? `?${params.toString()}` : '';
      const endpoint = `/api/v1/invoices${qs}`;
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (activeRole) headers['X-Active-Role'] = activeRole;

      let res: Response;
      try {
        res = await fetch(url, { method: 'GET', headers });
      } catch (netErr) {
        throw new ApiError(
          netErr instanceof Error ? netErr.message : 'Network error connecting to invoice service.',
          'NETWORK_ERROR',
          0
        );
      }

      let json: { success?: boolean; data?: SanitizedInvoice[]; meta?: { pagination?: InvoiceListResponse['pagination'] }; error?: { code?: string; message?: string } };
      try {
        json = await res.json();
      } catch {
        throw new ApiError('Failed to parse response from invoices endpoint', 'INVALID_RESPONSE', res.status);
      }

      if (!res.ok || !json.success) {
        throw new ApiError(
          json.error?.message || 'Failed to fetch invoices',
          json.error?.code || 'FETCH_ERROR',
          res.status
        );
      }

      const invoices = (json.data || []) as SanitizedInvoice[];
      const pagination = json.meta?.pagination || {
        page: options.page || 1,
        limit: options.limit || 20,
        total: invoices.length,
        totalPages: 1,
      };

      return { invoices, pagination };
    },

    /**
     * GET /api/v1/invoices/:id
     * Returns full invoice detail.
     */
    async getInvoice(
      token: string,
      id: string,
      activeRole?: string
    ): Promise<{ invoice: SanitizedInvoice }> {
      return apiFetch<{ invoice: SanitizedInvoice }>(`/api/v1/invoices/${id}`, {
        token,
        activeRole,
      });
    },

    /**
     * PATCH /api/v1/invoices/:id
     * Updates draft invoice line items or notes.
     */
    async updateInvoice(
      token: string,
      id: string,
      payload: UpdateInvoicePayload,
      activeRole?: string
    ): Promise<{ message: string; invoice: SanitizedInvoice }> {
      return apiFetch<{ message: string; invoice: SanitizedInvoice }>(
        `/api/v1/invoices/${id}`,
        {
          method: 'PATCH',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },

    /**
     * POST /api/v1/invoices/:id/issue
     * Issues draft invoice, transitioning it to 'issued'.
     */
    async issueInvoice(
      token: string,
      id: string,
      activeRole?: string
    ): Promise<{ message: string; invoice: SanitizedInvoice }> {
      return apiFetch<{ message: string; invoice: SanitizedInvoice }>(
        `/api/v1/invoices/${id}/issue`,
        {
          method: 'POST',
          token,
          activeRole,
        }
      );
    },

    /**
     * POST /api/v1/invoices/:id/void
     * Voids an invoice with mandatory reason.
     */
    async voidInvoice(
      token: string,
      id: string,
      payload: VoidInvoicePayload,
      activeRole?: string
    ): Promise<{ message: string; invoice: SanitizedInvoice }> {
      return apiFetch<{ message: string; invoice: SanitizedInvoice }>(
        `/api/v1/invoices/${id}/void`,
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },

    /**
     * POST /api/v1/invoices/:id/payments/manual
     * Records an offline/manual payment claim against an invoice.
     */
    async recordManualPayment(
      token: string,
      invoiceId: string,
      payload: RecordManualPaymentPayload,
      activeRole?: string
    ): Promise<{ message: string; payment: SanitizedManualPayment }> {
      return apiFetch<{ message: string; payment: SanitizedManualPayment }>(
        `/api/v1/invoices/${invoiceId}/payments/manual`,
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },
  },

  payments: {
    /**
     * GET /api/v1/payments
     * Lists recorded payments.
     */
    async listPayments(
      token: string,
      options: PaymentQueryOptions = {},
      activeRole?: string
    ): Promise<PaymentListResponse> {
      const params = new URLSearchParams();
      if (options.invoiceId) params.append('invoiceId', options.invoiceId);
      if (options.tenantId) params.append('tenantId', options.tenantId);
      if (options.propertyId) params.append('propertyId', options.propertyId);
      if (options.status) params.append('status', options.status);
      if (options.mode) params.append('mode', options.mode);
      if (options.page) params.append('page', options.page.toString());
      if (options.limit) params.append('limit', options.limit.toString());

      const qs = params.toString() ? `?${params.toString()}` : '';
      const endpoint = `/api/v1/payments${qs}`;
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (activeRole) headers['X-Active-Role'] = activeRole;

      let res: Response;
      try {
        res = await fetch(url, { method: 'GET', headers });
      } catch (netErr) {
        throw new ApiError(
          netErr instanceof Error ? netErr.message : 'Network error connecting to payment service.',
          'NETWORK_ERROR',
          0
        );
      }

      let json: { success?: boolean; data?: SanitizedManualPayment[]; meta?: { pagination?: PaymentListResponse['pagination'] }; error?: { code?: string; message?: string } };
      try {
        json = await res.json();
      } catch {
        throw new ApiError('Failed to parse response from payments endpoint', 'INVALID_RESPONSE', res.status);
      }

      if (!res.ok || !json.success) {
        throw new ApiError(
          json.error?.message || 'Failed to fetch payments',
          json.error?.code || 'FETCH_ERROR',
          res.status
        );
      }

      const payments = (json.data || []) as SanitizedManualPayment[];
      const pagination = json.meta?.pagination || {
        page: options.page || 1,
        limit: options.limit || 20,
        total: payments.length,
        totalPages: 1,
      };

      return { payments, pagination };
    },

    /**
     * GET /api/v1/payments/:id
     * Returns full payment detail including audit events.
     */
    async getPayment(
      token: string,
      id: string,
      activeRole?: string
    ): Promise<{ payment: SanitizedManualPayment }> {
      return apiFetch<{ payment: SanitizedManualPayment }>(`/api/v1/payments/${id}`, {
        token,
        activeRole,
      });
    },

    /**
     * POST /api/v1/manual-payments/:id/verify
     * Verifies or rejects offline payment claim.
     */
    async verifyPayment(
      token: string,
      id: string,
      payload: VerifyPaymentPayload,
      activeRole?: string
    ): Promise<{ message: string; payment: SanitizedManualPayment }> {
      return apiFetch<{ message: string; payment: SanitizedManualPayment }>(
        `/api/v1/manual-payments/${id}/verify`,
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },

    /**
     * POST /api/v1/manual-payments/:id/reverse
     * Reverses a previously verified payment with reason.
     */
    async reversePayment(
      token: string,
      id: string,
      payload: ReversePaymentPayload,
      activeRole?: string
    ): Promise<{ message: string; payment: SanitizedManualPayment }> {
      return apiFetch<{ message: string; payment: SanitizedManualPayment }>(
        `/api/v1/manual-payments/${id}/reverse`,
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },
  },

  deposits: {
    /**
     * POST /api/v1/deposits
     * Records new security deposit.
     */
    async createDeposit(
      token: string,
      payload: CreateDepositPayload,
      activeRole?: string
    ): Promise<{ message: string; deposit: SanitizedDeposit }> {
      return apiFetch<{ message: string; deposit: SanitizedDeposit }>(
        '/api/v1/deposits',
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },

    /**
     * GET /api/v1/deposits
     * Lists visible deposits.
     */
    async listDeposits(
      token: string,
      options: DepositQueryOptions = {},
      activeRole?: string
    ): Promise<DepositListResponse> {
      const params = new URLSearchParams();
      if (options.tenantId) params.append('tenantId', options.tenantId);
      if (options.propertyId) params.append('propertyId', options.propertyId);
      if (options.status) params.append('status', options.status);
      if (options.page) params.append('page', options.page.toString());
      if (options.limit) params.append('limit', options.limit.toString());

      const qs = params.toString() ? `?${params.toString()}` : '';
      const endpoint = `/api/v1/deposits${qs}`;
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (activeRole) headers['X-Active-Role'] = activeRole;

      let res: Response;
      try {
        res = await fetch(url, { method: 'GET', headers });
      } catch (netErr) {
        throw new ApiError(
          netErr instanceof Error ? netErr.message : 'Network error connecting to deposit service.',
          'NETWORK_ERROR',
          0
        );
      }

      let json: { success?: boolean; data?: SanitizedDeposit[]; meta?: { pagination?: DepositListResponse['pagination'] }; error?: { code?: string; message?: string } };
      try {
        json = await res.json();
      } catch {
        throw new ApiError('Failed to parse response from deposits endpoint', 'INVALID_RESPONSE', res.status);
      }

      if (!res.ok || !json.success) {
        throw new ApiError(
          json.error?.message || 'Failed to fetch deposits',
          json.error?.code || 'FETCH_ERROR',
          res.status
        );
      }

      const deposits = (json.data || []) as SanitizedDeposit[];
      const pagination = json.meta?.pagination || {
        page: options.page || 1,
        limit: options.limit || 20,
        total: deposits.length,
        totalPages: 1,
      };

      return { deposits, pagination };
    },

    /**
     * GET /api/v1/deposits/:id
     * Returns full deposit detail with deductions and events.
     */
    async getDeposit(
      token: string,
      id: string,
      activeRole?: string
    ): Promise<{ deposit: SanitizedDeposit }> {
      return apiFetch<{ deposit: SanitizedDeposit }>(`/api/v1/deposits/${id}`, {
        token,
        activeRole,
      });
    },

    /**
     * POST /api/v1/deposits/:id/settlement
     * Records move-out deduction / settlement.
     */
    async recordSettlement(
      token: string,
      id: string,
      payload: RecordDepositSettlementPayload,
      activeRole?: string
    ): Promise<{ message: string; deposit: SanitizedDeposit }> {
      return apiFetch<{ message: string; deposit: SanitizedDeposit }>(
        `/api/v1/deposits/${id}/settlement`,
        {
          method: 'POST',
          token,
          activeRole,
          body: JSON.stringify(payload),
        }
      );
    },
  },
};
