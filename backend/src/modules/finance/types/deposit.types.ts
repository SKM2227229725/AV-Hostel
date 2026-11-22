import { DepositStatus, IDepositDeduction } from '../../../database/models/finance/Deposit';
import { DepositEventType } from '../../../database/models/finance/DepositEvent';

export interface SanitizedDepositDeduction {
  deductionId: string;
  reason: string;
  amountMinor: number;
  evidenceAssetId?: string;
  deductedAt: Date;
  recordedBy: string;
}

export interface SanitizedDepositEvent {
  id: string;
  depositId: string;
  eventType: DepositEventType;
  actorId: string;
  actorRole: string;
  fromStatus?: string;
  toStatus?: string;
  amountMinor?: number;
  note?: string;
  occurredAt: Date;
}

export interface SanitizedDeposit {
  id: string;
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  agreementId?: string;
  bookingId?: string;
  amountMinor: number;
  status: DepositStatus;
  deductions: SanitizedDepositDeduction[];
  totalDeductionsMinor: number;
  refundedAmountMinor: number;
  settlementDate?: Date;
  settlementNotes?: string;
  settledBy?: string;
  evidenceRefs: string[];
  events?: SanitizedDepositEvent[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DepositListResponse {
  deposits: SanitizedDeposit[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
