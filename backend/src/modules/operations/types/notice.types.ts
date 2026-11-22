import {
  NoticeAudience,
  NoticePriority,
  NoticeStatus,
} from '../../../database/models/operations/Notice';
import { z } from 'zod';
import {
  createNoticeSchema,
  updateNoticeSchema,
  noticeQuerySchema,
} from '../validation/notice.validation';

export type CreateNoticeDto = z.infer<typeof createNoticeSchema>;
export type UpdateNoticeDto = z.infer<typeof updateNoticeSchema>;
export type NoticeQueryDto = z.infer<typeof noticeQuerySchema>;

export interface SanitizedNotice {
  id: string;
  propertyId: string;
  title: string;
  body: string;
  audience: NoticeAudience;
  priority: NoticePriority;
  status: NoticeStatus;
  publishedAt: Date;
  expiresAt?: Date;
  createdBy: string;
  updatedBy?: string;
  property?: {
    id: string;
    name: string;
    city?: string;
  };
  createdAt: Date;
  updatedAt: Date;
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
