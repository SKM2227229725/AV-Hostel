import { SanitizedProperty, SanitizedPropertyMedia, PaginationInfo } from '../../properties/types';
import { SanitizedOwnerProfile } from '../../owners/types';

export interface VerificationQueueItem {
  id: string;
  name: string;
  slug: string;
  city: string;
  locality: string;
  propertyType: string;
  genderCategory: string;
  verificationStatus: string;
  submittedAt?: Date;
  owner: {
    id: string;
    userId: string;
    businessName: string;
    contact?: {
      phone?: string | null;
      email?: string | null;
      city?: string | null;
    };
  };
}

export interface ReviewPropertyMedia extends SanitizedPropertyMedia {
  signedDeliveryUrl?: string; // Expirable private download URL for documents (SRS §7.7)
}

export interface VerificationReviewDetail {
  property: SanitizedProperty & {
    media: ReviewPropertyMedia[];
  };
  ownerProfile: SanitizedOwnerProfile | null;
}

export interface VerificationQueueResult {
  queue: VerificationQueueItem[];
  pagination: PaginationInfo;
}
