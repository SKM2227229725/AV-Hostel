import { AgreementStatus } from '../../../database/models/tenants/Agreement';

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
  startDate: Date;
  endDate: Date;
  status: AgreementStatus;
  signedAt?: Date;
  termsSummary?: string;
  terminationReason?: string;
  terminatedAt?: Date;
  hasDocument: boolean;
  property?: SanitizedAgreementProperty;
  tenant?: SanitizedAgreementTenant;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgreementPaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AgreementListResult {
  agreements: SanitizedAgreement[];
  pagination: AgreementPaginationInfo;
}

export interface AgreementDocumentAccessResult {
  accessUrl: string;
  expiresInSeconds: number;
  documentAssetId: string;
}
