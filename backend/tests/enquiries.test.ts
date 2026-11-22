import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  EnquiryService,
  EnquiryNotFoundError,
  IneligiblePropertyError,
  InvalidEnquiryWorkflowStateError,
  UnauthorizedEnquiryAccessError,
} from '../src/modules/enquiries/services/enquiry.service';
import {
  VisitService,
  VisitNotFoundError,
  InvalidVisitWorkflowStateError,
  UnauthorizedVisitAccessError,
} from '../src/modules/enquiries/services/visit.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Enquiries & Visit Requests API Implementation (Task 3.3)', () => {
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
          sessionId: 'test_session_enquiry',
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
  const studentClerkId = 'clerk_student_enquiry_1';
  const ownerUserId = '609b1f77bcf86cd799439022';
  const ownerClerkId = 'clerk_owner_enquiry_1';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const foreignPropertyId = '709b1f77bcf86cd799439099';
  const validEnquiryId = '809b1f77bcf86cd799439044';
  const validVisitId = '809b1f77bcf86cd799439055';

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
        assignmentId: 'assign_student_enq',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_enq',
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
        assignmentId: 'assign_owner_enq',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: new Map(),
      ...overrides,
    };
  }

  const sampleEnquiry = {
    id: validEnquiryId,
    studentId: studentUserId,
    propertyId: validPropertyId,
    preferredMoveInDate: new Date('2026-12-01T00:00:00.000Z'),
    message: 'Hello, I am interested in a double sharing room starting December.',
    status: 'new' as const,
    createdAt: new Date('2026-11-22T08:00:00.000Z'),
    updatedAt: new Date('2026-11-22T08:00:00.000Z'),
    property: {
      id: validPropertyId,
      name: 'Sunrise Luxury PG',
      slug: 'sunrise-luxury-pg-bengaluru',
      city: 'Bengaluru',
      locality: 'Koramangala',
    },
  };

  const sampleVisit = {
    id: validVisitId,
    enquiryId: validEnquiryId,
    studentId: studentUserId,
    propertyId: validPropertyId,
    requestedAt: new Date('2026-11-25T14:00:00.000Z'),
    status: 'requested' as const,
    notes: 'Would like to view the double sharing room.',
    createdAt: new Date('2026-11-22T08:30:00.000Z'),
    updatedAt: new Date('2026-11-22T08:30:00.000Z'),
    property: {
      id: validPropertyId,
      name: 'Sunrise Luxury PG',
      slug: 'sunrise-luxury-pg-bengaluru',
      city: 'Bengaluru',
      locality: 'Koramangala',
    },
  };

  // =========================================================================
  // 1. ENQUIRY CREATION (SRS §4.5, Table 22)
  // =========================================================================
  describe('1. Create Enquiry API: POST /api/v1/enquiries', () => {
    it('should allow eligible Student to create an enquiry for a published property (HTTP 201)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = EnquiryService.createEnquiry;
      EnquiryService.createEnquiry = async (uId, dto) => {
        assert.strictEqual(uId, studentUserId);
        assert.strictEqual(dto.propertyId, validPropertyId);
        assert.strictEqual(dto.message, sampleEnquiry.message);
        return sampleEnquiry;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            message: sampleEnquiry.message,
            preferredMoveInDate: '2026-12-01',
          }),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Enquiry submitted successfully.');
        assert.strictEqual(body.data.enquiry.status, 'new');
      } finally {
        EnquiryService.createEnquiry = originalCreate;
        server.close();
      }
    });

    it('Ineligible Property: rejects enquiry for unverified/draft property with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = EnquiryService.createEnquiry;
      EnquiryService.createEnquiry = async () => {
        throw new IneligiblePropertyError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            message: 'Ineligible property enquiry.',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INELIGIBLE_PROPERTY');
      } finally {
        EnquiryService.createEnquiry = originalCreate;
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
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            message: 'Owner enquiry attempt.',
          }),
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('Authentication Guard: rejects unauthenticated request with HTTP 401', async () => {
      const app = createTestApp();

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            message: 'Unauthenticated enquiry.',
          }),
        });

        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('Validation: rejects payload with unknown privileged fields (strict schema)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            message: 'Enquiry with forbidden status injection',
            status: 'converted', // Privileged field injected
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });
  });

  // =========================================================================
  // 2. ENQUIRY RETRIEVAL & SCOPING (SRS Table 11, Table 22)
  // =========================================================================
  describe('2. List & Get Enquiry APIs: GET /api/v1/enquiries', () => {
    it('Student Scoping: student retrieves only their own enquiries with pagination', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalList = EnquiryService.listEnquiries;
      EnquiryService.listEnquiries = async (ctx, q) => {
        assert.strictEqual(ctx.internalUserId, studentUserId);
        return {
          enquiries: [sampleEnquiry],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries?page=1&limit=20`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].id, validEnquiryId);
        assert.strictEqual(body.meta.pagination.total, 1);
      } finally {
        EnquiryService.listEnquiries = originalList;
        server.close();
      }
    });

    it('Owner Scoping: owner retrieves enquiries for their owned properties', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalList = EnquiryService.listEnquiries;
      EnquiryService.listEnquiries = async (ctx) => {
        assert.strictEqual(ctx.activeRole, ROLE_KEYS.HOSTEL_OWNER);
        return {
          enquiries: [
            {
              ...sampleEnquiry,
              student: {
                id: studentUserId,
                displayName: 'Jane Doe',
                email: 'jane@example.com',
                phone: '9876543210',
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
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.data.length, 1);
        assert.ok(body.data[0].student); // Owner sees prospective student details
      } finally {
        EnquiryService.listEnquiries = originalList;
        server.close();
      }
    });

    it('ID-Probing Mitigation: returns HTTP 404 when querying an enquiry outside caller scope', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = EnquiryService.getEnquiryById;
      EnquiryService.getEnquiryById = async () => {
        throw new EnquiryNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries/${foreignPropertyId}`);
        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'ENQUIRY_NOT_FOUND');
      } finally {
        EnquiryService.getEnquiryById = originalGet;
        server.close();
      }
    });
  });

  // =========================================================================
  // 3. ENQUIRY STATUS WORKFLOW (SRS Table 10, Table 22)
  // =========================================================================
  describe('3. Update Enquiry Workflow API: PATCH /api/v1/enquiries/:id', () => {
    it('should allow Owner to advance enquiry status from new to contacted with response notes', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = EnquiryService.updateEnquiry;
      EnquiryService.updateEnquiry = async (id, dto, ctx) => {
        assert.strictEqual(dto.status, 'contacted');
        assert.strictEqual(dto.response, 'Contacted student via WhatsApp');
        return {
          ...sampleEnquiry,
          status: 'contacted',
          response: dto.response,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries/${validEnquiryId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'contacted',
            response: 'Contacted student via WhatsApp',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.enquiry.status, 'contacted');
      } finally {
        EnquiryService.updateEnquiry = originalUpdate;
        server.close();
      }
    });

    it('Student Role Constraint: student can only close their own enquiry (cannot mark contacted or converted)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalUpdate = EnquiryService.updateEnquiry;
      EnquiryService.updateEnquiry = async () => {
        throw new UnauthorizedEnquiryAccessError('Students can only close their own enquiries.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries/${validEnquiryId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'contacted',
          }),
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'FORBIDDEN');
      } finally {
        EnquiryService.updateEnquiry = originalUpdate;
        server.close();
      }
    });

    it('Workflow Guard: rejects invalid state transition with HTTP 400 INVALID_WORKFLOW_STATE', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = EnquiryService.updateEnquiry;
      EnquiryService.updateEnquiry = async () => {
        throw new InvalidEnquiryWorkflowStateError(
          "Cannot transition enquiry from 'closed' to 'contacted'."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/enquiries/${validEnquiryId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'contacted',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        EnquiryService.updateEnquiry = originalUpdate;
        server.close();
      }
    });
  });

  // =========================================================================
  // 4. VISIT REQUEST CREATION (SRS §4.5, Table 22)
  // =========================================================================
  describe('4. Create Visit API: POST /api/v1/visits', () => {
    it('should allow eligible Student to request a property visit (HTTP 201)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = VisitService.createVisit;
      VisitService.createVisit = async (uId, dto) => {
        assert.strictEqual(uId, studentUserId);
        assert.strictEqual(dto.propertyId, validPropertyId);
        return sampleVisit;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            enquiryId: validEnquiryId,
            requestedAt: '2026-11-25T14:00:00.000Z',
            notes: 'Would like to view the double sharing room.',
          }),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.message, 'Visit requested successfully.');
        assert.strictEqual(body.data.visit.status, 'requested');
      } finally {
        VisitService.createVisit = originalCreate;
        server.close();
      }
    });

    it('Role Guard: rejects non-Student from requesting a visit with HTTP 403', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerCtx.clerkUserId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            requestedAt: '2026-11-25T14:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });
  });

  // =========================================================================
  // 5. VISIT REQUEST MANAGEMENT & WORKFLOW (SRS Table 10, Table 22)
  // =========================================================================
  describe('5. Visit Request Management API: GET & PATCH /api/v1/visits', () => {
    it('Owner Scheduling: owner confirms appointment date (requested -> scheduled)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = VisitService.updateVisit;
      VisitService.updateVisit = async (id, dto) => {
        assert.strictEqual(dto.status, 'scheduled');
        assert.ok(dto.scheduledAt);
        return {
          ...sampleVisit,
          status: 'scheduled',
          scheduledAt: dto.scheduledAt,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits/${validVisitId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'scheduled',
            scheduledAt: '2026-11-25T15:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.visit.status, 'scheduled');
      } finally {
        VisitService.updateVisit = originalUpdate;
        server.close();
      }
    });

    it('Student Cancellation: student cancels their visit request (requested -> cancelled)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalUpdate = VisitService.updateVisit;
      VisitService.updateVisit = async (id, dto) => {
        assert.strictEqual(dto.status, 'cancelled');
        return {
          ...sampleVisit,
          status: 'cancelled',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits/${validVisitId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'cancelled',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.visit.status, 'cancelled');
      } finally {
        VisitService.updateVisit = originalUpdate;
        server.close();
      }
    });

    it('Outcome Recording: owner completes visit and records outcome notes', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = VisitService.updateVisit;
      VisitService.updateVisit = async (id, dto) => {
        assert.strictEqual(dto.status, 'completed');
        assert.strictEqual(dto.outcome, 'Interested in room 101');
        return {
          ...sampleVisit,
          status: 'completed',
          outcome: dto.outcome,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits/${validVisitId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'completed',
            outcome: 'Interested in room 101',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.visit.status, 'completed');
        assert.strictEqual(body.data.visit.outcome, 'Interested in room 101');
      } finally {
        VisitService.updateVisit = originalUpdate;
        server.close();
      }
    });

    it('Workflow Guard: rejects scheduling without appointment date with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = VisitService.updateVisit;
      VisitService.updateVisit = async () => {
        throw new InvalidVisitWorkflowStateError(
          'A scheduled appointment date (scheduledAt) is required when confirming a visit.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits/${validVisitId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'scheduled',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        VisitService.updateVisit = originalUpdate;
        server.close();
      }
    });

    it('ID-Probing Mitigation: returns HTTP 404 when retrieving a visit request outside scope', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = VisitService.getVisitById;
      VisitService.getVisitById = async () => {
        throw new VisitNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/visits/${foreignPropertyId}`);
        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VISIT_NOT_FOUND');
      } finally {
        VisitService.getVisitById = originalGet;
        server.close();
      }
    });
  });
});
