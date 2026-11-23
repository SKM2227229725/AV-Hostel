/**
 * AV-Hostel Support Tickets API Service
 * Aligned with backend /api/v1/support-tickets endpoints (SRS §13.1, Table 8, Table 14).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedSupportTicket,
  CreateSupportTicketPayload,
  UpdateSupportTicketPayload,
  SupportTicketQueryOptions,
  SupportTicketListResponse,
} from '../types/support';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const supportApi = {
  /**
   * POST /api/v1/support-tickets
   * Creates a new support ticket.
   */
  async createTicket(
    token: string,
    payload: CreateSupportTicketPayload,
    activeRole?: string
  ): Promise<{ message: string; ticket: SanitizedSupportTicket }> {
    return apiFetch<{ message: string; ticket: SanitizedSupportTicket }>('/api/v1/support-tickets', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/support-tickets
   * Lists support tickets within caller's scope with pagination.
   */
  async listTickets(
    token: string,
    options: SupportTicketQueryOptions = {},
    activeRole?: string
  ): Promise<SupportTicketListResponse> {
    const params = new URLSearchParams();
    if (options.status) params.append('status', options.status);
    if (options.category) params.append('category', options.category);
    if (options.priority) params.append('priority', options.priority);
    if (options.scope) params.append('scope', options.scope);
    if (options.assignedTo) params.append('assignedTo', options.assignedTo);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/support-tickets${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to support service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedSupportTicket[];
      meta?: { pagination?: SupportTicketListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from support tickets endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch support tickets',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const tickets = (json.data || []) as SanitizedSupportTicket[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: tickets.length,
      totalPages: 1,
    };

    return { tickets, pagination };
  },

  /**
   * GET /api/v1/support-tickets/:id
   * Retrieves single support ticket detail by ID.
   */
  async getTicketById(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ ticket: SanitizedSupportTicket }> {
    return apiFetch<{ ticket: SanitizedSupportTicket }>(`/api/v1/support-tickets/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/support-tickets/:id
   * Updates support ticket status, priority, assignment, or resolution notes.
   */
  async updateTicket(
    token: string,
    id: string,
    payload: UpdateSupportTicketPayload,
    activeRole?: string
  ): Promise<{ message: string; ticket: SanitizedSupportTicket }> {
    return apiFetch<{ message: string; ticket: SanitizedSupportTicket }>(
      `/api/v1/support-tickets/${id}`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },
};
