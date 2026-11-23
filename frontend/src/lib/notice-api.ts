/**
 * AV-Hostel Notice Board API Service
 * Aligned with backend /api/v1/notices endpoints (SRS §6.6, §7.6 Table 23).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedNotice,
  CreateNoticePayload,
  UpdateNoticePayload,
  NoticeQueryOptions,
  NoticeListResponse,
} from '../types/notice';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const noticeApi = {
  /**
   * POST /api/v1/notices
   * Creates/publishes a new notice for property residents/staff.
   */
  async createNotice(
    token: string,
    payload: CreateNoticePayload,
    activeRole?: string
  ): Promise<{ message: string; notice: SanitizedNotice }> {
    return apiFetch<{ message: string; notice: SanitizedNotice }>('/api/v1/notices', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/notices
   * Lists notices visible within caller's scope with pagination.
   */
  async listNotices(
    token: string,
    options: NoticeQueryOptions = {},
    activeRole?: string
  ): Promise<NoticeListResponse> {
    const params = new URLSearchParams();
    if (options.propertyId) params.append('propertyId', options.propertyId);
    if (options.audience) params.append('audience', options.audience);
    if (options.status) params.append('status', options.status);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/notices${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to notice service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedNotice[];
      meta?: { pagination?: NoticeListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from notices endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch notices',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const notices = (json.data || []) as SanitizedNotice[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: notices.length,
      totalPages: 1,
    };

    return { notices, pagination };
  },

  /**
   * GET /api/v1/notices/:id
   * Retrieves single notice detail.
   */
  async getNotice(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ notice: SanitizedNotice }> {
    return apiFetch<{ notice: SanitizedNotice }>(`/api/v1/notices/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/notices/:id
   * Updates notice content, status, audience, priority, or expiration.
   */
  async updateNotice(
    token: string,
    id: string,
    payload: UpdateNoticePayload,
    activeRole?: string
  ): Promise<{ message: string; notice: SanitizedNotice }> {
    return apiFetch<{ message: string; notice: SanitizedNotice }>(`/api/v1/notices/${id}`, {
      method: 'PATCH',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * DELETE /api/v1/notices/:id
   * Soft deletes a notice record.
   */
  async deleteNotice(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ message: string }> {
    return apiFetch<{ message: string }>(`/api/v1/notices/${id}`, {
      method: 'DELETE',
      token,
      activeRole,
    });
  },
};
