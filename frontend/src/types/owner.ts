/**
 * AV-Hostel Owner Profile & KYC Types
 * Aligned with backend/src/modules/owners/types/index.ts and SRS v1.1 §4.4, §7.4, §9.
 */

export type OwnerVerificationStatus =
  | 'uninitialized'
  | 'unverified'
  | 'pending'
  | 'verified'
  | 'rejected';

export interface OwnerContact {
  phone?: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface OwnerDocumentRef {
  assetId: string;
  documentType: string;
  originalFilename?: string;
  uploadedAt: string | Date;
}

export interface OnboardingStateSummary {
  profileExists: boolean;
  profileComplete: boolean;
  hasDocuments: boolean;
  verificationStatus: OwnerVerificationStatus;
  isVerified: boolean;
}

export interface SanitizedOwnerProfile {
  id: string;
  userId: string;
  businessName: string;
  contact: OwnerContact;
  verificationStatus: OwnerVerificationStatus;
  documentRefs: OwnerDocumentRef[];
  onboardingState: OnboardingStateSummary;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CreateOwnerProfilePayload {
  businessName: string;
  contact?: OwnerContact;
  documentRefs?: Array<{
    assetId: string;
    documentType: string;
    originalFilename?: string;
  }>;
}

export interface UpdateOwnerProfilePayload {
  businessName?: string;
  contact?: OwnerContact;
  documentRefs?: Array<{
    assetId: string;
    documentType: string;
    originalFilename?: string;
  }>;
}
