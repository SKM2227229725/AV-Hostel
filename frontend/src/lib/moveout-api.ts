/**
 * AV-Hostel Move-Out Requests & Checkout API Service
 * Aligned with backend /api/v1/move-out-requests endpoints (SRS §7.6 Table 23, §9.0).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedMoveOutRequest,
  CreateMoveOutRequestPayload,
  ReviewMoveOutRequestPayload,
  MoveOutRequestQueryOptions,
  MoveOutRequestListResponse,
} from '../types/moveout';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const moveOutApi = {
  /**
   * POST /api/v1/move-out-requests
   * Submits a resident move-out and deposit refund request.
   */
  async createMoveOutRequest(
    token: string,
    payload: CreateMoveOutRequestPayload,
    activeRole?: string
  ): Promise<{ message: string; request: SanitizedMoveOutRequest }> {
    return apiFetch<{ message: string; request: SanitizedMoveOutRequest }>('/api/v1/move-out-requests', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/move-out-requests
   * Lists move-out requests visible within caller's scope with pagination.
   */
  async listMoveOutRequests(
    token: string,
    options: MoveOutRequestQueryOptions = {},
    activeRole?: string
  ): Promise<MoveOutRequestListResponse> {
    const params = new URLSearchParams();
    if (options.propertyId) params.append('propertyId', options.propertyId);
    if (options.tenantId) params.append('tenantId', options.tenantId);
    if (options.status) params.append('status', options.status);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/move-out-requests${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to move-out service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedMoveOutRequest[];
      meta?: { pagination?: MoveOutRequestListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from move-out endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch move-out requests',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const requests = (json.data || []) as SanitizedMoveOutRequest[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: requests.length,
      totalPages: 1,
    };

    return { requests, pagination };
  },

  /**
   * GET /api/v1/move-out-requests/:id
   * Retrieves single move-out request detail.
   */
  async getMoveOutRequest(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ request: SanitizedMoveOutRequest }> {
    return apiFetch<{ request: SanitizedMoveOutRequest }>(`/api/v1/move-out-requests/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/move-out-requests/:id/review
   * Review action (approve, reject, complete, cancel) with notes and settlement reference.
   */
  async reviewMoveOutRequest(
    token: string,
    id: string,
    payload: ReviewMoveOutRequestPayload,
    activeRole?: string
  ): Promise<{ message: string; request: SanitizedMoveOutRequest }> {
    return apiFetch<{ message: string; request: SanitizedMoveOutRequest }>(
      `/api/v1/move-out-requests/${id}/review`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },
};

export const moveoutApi = moveOutApi;

