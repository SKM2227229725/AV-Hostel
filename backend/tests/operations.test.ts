import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { operationsRouter } from '../src/modules/operations/routes/operations.routes';
import {
  VerificationOperationsService,
  PropertyNotFoundError,
  UnauthorizedReviewerError,
  InvalidPropertyWorkflowStateError,
} from '../src/modules/operations/services/operations.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Property Verification Review & Decision APIs (Task 2.4)', () => {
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
          sessionId: 'test_session_ops',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1/operations', operationsRouter);
    app.use(errorHandler);
    return app;
  }

  const superAdminUserId = '507f1f77bcf86cd799439001';
  const pmUserId = '507f1f77bcf86cd799439002';
  const ownerUserId = '507f1f77bcf86cd799439011';
  const validPropertyId = '709b1f77bcf86cd799439033';

  function createSuperAdminContext(): UserAuthorizationContext {
    return {
      internalUserId: superAdminUserId,
      clerkUserId: 'clerk_super_admin',
      email: 'admin@avhostel.com',
      displayName: 'Super Admin',
      userStatus: 'active',
      activeRole: ROLE_KEYS.SUPER_ADMIN,
      activeRoleAssignment: {
        assignmentId: 'assign_admin_1',
        roleKey: ROLE_KEYS.SUPER_ADMIN,
        roleName: 'Super Admin',
        scopeType: 'platform_all',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: new Map(),
    };
  }

  function createPMContext(
    assignedCities: string[],
    grantedPermissions: string[] = []
  ): UserAuthorizationContext {
    const grantsMap = new Map();
    for (const p of grantedPermissions) {
      grantsMap.set(p, {
        permissionKey: p,
        effect: 'allow',
      });
    }

    return {
      internalUserId: pmUserId,
      clerkUserId: 'clerk_pm',
      email: 'pm@avhostel.com',
      displayName: 'Platform Manager',
      userStatus: 'active',
      activeRole: ROLE_KEYS.PLATFORM_MANAGER,
      activeRoleAssignment: {
        assignmentId: 'assign_pm_1',
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        roleName: 'Platform Manager',
        scopeType: 'assigned_city',
        scopeIds: assignedCities,
      },
      availableRoleAssignments: [],
      explicitGrants: grantsMap,
    };
  }

  describe('Verification Queue (GET /api/v1/operations/verifications)', () => {
    it('should allow Super Admin to retrieve queue under platform_all', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const originalGet = VerificationOperationsService.getVerificationQueue;
      VerificationOperationsService.getVerificationQueue = async () => {
        return {
          queue: [
            {
              id: validPropertyId,
              name: 'Bengaluru Hostel',
              slug: 'bengaluru-hostel',
              city: 'Bengaluru',
              locality: 'Koramangala',
              propertyType: 'hostel',
              genderCategory: 'coed',
              verificationStatus: 'submitted',
              submittedAt: new Date(),
              owner: {
                id: '607f1f77bcf86cd799439022',
                userId: ownerUserId,
                businessName: 'Hostel Corp',
              },
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].verificationStatus, 'submitted');
      } finally {
        server.close();
        VerificationOperationsService.getVerificationQueue = originalGet;
      }
    });

    it('should allow Platform Manager with explicit grant to retrieve queue within assigned city', async () => {
      const pmCtx = createPMContext(['Bengaluru'], [SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_VIEW]);
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const originalGet = VerificationOperationsService.getVerificationQueue;
      let capturedCtx: any = null;
      VerificationOperationsService.getVerificationQueue = async (ctx) => {
        capturedCtx = ctx;
        return {
          queue: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications`);
        assert.strictEqual(res.status, 200);
        assert.strictEqual(capturedCtx.activeRole, ROLE_KEYS.PLATFORM_MANAGER);
      } finally {
        server.close();
        VerificationOperationsService.getVerificationQueue = originalGet;
      }
    });

    it('should reject Platform Manager without explicit grant with HTTP 403', async () => {
      // Missing property.verification.view grant
      const pmCtx = createPMContext(['Bengaluru'], []);
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'FORBIDDEN');
      } finally {
        server.close();
      }
    });

    it('should reject non-reviewer roles (e.g. Hostel Owner) with HTTP 403', async () => {
      const ownerCtx: UserAuthorizationContext = {
        internalUserId: ownerUserId,
        clerkUserId: 'clerk_owner',
        email: 'owner@example.com',
        displayName: 'Hostel Owner',
        userStatus: 'active',
        activeRole: ROLE_KEYS.HOSTEL_OWNER,
        activeRoleAssignment: {
          assignmentId: 'assign_owner_1',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: [],
        },
        availableRoleAssignments: [],
        explicitGrants: new Map(),
      };

      const app = createTestApp({ userId: 'clerk_owner', userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'FORBIDDEN');
      } finally {
        server.close();
      }
    });
  });

  describe('Verification Review Detail (GET /api/v1/operations/verifications/:id)', () => {
    it('should return property, owner profile, and signed documents for authorized Super Admin', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const originalDetail = VerificationOperationsService.getVerificationReviewDetail;
      VerificationOperationsService.getVerificationReviewDetail = async (propId) => {
        return {
          property: {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [
              {
                id: '809b1f77bcf86cd799439044',
                assetId: `properties/${propId}/documents/deed`,
                category: 'document',
                uploadedAt: new Date(),
                signedDeliveryUrl: 'https://res.cloudinary.com/demo/image/upload/s--signed--/deed.pdf',
              },
            ],
            status: 'draft',
            verificationStatus: 'under_review',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          ownerProfile: {
            id: '607f1f77bcf86cd799439022',
            userId: ownerUserId,
            businessName: 'Hostel LLC',
            contact: {},
            verificationStatus: 'verified',
            documentRefs: [],
            onboardingState: {
              profileExists: true,
              profileComplete: true,
              hasDocuments: false,
              verificationStatus: 'verified',
              isVerified: true,
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.property.verificationStatus, 'under_review');
        assert.ok(body.data.property.media[0].signedDeliveryUrl);
        assert.strictEqual(body.data.ownerProfile.businessName, 'Hostel LLC');
      } finally {
        server.close();
        VerificationOperationsService.getVerificationReviewDetail = originalDetail;
      }
    });

    it('should return 404 for Platform Manager inspecting property outside assigned city (ID probing protection)', async () => {
      const pmCtx = createPMContext(['Mumbai'], [SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_VIEW]);
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const originalDetail = VerificationOperationsService.getVerificationReviewDetail;
      VerificationOperationsService.getVerificationReviewDetail = async () => {
        throw new PropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}`);
        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
      } finally {
        server.close();
        VerificationOperationsService.getVerificationReviewDetail = originalDetail;
      }
    });

    it('should reject property in unverified/draft state with HTTP 400', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const originalDetail = VerificationOperationsService.getVerificationReviewDetail;
      VerificationOperationsService.getVerificationReviewDetail = async () => {
        throw new InvalidPropertyWorkflowStateError(
          'Draft/unverified properties cannot be reviewed in verification queue.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}`);
        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        server.close();
        VerificationOperationsService.getVerificationReviewDetail = originalDetail;
      }
    });
  });

  describe('Verification Decisions (POST /api/v1/operations/verifications/:id/decision)', () => {
    it('should record approval decision and transition verificationStatus to verified', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const originalDecision = VerificationOperationsService.makeVerificationDecision;
      VerificationOperationsService.makeVerificationDecision = async (propId, dto) => {
        return {
          property: {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
            status: 'draft', // Lifecycle status remains unchanged!
            verificationStatus: 'verified', // Verification status transitions to verified
            verificationDecision: {
              decision: dto.decision,
              reason: dto.reason,
              decidedBy: superAdminUserId,
              decidedAt: new Date(),
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          ownerProfile: null,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'approve',
              reason: 'All documentation verified successfully.',
            }),
          }
        );

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.reviewDetail.property.verificationStatus, 'verified');
        assert.strictEqual(body.data.reviewDetail.property.status, 'draft');
      } finally {
        server.close();
        VerificationOperationsService.makeVerificationDecision = originalDecision;
      }
    });

    it('should record request_changes decision and transition verificationStatus to changes_requested', async () => {
      const pmCtx = createPMContext(
        ['Bengaluru'],
        [SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE]
      );
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const originalDecision = VerificationOperationsService.makeVerificationDecision;
      VerificationOperationsService.makeVerificationDecision = async (propId, dto) => {
        return {
          property: {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
            status: 'draft',
            verificationStatus: 'changes_requested',
            verificationDecision: {
              decision: dto.decision,
              reason: dto.reason,
              decidedBy: pmUserId,
              decidedAt: new Date(),
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          ownerProfile: null,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'request_changes',
              reason: 'Please upload a clearer image of front exterior.',
            }),
          }
        );

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.reviewDetail.property.verificationStatus, 'changes_requested');
      } finally {
        server.close();
        VerificationOperationsService.makeVerificationDecision = originalDecision;
      }
    });

    it('should reject decision if Platform Manager lacks matching decision permission with HTTP 403', async () => {
      // PM only has VIEW permission, not APPROVE or REJECT
      const pmCtx = createPMContext(['Bengaluru'], [SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_VIEW]);
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'approve',
            }),
          }
        );

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'FORBIDDEN');
      } finally {
        server.close();
      }
    });

    it('should reject invalid decision enum with HTTP 400', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'publish', // Invalid decision for verification endpoint!
            }),
          }
        );

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('should record reject decision and transition verificationStatus to rejected', async () => {
      const pmCtx = createPMContext(
        ['Bengaluru'],
        [SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_REJECT]
      );
      const app = createTestApp({ userId: 'clerk_pm', userContext: pmCtx });

      const originalDecision = VerificationOperationsService.makeVerificationDecision;
      VerificationOperationsService.makeVerificationDecision = async (propId, dto) => {
        return {
          property: {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
            status: 'draft',
            verificationStatus: 'rejected',
            verificationDecision: {
              decision: dto.decision,
              reason: dto.reason,
              decidedBy: pmUserId,
              decidedAt: new Date(),
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          ownerProfile: null,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'reject',
              reason: 'Fraudulent property ownership documentation detected.',
            }),
          }
        );

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.reviewDetail.property.verificationStatus, 'rejected');
      } finally {
        server.close();
        VerificationOperationsService.makeVerificationDecision = originalDecision;
      }
    });

    it('should reject decision when property is already in decided/terminal state (repeated decision attempt)', async () => {
      const adminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: adminCtx });

      const originalDecision = VerificationOperationsService.makeVerificationDecision;
      VerificationOperationsService.makeVerificationDecision = async () => {
        throw new InvalidPropertyWorkflowStateError(
          'Property cannot receive decision from current verification status: verified'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/operations/verifications/${validPropertyId}/decision`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              decision: 'approve',
            }),
          }
        );

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        server.close();
        VerificationOperationsService.makeVerificationDecision = originalDecision;
      }
    });
  });
});
