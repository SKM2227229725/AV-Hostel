/**
 * AV-Hostel Visitor Gate-Pass & Log API Service
 * Aligned with backend /api/v1/visitors endpoints (SRS §6.6, §7.6 Table 23).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedVisitor,
  CreateVisitorPayload,
  UpdateVisitorPayload,
  VisitorQueryOptions,
  VisitorListResponse,
} from '../types/visitor';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const visitorApi = {
  /**
   * POST /api/v1/visitors
   * Registers an expected visitor or logs gate entry.
   */
  async createVisitor(
    token: string,
    payload: CreateVisitorPayload,
    activeRole?: string
  ): Promise<{ message: string; visitor: SanitizedVisitor }> {
    return apiFetch<{ message: string; visitor: SanitizedVisitor }>('/api/v1/visitors', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/visitors
   * Lists visitor records visible within caller's scope with pagination.
   */
  async listVisitors(
    token: string,
    options: VisitorQueryOptions = {},
    activeRole?: string
  ): Promise<VisitorListResponse> {
    const params = new URLSearchParams();
    if (options.propertyId) params.append('propertyId', options.propertyId);
    if (options.tenantId) params.append('tenantId', options.tenantId);
    if (options.status) params.append('status', options.status);
    if (options.startDate) params.append('startDate', options.startDate);
    if (options.endDate) params.append('endDate', options.endDate);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/visitors${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to visitor service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedVisitor[];
      meta?: { pagination?: VisitorListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from visitors endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch visitors',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const visitors = (json.data || []) as SanitizedVisitor[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: visitors.length,
      totalPages: 1,
    };

    return { visitors, pagination };
  },

  /**
   * GET /api/v1/visitors/:id
   * Retrieves single visitor record detail.
   */
  async getVisitor(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ visitor: SanitizedVisitor }> {
    return apiFetch<{ visitor: SanitizedVisitor }>(`/api/v1/visitors/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/visitors/:id
   * Updates visitor status (check-in, check-out, cancel) and notes.
   */
  async updateVisitor(
    token: string,
    id: string,
    payload: UpdateVisitorPayload,
    activeRole?: string
  ): Promise<{ message: string; visitor: SanitizedVisitor }> {
    return apiFetch<{ message: string; visitor: SanitizedVisitor }>(`/api/v1/visitors/${id}`, {
      method: 'PATCH',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },
};
