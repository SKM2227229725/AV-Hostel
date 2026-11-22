import { IOwnerContact, IDocumentRef, OwnerVerificationStatus } from '../../../database/models/owners/OwnerProfile';

export interface OnboardingStateSummary {
  profileExists: boolean;
  profileComplete: boolean;
  hasDocuments: boolean;
  verificationStatus: OwnerVerificationStatus | 'uninitialized';
  isVerified: boolean;
}

export interface SanitizedOwnerProfile {
  id: string;
  userId: string;
  businessName: string;
  contact: IOwnerContact;
  verificationStatus: OwnerVerificationStatus;
  documentRefs: IDocumentRef[];
  onboardingState: OnboardingStateSummary;
  createdAt: Date;
  updatedAt: Date;
}
