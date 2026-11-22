import { InvoiceStatus, LineItemCategory } from '../../../database/models/finance/Invoice';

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
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
  lineItems: SanitizedLineItem[];
  totalMinor: number;
  balanceMinor: number;
  status: InvoiceStatus;
  notes?: string;
  issuedAt?: Date;
  paidAt?: Date;
  voidedAt?: Date;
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
  createdAt: Date;
  updatedAt: Date;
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
