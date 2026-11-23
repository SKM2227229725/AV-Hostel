/**
 * AV-Hostel Bed Allocation API Client Service
 * Aligned with backend /api/v1/allocations endpoints (SRS §4.7, Table 23, Table 26).
 */

import { apiFetch, API_BASE_URL, ApiError } from './api-client';
import {
  SanitizedAllocation,
  CreateAllocationPayload,
  TransferAllocationPayload,
  EndAllocationPayload,
  AllocationQueryOptions,
  AllocationListResponse,
  AllocationPaginationInfo,
} from '../types/allocation';
import { ROLE_KEYS } from '../types/auth';

export const allocationApi = {
  /**
   * POST /api/v1/allocations
   * Allocate bed to tenant (Owner/Warden action, SRS Table 23).
   */
  async createAllocation(
    token: string,
    payload: CreateAllocationPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; allocation: SanitizedAllocation }> {
    return apiFetch<{ message: string; allocation: SanitizedAllocation }>('/api/v1/allocations', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * POST /api/v1/allocations/:id/transfer
   * Transfer bed to new bed preserving history (SRS Table 23).
   */
  async transferAllocation(
    token: string,
    id: string,
    payload: TransferAllocationPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; allocation: SanitizedAllocation }> {
    return apiFetch<{ message: string; allocation: SanitizedAllocation }>(
      `/api/v1/allocations/${id}/transfer`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  /**
   * POST /api/v1/allocations/:id/end
   * End / complete active allocation and release bed to available (SRS §4.7).
   */
  async endAllocation(
    token: string,
    id: string,
    payload: EndAllocationPayload = {},
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; allocation: SanitizedAllocation }> {
    return apiFetch<{ message: string; allocation: SanitizedAllocation }>(
      `/api/v1/allocations/${id}/end`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  /**
   * GET /api/v1/allocations
   * List allocations visible within caller's authorized scope (Student, Owner, Warden).
   */
  async listAllocations(
    token: string,
    query?: AllocationQueryOptions,
    activeRole?: string
  ): Promise<AllocationListResponse> {
    const params = new URLSearchParams();
    if (query?.propertyId) params.set('propertyId', query.propertyId);
    if (query?.tenantId) params.set('tenantId', query.tenantId);
    if (query?.bedId) params.set('bedId', query.bedId);
    if (query?.status) params.set('status', query.status);
    if (query?.page) params.set('page', String(query.page));
    if (query?.limit) params.set('limit', String(query.limit));

    const qs = params.toString();
    const endpoint = `/api/v1/allocations${qs ? `?${qs}` : ''}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to allocation service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: { success?: boolean; data?: SanitizedAllocation[]; meta?: { pagination?: AllocationPaginationInfo }; error?: { code?: string; message?: string } };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from allocations endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch allocations',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const allocations = (json.data || []) as SanitizedAllocation[];
    const pagination = (json.meta?.pagination || {
      page: query?.page || 1,
      limit: query?.limit || 20,
      total: allocations.length,
      totalPages: Math.ceil(allocations.length / (query?.limit || 20)) || 1,
    }) as AllocationPaginationInfo;

    return { allocations, pagination };
  },

  /**
   * GET /api/v1/allocations/:id
   * Retrieve single allocation detail with associations (SRS Table 23).
   */
  async getAllocation(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<SanitizedAllocation> {
    return apiFetch<SanitizedAllocation>(`/api/v1/allocations/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },
};
