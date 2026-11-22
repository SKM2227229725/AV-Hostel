import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  NotificationService,
  NotificationNotFoundError,
} from '../src/modules/notifications/services/notification.service';
import {
  SupportService,
  SupportTicketNotFoundError,
  UnauthorizedSupportActionError,
} from '../src/modules/support/services/support.service';
import {
  AuditService,
  AuditLogNotFoundError,
} from '../src/modules/audit/services/audit.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Notifications, Support & Audit (Phase 8)', () => {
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
          sessionId: 'test_session_phase8',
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
  const studentClerkId = 'clerk_student_p8_1';
  const otherStudentUserId = '507f1f77bcf86cd799439099';
  const managerUserId = '609b1f77bcf86cd799439022';
  const managerClerkId = 'clerk_manager_p8_1';
  const superAdminUserId = '609b1f77bcf86cd799439000';
  const superAdminClerkId = 'clerk_admin_p8_1';

  const validNotificationId = '909b1f77bcf86cd799439011';
  const validTicketId = '909b1f77bcf86cd799439022';
  const validAuditLogId = '909b1f77bcf86cd799439033';

  function createStudentContext(): UserAuthorizationContext {
    return {
      internalUserId: studentUserId,
      clerkUserId: studentClerkId,
      email: 'student.p8@example.com',
      displayName: 'Student P8 User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT_TENANT,
      activeRoleAssignment: {
        assignmentId: 'assign_student_p8',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_p8',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
      ],
      explicitGrants: new Map(),
    };
  }

  function createManagerContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.AUDIT_LOGS_VIEW, { effect: 'allow' });

    return {
      internalUserId: managerUserId,
      clerkUserId: managerClerkId,
      email: 'manager.p8@example.com',
      displayName: 'Platform Manager P8',
      userStatus: 'active',
      activeRole: ROLE_KEYS.PLATFORM_MANAGER,
      activeRoleAssignment: {
        assignmentId: 'assign_manager_p8',
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        roleName: 'Platform Manager',
        scopeType: 'assigned_city',
        scopeIds: ['Bangalore', 'Mysore'],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_manager_p8',
          roleKey: ROLE_KEYS.PLATFORM_MANAGER,
          roleName: 'Platform Manager',
          scopeType: 'assigned_city',
          scopeIds: ['Bangalore', 'Mysore'],
        },
      ],
      explicitGrants: grants,
    };
  }

  function createSuperAdminContext(): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.AUDIT_LOGS_VIEW, { effect: 'allow' });

    return {
      internalUserId: superAdminUserId,
      clerkUserId: superAdminClerkId,
      email: 'superadmin.p8@example.com',
      displayName: 'Super Admin P8',
      userStatus: 'active',
      activeRole: ROLE_KEYS.SUPER_ADMIN,
      activeRoleAssignment: {
        assignmentId: 'assign_admin_p8',
        roleKey: ROLE_KEYS.SUPER_ADMIN,
        roleName: 'AV Platform Super Admin',
        scopeType: 'platform_all',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_admin_p8',
          roleKey: ROLE_KEYS.SUPER_ADMIN,
          roleName: 'AV Platform Super Admin',
          scopeType: 'platform_all',
          scopeIds: [],
        },
      ],
      explicitGrants: grants,
    };
  }

  // ==========================================
  // SECTION 1: NOTIFICATIONS API TESTS
  // ==========================================
  describe('1. In-App Notifications API (SRS §13.1, Table 12, Table 19)', () => {
    it('should list notifications for current user with pagination (HTTP 200)', async () => {
      const originalList = NotificationService.listUserNotifications;
      NotificationService.listUserNotifications = async () => ({
        notifications: [
          {
            id: validNotificationId,
            recipientUserId: studentUserId,
            type: 'booking',
            title: 'Booking Confirmed',
            body: 'Your booking request for Room 101 has been confirmed.',
            entityType: 'Booking',
            entityId: '709b1f77bcf86cd799439033',
            readAt: null,
            isRead: false,
            createdAt: new Date(),
          },
        ],
        unreadCount: 1,
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notifications`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
        assert.equal(data.data[0].title, 'Booking Confirmed');
        assert.equal(data.meta.unreadCount, 1);
      } finally {
        NotificationService.listUserNotifications = originalList;
      }
    });

    it('should return unread notification count (HTTP 200)', async () => {
      const originalCount = NotificationService.getUnreadCount;
      NotificationService.getUnreadCount = async () => 3;

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notifications/unread-count`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.unreadCount, 3);
      } finally {
        NotificationService.getUnreadCount = originalCount;
      }
    });

    it('should mark single notification as read (HTTP 200)', async () => {
      const originalMark = NotificationService.markAsRead;
      NotificationService.markAsRead = async () => ({
        id: validNotificationId,
        recipientUserId: studentUserId,
        type: 'payment',
        title: 'Rent Receipt Issued',
        body: 'Payment verified.',
        readAt: new Date(),
        isRead: true,
        createdAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/notifications/${validNotificationId}/read`,
          { method: 'PATCH' }
        );
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.notification.isRead, true);
      } finally {
        NotificationService.markAsRead = originalMark;
      }
    });

    it('should return anti-probing HTTP 404 when marking foreign/missing notification', async () => {
      const originalMark = NotificationService.markAsRead;
      NotificationService.markAsRead = async () => {
        throw new NotificationNotFoundError();
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(
          `http://127.0.0.1:${port}/api/v1/notifications/${validNotificationId}/read`,
          { method: 'PATCH' }
        );
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'NOTIFICATION_NOT_FOUND');
      } finally {
        NotificationService.markAsRead = originalMark;
      }
    });

    it('should mark all notifications as read (HTTP 200)', async () => {
      const originalMarkAll = NotificationService.markAllAsRead;
      NotificationService.markAllAsRead = async () => ({ count: 5 });

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/notifications/read-all`, {
          method: 'PATCH',
        });
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.count, 5);
      } finally {
        NotificationService.markAllAsRead = originalMarkAll;
      }
    });
  });

  // ==========================================
  // SECTION 2: SUPPORT TICKETS API TESTS
  // ==========================================
  describe('2. Support Tickets API (SRS Table 8, Table 14, Table 26)', () => {
    it('should allow user to submit a support ticket (HTTP 201)', async () => {
      const originalCreate = SupportService.createTicket;
      SupportService.createTicket = async (_ctx, dto) => ({
        id: validTicketId,
        ticketNumber: 'SPT-202611-1001',
        createdBy: studentUserId,
        subject: dto.subject,
        description: dto.description,
        category: dto.category,
        priority: dto.priority || 'medium',
        status: 'open',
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

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/support-tickets`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: 'Unable to download rent invoice PDF',
            description: 'Getting a network timeout when clicking download agreement button.',
            category: 'technical',
            priority: 'high',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 201);
        assert.equal(data.success, true);
        assert.equal(data.data.ticket.ticketNumber, 'SPT-202611-1001');
        assert.equal(data.data.ticket.status, 'open');
      } finally {
        SupportService.createTicket = originalCreate;
      }
    });

    it('should list support tickets scoped to caller (HTTP 200)', async () => {
      const originalList = SupportService.listTickets;
      SupportService.listTickets = async () => ({
        tickets: [
          {
            id: validTicketId,
            ticketNumber: 'SPT-202611-1001',
            createdBy: studentUserId,
            subject: 'Invoice Issue',
            description: 'Invoice details mismatch.',
            category: 'payment',
            priority: 'medium',
            status: 'open',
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

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/support-tickets`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
      } finally {
        SupportService.listTickets = originalList;
      }
    });

    it('should retrieve single support ticket detail (HTTP 200)', async () => {
      const originalGet = SupportService.getTicketById;
      SupportService.getTicketById = async () => ({
        id: validTicketId,
        ticketNumber: 'SPT-202611-1001',
        createdBy: studentUserId,
        subject: 'Invoice Issue',
        description: 'Invoice details mismatch.',
        category: 'payment',
        priority: 'medium',
        status: 'open',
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

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/support-tickets/${validTicketId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.ticket.ticketNumber, 'SPT-202611-1001');
      } finally {
        SupportService.getTicketById = originalGet;
      }
    });

    it('should allow Platform Staff to update ticket status and notes (HTTP 200)', async () => {
      const originalUpdate = SupportService.updateTicket;
      SupportService.updateTicket = async () => ({
        id: validTicketId,
        ticketNumber: 'SPT-202611-1001',
        createdBy: studentUserId,
        subject: 'Invoice Issue',
        description: 'Invoice details mismatch.',
        category: 'payment',
        priority: 'high',
        status: 'resolved',
        resolutionNotes: 'PDF regenerated and sent to tenant email.',
        resolvedBy: managerUserId,
        resolvedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: managerUserId,
          userContext: createManagerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/support-tickets/${validTicketId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'resolved',
            resolutionNotes: 'PDF regenerated and sent to tenant email.',
          }),
        });

        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.ticket.status, 'resolved');
      } finally {
        SupportService.updateTicket = originalUpdate;
      }
    });

    it('should return anti-probing HTTP 404 for missing or out-of-scope support ticket', async () => {
      const originalGet = SupportService.getTicketById;
      SupportService.getTicketById = async () => {
        throw new SupportTicketNotFoundError();
      };

      try {
        const app = createTestApp({
          userId: studentUserId,
          userContext: createStudentContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/support-tickets/${validTicketId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'SUPPORT_TICKET_NOT_FOUND');
      } finally {
        SupportService.getTicketById = originalGet;
      }
    });
  });

  // ==========================================
  // SECTION 3: AUDIT LOGGING API TESTS
  // ==========================================
  describe('3. Audit Logging API (SRS §13.3, Table 11, Table 20, Table 26)', () => {
    it('should allow Super Admin / Platform Manager to query audit logs (HTTP 200)', async () => {
      const originalQuery = AuditService.queryAuditLogs;
      AuditService.queryAuditLogs = async () => ({
        logs: [
          {
            id: validAuditLogId,
            actorId: superAdminUserId,
            activeRole: ROLE_KEYS.SUPER_ADMIN,
            action: 'user.suspend',
            entityType: 'User',
            entityId: studentUserId,
            scope: 'platform',
            reason: 'Terms of service violation',
            before: { status: 'active' },
            after: { status: 'suspended' },
            occurredAt: new Date(),
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      try {
        const app = createTestApp({
          userId: superAdminUserId,
          userContext: createSuperAdminContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/audit-logs?entityType=User`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.length, 1);
        assert.equal(data.data[0].action, 'user.suspend');
      } finally {
        AuditService.queryAuditLogs = originalQuery;
      }
    });

    it('should reject unauthorized role (e.g. Student) from viewing audit logs with HTTP 403', async () => {
      const app = createTestApp({
        userId: studentUserId,
        userContext: createStudentContext(),
      });
      const server = app.listen(0);
      const port = (server.address() as any).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/v1/audit-logs`);
      server.close();

      assert.equal(response.status, 403);
    });

    it('should retrieve single audit record detail (HTTP 200)', async () => {
      const originalGet = AuditService.getAuditLogById;
      AuditService.getAuditLogById = async () => ({
        id: validAuditLogId,
        actorId: superAdminUserId,
        activeRole: ROLE_KEYS.SUPER_ADMIN,
        action: 'property.verification.approve',
        entityType: 'Property',
        entityId: '709b1f77bcf86cd799439033',
        scope: 'Bangalore',
        reason: 'Physical inspection and title verification verified.',
        occurredAt: new Date(),
      });

      try {
        const app = createTestApp({
          userId: superAdminUserId,
          userContext: createSuperAdminContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/audit-logs/${validAuditLogId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.data.log.action, 'property.verification.approve');
      } finally {
        AuditService.getAuditLogById = originalGet;
      }
    });

    it('should verify automatic redaction of sensitive credentials and bank details in audit records', () => {
      const sensitivePayload = {
        displayName: 'John Doe',
        password: 'SuperSecretPassword123!',
        clerkToken: 'sess_secret_token_abc',
        bankDetails: {
          accountNumber: '998877665544',
          ifscCode: 'HDFC0001234',
        },
        regularField: 'safe data',
      };

      const redacted = AuditService.redactSensitiveData(sensitivePayload);

      assert.equal(redacted?.displayName, 'John Doe');
      assert.equal(redacted?.regularField, 'safe data');
      assert.equal(redacted?.password, '[REDACTED]');
      assert.equal(redacted?.clerkToken, '[REDACTED]');
      assert.equal(redacted?.bankDetails, '[REDACTED]');
    });

    it('should return anti-probing HTTP 404 for out-of-scope or missing audit record', async () => {
      const originalGet = AuditService.getAuditLogById;
      AuditService.getAuditLogById = async () => {
        throw new AuditLogNotFoundError();
      };

      try {
        const app = createTestApp({
          userId: managerUserId,
          userContext: createManagerContext(),
        });
        const server = app.listen(0);
        const port = (server.address() as any).port;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1/audit-logs/${validAuditLogId}`);
        const data: any = await response.json();
        server.close();

        assert.equal(response.status, 404);
        assert.equal(data.error.code, 'AUDIT_LOG_NOT_FOUND');
      } finally {
        AuditService.getAuditLogById = originalGet;
      }
    });
  });
});
