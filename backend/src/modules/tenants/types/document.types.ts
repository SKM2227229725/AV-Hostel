import {
  TenantDocumentType,
  DocumentVerificationStatus,
} from '../../../database/models/tenants/TenantDocument';

export interface SanitizedTenantDocument {
  id: string;
  tenantId: string;
  propertyId: string;
  documentType: TenantDocumentType;
  cloudinaryPublicId: string;
  originalFilename?: string;
  format?: string;
  sizeBytes?: number;
  accessMode: 'authenticated';
  verificationStatus: DocumentVerificationStatus;
  rejectionReason?: string;
  uploadedBy: string;
  verifiedBy?: string;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentAccessResult {
  accessUrl: string;
  expiresInSeconds: number;
  publicId: string;
}
