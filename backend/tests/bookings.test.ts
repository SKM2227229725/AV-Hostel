import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  BookingService,
  BookingNotFoundError,
  IneligiblePropertyError,
  BedUnavailableError,
  BookingConflictError,
  InvalidAssociationError,
  InvalidBookingWorkflowStateError,
  UnauthorizedBookingAccessError,
} from '../src/modules/bookings/services/booking.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Booking Request & Booking Lifecycle APIs (Task 3.4)', () => {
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
          sessionId: 'test_session_booking',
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
  const studentClerkId = 'clerk_student_booking_1';
  const ownerUserId = '609b1f77bcf86cd799439022';
  const ownerClerkId = 'clerk_owner_booking_1';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const foreignPropertyId = '709b1f77bcf86cd799439099';
  const validBedId = '809b1f77bcf86cd799439044';
  const validBookingId = '909b1f77bcf86cd799439055';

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
        assignmentId: 'assign_student_book',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_book',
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
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.BOOKINGS_MANAGE, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.BOOKINGS_VIEW, { effect: 'allow' });

    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner@example.com',
      displayName: 'Hostel Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_book',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: grants,
      ...overrides,
    };
  }

  const sampleBooking = {
    id: validBookingId,
    studentId: studentUserId,
    ownerId: ownerUserId,
    propertyId: validPropertyId,
    bedId: validBedId,
    requestedStart: new Date('2026-12-01T00:00:00.000Z'),
    requestedEnd: new Date('2027-05-31T00:00:00.000Z'),
    status: 'requested' as const,
    notes: 'Looking forward to moving in for the upcoming semester.',
    property: {
      id: validPropertyId,
      name: 'Sunrise Luxury PG',
      slug: 'sunrise-luxury-pg-bengaluru',
      city: 'Bengaluru',
      locality: 'Koramangala',
      address: '100 Feet Road, 4th Block',
    },
    bed: {
      id: validBedId,
      bedCode: 'B-101-A',
      roomId: 'room_101',
      rentAmountMinor: 1200000,
      depositAmountMinor: 2400000,
    },
    student: {
      id: studentUserId,
      displayName: 'Student User',
      email: 'student@example.com',
      phone: '+919876543210',
    },
    timeline: [
      {
        id: 'event_1',
        bookingId: validBookingId,
        fromStatus: 'requested' as const,
        toStatus: 'requested' as const,
        actorId: studentUserId,
        reason: 'Booking request submitted by student',
        occurredAt: new Date('2026-11-22T09:00:00.000Z'),
      },
    ],
    createdAt: new Date('2026-11-22T09:00:00.000Z'),
    updatedAt: new Date('2026-11-22T09:00:00.000Z'),
  };

  // =========================================================================
  // 1. BOOKING REQUEST CREATION (SRS §4.5, §7.5, Table 22)
  // =========================================================================
  describe('1. Create Booking Request API: POST /api/v1/bookings', () => {
    it('should allow eligible Student to create a booking request (HTTP 201)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = BookingService.createBooking;
      BookingService.createBooking = async (uId, dto) => {
        assert.strictEqual(uId, studentUserId);
        assert.strictEqual(dto.propertyId, validPropertyId);
        assert.strictEqual(dto.bedId, validBedId);
        assert.strictEqual(dto.idempotencyKey, 'idemp-key-123');
        return sampleBooking;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Idempotency-Key': 'idemp-key-123',
          },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
            notes: 'Looking forward to moving in for the upcoming semester.',
          }),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.booking.id, validBookingId);
        assert.strictEqual(body.data.booking.status, 'requested');
      } finally {
        server.close();
        BookingService.createBooking = originalCreate;
      }
    });

    it('should reject unauthenticated request with HTTP 401', async () => {
      const app = createTestApp(); // No auth

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('should reject ineligible role (e.g. Hostel Owner) with HTTP 403', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('should reject suspended user account with HTTP 403 USER_INACTIVE', async () => {
      const suspendedCtx = createStudentContext({ userStatus: 'suspended' });
      const app = createTestApp({ userId: studentClerkId, userContext: suspendedCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });

    it('should reject ineligible property (unverified/draft) with HTTP 400 INELIGIBLE_PROPERTY', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = BookingService.createBooking;
      BookingService.createBooking = async () => {
        throw new IneligiblePropertyError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INELIGIBLE_PROPERTY');
      } finally {
        server.close();
        BookingService.createBooking = originalCreate;
      }
    });

    it('should reject unavailable bed with HTTP 400 BED_UNAVAILABLE', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = BookingService.createBooking;
      BookingService.createBooking = async () => {
        throw new BedUnavailableError('Selected bed is currently blocked.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'BED_UNAVAILABLE');
      } finally {
        server.close();
        BookingService.createBooking = originalCreate;
      }
    });

    it('should reject overlapping booking with HTTP 409 BOOKING_CONFLICT (SRS §8.5)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = BookingService.createBooking;
      BookingService.createBooking = async () => {
        throw new BookingConflictError(
          'Bed is already requested or booked for the specified dates. Overlapping reservations are not permitted.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 409);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'BOOKING_CONFLICT');
      } finally {
        server.close();
        BookingService.createBooking = originalCreate;
      }
    });

    it('should reject invalid date range (requestedEnd <= requestedStart) with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2027-05-31T00:00:00.000Z',
            requestedEnd: '2026-12-01T00:00:00.000Z', // Inverted dates
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('should reject invalid enquiry/visit associations with HTTP 400 INVALID_ASSOCIATION', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCreate = BookingService.createBooking;
      BookingService.createBooking = async () => {
        throw new InvalidAssociationError('Enquiry does not match the requesting student or property.');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            enquiryId: '507f1f77bcf86cd799439099',
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_ASSOCIATION');
      } finally {
        server.close();
        BookingService.createBooking = originalCreate;
      }
    });

    it('Mass-assignment protection: rejects client-supplied privileged fields', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            bedId: validBedId,
            requestedStart: '2026-12-01T00:00:00.000Z',
            requestedEnd: '2027-05-31T00:00:00.000Z',
            status: 'confirmed', // Privileged injection attempt
            ownerId: 'attacker_id',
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
  // 2. BOOKING RETRIEVAL & SCOPE ISOLATION (SRS Table 11, Table 22)
  // =========================================================================
  describe('2. Booking Retrieval API: GET /api/v1/bookings and /:id', () => {
    it('Student retrieves their own bookings (paginated)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalList = BookingService.listBookings;
      BookingService.listBookings = async (ctx, q) => {
        assert.strictEqual(ctx.activeRole, ROLE_KEYS.STUDENT_TENANT);
        return {
          bookings: [sampleBooking],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.meta.pagination.total, 1);
      } finally {
        server.close();
        BookingService.listBookings = originalList;
      }
    });

    it('Owner retrieves bookings for owned properties', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalList = BookingService.listBookings;
      BookingService.listBookings = async (ctx, q) => {
        assert.strictEqual(ctx.activeRole, ROLE_KEYS.HOSTEL_OWNER);
        return {
          bookings: [sampleBooking],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
      } finally {
        server.close();
        BookingService.listBookings = originalList;
      }
    });

    it('ID Probing Mitigation: returns HTTP 404 for foreign or out-of-scope booking ID (SRS §5.3)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = BookingService.getBookingById;
      BookingService.getBookingById = async () => {
        throw new BookingNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/507f1f77bcf86cd799439099`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'BOOKING_NOT_FOUND');
      } finally {
        server.close();
        BookingService.getBookingById = originalGet;
      }
    });

    it('Detail endpoint returns booking timeline events', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = BookingService.getBookingById;
      BookingService.getBookingById = async () => {
        return sampleBooking;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.ok(Array.isArray(body.data.timeline));
        assert.strictEqual(body.data.timeline.length, 1);
        assert.strictEqual(body.data.timeline[0].toStatus, 'requested');
      } finally {
        server.close();
        BookingService.getBookingById = originalGet;
      }
    });
  });

  // =========================================================================
  // 3. BOOKING DECISION WORKFLOW (SRS Table 10, Table 22)
  // =========================================================================
  describe('3. Booking Decision API: POST /api/v1/bookings/:id/decision', () => {
    it('should allow Owner to accept a booking request (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalDecide = BookingService.decideBooking;
      BookingService.decideBooking = async (bId, dto, ctx) => {
        assert.strictEqual(bId, validBookingId);
        assert.strictEqual(dto.decision, 'accept');
        return {
          ...sampleBooking,
          status: 'accepted',
          decisionBy: ownerUserId,
          decidedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: 'accept',
            reason: 'All profile and student details verified.',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.booking.status, 'accepted');
      } finally {
        server.close();
        BookingService.decideBooking = originalDecide;
      }
    });

    it('should allow Owner to reject a booking request with reason (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalDecide = BookingService.decideBooking;
      BookingService.decideBooking = async (bId, dto, ctx) => {
        assert.strictEqual(bId, validBookingId);
        assert.strictEqual(dto.decision, 'reject');
        return {
          ...sampleBooking,
          status: 'rejected',
          decisionBy: ownerUserId,
          rejectionReason: 'Room is undergoing renovations during requested dates.',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: 'reject',
            reason: 'Room is undergoing renovations during requested dates.',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.booking.status, 'rejected');
      } finally {
        server.close();
        BookingService.decideBooking = originalDecide;
      }
    });

    it('should reject Student role from deciding on booking request with HTTP 403', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: 'accept',
          }),
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('should reject deciding on booking not in requested status with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalDecide = BookingService.decideBooking;
      BookingService.decideBooking = async () => {
        throw new InvalidBookingWorkflowStateError(
          "Cannot decide on booking in status 'accepted'. Only 'requested' bookings can be accepted or rejected."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: 'accept',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        server.close();
        BookingService.decideBooking = originalDecide;
      }
    });
  });

  // =========================================================================
  // 4. BOOKING CANCELLATION WORKFLOW (SRS Table 10, Table 22)
  // =========================================================================
  describe('4. Booking Cancellation API: POST /api/v1/bookings/:id/cancel', () => {
    it('should allow Student to cancel their own booking request with reason (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCancel = BookingService.cancelBooking;
      BookingService.cancelBooking = async (bId, dto, ctx) => {
        assert.strictEqual(bId, validBookingId);
        assert.strictEqual(dto.reason, 'Plans changed, moving to another college.');
        return {
          ...sampleBooking,
          status: 'cancelled',
          cancelledBy: studentUserId,
          cancellationReason: dto.reason,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: 'Plans changed, moving to another college.',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.booking.status, 'cancelled');
      } finally {
        server.close();
        BookingService.cancelBooking = originalCancel;
      }
    });

    it('should reject cancelling an already terminal booking with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalCancel = BookingService.cancelBooking;
      BookingService.cancelBooking = async () => {
        throw new InvalidBookingWorkflowStateError("Cannot cancel booking in terminal status 'cancelled'.");
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: 'Trying to cancel again.',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        server.close();
        BookingService.cancelBooking = originalCancel;
      }
    });

    it('should reject cancellation without reason with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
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
  // 5. BOOKING CONFIRMATION WORKFLOW (SRS Table 10)
  // =========================================================================
  describe('5. Booking Confirmation API: POST /api/v1/bookings/:id/confirm', () => {
    it('should confirm an accepted booking (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalConfirm = BookingService.confirmBooking;
      BookingService.confirmBooking = async (bId, dto, ctx) => {
        assert.strictEqual(bId, validBookingId);
        return {
          ...sampleBooking,
          status: 'confirmed',
          notes: 'Deposit paid offline and confirmed.',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            notes: 'Deposit paid offline and confirmed.',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.booking.status, 'confirmed');
      } finally {
        server.close();
        BookingService.confirmBooking = originalConfirm;
      }
    });

    it('should reject confirming a booking not in accepted status with HTTP 400', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalConfirm = BookingService.confirmBooking;
      BookingService.confirmBooking = async () => {
        throw new InvalidBookingWorkflowStateError(
          "Cannot confirm booking in status 'requested'. Only 'accepted' bookings can be confirmed."
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/bookings/${validBookingId}/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INVALID_WORKFLOW_STATE');
      } finally {
        server.close();
        BookingService.confirmBooking = originalConfirm;
      }
    });
  });
});
