/**
 * AV-Hostel Agreement Types
 * Aligned with backend/src/modules/tenants/types/agreement.types.ts and SRS v1.1 §5.3, §9, Table 26.
 */

export type AgreementStatus = 'draft' | 'active' | 'expired' | 'terminated';

export interface SanitizedAgreementProperty {
  id: string;
  name: string;
  slug: string;
  city: string;
  locality?: string;
  address?: string;
}

export interface SanitizedAgreementTenant {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: string;
}

export interface SanitizedAgreement {
  id: string;
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  documentAssetId?: string;
  startDate: string | Date;
  endDate: string | Date;
  status: AgreementStatus;
  signedAt?: string | Date;
  termsSummary?: string;
  terminationReason?: string;
  terminatedAt?: string | Date;
  hasDocument: boolean;
  property?: SanitizedAgreementProperty;
  tenant?: SanitizedAgreementTenant;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface AgreementPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AgreementListResponse {
  agreements: SanitizedAgreement[];
  pagination: AgreementPaginationInfo;
}

export interface CreateAgreementPayload {
  tenantId: string;
  propertyId: string;
  allocationId?: string;
  startDate: string; // ISO 8601
  endDate: string; // ISO 8601
  documentAssetId?: string;
  termsSummary?: string;
}

export interface UpdateAgreementPayload {
  termsSummary?: string;
  endDate?: string;
  allocationId?: string;
  status?: AgreementStatus;
}

export interface TerminateAgreementPayload {
  reason: string;
}

export interface AttachAgreementDocumentPayload {
  documentAssetId: string;
}

export interface AgreementQueryOptions {
  tenantId?: string;
  propertyId?: string;
  status?: AgreementStatus;
  page?: number;
  limit?: number;
}

export interface AgreementDocumentAccessResponse {
  accessUrl: string;
  expiresInSeconds: number;
  publicId: string;
}
