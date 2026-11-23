/**
 * AV-Hostel Financial Management Types
 * Strictly aligned with backend/src/modules/finance and SRS v1.1 §3.3, §7.6.
 */

export type InvoiceStatus =
  | 'draft'
  | 'issued'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'void';

export type LineItemCategory =
  | 'rent'
  | 'maintenance'
  | 'utility'
  | 'deposit'
  | 'other';

export interface SanitizedLineItem {
  description: string;
  amountMinor: number;
  category?: LineItemCategory;
}

export interface SanitizedInvoice {
  id: string;
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  agreementId?: string;
  invoiceNumber: string;
  periodStart: string | Date;
  periodEnd: string | Date;
  dueDate: string | Date;
  lineItems: SanitizedLineItem[];
  totalMinor: number;
  balanceMinor: number;
  status: InvoiceStatus;
  notes?: string;
  issuedAt?: string | Date;
  paidAt?: string | Date;
  voidedAt?: string | Date;
  voidReason?: string;
  property?: {
    id: string;
    name: string;
    slug?: string;
    city?: string;
  };
  tenant?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    status: string;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CreateInvoicePayload {
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  agreementId?: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  lineItems: SanitizedLineItem[];
  status?: 'draft' | 'issued';
  notes?: string;
}

export interface UpdateInvoicePayload {
  periodStart?: string;
  periodEnd?: string;
  dueDate?: string;
  lineItems?: SanitizedLineItem[];
  notes?: string;
}

export interface VoidInvoicePayload {
  voidReason: string;
}

export interface InvoiceQueryOptions {
  tenantId?: string;
  propertyId?: string;
  status?: InvoiceStatus;
  dueDate?: string;
  page?: number;
  limit?: number;
}

export interface InvoiceListResponse {
  invoices: SanitizedInvoice[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Payment types
export type PaymentStatus =
  | 'pending'
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'reversed';

export type PaymentMode =
  | 'cash'
  | 'upi'
  | 'bank_transfer'
  | 'cheque'
  | 'other';

export type PaymentEventType =
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'reversed';

export interface SanitizedPaymentEvent {
  id: string;
  manualPaymentId: string;
  eventType: PaymentEventType;
  actorId: string;
  actorRole: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
  occurredAt: string | Date;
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
  verifiedAt?: string | Date;
  verificationNote?: string;
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string | Date;
  reversedBy?: string;
  reversedAt?: string | Date;
  reversalReason?: string;
  idempotencyKey?: string;
  recordedBy: string;
  paymentDate: string | Date;
  notes?: string;
  events?: SanitizedPaymentEvent[];
  invoice?: {
    id: string;
    invoiceNumber: string;
    totalMinor: number;
    balanceMinor: number;
    status: string;
  };
  property?: {
    id: string;
    name: string;
  };
  tenant?: {
    id: string;
    fullName: string;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface RecordManualPaymentPayload {
  amountMinor: number;
  mode: PaymentMode;
  reference?: string;
  proofAssetId?: string;
  proofUrl?: string;
  paymentDate?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface VerifyPaymentPayload {
  action: 'verify' | 'reject';
  rejectionReason?: string;
  verificationNote?: string;
}

export interface ReversePaymentPayload {
  reversalReason: string;
}

export interface PaymentQueryOptions {
  invoiceId?: string;
  tenantId?: string;
  propertyId?: string;
  status?: PaymentStatus;
  mode?: PaymentMode;
  page?: number;
  limit?: number;
}

export interface PaymentListResponse {
  payments: SanitizedManualPayment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Deposit types
export type DepositStatus =
  | 'held'
  | 'partially_refunded'
  | 'refunded'
  | 'forfeited'
  | 'settled';

export type DepositEventType =
  | 'created'
  | 'settled'
  | 'deduction_added'
  | 'refunded'
  | 'forfeited';

export interface SanitizedDepositDeduction {
  deductionId: string;
  reason: string;
  amountMinor: number;
  evidenceAssetId?: string;
  deductedAt: string | Date;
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
  occurredAt: string | Date;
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
  settlementDate?: string | Date;
  settlementNotes?: string;
  settledBy?: string;
  evidenceRefs: string[];
  events?: SanitizedDepositEvent[];
  property?: {
    id: string;
    name: string;
  };
  tenant?: {
    id: string;
    fullName: string;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CreateDepositPayload {
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  agreementId?: string;
  bookingId?: string;
  amountMinor: number;
  status?: 'held';
  notes?: string;
}

export interface DepositDeductionItem {
  reason: string;
  amountMinor: number;
  evidenceAssetId?: string;
}

export interface RecordDepositSettlementPayload {
  deductions: DepositDeductionItem[];
  settlementNotes?: string;
  action?: 'settle' | 'refund' | 'forfeit';
}

export interface DepositQueryOptions {
  tenantId?: string;
  propertyId?: string;
  status?: DepositStatus;
  page?: number;
  limit?: number;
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
