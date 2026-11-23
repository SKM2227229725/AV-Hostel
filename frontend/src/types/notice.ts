/**
 * AV-Hostel Notice Board Types
 * Aligned with backend/src/modules/operations/types/notice.types.ts and SRS §6.6, §7.6.
 */

export type NoticeAudience = 'all' | 'students' | 'residents' | 'staff' | 'floor' | 'block';
export type NoticePriority = 'low' | 'normal' | 'standard' | 'important' | 'urgent';
export type NoticeStatus = 'draft' | 'published' | 'archived';

export interface NoticeAttachment {
  assetId?: string;
  url: string;
  fileName?: string;
}

export interface SanitizedNotice {
  id: string;
  propertyId: string;
  title: string;
  body: string;
  audience: NoticeAudience;
  priority: NoticePriority;
  status: NoticeStatus;
  publishedAt: string | Date;
  expiresAt?: string | Date;
  createdBy: string;
  updatedBy?: string;
  property?: {
    id: string;
    name: string;
    city?: string;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CreateNoticePayload {
  propertyId: string;
  title: string;
  body: string;
  audience?: NoticeAudience;
  priority?: NoticePriority;
  status?: NoticeStatus;
  publishedAt?: string;
  expiresAt?: string;
}

export interface UpdateNoticePayload {
  title?: string;
  body?: string;
  audience?: NoticeAudience;
  priority?: NoticePriority;
  status?: NoticeStatus;
  expiresAt?: string;
}

export interface NoticeQueryOptions {
  propertyId?: string;
  audience?: NoticeAudience;
  status?: NoticeStatus;
  page?: number;
  limit?: number;
}

export interface NoticeListResponse {
  notices: SanitizedNotice[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
