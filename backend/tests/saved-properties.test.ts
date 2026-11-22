import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  SavedPropertyService,
  PropertyNotFoundError,
  IneligiblePropertyError,
  SavedPropertyNotFoundError,
} from '../src/modules/marketplace/services/saved-property.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Saved Properties (Favorites) API Implementation (Task 3.2)', () => {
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
          sessionId: 'test_session_saved_prop',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1', apiRouter);
    app.use(errorHandler);
    return app;
  }

  const studentUserId = '507f1f77bcf86cd799439011';
  const studentClerkId = 'clerk_student_saved_1';
  const otherStudentUserId = '609b1f77bcf86cd799439022';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const foreignPropertyId = '709b1f77bcf86cd799439099';

  function createStudentContext(
    overrides?: Partial<UserAuthorizationContext>
  ): UserAuthorizationContext {
    return {
      internalUserId: studentUserId,
      clerkUserId: studentClerkId,
      email: 'student@example.com',
      displayName: 'Student User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT_TENANT,
      activeRoleAssignment: {
        assignmentId: 'assign_student_saved',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_saved',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
      ],
      explicitGrants: new Map(),
      ...overrides,
    };
  }

  function createOwnerContext(): UserAuthorizationContext {
    return {
      internalUserId: '809b1f77bcf86cd799439077',
      clerkUserId: 'clerk_owner_saved',
      email: 'owner@example.com',
      displayName: 'Hostel Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_saved',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: new Map(),
    };
  }

  const sampleMarketplaceCard = {
    id: validPropertyId,
    name: 'Green View Luxury PG',
    slug: 'green-view-luxury-pg-bengaluru',
    city: 'Bengaluru',
    locality: 'Koramangala',
    address: '123 4th Cross, Koramangala',
    propertyType: 'pg' as const,
    genderCategory: 'coed' as const,
    description: 'Premier student PG with attached washrooms and high-speed wifi.',
    amenities: ['Wifi', 'AC', 'Power Backup', 'Food'],
    images: [
      {
        id: 'img_1',
        assetId: 'properties/709b1f77bcf86cd799439033/images/facade.jpg',
        caption: 'Building Facade',
        isCover: true,
      },
    ],
    pricing: {
      minRentAmountMinor: 900000,
      maxRentAmountMinor: 1500000,
      currency: 'INR',
    },
    availability: {
      totalBeds: 12,
      availableBeds: 5,
      hasAvailability: true,
    },
    status: 'active' as const,
    publishedAt: new Date('2026-11-20T10:00:00.000Z'),
  };

  // =========================================================================
  // 1. SAVING PROPERTIES (SRS Table 22)
  // =========================================================================
  describe('1. Save Property API: POST /api/v1/saved-properties/:propertyId', () => {
    it('should allow eligible Student to save an active, verified property (HTTP 201)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalSave = SavedPropertyService.saveProperty;
      SavedPropertyService.saveProperty = async (uId, pId) => {
        assert.strictEqual(uId, studentUserId);
        assert.strictEqual(pId, validPropertyId);
        return {
          id: 'saved_rec_1',
          propertyId: pId,
          savedAt: new Date(),
          isNew: true,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Property saved successfully.');
        assert.strictEqual(body.data.savedProperty.propertyId, validPropertyId);
        assert.strictEqual(body.data.savedProperty.isNew, true);
      } finally {
        SavedPropertyService.saveProperty = originalSave;
        server.close();
      }
    });

    it('Duplicate Prevention: handles already saved property idempotently (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalSave = SavedPropertyService.saveProperty;
      SavedPropertyService.saveProperty = async (uId, pId) => {
        return {
          id: 'saved_rec_existing',
          propertyId: pId,
          savedAt: new Date(),
          isNew: false,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Property already saved.');
        assert.strictEqual(body.data.savedProperty.isNew, false);
      } finally {
        SavedPropertyService.saveProperty = originalSave;
        server.close();
      }
    });

    it('Ineligible Property: rejects saving unpublished/draft property with HTTP 400 INELIGIBLE_PROPERTY', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalSave = SavedPropertyService.saveProperty;
      SavedPropertyService.saveProperty = async () => {
        throw new IneligiblePropertyError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INELIGIBLE_PROPERTY');
      } finally {
        SavedPropertyService.saveProperty = originalSave;
        server.close();
      }
    });

    it('Nonexistent Property: returns HTTP 404 PROPERTY_NOT_FOUND', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalSave = SavedPropertyService.saveProperty;
      SavedPropertyService.saveProperty = async () => {
        throw new PropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${foreignPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_FOUND');
      } finally {
        SavedPropertyService.saveProperty = originalSave;
        server.close();
      }
    });

    it('Role Guard: rejects non-Student roles (e.g. Hostel Owner) with HTTP 403', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerCtx.clerkUserId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('Authentication Guard: rejects unauthenticated request with HTTP 401', async () => {
      const app = createTestApp(); // No auth

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('Suspended User Guard: rejects suspended user account with HTTP 403 USER_INACTIVE', async () => {
      const studentCtx = createStudentContext({ userStatus: 'suspended' });
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });

    it('Invalid ObjectId: rejects malformed propertyId parameter with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/invalid-id-xyz`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Marketplace Path Parity: works under /api/v1/marketplace/saved-properties as well', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalSave = SavedPropertyService.saveProperty;
      SavedPropertyService.saveProperty = async () => ({
        id: 'saved_rec_parity',
        propertyId: validPropertyId,
        savedAt: new Date(),
        isNew: true,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/saved-properties/${validPropertyId}`,
          { method: 'POST' }
        );

        assert.strictEqual(res.status, 201);
      } finally {
        SavedPropertyService.saveProperty = originalSave;
        server.close();
      }
    });
  });

  // =========================================================================
  // 2. RETRIEVING SAVED PROPERTIES (SRS Table 16)
  // =========================================================================
  describe('2. Retrieve Saved Properties API: GET /api/v1/saved-properties', () => {
    it('should return paginated saved properties for authenticated student', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = SavedPropertyService.getSavedProperties;
      SavedPropertyService.getSavedProperties = async (uId, q) => {
        assert.strictEqual(uId, studentUserId);
        return {
          savedProperties: [
            {
              id: 'saved_1',
              propertyId: validPropertyId,
              savedAt: new Date('2026-11-21T10:00:00Z'),
              isAvailable: true,
              property: sampleMarketplaceCard,
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties?page=1&limit=20`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].propertyId, validPropertyId);
        assert.strictEqual(body.data[0].isAvailable, true);
        assert.strictEqual(body.data[0].property.name, 'Green View Luxury PG');
        assert.strictEqual(body.meta.pagination.total, 1);
      } finally {
        SavedPropertyService.getSavedProperties = originalGet;
        server.close();
      }
    });

    it('Empty List: returns empty array when user has no saved properties', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = SavedPropertyService.getSavedProperties;
      SavedPropertyService.getSavedProperties = async () => ({
        savedProperties: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.length, 0);
        assert.strictEqual(body.meta.pagination.total, 0);
      } finally {
        SavedPropertyService.getSavedProperties = originalGet;
        server.close();
      }
    });

    it('Unavailable Property Handling: safely marks unavailable property without leaking private details', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = SavedPropertyService.getSavedProperties;
      SavedPropertyService.getSavedProperties = async () => ({
        savedProperties: [
          {
            id: 'saved_2',
            propertyId: '709b1f77bcf86cd799439099',
            savedAt: new Date('2026-11-20T10:00:00Z'),
            isAvailable: false,
            unavailableReason: 'This property is currently unavailable on the marketplace.',
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        const item = body.data[0];
        assert.strictEqual(item.isAvailable, false);
        assert.strictEqual(item.property, undefined); // No private property data leaked
        assert.ok(item.unavailableReason);
      } finally {
        SavedPropertyService.getSavedProperties = originalGet;
        server.close();
      }
    });

    it('Privacy & Data Sanitization: saved property cards never include private KYC documents or owner IDs', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = SavedPropertyService.getSavedProperties;
      SavedPropertyService.getSavedProperties = async () => ({
        savedProperties: [
          {
            id: 'saved_1',
            propertyId: validPropertyId,
            savedAt: new Date(),
            isAvailable: true,
            property: sampleMarketplaceCard,
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        const prop = body.data[0].property;

        assert.strictEqual(prop.ownerId, undefined);
        assert.strictEqual(prop.clerkUserId, undefined);
        assert.strictEqual(prop.kycRecord, undefined);
        assert.strictEqual(prop.verificationDecision, undefined);

        const hasDocument = prop.images.some((img: any) => img.category === 'document');
        assert.strictEqual(hasDocument, false);
      } finally {
        SavedPropertyService.getSavedProperties = originalGet;
        server.close();
      }
    });

    it('Check Saved Status: GET /api/v1/saved-properties/:propertyId returns isSaved boolean', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCheck = SavedPropertyService.checkIsSaved;
      SavedPropertyService.checkIsSaved = async (uId, pId) => ({
        propertyId: pId,
        isSaved: true,
        savedAt: new Date('2026-11-21T10:00:00Z'),
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.isSaved, true);
        assert.strictEqual(body.data.propertyId, validPropertyId);
      } finally {
        SavedPropertyService.checkIsSaved = originalCheck;
        server.close();
      }
    });
  });

  // =========================================================================
  // 3. REMOVING SAVED PROPERTIES (SRS Table 22)
  // =========================================================================
  describe('3. Remove Saved Property API: DELETE /api/v1/saved-properties/:propertyId', () => {
    it('should remove saved property for the authenticated student (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalRemove = SavedPropertyService.removeSavedProperty;
      SavedPropertyService.removeSavedProperty = async (uId, pId) => {
        assert.strictEqual(uId, studentUserId);
        assert.strictEqual(pId, validPropertyId);
        return { message: 'Property removed from saved properties successfully.' };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'DELETE',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Property removed from saved properties successfully.');
      } finally {
        SavedPropertyService.removeSavedProperty = originalRemove;
        server.close();
      }
    });

    it('Nonexistent Saved Record: returns HTTP 404 SAVED_PROPERTY_NOT_FOUND', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalRemove = SavedPropertyService.removeSavedProperty;
      SavedPropertyService.removeSavedProperty = async () => {
        throw new SavedPropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${foreignPropertyId}`, {
          method: 'DELETE',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'SAVED_PROPERTY_NOT_FOUND');
      } finally {
        SavedPropertyService.removeSavedProperty = originalRemove;
        server.close();
      }
    });

    it('User Isolation: user cannot remove another user saved property', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalRemove = SavedPropertyService.removeSavedProperty;
      SavedPropertyService.removeSavedProperty = async (uId) => {
        // Only queries authenticated user's ID
        assert.strictEqual(uId, studentUserId);
        throw new SavedPropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/${validPropertyId}`, {
          method: 'DELETE',
        });

        assert.strictEqual(res.status, 404);
      } finally {
        SavedPropertyService.removeSavedProperty = originalRemove;
        server.close();
      }
    });

    it('Invalid ObjectId: rejects invalid propertyId with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/saved-properties/invalid-hex-123`, {
          method: 'DELETE',
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });
  });
});
