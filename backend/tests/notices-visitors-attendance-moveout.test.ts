import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  NoticeService,
  NoticeNotFoundError,
  UnauthorizedNoticeActionError,
} from '../src/modules/operations/services/notice.service';
import {
  VisitorService,
  VisitorNotFoundError,
  UnauthorizedVisitorActionError,
} from '../src/modules/operations/services/visitor.service';
import {
  AttendanceService,
  AttendanceNotFoundError,
  UnauthorizedAttendanceActionError,
} from '../src/modules/operations/services/attendance.service';
import {
  MoveOutService,
  MoveOutRequestNotFoundError,
  InvalidMoveOutStateError,
  UnauthorizedMoveOutActionError,
} from '../src/modules/operations/services/move-out.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Notices, Visitors, Attendance & Move-Out (Phase 7)', () => {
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
          sessionId: 'test_session_phase7',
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
  const studentClerkId = 'clerk_student_p7_1';
  const ownerUserId = '609b1f77bcf86cd799439022';
  const ownerClerkId = 'clerk_owner_p7_1';
  const wardenUserId = '609b1f77bcf86cd799439088';
  const wardenClerkId = 'clerk_warden_p7_1';

  const validPropertyId = '709b1f77bcf86cd799439033';
  const validTenantId = '809b1f77bcf86cd799439044';
  const validNoticeId = '909b1f77bcf86cd799439055';
  const validVisitorId = '909b1f77bcf86cd799439066';
  const validAttendanceId = '909b1f77bcf86cd799439077';
  const validMoveOutId = '909b1f77bcf86cd799439088';

  function createStudentContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW, { effect: 'allow' });

    return {
      internalUserId: studentUserId,
      clerkUserId: studentClerkId,
      email: 'student.p7@example.com',
      displayName: 'Student P7 User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT_TENANT,
      activeRoleAssignment: {
        assignmentId: 'assign_student_p7',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_p7',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
      ],
      explicitGrants: grants,
    };
  }

  function createOwnerContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE, { effect: 'allow' });

    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner.p7@example.com',
      displayName: 'Owner P7 User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_p7',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [validPropertyId],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_owner_p7',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: [validPropertyId],
        },
      ],
      explicitGrants: grants,
    };
  }

  function createWardenContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE, { effect: 'allow' });

    return {
      internalUserId: wardenUserId,
      clerkUserId: wardenClerkId,
      email: 'warden.p7@example.com',
      displayName: 'Warden P7 User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
      activeRoleAssignment: {
        assignmentId: 'assign_warden_p7',
        roleKey: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
        roleName: 'Property Manager / Warden',
        scopeType: 'assigned_property',
        scopeIds: [validPropertyId],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_warden_p7',
          roleKey: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
          roleName: 'Property Manager / Warden',
          scopeType: 'assigned_property',
          scopeIds: [validPropertyId],
        },
      ],
      explicitGrants: grants,
    };
  }

  // ==========================================
  // SECTION 1: NOTICES API TESTS
  // ==========================================
  describe('1. Notices API (SRS §7.6 Table 23, §9.0)', () => {
    it('should allow Owner to create and publish a notice (HTTP 201)', async () => {
      const originalCreate = NoticeService.createNotice;
      NoticeService.createNotice = async (_ctx, dto) => ({
        id: validNoticeId,
        propertyId: dto.propertyId,
        title: dto.title,
        body: dto.body,
        audience: dto.audience || 'all',
        priority: dto.priority || 'standard',
        status: dto.status || 'published',
        publishedAt: new Date(),
        createdBy: ownerUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            title: 'Annual Hostel Maintenance Schedule',
            body: 'Water supply will be temporarily suspended tomorrow between 10 AM and 2 PM.',
            audience: 'all',
            priority: 'standard',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.notice.title, 'Annual Hostel Maintenance Schedule');
      } finally {
        NoticeService.createNotice = originalCreate;
      }
    });

    it('should reject resident attempting to create a notice with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: validPropertyId,
          title: 'Unauthorized Resident Notice',
          body: 'This should not be allowed.',
        }),
      });

      server.close();
      assert.equal(response.status, 403);
    });

    it('should list notices with pagination (HTTP 200)', async () => {
      const originalList = NoticeService.listNotices;
      NoticeService.listNotices = async () => ({
        notices: [
          {
            id: validNoticeId,
            propertyId: validPropertyId,
            title: 'Fire Safety Drill Notice',
            body: 'Mandatory fire drill this Saturday at 11 AM.',
            audience: 'all',
            priority: 'urgent',
            status: 'published',
            publishedAt: new Date(),
            createdBy: ownerUserId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices?propertyId=${validPropertyId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
        assert.equal(data.data[0].title, 'Fire Safety Drill Notice');
      } finally {
        NoticeService.listNotices = originalList;
      }
    });

    it('should retrieve single notice by ID (HTTP 200)', async () => {
      const originalGet = NoticeService.getNoticeById;
      NoticeService.getNoticeById = async () => ({
        id: validNoticeId,
        propertyId: validPropertyId,
        title: 'Mess Menu Revision',
        body: 'New weekend breakfast options added.',
        audience: 'residents',
        priority: 'standard',
        status: 'published',
        publishedAt: new Date(),
        createdBy: ownerUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices/${validNoticeId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.notice.title, 'Mess Menu Revision');
      } finally {
        NoticeService.getNoticeById = originalGet;
      }
    });

    it('should return anti-probing HTTP 404 for out-of-scope or missing notice', async () => {
      const originalGet = NoticeService.getNoticeById;
      NoticeService.getNoticeById = async () => {
        throw new NoticeNotFoundError('Notice not found.');
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices/${validNoticeId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'NOTICE_NOT_FOUND');
      } finally {
        NoticeService.getNoticeById = originalGet;
      }
    });

    it('should allow Owner/Warden to update notice (HTTP 200)', async () => {
      const originalUpdate = NoticeService.updateNotice;
      NoticeService.updateNotice = async (_ctx, _id, dto) => ({
        id: validNoticeId,
        propertyId: validPropertyId,
        title: dto.title || 'Updated Title',
        body: dto.body || 'Updated Body',
        audience: dto.audience || 'all',
        priority: dto.priority || 'standard',
        status: dto.status || 'published',
        publishedAt: new Date(),
        createdBy: ownerUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices/${validNoticeId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'Updated Title for Notice',
            priority: 'urgent',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.notice.title, 'Updated Title for Notice');
      } finally {
        NoticeService.updateNotice = originalUpdate;
      }
    });

    it('should allow Owner/Warden to soft-delete notice (HTTP 200)', async () => {
      const originalDelete = NoticeService.deleteNotice;
      NoticeService.deleteNotice = async () => {};

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notices/${validNoticeId}`, {
          method: 'DELETE',
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
      } finally {
        NoticeService.deleteNotice = originalDelete;
      }
    });
  });

  // ==========================================
  // SECTION 2: VISITORS API TESTS
  // ==========================================
  describe('2. Visitors API (SRS §6.6, §7.6 Table 23, §9.0)', () => {
    it('should allow Student to log an expected visitor for their own room (HTTP 201)', async () => {
      const originalCreate = VisitorService.createVisitor;
      VisitorService.createVisitor = async (_ctx, dto) => ({
        id: validVisitorId,
        propertyId: dto.propertyId,
        tenantId: dto.tenantId,
        visitorName: dto.visitorName,
        purpose: dto.purpose,
        inAt: new Date(),
        status: 'expected',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/visitors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            tenantId: validTenantId,
            visitorName: 'Rajesh Sharma',
            purpose: 'Family visit over the weekend',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.visitor.status, 'expected');
        assert.equal(data.data.visitor.visitorName, 'Rajesh Sharma');
      } finally {
        VisitorService.createVisitor = originalCreate;
      }
    });

    it('should allow Staff/Warden to log or check in a visitor (HTTP 201)', async () => {
      const originalCreate = VisitorService.createVisitor;
      VisitorService.createVisitor = async (_ctx, dto) => ({
        id: validVisitorId,
        propertyId: dto.propertyId,
        tenantId: dto.tenantId,
        visitorName: dto.visitorName,
        purpose: dto.purpose,
        inAt: new Date(),
        status: 'checked_in',
        approvedBy: wardenUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/visitors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            tenantId: validTenantId,
            visitorName: 'Delivery Person',
            purpose: 'Courier delivery',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.visitor.status, 'checked_in');
      } finally {
        VisitorService.createVisitor = originalCreate;
      }
    });

    it('should list visitors scoped to caller (HTTP 200)', async () => {
      const originalList = VisitorService.listVisitors;
      VisitorService.listVisitors = async () => ({
        visitors: [
          {
            id: validVisitorId,
            propertyId: validPropertyId,
            tenantId: validTenantId,
            visitorName: 'Rajesh Sharma',
            purpose: 'Family visit',
            inAt: new Date(),
            status: 'checked_in',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/visitors?propertyId=${validPropertyId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
      } finally {
        VisitorService.listVisitors = originalList;
      }
    });

    it('should allow Staff to update visitor to checked_out with outAt timestamp (HTTP 200)', async () => {
      const originalUpdate = VisitorService.updateVisitor;
      const checkoutTime = new Date();
      VisitorService.updateVisitor = async () => ({
        id: validVisitorId,
        propertyId: validPropertyId,
        tenantId: validTenantId,
        visitorName: 'Rajesh Sharma',
        purpose: 'Family visit',
        inAt: new Date(Date.now() - 3600000),
        outAt: checkoutTime,
        status: 'checked_out',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/visitors/${validVisitorId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'checked_out',
            outAt: checkoutTime.toISOString(),
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.visitor.status, 'checked_out');
      } finally {
        VisitorService.updateVisitor = originalUpdate;
      }
    });

    it('should return anti-probing HTTP 404 for missing or out-of-scope visitor', async () => {
      const originalGet = VisitorService.getVisitorById;
      VisitorService.getVisitorById = async () => {
        throw new VisitorNotFoundError('Visitor record not found.');
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/visitors/${validVisitorId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'VISITOR_NOT_FOUND');
      } finally {
        VisitorService.getVisitorById = originalGet;
      }
    });
  });

  // ==========================================
  // SECTION 3: ATTENDANCE API TESTS
  // ==========================================
  describe('3. Attendance API (SRS §6.6, §7.6 Table 23, §9.0)', () => {
    it('should allow Staff/Warden to mark attendance for a resident (HTTP 201)', async () => {
      const originalMark = AttendanceService.markAttendance;
      AttendanceService.markAttendance = async (_ctx, dto) => ({
        id: validAttendanceId,
        propertyId: dto.propertyId,
        tenantId: dto.tenantId,
        date: dto.date,
        status: dto.status,
        remarks: dto.remarks,
        markedBy: wardenUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/attendance`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            tenantId: validTenantId,
            date: '2026-11-22',
            status: 'present',
            remarks: 'Present at morning roll call',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.record.status, 'present');
        assert.equal(data.data.record.date, '2026-11-22');
      } finally {
        AttendanceService.markAttendance = originalMark;
      }
    });

    it('should reject resident attempting to mark attendance with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: validPropertyId,
          tenantId: validTenantId,
          date: '2026-11-22',
          status: 'present',
        }),
      });

      server.close();
      assert.equal(response.status, 403);
    });

    it('should support bulk attendance recording (HTTP 200)', async () => {
      const originalBulk = AttendanceService.bulkMarkAttendance;
      AttendanceService.bulkMarkAttendance = async (_ctx, dto) => ({
        date: dto.date,
        count: dto.records.length,
        records: dto.records.map((r, idx) => ({
          id: `909b1f77bcf86cd79943907${idx}`,
          propertyId: dto.propertyId,
          tenantId: r.tenantId,
          date: dto.date,
          status: r.status,
          markedBy: wardenUserId,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/attendance/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            propertyId: validPropertyId,
            date: '2026-11-22',
            records: [
              { tenantId: validTenantId, status: 'present' },
              { tenantId: '809b1f77bcf86cd799439045', status: 'absent', remarks: 'Weekend home visit' },
            ],
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.data.count, 2);
      } finally {
        AttendanceService.bulkMarkAttendance = originalBulk;
      }
    });

    it('should list attendance records filtered by date (HTTP 200)', async () => {
      const originalList = AttendanceService.listAttendance;
      AttendanceService.listAttendance = async () => ({
        records: [
          {
            id: validAttendanceId,
            propertyId: validPropertyId,
            tenantId: validTenantId,
            date: '2026-11-22',
            status: 'present',
            markedBy: wardenUserId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/attendance?date=2026-11-22`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
        assert.equal(data.data[0].status, 'present');
      } finally {
        AttendanceService.listAttendance = originalList;
      }
    });

    it('should return anti-probing HTTP 404 for missing or out-of-scope attendance record', async () => {
      const originalGet = AttendanceService.getAttendanceById;
      AttendanceService.getAttendanceById = async () => {
        throw new AttendanceNotFoundError('Attendance record not found.');
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/attendance/${validAttendanceId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'ATTENDANCE_NOT_FOUND');
      } finally {
        AttendanceService.getAttendanceById = originalGet;
      }
    });
  });

  // ==========================================
  // SECTION 4: MOVE-OUT REQUESTS API TESTS
  // ==========================================
  describe('4. Move-Out Requests API (SRS §7.6 Table 23, §9.0)', () => {
    it('should allow Student to submit a move-out request (HTTP 201)', async () => {
      const originalCreate = MoveOutService.createMoveOutRequest;
      const targetExit = new Date(Date.now() + 30 * 24 * 3600 * 1000);

      MoveOutService.createMoveOutRequest = async () => ({
        id: validMoveOutId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        requestedExitDate: targetExit,
        reason: 'Course completion and relocating home',
        status: 'submitted',
        bankDetailsForRefund: {
          accountNumber: '1234567890',
          ifscCode: 'SBIN0001234',
          accountHolderName: 'Student User',
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestedExitDate: targetExit.toISOString(),
            reason: 'Course completion and relocating home',
            bankDetailsForRefund: {
              accountNumber: '1234567890',
              ifscCode: 'SBIN0001234',
              accountHolderName: 'Student User',
            },
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.request.status, 'submitted');
      } finally {
        MoveOutService.createMoveOutRequest = originalCreate;
      }
    });

    it('should reject duplicate active move-out request with HTTP 400 INVALID_STATE', async () => {
      const originalCreate = MoveOutService.createMoveOutRequest;
      MoveOutService.createMoveOutRequest = async () => {
        throw new InvalidMoveOutStateError(
          'An active move-out request is already in progress for this tenancy.'
        );
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestedExitDate: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString(),
            reason: 'Duplicate request attempt',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 400);
        assert.equal(data.error.code, 'INVALID_STATE');
      } finally {
        MoveOutService.createMoveOutRequest = originalCreate;
      }
    });

    it('should allow Owner/Warden to approve move-out request (HTTP 200)', async () => {
      const originalReview = MoveOutService.reviewMoveOutRequest;
      MoveOutService.reviewMoveOutRequest = async () => ({
        id: validMoveOutId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        requestedExitDate: new Date(),
        reason: 'Course completion',
        status: 'approved',
        reviewedBy: ownerUserId,
        reviewedAt: new Date(),
        reviewNotes: 'Approved as per 30-day notice policy',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: ownerUserId,
          userContext: createOwnerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests/${validMoveOutId}/review`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'approve',
            reviewNotes: 'Approved as per 30-day notice policy',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.request.status, 'approved');
      } finally {
        MoveOutService.reviewMoveOutRequest = originalReview;
      }
    });

    it('should allow Staff to mark move-out as completed with settlementRef (HTTP 200)', async () => {
      const originalReview = MoveOutService.reviewMoveOutRequest;
      MoveOutService.reviewMoveOutRequest = async () => ({
        id: validMoveOutId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        requestedExitDate: new Date(),
        reason: 'Course completion',
        status: 'completed',
        settlementRef: 'SETTLE-202611-9988',
        reviewedBy: wardenUserId,
        reviewedAt: new Date(),
        reviewNotes: 'Final room inspection completed and settlement reference logged.',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: wardenUserId,
          userContext: createWardenContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests/${validMoveOutId}/review`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'complete',
            settlementRef: 'SETTLE-202611-9988',
            reviewNotes: 'Final room inspection completed and settlement reference logged.',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.request.status, 'completed');
        assert.equal(data.data.request.settlementRef, 'SETTLE-202611-9988');
      } finally {
        MoveOutService.reviewMoveOutRequest = originalReview;
      }
    });

    it('should return anti-probing HTTP 404 for missing or out-of-scope move-out request', async () => {
      const originalGet = MoveOutService.getMoveOutRequestById;
      MoveOutService.getMoveOutRequestById = async () => {
        throw new MoveOutRequestNotFoundError('Move-out request not found.');
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests/${validMoveOutId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'MOVE_OUT_REQUEST_NOT_FOUND');
      } finally {
        MoveOutService.getMoveOutRequestById = originalGet;
      }
    });

    it('should allow student to cancel pending move-out request (HTTP 200)', async () => {
      const originalReview = MoveOutService.reviewMoveOutRequest;
      MoveOutService.reviewMoveOutRequest = async () => ({
        id: validMoveOutId,
        tenantId: validTenantId,
        propertyId: validPropertyId,
        requestedExitDate: new Date(),
        reason: 'Course completion',
        status: 'cancelled',
        reviewNotes: 'Cancelled by resident',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/move-out-requests/${validMoveOutId}/review`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'cancel',
            reviewNotes: 'Decided to extend stay',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.request.status, 'cancelled');
      } finally {
        MoveOutService.reviewMoveOutRequest = originalReview;
      }
    });
  });
});
