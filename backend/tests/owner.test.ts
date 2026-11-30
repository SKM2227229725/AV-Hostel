
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { ownerRouter } from '../src/modules/owners/routes/owner.routes';
import {
  OwnerProfileService,
  OwnerProfileNotFoundError,
  OwnerProfileAlreadyExistsError,
  UnauthorizedOwnerRoleError,
} from '../src/modules/owners/services/owner-profile.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Hostel Owner Profile & Onboarding Foundation (Task 2.1)', () => {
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
          sessionId: 'test_session_owner',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1/owner', ownerRouter);
    app.use(errorHandler);
    return app;
  }

  const ownerUserId = '507f1f77bcf86cd799439011';
  const ownerClerkId = 'clerk_owner_123';

  function createOwnerContext(
    overrides?: Partial<UserAuthorizationContext>
  ): UserAuthorizationContext {
    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner@example.com',
      displayName: 'Hostel Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_001',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_owner_001',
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

  describe('1. Authentication & Role Enforcement (SRS §2.1, §4.4, §5.1)', () => {
    it('should reject unauthenticated requests with HTTP 401 across all owner endpoints', async () => {
      const app = createTestApp();
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const endpoints = [
          { method: 'GET', path: '/api/v1/owner/profile' },
          { method: 'POST', path: '/api/v1/owner/profile' },
          { method: 'PATCH', path: '/api/v1/owner/profile' },
          { method: 'GET', path: '/api/v1/owner/onboarding/status' },
        ];

        for (const ep of endpoints) {
          const res = await fetch(`http://127.0.0.1:${port}${ep.path}`, {
            method: ep.method,
            headers: { 'Content-Type': 'application/json' },
            body:
              ep.method !== 'GET'
                ? JSON.stringify({ businessName: 'Test' })
                : undefined,
          });

          assert.strictEqual(
            res.status,
            401,
            `Endpoint ${ep.method} ${ep.path} must require authentication`
          );

          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'UNAUTHORIZED');
        }
      } finally {
        server.close();
      }
    });

    // Students can access their own Owner application.
    // They must not receive an Owner role until KYC approval.
    it('should allow authenticated Student / Tenant to access their own Owner application endpoint', async () => {
      const studentContext: UserAuthorizationContext = {
        internalUserId: 'student_123',
        clerkUserId: 'clerk_student_123',
        email: 'student@example.com',
        displayName: 'Student Tenant',
        userStatus: 'active',
        activeRole: ROLE_KEYS.STUDENT_TENANT,
        activeRoleAssignment: {
          assignmentId: 'assign_st_123',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
        availableRoleAssignments: [],
        explicitGrants: new Map(),
      };

      const app = createTestApp({
        userId: 'clerk_student_123',
        userContext: studentContext,
      });

      const originalGetProfile = OwnerProfileService.getProfile;

      OwnerProfileService.getProfile = async (userId) => {
        assert.strictEqual(userId, 'student_123');
        throw new OwnerProfileNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`
        );

        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'OWNER_PROFILE_NOT_FOUND'
        );
      } finally {
        server.close();
        OwnerProfileService.getProfile = originalGetProfile;
      }
    });

    it('should reject suspended Owner accounts with HTTP 403 USER_INACTIVE', async () => {
      const suspendedOwner = createOwnerContext({
        userStatus: 'suspended',
      });

      const app = createTestApp({
        userId: ownerClerkId,
        userContext: suspendedOwner,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`
        );

        assert.strictEqual(res.status, 403);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });
  });

  describe('2. Owner Profile Retrieval: GET /api/v1/owner/profile (SRS §4.4, §7.4, §9)', () => {
    it('should retrieve authenticated Owner profile and onboarding state successfully', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalGetProfile = OwnerProfileService.getProfile;

      OwnerProfileService.getProfile = async (userId) => {
        assert.strictEqual(userId, ownerUserId);

        return {
          id: 'profile_db_123',
          userId: ownerUserId,
          businessName: 'Comfort Living Stays',
          contact: {
            phone: '+919876543210',
            email: 'stays@comfort.local',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560001',
          },
          verificationStatus: 'pending',
          documentRefs: [
            {
              assetId: 'cloudinary_doc_1',
              documentType: 'business_registration',
              originalFilename: 'registration.pdf',
              uploadedAt: new Date('2026-01-10'),
            },
          ],
          onboardingState: {
            profileExists: true,
            profileComplete: true,
            hasDocuments: true,
            verificationStatus: 'pending',
            isVerified: false,
          },
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-10'),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`
        );

        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;

        assert.strictEqual(body.success, true);
        assert.strictEqual(
          body.data.businessName,
          'Comfort Living Stays'
        );
        assert.strictEqual(body.data.userId, ownerUserId);
        assert.strictEqual(body.data.verificationStatus, 'pending');
        assert.strictEqual(body.data.documentRefs.length, 1);
        assert.strictEqual(
          body.data.onboardingState.hasDocuments,
          true
        );
      } finally {
        server.close();
        OwnerProfileService.getProfile = originalGetProfile;
      }
    });

    it('should return HTTP 404 OWNER_PROFILE_NOT_FOUND when profile is not yet initialized', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalGetProfile = OwnerProfileService.getProfile;

      OwnerProfileService.getProfile = async () => {
        throw new OwnerProfileNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`
        );

        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'OWNER_PROFILE_NOT_FOUND'
        );
      } finally {
        server.close();
        OwnerProfileService.getProfile = originalGetProfile;
      }
    });
  });

  describe('3. Owner Profile Initialization: POST /api/v1/owner/profile (SRS §4.4, §7.4, §9)', () => {
    it('should initialize Owner profile with verificationStatus "pending" and valid documentRefs', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalInitProfile = OwnerProfileService.initializeProfile;

      OwnerProfileService.initializeProfile = async (userId, dto, ctx) => {
        assert.strictEqual(userId, ownerUserId);
        assert.strictEqual(
          dto.businessName,
          'Sunrise Hostels Pvt Ltd'
        );

        return {
          id: 'new_profile_id',
          userId: ownerUserId,
          businessName: dto.businessName,
          contact: {
            phone: dto.contact?.phone || undefined,
            city: dto.contact?.city || undefined,
          },
          verificationStatus: 'pending',
          documentRefs: (dto.documentRefs || []).map((d) => ({
            assetId: d.assetId,
            documentType: d.documentType,
            uploadedAt: new Date(),
          })),
          onboardingState: {
            profileExists: true,
            profileComplete: true,
            hasDocuments: Boolean(
              dto.documentRefs && dto.documentRefs.length > 0
            ),
            verificationStatus: 'pending',
            isVerified: false,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const payload = {
          businessName: 'Sunrise Hostels Pvt Ltd',
          contact: {
            phone: '+919123456789',
            city: 'Hyderabad',
            state: 'Telangana',
            pincode: '500081',
          },
          documentRefs: [
            {
              assetId: 'doc_asset_abc',
              documentType: 'trade_license',
            },
          ],
        };

        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        );

        assert.strictEqual(res.status, 201);

        const body = (await res.json()) as any;

        assert.strictEqual(body.success, true);
        assert.strictEqual(
          body.data.profile.businessName,
          'Sunrise Hostels Pvt Ltd'
        );
        assert.strictEqual(
          body.data.profile.verificationStatus,
          'pending'
        );
        assert.strictEqual(
          body.data.profile.documentRefs[0].assetId,
          'doc_asset_abc'
        );
      } finally {
        server.close();
        OwnerProfileService.initializeProfile = originalInitProfile;
      }
    });

    it('Duplicate Profile Prevention: should reject initialization when profile already exists with HTTP 409', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalInitProfile = OwnerProfileService.initializeProfile;

      OwnerProfileService.initializeProfile = async () => {
        throw new OwnerProfileAlreadyExistsError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ businessName: 'Another Stays' }),
          }
        );

        assert.strictEqual(res.status, 409);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'OWNER_PROFILE_EXISTS'
        );
      } finally {
        server.close();
        OwnerProfileService.initializeProfile = originalInitProfile;
      }
    });

    it('Mass Assignment Safeguard: should reject client-supplied userId or verificationStatus with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              businessName: 'Hacker Stays',
              userId: '609b1f77bcf86cd799439999',
              verificationStatus: 'verified',
            }),
          }
        );

        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'VALIDATION_ERROR'
        );
      } finally {
        server.close();
      }
    });

    it('Validation: should reject businessName shorter than 2 characters with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ businessName: 'A' }),
          }
        );

        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'VALIDATION_ERROR'
        );
      } finally {
        server.close();
      }
    });
  });

  describe('4. Owner Profile Update: PATCH /api/v1/owner/profile (SRS §4.4, §7.4, §9)', () => {
    it('should update permitted fields (businessName, contact, documentRefs) successfully', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalUpdateProfile = OwnerProfileService.updateProfile;

      OwnerProfileService.updateProfile = async (userId, dto) => {
        assert.strictEqual(userId, ownerUserId);

        return {
          id: 'profile_db_123',
          userId: ownerUserId,
          businessName: dto.businessName || 'Original Stays',
          contact: {
            city: dto.contact?.city || 'Original City',
          },
          verificationStatus: 'pending',
          documentRefs: [],
          onboardingState: {
            profileExists: true,
            profileComplete: true,
            hasDocuments: false,
            verificationStatus: 'pending',
            isVerified: false,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              businessName: 'Updated Stays Name',
              contact: { city: 'Mysuru' },
            }),
          }
        );

        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(
          body.data.profile.businessName,
          'Updated Stays Name'
        );
      } finally {
        server.close();
        OwnerProfileService.updateProfile = originalUpdateProfile;
      }
    });

    it('should reject empty update request (no fields provided) with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          }
        );

        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'VALIDATION_ERROR'
        );
      } finally {
        server.close();
      }
    });

    it('Mass Assignment Safeguard: should reject attempt to update verificationStatus via PATCH with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/profile`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              verificationStatus: 'verified',
            }),
          }
        );

        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(
          body.error?.code,
          'VALIDATION_ERROR'
        );
      } finally {
        server.close();
      }
    });
  });

  describe('5. Onboarding Status Endpoint: GET /api/v1/owner/onboarding/status (SRS §4.4, §7.4)', () => {
    it('should return accurate onboarding progress and document presence indicator', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalStatus = OwnerProfileService.getOnboardingStatus;

      OwnerProfileService.getOnboardingStatus = async (userId) => {
        assert.strictEqual(userId, ownerUserId);

        return {
          profileExists: true,
          profileComplete: true,
          hasDocuments: true,
          verificationStatus: 'pending',
          isVerified: false,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/onboarding/status`
        );

        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;

        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.profileExists, true);
        assert.strictEqual(body.data.profileComplete, true);
        assert.strictEqual(body.data.hasDocuments, true);
        assert.strictEqual(
          body.data.verificationStatus,
          'pending'
        );
        assert.strictEqual(body.data.isVerified, false);
      } finally {
        server.close();
        OwnerProfileService.getOnboardingStatus = originalStatus;
      }
    });

    it('should return uninitialized status when Owner profile does not yet exist', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({
        userId: ownerClerkId,
        userContext: ownerCtx,
      });

      const originalStatus = OwnerProfileService.getOnboardingStatus;

      OwnerProfileService.getOnboardingStatus = async () => {
        return {
          profileExists: false,
          profileComplete: false,
          hasDocuments: false,
          verificationStatus: 'uninitialized',
          isVerified: false,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/owner/onboarding/status`
        );

        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;

        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.profileExists, false);
        assert.strictEqual(
          body.data.verificationStatus,
          'uninitialized'
        );
      } finally {
        server.close();
        OwnerProfileService.getOnboardingStatus = originalStatus;
      }
    });
  });
});
