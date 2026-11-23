/**
 * AV-Hostel Daily Roll Call & Attendance API Service
 * Aligned with backend /api/v1/attendance endpoints (SRS §6.6, §7.6 Table 23).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedAttendance,
  MarkAttendancePayload,
  BulkMarkAttendancePayload,
  AttendanceQueryOptions,
  AttendanceListResponse,
  BulkAttendanceResponse,
} from '../types/attendance';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const attendanceApi = {
  /**
   * POST /api/v1/attendance
   * Marks individual resident attendance for a specific date.
   */
  async markAttendance(
    token: string,
    payload: MarkAttendancePayload,
    activeRole?: string
  ): Promise<{ message: string; record: SanitizedAttendance }> {
    return apiFetch<{ message: string; record: SanitizedAttendance }>('/api/v1/attendance', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * POST /api/v1/attendance/bulk
   * Bulk marks roll call attendance for multiple tenants on a property.
   */
  async bulkMarkAttendance(
    token: string,
    payload: BulkMarkAttendancePayload,
    activeRole?: string
  ): Promise<{ message: string; data: BulkAttendanceResponse }> {
    return apiFetch<{ message: string; data: BulkAttendanceResponse }>('/api/v1/attendance/bulk', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/attendance
   * Lists attendance records filtered by property, tenant, or date with pagination.
   */
  async listAttendance(
    token: string,
    options: AttendanceQueryOptions = {},
    activeRole?: string
  ): Promise<AttendanceListResponse> {
    const params = new URLSearchParams();
    if (options.propertyId) params.append('propertyId', options.propertyId);
    if (options.tenantId) params.append('tenantId', options.tenantId);
    if (options.date) params.append('date', options.date);
    if (options.startDate) params.append('startDate', options.startDate);
    if (options.endDate) params.append('endDate', options.endDate);
    if (options.status) params.append('status', options.status);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/attendance${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to attendance service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedAttendance[];
      meta?: { pagination?: AttendanceListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from attendance endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch attendance records',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const records = (json.data || []) as SanitizedAttendance[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: records.length,
      totalPages: 1,
    };

    return { records, pagination };
  },

  /**
   * GET /api/v1/attendance/:id
   * Retrieves single attendance record detail.
   */
  async getAttendance(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ record: SanitizedAttendance }> {
    return apiFetch<{ record: SanitizedAttendance }>(`/api/v1/attendance/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },
};
