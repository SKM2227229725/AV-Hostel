/**
 * AV-Hostel Agreement API Client Service
 * Aligned with backend /api/v1/agreements endpoints (SRS §5.3, Table 24, Table 26).
 */

import { apiFetch, API_BASE_URL, ApiError } from './api-client';
import {
  SanitizedAgreement,
  CreateAgreementPayload,
  UpdateAgreementPayload,
  TerminateAgreementPayload,
  AttachAgreementDocumentPayload,
  AgreementQueryOptions,
  AgreementListResponse,
  AgreementPaginationInfo,
  AgreementDocumentAccessResponse,
} from '../types/agreement';
import { UploadSignatureResponse } from '../types/document';
import { ROLE_KEYS } from '../types/auth';

export const agreementApi = {
  /**
   * POST /api/v1/agreements
   * Create an agreement record (Owner / assigned staff grant, SRS Table 26).
   */
  async createAgreement(
    token: string,
    payload: CreateAgreementPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; agreement: SanitizedAgreement }> {
    return apiFetch<{ message: string; agreement: SanitizedAgreement }>('/api/v1/agreements', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/agreements
   * List agreements visible within caller's authorized scope (Student, Owner, Warden).
   */
  async listAgreements(
    token: string,
    query?: AgreementQueryOptions,
    activeRole?: string
  ): Promise<AgreementListResponse> {
    const params = new URLSearchParams();
    if (query?.propertyId) params.set('propertyId', query.propertyId);
    if (query?.tenantId) params.set('tenantId', query.tenantId);
    if (query?.status) params.set('status', query.status);
    if (query?.page) params.set('page', String(query.page));
    if (query?.limit) params.set('limit', String(query.limit));

    const qs = params.toString();
    const endpoint = `/api/v1/agreements${qs ? `?${qs}` : ''}`;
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
        netErr instanceof Error ? netErr.message : 'Network error connecting to agreement service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: { success?: boolean; data?: SanitizedAgreement[]; meta?: { pagination?: AgreementPaginationInfo }; error?: { code?: string; message?: string } };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from agreements endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch agreements',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const agreements = (json.data || []) as SanitizedAgreement[];
    const pagination = (json.meta?.pagination || {
      page: query?.page || 1,
      limit: query?.limit || 20,
      total: agreements.length,
      totalPages: Math.ceil(agreements.length / (query?.limit || 20)) || 1,
    }) as AgreementPaginationInfo;

    return { agreements, pagination };
  },

  /**
   * GET /api/v1/agreements/:id
   * Retrieve single agreement detail with anti-probing 404 (SRS §5.3).
   */
  async getAgreement(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<SanitizedAgreement> {
    return apiFetch<SanitizedAgreement>(`/api/v1/agreements/${id}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/agreements/:id
   * Update agreement record (terms, dates, status).
   */
  async updateAgreement(
    token: string,
    id: string,
    payload: UpdateAgreementPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; agreement: SanitizedAgreement }> {
    return apiFetch<{ message: string; agreement: SanitizedAgreement }>(`/api/v1/agreements/${id}`, {
      method: 'PATCH',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * POST /api/v1/agreements/:id/terminate
   * Terminate agreement with reason (Owner/Staff action).
   */
  async terminateAgreement(
    token: string,
    id: string,
    payload: TerminateAgreementPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; agreement: SanitizedAgreement }> {
    return apiFetch<{ message: string; agreement: SanitizedAgreement }>(
      `/api/v1/agreements/${id}/terminate`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  /**
   * POST /api/v1/agreements/:id/upload-auth
   * Generate signed Cloudinary upload parameters for signed agreement (SRS Table 24).
   */
  async getAgreementUploadAuth(
    token: string,
    id: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<UploadSignatureResponse> {
    return apiFetch<UploadSignatureResponse>(`/api/v1/agreements/${id}/upload-auth`, {
      method: 'POST',
      token,
      activeRole,
    });
  },

  /**
   * POST /api/v1/agreements/:id/document
   * Attach signed agreement document, advancing status to active (SRS Table 26).
   */
  async attachAgreementDocument(
    token: string,
    id: string,
    payload: AttachAgreementDocumentPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; agreement: SanitizedAgreement }> {
    return apiFetch<{ message: string; agreement: SanitizedAgreement }>(
      `/api/v1/agreements/${id}/document`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  /**
   * GET /api/v1/agreements/:id/document-access
   * Issue short-lived signed access URL for agreement document (SRS Table 24).
   */
  async getAgreementDocumentAccess(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<AgreementDocumentAccessResponse> {
    return apiFetch<AgreementDocumentAccessResponse>(`/api/v1/agreements/${id}/document-access`, {
      method: 'GET',
      token,
      activeRole,
    });
  },
};
