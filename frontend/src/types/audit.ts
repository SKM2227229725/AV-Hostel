/**
 * AV-Hostel System Audit Log Types
 * Aligned with backend/src/modules/audit/types/audit.types.ts and SRS §13.3, Table 20.
 */

export interface SanitizedAuditLog {
  id: string;
  actorId: string;
  activeRole: string;
  action: string;
  entityType: string;
  entityId: string;
  scope?: string;
  reason?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  occurredAt: string | Date;
  actor?: {
    id: string;
    displayName: string;
    email: string;
  };
}

export interface AuditLogPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuditLogQueryOptions {
  actorId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  scope?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogListResponse {
  logs: SanitizedAuditLog[];
  pagination: AuditLogPaginationInfo;
}
