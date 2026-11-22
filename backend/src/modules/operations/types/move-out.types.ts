import { MoveOutStatus } from '../../../database/models/operations/MoveOutRequest';
import { z } from 'zod';
import {
  createMoveOutRequestSchema,
  reviewMoveOutRequestSchema,
  queryMoveOutRequestsSchema,
} from '../validation/move-out.validation';

export type CreateMoveOutRequestDto = z.infer<typeof createMoveOutRequestSchema>;
export type ReviewMoveOutRequestDto = z.infer<typeof reviewMoveOutRequestSchema>;
export type MoveOutRequestQueryDto = z.infer<typeof queryMoveOutRequestsSchema>;

export interface SanitizedMoveOutRequest {
  id: string;
  tenantId: string;
  propertyId: string;
  requestedExitDate: Date;
  reason: string;
  status: MoveOutStatus;
  settlementRef?: string;
  bankDetailsForRefund?: {
    accountNumber: string;
    ifscCode: string;
    accountHolderName: string;
    bankName?: string;
  };
  reviewedBy?: string;
  reviewedAt?: Date;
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
  createdAt: Date;
  updatedAt: Date;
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
