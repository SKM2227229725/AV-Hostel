/**
 * AV-Hostel System Audit Logs API Service
 * Aligned with backend /api/v1/audit-logs endpoints (SRS §13.3, Table 20).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedAuditLog,
  AuditLogQueryOptions,
  AuditLogListResponse,
} from '../types/audit';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const auditApi = {
  /**
   * GET /api/v1/audit-logs
   * Searches and lists audit events within caller's authorized scope.
   */
  async searchAuditLogs(
    token: string,
    options: AuditLogQueryOptions = {},
    activeRole?: string
  ): Promise<AuditLogListResponse> {
    const params = new URLSearchParams();
    if (options.actorId) params.append('actorId', options.actorId);
    if (options.action) params.append('action', options.action);
    if (options.entityType) params.append('entityType', options.entityType);
    if (options.entityId) params.append('entityId', options.entityId);
    if (options.scope) params.append('scope', options.scope);
    if (options.startDate) params.append('startDate', options.startDate);
    if (options.endDate) params.append('endDate', options.endDate);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/audit-logs${qs}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to audit service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedAuditLog[];
      meta?: { pagination?: AuditLogListResponse['pagination'] };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from audit logs endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch audit logs',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const logs = (json.data || []) as SanitizedAuditLog[];
    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: logs.length,
      totalPages: 1,
    };

    return { logs, pagination };
  },

  /**
   * GET /api/v1/audit-logs/:id
   * Retrieves single audit log record detail.
   */
  async getAuditLogById(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ log: SanitizedAuditLog }> {
    return apiFetch<{ log: SanitizedAuditLog }>(`/api/v1/audit-logs/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },
};
