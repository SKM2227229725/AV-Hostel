
/**
 * AV-Hostel Owner Profile & KYC API Service
 * Aligned with backend /api/v1/owner endpoints (SRS §4.4, §7.4).
 */

import { apiFetch } from './api-client';
import {
  SanitizedOwnerProfile,
  OnboardingStateSummary,
  CreateOwnerProfilePayload,
  UpdateOwnerProfilePayload,
} from '../types/owner';
import { ROLE_KEYS } from '../types/auth';

export const ownerApi = {
  /**
   * GET /api/v1/owner/profile
   * Retrieve current Owner's profile.
   */
  async getProfile(
    token: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<SanitizedOwnerProfile> {
    return apiFetch<SanitizedOwnerProfile>('/api/v1/owner/profile', {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * POST /api/v1/owner/profile
   * Submit Owner application.
   * Student role is used because applicants do not have Owner permissions yet.
   */
  async initializeProfile(
    token: string,
    payload: CreateOwnerProfilePayload,
    activeRole: string = ROLE_KEYS.STUDENT_TENANT
  ): Promise<{ message: string; profile: SanitizedOwnerProfile }> {
    return apiFetch<{ message: string; profile: SanitizedOwnerProfile }>('/api/v1/owner/profile', {
      method: 'POST',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * PATCH /api/v1/owner/profile
   * Update profile for an approved Owner.
   */
  async updateProfile(
    token: string,
    payload: UpdateOwnerProfilePayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; profile: SanitizedOwnerProfile }> {
    return apiFetch<{ message: string; profile: SanitizedOwnerProfile }>('/api/v1/owner/profile', {
      method: 'PATCH',
      token,
      activeRole,
      body: JSON.stringify(payload),
    });
  },

  /**
   * GET /api/v1/owner/onboarding/status
   * Retrieve application status.
   * Available to authenticated Student applicants.
   */
  async getOnboardingStatus(
    token: string,
    activeRole: string = ROLE_KEYS.STUDENT_TENANT
  ): Promise<OnboardingStateSummary> {
    return apiFetch<OnboardingStateSummary>('/api/v1/owner/onboarding/status', {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * GET /api/v1/owner/onboarding/queue
   * List applications for Admin / Platform Manager review.
   */
  async listOnboardingQueue(
    token: string,
    options: { status?: string; search?: string; page?: number; limit?: number } = {},
    activeRole: string = ROLE_KEYS.PLATFORM_MANAGER
  ): Promise<{ items: any[]; pagination: { page: number; limit: number; total: number; totalPages: number } }> {
    const params = new URLSearchParams();

    if (options.status) params.append('status', options.status);
    if (options.search) params.append('search', options.search);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';

    return apiFetch<{ items: any[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/api/v1/owner/onboarding/queue${qs}`,
      {
        method: 'GET',
        token,
        activeRole,
      }
    );
  },

  /**
   * POST /api/v1/owner/onboarding/:ownerProfileId/review
   * Admin / Platform Manager KYC decision.
   */
  async reviewOwnerKyc(
    token: string,
    ownerProfileId: string,
    payload: { status: 'verified' | 'rejected' | 'pending'; reason?: string },
    activeRole: string = ROLE_KEYS.PLATFORM_MANAGER
  ): Promise<{ message: string; profile: SanitizedOwnerProfile }> {
    return apiFetch<{ message: string; profile: SanitizedOwnerProfile }>(
      `/api/v1/owner/onboarding/${ownerProfileId}/review`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },
};
