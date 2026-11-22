import { Types } from 'mongoose';
import {
  OwnerProfileModel,
  IOwnerProfile,
  OwnerVerificationStatus,
} from '../../../database/models/owners/OwnerProfile';
import { UserRoleAssignmentModel, RoleModel } from '../../../database/models/access-control';
import { ROLE_KEYS, UserAuthorizationContext } from '../../../authorization/types';
import {
  SanitizedOwnerProfile,
  OnboardingStateSummary,
} from '../types';
import {
  CreateOwnerProfileDto,
  UpdateOwnerProfileDto,
} from '../validation/owner.validation';

export class OwnerProfileNotFoundError extends Error {
  constructor(message = 'Owner profile not found. Please complete profile initialization.') {
    super(message);
    this.name = 'OwnerProfileNotFoundError';
  }
}

export class OwnerProfileAlreadyExistsError extends Error {
  constructor(message = 'Owner profile already exists for this user account.') {
    super(message);
    this.name = 'OwnerProfileAlreadyExistsError';
  }
}

export class UnauthorizedOwnerRoleError extends Error {
  constructor(message = 'User does not possess an active Hostel Owner role assignment.') {
    super(message);
    this.name = 'UnauthorizedOwnerRoleError';
  }
}

export function sanitizeOwnerProfile(doc: IOwnerProfile): SanitizedOwnerProfile {
  const onboardingState: OnboardingStateSummary = {
    profileExists: true,
    profileComplete: Boolean(doc.businessName && doc.businessName.trim().length >= 2),
    hasDocuments: Boolean(doc.documentRefs && doc.documentRefs.length > 0),
    verificationStatus: doc.verificationStatus,
    isVerified: doc.verificationStatus === 'verified',
  };

  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    businessName: doc.businessName,
    contact: {
      phone: doc.contact?.phone || undefined,
      alternatePhone: doc.contact?.alternatePhone || undefined,
      email: doc.contact?.email || undefined,
      address: doc.contact?.address || undefined,
      city: doc.contact?.city || undefined,
      state: doc.contact?.state || undefined,
      pincode: doc.contact?.pincode || undefined,
    },
    verificationStatus: doc.verificationStatus,
    documentRefs: (doc.documentRefs || []).map((d) => ({
      assetId: d.assetId,
      documentType: d.documentType,
      originalFilename: d.originalFilename || undefined,
      uploadedAt: d.uploadedAt,
    })),
    onboardingState,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class OwnerProfileService {
  /**
   * Retrieve the authenticated Owner's profile and onboarding state.
   */
  public static async getProfile(userId: string): Promise<SanitizedOwnerProfile> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new OwnerProfileNotFoundError();
    }

    const profile = await OwnerProfileModel.findOne({ userId: new Types.ObjectId(userId) });
    if (!profile) {
      throw new OwnerProfileNotFoundError();
    }

    return sanitizeOwnerProfile(profile);
  }

  /**
   * Create or initialize the Owner profile for an authenticated user with active Hostel Owner role.
   */
  public static async initializeProfile(
    userId: string,
    dto: CreateOwnerProfileDto,
    userContext: UserAuthorizationContext
  ): Promise<SanitizedOwnerProfile> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new Error('Invalid user ID.');
    }

    const userObjectId = new Types.ObjectId(userId);

    // 1. Verify user has active hostel_owner role assignment
    const ownerRole = await RoleModel.findOne({ key: ROLE_KEYS.HOSTEL_OWNER });
    if (ownerRole) {
      const hasOwnerAssignment = await UserRoleAssignmentModel.exists({
        userId: userObjectId,
        roleId: ownerRole._id,
        isActive: true,
      });

      if (!hasOwnerAssignment && userContext.activeRole !== ROLE_KEYS.HOSTEL_OWNER) {
        throw new UnauthorizedOwnerRoleError();
      }
    }

    // 2. Check for duplicate profile
    const existing = await OwnerProfileModel.findOne({ userId: userObjectId });
    if (existing) {
      throw new OwnerProfileAlreadyExistsError();
    }

    // 3. Create initial profile with verificationStatus: 'pending' (SRS §9)
    const profile = await OwnerProfileModel.create({
      userId: userObjectId,
      businessName: dto.businessName.trim(),
      contact: dto.contact ? { ...dto.contact } : {},
      verificationStatus: 'pending',
      documentRefs: (dto.documentRefs || []).map((d) => ({
        assetId: d.assetId.trim(),
        documentType: d.documentType.trim(),
        originalFilename: d.originalFilename?.trim(),
        uploadedAt: new Date(),
      })),
    });

    return sanitizeOwnerProfile(profile);
  }

  /**
   * Update permitted fields of the authenticated Owner's profile.
   */
  public static async updateProfile(
    userId: string,
    dto: UpdateOwnerProfileDto
  ): Promise<SanitizedOwnerProfile> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new OwnerProfileNotFoundError();
    }

    const profile = await OwnerProfileModel.findOne({ userId: new Types.ObjectId(userId) });
    if (!profile) {
      throw new OwnerProfileNotFoundError();
    }

    // 1. Update businessName if provided
    if (dto.businessName !== undefined) {
      profile.businessName = dto.businessName.trim();
    }

    // 2. Update contact if provided
    if (dto.contact !== undefined) {
      profile.contact = {
        ...profile.contact,
        ...dto.contact,
      };
    }

    // 3. Update documentRefs if provided (appends new references)
    if (dto.documentRefs !== undefined) {
      const newRefs = dto.documentRefs.map((d) => ({
        assetId: d.assetId.trim(),
        documentType: d.documentType.trim(),
        originalFilename: d.originalFilename?.trim(),
        uploadedAt: new Date(),
      }));
      profile.documentRefs = [...(profile.documentRefs || []), ...newRefs];
    }

    await profile.save();
    return sanitizeOwnerProfile(profile);
  }

  /**
   * Retrieve current onboarding state summary.
   */
  public static async getOnboardingStatus(userId: string): Promise<OnboardingStateSummary> {
    if (!Types.ObjectId.isValid(userId)) {
      return {
        profileExists: false,
        profileComplete: false,
        hasDocuments: false,
        verificationStatus: 'uninitialized',
        isVerified: false,
      };
    }

    const profile = await OwnerProfileModel.findOne({ userId: new Types.ObjectId(userId) });
    if (!profile) {
      return {
        profileExists: false,
        profileComplete: false,
        hasDocuments: false,
        verificationStatus: 'uninitialized',
        isVerified: false,
      };
    }

    return {
      profileExists: true,
      profileComplete: Boolean(profile.businessName && profile.businessName.trim().length >= 2),
      hasDocuments: Boolean(profile.documentRefs && profile.documentRefs.length > 0),
      verificationStatus: profile.verificationStatus,
      isVerified: profile.verificationStatus === 'verified',
    };
  }
}
