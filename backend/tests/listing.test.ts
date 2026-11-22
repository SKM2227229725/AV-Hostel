import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { propertyRouter } from '../src/modules/properties/routes/property.routes';
import {
  ListingService,
  PropertyNotReadyError,
  InvalidListingStateError,
} from '../src/modules/properties/services/listing.service';
import {
  PropertyNotFoundError,
  InvalidPropertyWorkflowStateError,
} from '../src/modules/properties/services/property.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Property Listing Readiness & Publishing Foundation (Task 2.6)', () => {
  function createTestApp(authConfig?: {
    userId?: string;
    userContext?: UserAuthorizationContext;
  }) {
    const app = express();
    app.use(express.json());

    if (authConfig?.userId) {
      app.use((req, res, next) => {
        req.auth = {
          userId: authConfig.userId!,
          sessionId: 'test_session_listing',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1/properties', propertyRouter);
    app.use(errorHandler);
    return app;
  }

  const ownerUserId = '507f1f77bcf86cd799439011';
  const ownerClerkId = 'clerk_owner_listing_1';
  const otherOwnerUserId = '609b1f77bcf86cd799439022';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const foreignPropertyId = '709b1f77bcf86cd799439099';

  function createOwnerContext(overrides?: Partial<UserAuthorizationContext>): UserAuthorizationContext {
    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner@example.com',
      displayName: 'Hostel Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_listing',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_owner_listing',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: [],
        },
      ],
      explicitGrants: new Map(),
      ...overrides,
    };
  }

  function createSuperAdminContext(): UserAuthorizationContext {
    return {
      internalUserId: '909b1f77bcf86cd799439088',
      clerkUserId: 'clerk_superadmin_listing',
      email: 'admin@example.com',
      displayName: 'Super Admin',
      userStatus: 'active',
      activeRole: ROLE_KEYS.SUPER_ADMIN,
      activeRoleAssignment: {
        assignmentId: 'assign_super_admin',
        roleKey: ROLE_KEYS.SUPER_ADMIN,
        roleName: 'Super Admin',
        scopeType: 'platform_all',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: new Map(),
    };
  }

  function createStudentContext(): UserAuthorizationContext {
    return {
      internalUserId: '809b1f77bcf86cd799439077',
      clerkUserId: 'clerk_student_listing',
      email: 'student@example.com',
      displayName: 'Student User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT,
      activeRoleAssignment: {
        assignmentId: 'assign_student',
        roleKey: ROLE_KEYS.STUDENT,
        roleName: 'Student',
        scopeType: 'self',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: new Map(),
    };
  }

  // =========================================================================
  // 1. LISTING READINESS EVALUATION (SRS §4.4, §6.4, §7.4)
  // =========================================================================
  describe('1. Listing Readiness API: GET /:propertyId/readiness', () => {
    it('should return complete readiness evaluation for ready property', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async (propId, ctx) => {
        return {
          propertyId: propId,
          propertyName: 'Sunrise Hostel',
          status: 'draft',
          verificationStatus: 'verified',
          readinessStatus: 'ready',
          isEligibleForPublishing: true,
          checklist: {
            profile: { isComplete: true, missingFields: [] },
            media: { hasImages: true, imageCount: 3, hasCoverImage: true },
            inventory: {
              hasBuildings: true,
              buildingCount: 1,
              hasFloors: true,
              floorCount: 2,
              hasRooms: true,
              roomCount: 4,
              hasBeds: true,
              bedCount: 8,
              hasPricing: true,
            },
            verification: { isVerified: true, currentStatus: 'verified' },
          },
          missingRequirements: [],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.readinessStatus, 'ready');
        assert.strictEqual(body.data.isEligibleForPublishing, true);
        assert.strictEqual(body.data.checklist.profile.isComplete, true);
        assert.strictEqual(body.data.checklist.media.hasImages, true);
        assert.strictEqual(body.data.checklist.inventory.hasBeds, true);
        assert.strictEqual(body.data.checklist.verification.isVerified, true);
        assert.strictEqual(body.data.missingRequirements.length, 0);
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('should identify incomplete property and return not_ready with missing requirements', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async (propId, ctx) => {
        return {
          propertyId: propId,
          propertyName: 'Incomplete Hostel',
          status: 'draft',
          verificationStatus: 'unverified',
          readinessStatus: 'not_ready',
          isEligibleForPublishing: false,
          checklist: {
            profile: { isComplete: true, missingFields: [] },
            media: { hasImages: false, imageCount: 0, hasCoverImage: false },
            inventory: {
              hasBuildings: true,
              buildingCount: 1,
              hasFloors: true,
              floorCount: 1,
              hasRooms: false,
              roomCount: 0,
              hasBeds: false,
              bedCount: 0,
              hasPricing: false,
            },
            verification: { isVerified: false, currentStatus: 'unverified' },
          },
          missingRequirements: [
            'At least one property image is required for public listing.',
            'At least one room is required in the inventory hierarchy.',
            'At least one bed is required in the inventory hierarchy.',
            'Property verification is required before publishing.',
          ],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.readinessStatus, 'not_ready');
        assert.strictEqual(body.data.isEligibleForPublishing, false);
        assert.strictEqual(body.data.checklist.media.hasImages, false);
        assert.strictEqual(body.data.missingRequirements.length, 4);
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('should return awaiting_verification when property verification is submitted or under_review', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async (propId, ctx) => {
        return {
          propertyId: propId,
          propertyName: 'Submitted Hostel',
          status: 'draft',
          verificationStatus: 'under_review',
          readinessStatus: 'awaiting_verification',
          isEligibleForPublishing: false,
          checklist: {
            profile: { isComplete: true, missingFields: [] },
            media: { hasImages: true, imageCount: 2, hasCoverImage: true },
            inventory: {
              hasBuildings: true,
              buildingCount: 1,
              hasFloors: true,
              floorCount: 1,
              hasRooms: true,
              roomCount: 2,
              hasBeds: true,
              bedCount: 4,
              hasPricing: true,
            },
            verification: { isVerified: false, currentStatus: 'under_review' },
          },
          missingRequirements: ['Property verification is currently under review.'],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.readinessStatus, 'awaiting_verification');
        assert.strictEqual(body.data.isEligibleForPublishing, false);
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('should return changes_requested when reviewer requested updates', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async (propId, ctx) => {
        return {
          propertyId: propId,
          propertyName: 'Hostel Needs Changes',
          status: 'draft',
          verificationStatus: 'changes_requested',
          readinessStatus: 'changes_requested',
          isEligibleForPublishing: false,
          checklist: {
            profile: { isComplete: true, missingFields: [] },
            media: { hasImages: true, imageCount: 2, hasCoverImage: true },
            inventory: {
              hasBuildings: true,
              buildingCount: 1,
              hasFloors: true,
              floorCount: 1,
              hasRooms: true,
              roomCount: 1,
              hasBeds: true,
              bedCount: 2,
              hasPricing: true,
            },
            verification: { isVerified: false, currentStatus: 'changes_requested' },
          },
          missingRequirements: ['Changes have been requested by the reviewer before verification can be approved.'],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.readinessStatus, 'changes_requested');
        assert.strictEqual(body.data.isEligibleForPublishing, false);
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('should return already_published when property is already active', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async (propId, ctx) => {
        return {
          propertyId: propId,
          propertyName: 'Active Hostel',
          status: 'active',
          verificationStatus: 'verified',
          readinessStatus: 'already_published',
          isEligibleForPublishing: false,
          checklist: {
            profile: { isComplete: true, missingFields: [] },
            media: { hasImages: true, imageCount: 3, hasCoverImage: true },
            inventory: {
              hasBuildings: true,
              buildingCount: 1,
              hasFloors: true,
              floorCount: 1,
              hasRooms: true,
              roomCount: 2,
              hasBeds: true,
              bedCount: 4,
              hasPricing: true,
            },
            verification: { isVerified: true, currentStatus: 'verified' },
          },
          missingRequirements: [],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.readinessStatus, 'already_published');
        assert.strictEqual(body.data.isEligibleForPublishing, false);
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('ID Probing Mitigation: returns HTTP 404 when querying unowned property readiness (SRS §5.3)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalEvaluate = ListingService.evaluateReadiness;
      ListingService.evaluateReadiness = async () => {
        throw new PropertyNotFoundError('Property not found.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${foreignPropertyId}/readiness`);
        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, false);
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_FOUND');
      } finally {
        ListingService.evaluateReadiness = originalEvaluate;
        server.close();
      }
    });

    it('should reject invalid ObjectId format with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/invalid-id-123/readiness`);
        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('should reject unauthenticated caller with HTTP 401', async () => {
      const app = createTestApp(); // No auth

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('should reject unauthorized role (e.g. Student) with HTTP 403', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentCtx.clerkUserId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('should reject suspended user account with HTTP 403 USER_INACTIVE', async () => {
      const ownerCtx = createOwnerContext({ userStatus: 'suspended' });
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/readiness`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });
  });

  // =========================================================================
  // 2. LISTING PREVIEW (SRS §4.4, §6.4, §7.4)
  // =========================================================================
  describe('2. Listing Preview API: GET /:propertyId/preview', () => {
    it('should return sanitized preview with inventory summary and exclude private documents', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPreview = ListingService.getListingPreview;
      ListingService.getListingPreview = async (propId, ctx) => {
        return {
          property: {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Executive Stay',
            slug: 'grand-executive-stay-bengaluru',
            address: '100 Feet Road, Indiranagar',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            description: 'Luxury co-living hostel with high-speed wifi and food.',
            rules: ['No loud music after 10 PM'],
            amenities: ['Wifi', 'AC', 'Power Backup'],
            media: [
              {
                id: 'media_img_1',
                assetId: `properties/${propId}/images/facade.jpg`,
                category: 'image',
                caption: 'Building Facade',
                isCover: true,
                uploadedAt: new Date(),
              },
            ],
            status: 'draft',
            verificationStatus: 'verified',
          },
          inventorySummary: {
            totalBuildings: 1,
            totalFloors: 2,
            totalRooms: 2,
            totalBeds: 4,
            pricingSummary: {
              minRentAmountMinor: 800000,
              maxRentAmountMinor: 1200000,
              currency: 'INR',
            },
            roomConfigurations: [
              {
                roomId: 'room_1',
                buildingId: 'bld_1',
                floorId: 'flr_1',
                roomNumber: '101',
                sharingType: 'double',
                capacity: 2,
                amenities: ['AC', 'Attached Bath'],
                bedCount: 2,
                availableBedCount: 2,
                minRentAmountMinor: 1000000,
                maxRentAmountMinor: 1000000,
              },
              {
                roomId: 'room_2',
                buildingId: 'bld_1',
                floorId: 'flr_1',
                roomNumber: '102',
                sharingType: 'triple',
                capacity: 3,
                amenities: ['Geyser'],
                bedCount: 2,
                availableBedCount: 2,
                minRentAmountMinor: 800000,
                maxRentAmountMinor: 1200000,
              },
            ],
          },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/preview`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.property.name, 'Grand Executive Stay');
        assert.strictEqual(body.data.property.media.length, 1);
        assert.strictEqual(body.data.property.media[0].category, 'image');

        // Verify inventory summary
        assert.strictEqual(body.data.inventorySummary.totalBuildings, 1);
        assert.strictEqual(body.data.inventorySummary.totalBeds, 4);
        assert.strictEqual(body.data.inventorySummary.pricingSummary.minRentAmountMinor, 800000);
        assert.strictEqual(body.data.inventorySummary.pricingSummary.maxRentAmountMinor, 1200000);
        assert.strictEqual(body.data.inventorySummary.roomConfigurations.length, 2);

        // Security check: media does NOT expose private documents
        const hasDocument = body.data.property.media.some((m: any) => m.category === 'document');
        assert.strictEqual(hasDocument, false);
      } finally {
        ListingService.getListingPreview = originalPreview;
        server.close();
      }
    });

    it('ID Probing Mitigation: returns 404 for unowned property preview (SRS §5.3)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPreview = ListingService.getListingPreview;
      ListingService.getListingPreview = async () => {
        throw new PropertyNotFoundError('Property not found.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${foreignPropertyId}/preview`);
        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_FOUND');
      } finally {
        ListingService.getListingPreview = originalPreview;
        server.close();
      }
    });

    it('should reject non-owner role (e.g. Student) with HTTP 403', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentCtx.clerkUserId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/preview`);
        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });
  });

  // =========================================================================
  // 3. PUBLISHING API (SRS §4.4, §4.7, §7.4)
  // =========================================================================
  describe('3. Publishing API: POST /:propertyId/publish', () => {
    it('should publish a verified, eligible property and transition status to active', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async (propId, ctx) => {
        return {
          id: propId,
          ownerId: ownerUserId,
          name: 'Verified Hostel',
          slug: 'verified-hostel-bengaluru',
          address: 'Main Road',
          locality: 'Koramangala',
          city: 'Bengaluru',
          propertyType: 'hostel',
          genderCategory: 'coed',
          rules: [],
          amenities: ['Wifi'],
          media: [
            {
              id: 'med_1',
              assetId: `properties/${propId}/images/cover.jpg`,
              category: 'image',
              isCover: true,
              uploadedAt: new Date(),
            },
          ],
          status: 'active',
          verificationStatus: 'verified',
          publishedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Property published successfully.');
        assert.strictEqual(body.data.property.status, 'active');
        assert.strictEqual(body.data.property.verificationStatus, 'verified');
        assert.ok(body.data.property.publishedAt);
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject publishing an unverified property with HTTP 400 INVALID_WORKFLOW_STATE', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new InvalidPropertyWorkflowStateError(
          "Property cannot be published because verification status is 'unverified'. Only verified properties can be published."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject publishing a property under_review with HTTP 400 INVALID_WORKFLOW_STATE', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new InvalidPropertyWorkflowStateError(
          "Property cannot be published because verification status is 'under_review'. Only verified properties can be published."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject publishing a rejected property with HTTP 400 INVALID_WORKFLOW_STATE', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new InvalidPropertyWorkflowStateError(
          "Property cannot be published because verification status is 'rejected'. Only verified properties can be published."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject publishing an incomplete property with HTTP 400 PROPERTY_NOT_READY', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new PropertyNotReadyError(
          'Cannot publish property: At least one property image is required for public listing.; At least one bed is required in the inventory hierarchy.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_READY');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should handle already published property idempotently', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async (propId) => {
        return {
          id: propId,
          ownerId: ownerUserId,
          name: 'Already Active Hostel',
          slug: 'already-active-hostel',
          address: 'Address',
          locality: 'Locality',
          city: 'City',
          propertyType: 'hostel',
          genderCategory: 'coed',
          rules: [],
          amenities: [],
          media: [],
          status: 'active',
          verificationStatus: 'verified',
          publishedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.property.status, 'active');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject publishing suspended property with HTTP 400 INVALID_LISTING_STATE', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new InvalidListingStateError(
          'Property is suspended or archived and cannot be published.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_LISTING_STATE');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('ID Probing Mitigation: returns 404 when publishing foreign unowned property (SRS §5.3)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async () => {
        throw new PropertyNotFoundError('Property not found.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${foreignPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_FOUND');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should allow Super Admin with platform_all scope to publish property', async () => {
      const superAdminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: superAdminCtx.clerkUserId, userContext: superAdminCtx });

      const originalPublish = ListingService.publishListing;
      ListingService.publishListing = async (propId) => {
        return {
          id: propId,
          ownerId: ownerUserId,
          name: 'Super Admin Published',
          slug: 'super-admin-published',
          address: 'Address',
          locality: 'Locality',
          city: 'City',
          propertyType: 'hostel',
          genderCategory: 'coed',
          rules: [],
          amenities: [],
          media: [],
          status: 'active',
          verificationStatus: 'verified',
          publishedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.property.status, 'active');
      } finally {
        ListingService.publishListing = originalPublish;
        server.close();
      }
    });

    it('should reject unauthorized role from publishing with HTTP 403', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentCtx.clerkUserId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('should reject suspended user account from publishing with HTTP 403 USER_INACTIVE', async () => {
      const ownerCtx = createOwnerContext({ userStatus: 'suspended' });
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/publish`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });
  });
});
