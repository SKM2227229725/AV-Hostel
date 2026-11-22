import { PaymentStatus, PaymentMode } from '../../../database/models/finance/ManualPayment';
import { PaymentEventType } from '../../../database/models/finance/PaymentEvent';

export interface SanitizedPaymentEvent {
  id: string;
  manualPaymentId: string;
  eventType: PaymentEventType;
  actorId: string;
  actorRole: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
  occurredAt: Date;
}

export interface SanitizedManualPayment {
  id: string;
  invoiceId: string;
  tenantId: string;
  propertyId: string;
  amountMinor: number;
  mode: PaymentMode;
  reference?: string;
  proofAssetId?: string;
  proofUrl?: string;
  status: PaymentStatus;
  verifiedBy?: string;
  verifiedAt?: Date;
  verificationNote?: string;
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: Date;
  reversedBy?: string;
  reversedAt?: Date;
  reversalReason?: string;
  idempotencyKey?: string;
  recordedBy: string;
  paymentDate: Date;
  notes?: string;
  events?: SanitizedPaymentEvent[];
  invoice?: {
    id: string;
    invoiceNumber: string;
    totalMinor: number;
    balanceMinor: number;
    status: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ManualPaymentListResponse {
  payments: SanitizedManualPayment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
