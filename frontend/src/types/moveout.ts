/**
 * AV-Hostel Move-Out & Checkout Requests Types
 * Aligned with backend/src/modules/operations/types/move-out.types.ts and SRS §7.6, §9.0.
 */

export type MoveOutStatus =
  | 'requested'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export interface BankDetailsForRefund {
  accountNumber: string;
  ifscCode: string;
  accountHolderName: string;
  bankName?: string;
}

export interface SanitizedMoveOutRequest {
  id: string;
  tenantId: string;
  propertyId: string;
  requestedExitDate: string | Date;
  reason: string;
  status: MoveOutStatus;
  settlementRef?: string;
  bankDetailsForRefund?: BankDetailsForRefund;
  reviewedBy?: string;
  reviewedAt?: string | Date;
  reviewNotes?: string;
  property?: {
    id: string;
    name: string;
    city?: string;
  };
  tenant?: {
    id: string;
    fullName: string;
    phone?: string;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CreateMoveOutRequestPayload {
  propertyId?: string;
  requestedExitDate: string; // ISO 8601
  reason: string;
  bankDetailsForRefund?: BankDetailsForRefund;
}

export interface ReviewMoveOutRequestPayload {
  action: 'approve' | 'reject' | 'complete' | 'cancel';
  reviewNotes?: string;
  settlementRef?: string;
}

export interface MoveOutRequestQueryOptions {
  propertyId?: string;
  tenantId?: string;
  status?: MoveOutStatus;
  page?: number;
  limit?: number;
}

export interface MoveOutRequestListResponse {
  requests: SanitizedMoveOutRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
