import { z } from 'zod';
import { queryAuditLogsSchema } from '../validation/audit.validation';

export type AuditLogQueryDto = z.infer<typeof queryAuditLogsSchema>;

export interface CreateAuditLogInput {
  actorId: string;
  activeRole: string;
  action: string;
  entityType: string;
  entityId: string;
  scope?: string;
  reason?: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  occurredAt?: Date;
}

export interface SanitizedAuditLog {
  id: string;
  actorId: string;
  activeRole: string;
  action: string;
  entityType: string;
  entityId: string;
  scope?: string;
  reason?: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  occurredAt: Date;
  actor?: {
    id: string;
    displayName: string;
    email: string;
  };
}

export interface AuditLogListResponse {
  logs: SanitizedAuditLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
