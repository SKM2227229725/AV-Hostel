/**
 * AV-Hostel Frontend Phase F8: Notifications, Support & System Audit Verification Tests
 * Authoritative Reference: AV-Hostel MVP SRS v1.1 §5.2, §13.1, §13.2, §13.3, Table 12, Table 14, Table 19, Table 20.
 *
 * Covers:
 * 1. Notifications API (GET, PATCH /api/v1/notifications, GET /unread-count, PATCH /read-all)
 * 2. Support Tickets API (POST, GET, PATCH /api/v1/support-tickets)
 * 3. System Audit Logs API & PII Redaction (GET /api/v1/audit-logs, GET /:id)
 * 4. Role Permissions & Scope Boundary Checks (Super Admin, Platform Manager, Owner, Warden, Student)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { notificationApi } from '../src/lib/notification-api';
import { supportApi } from '../src/lib/support-api';
import { auditApi } from '../src/lib/audit-api';
import {
  CreateSupportTicketPayload,
  UpdateSupportTicketPayload,
} from '../src/types/support';
import { checkPermission, SYSTEM_PERMISSIONS } from '../src/lib/permissions';
import { ROLE_KEYS } from '../src/types/auth';

describe('Frontend Phase F8: Notifications, Support & System Audit Logs', () => {
  const fakeToken = 'test-f8-clerk-token';

  describe('1. Notifications API (SRS §13.2, Table 12, Table 19)', () => {
    it('listNotifications should query GET /api/v1/notifications with read and type filters', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedHeaders: Record<string, string> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedHeaders = (init?.headers as Record<string, string>) || {};

          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'notif-1',
                  recipientUserId: 'user-101',
                  type: 'booking',
                  title: 'Booking Request Confirmed',
                  body: 'Your reservation for Green Valley Hostel room 201 is confirmed.',
                  entityType: 'Booking',
                  entityId: 'book-123',
                  isRead: false,
                  createdAt: '2026-11-23T00:00:00.000Z',
                },
              ],
              meta: {
                unreadCount: 1,
                pagination: {
                  page: 1,
                  limit: 20,
                  total: 1,
                  totalPages: 1,
                },
              },
            }),
          } as Response;
        };

        const res = await notificationApi.listNotifications(
          fakeToken,
          { read: false, type: 'booking' },
          ROLE_KEYS.STUDENT_TENANT
        );

        assert.ok(capturedUrl.includes('/api/v1/notifications'));
        assert.ok(capturedUrl.includes('read=false'));
        assert.ok(capturedUrl.includes('type=booking'));
        assert.strictEqual(capturedHeaders['Authorization'], `Bearer ${fakeToken}`);
        assert.strictEqual(capturedHeaders['X-Active-Role'], ROLE_KEYS.STUDENT_TENANT);

        assert.strictEqual(res.notifications.length, 1);
        assert.strictEqual(res.notifications[0].title, 'Booking Request Confirmed');
        assert.strictEqual(res.unreadCount, 1);
        assert.strictEqual(res.pagination.total, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('getUnreadCount should fetch GET /api/v1/notifications/unread-count', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { unreadCount: 5 },
            }),
          } as Response;
        };

        const res = await notificationApi.getUnreadCount(fakeToken);
        assert.ok(capturedUrl.includes('/api/v1/notifications/unread-count'));
        assert.strictEqual(res.unreadCount, 5);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('markAsRead and markAllAsRead should dispatch PATCH requests', async () => {
      const originalFetch = globalThis.fetch;
      let capturedReadSingleMethod = '';
      let capturedReadAllMethod = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          const u = url.toString();
          if (u.includes('/read-all')) {
            capturedReadAllMethod = init?.method || '';
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: { message: 'Marked 4 notifications as read.', count: 4 },
              }),
            } as Response;
          }
          if (u.includes('/notif-1/read')) {
            capturedReadSingleMethod = init?.method || '';
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  notification: {
                    id: 'notif-1',
                    isRead: true,
                    readAt: new Date().toISOString(),
                  },
                },
              }),
            } as Response;
          }
          throw new Error(`Unexpected call to ${u}`);
        };

        const singleRes = await notificationApi.markAsRead(fakeToken, 'notif-1');
        assert.strictEqual(capturedReadSingleMethod, 'PATCH');
        assert.strictEqual(singleRes.notification.isRead, true);

        const allRes = await notificationApi.markAllAsRead(fakeToken);
        assert.strictEqual(capturedReadAllMethod, 'PATCH');
        assert.strictEqual(allRes.count, 4);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('2. Support Tickets API (SRS §13.1, Table 8, Table 14)', () => {
    it('createTicket should post new support ticket to /api/v1/support-tickets', async () => {
      const originalFetch = globalThis.fetch;
      let capturedMethod = '';
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
          capturedMethod = init?.method || '';
          capturedBody = JSON.parse((init?.body as string) || '{}');

          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Support ticket submitted successfully.',
                ticket: {
                  id: 'spt-101',
                  ticketNumber: 'SPT-202611-9876',
                  ...capturedBody,
                  status: 'open',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const payload: CreateSupportTicketPayload = {
          subject: 'Payment verification delayed for Invoice #INV-102',
          description: 'Payment was transferred via UPI ref 123456789 but status remains unpaid.',
          category: 'payment',
          priority: 'high',
          scope: 'Pune',
        };

        const res = await supportApi.createTicket(fakeToken, payload, ROLE_KEYS.STUDENT_TENANT);
        assert.strictEqual(capturedMethod, 'POST');
        assert.strictEqual(capturedBody['subject'], 'Payment verification delayed for Invoice #INV-102');
        assert.strictEqual(capturedBody['category'], 'payment');
        assert.strictEqual(capturedBody['priority'], 'high');
        assert.strictEqual(res.ticket.id, 'spt-101');
        assert.strictEqual(res.ticket.status, 'open');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('listTickets should query tickets with status and category filters', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'spt-101',
                  ticketNumber: 'SPT-202611-9876',
                  subject: 'Payment verification delayed',
                  description: 'Payment transferred via UPI.',
                  category: 'payment',
                  priority: 'high',
                  status: 'open',
                  createdBy: 'user-1',
                  createdAt: '2026-11-23T00:00:00.000Z',
                  updatedAt: '2026-11-23T00:00:00.000Z',
                },
              ],
              meta: {
                pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
              },
            }),
          } as Response;
        };

        const res = await supportApi.listTickets(
          fakeToken,
          { status: 'open', category: 'payment' },
          ROLE_KEYS.PLATFORM_MANAGER
        );

        assert.ok(capturedUrl.includes('/api/v1/support-tickets'));
        assert.ok(capturedUrl.includes('status=open'));
        assert.ok(capturedUrl.includes('category=payment'));
        assert.strictEqual(res.tickets.length, 1);
        assert.strictEqual(res.tickets[0].ticketNumber, 'SPT-202611-9876');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('updateTicket should support staff resolution or user cancellation', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedBody = JSON.parse((init?.body as string) || '{}');

          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Support ticket updated successfully.',
                ticket: {
                  id: 'spt-101',
                  status: capturedBody['status'] as string,
                  resolutionNotes: capturedBody['resolutionNotes'] as string,
                  internalNotes: capturedBody['internalNotes'] as string,
                },
              },
            }),
          } as Response;
        };

        const updatePayload: UpdateSupportTicketPayload = {
          status: 'resolved',
          resolutionNotes: 'Verified offline transaction UTR 123456789. Invoice marked paid.',
          internalNotes: 'Confirmed with accounts team.',
        };

        const res = await supportApi.updateTicket(
          fakeToken,
          'spt-101',
          updatePayload,
          ROLE_KEYS.PLATFORM_MANAGER
        );

        assert.ok(capturedUrl.includes('/api/v1/support-tickets/spt-101'));
        assert.strictEqual(capturedBody['status'], 'resolved');
        assert.strictEqual(res.ticket.status, 'resolved');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('3. System Audit Logs API (SRS §13.3, Table 20)', () => {
    it('searchAuditLogs should query GET /api/v1/audit-logs with action and entity filters', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';
      let capturedHeaders: Record<string, string> = {};

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = url.toString();
          capturedHeaders = (init?.headers as Record<string, string>) || {};

          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: [
                {
                  id: 'audit-999',
                  actorId: 'usr-admin-1',
                  activeRole: 'super_admin',
                  action: 'property.verification.approve',
                  entityType: 'Property',
                  entityId: 'prop-abc-123',
                  scope: 'platform_all',
                  before: { status: 'unverified', bankDetails: '[REDACTED]' },
                  after: { status: 'verified', bankDetails: '[REDACTED]' },
                  ip: '127.0.0.1',
                  occurredAt: '2026-11-23T00:00:00.000Z',
                  actor: {
                    id: 'usr-admin-1',
                    displayName: 'Admin Officer',
                    email: 'admin@avhostel.internal',
                  },
                },
              ],
              meta: {
                pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
              },
            }),
          } as Response;
        };

        const res = await auditApi.searchAuditLogs(
          fakeToken,
          { action: 'property.verification.approve', entityType: 'Property' },
          ROLE_KEYS.SUPER_ADMIN
        );

        assert.ok(capturedUrl.includes('/api/v1/audit-logs'));
        assert.ok(capturedUrl.includes('action=property.verification.approve'));
        assert.ok(capturedUrl.includes('entityType=Property'));
        assert.strictEqual(capturedHeaders['Authorization'], `Bearer ${fakeToken}`);
        assert.strictEqual(capturedHeaders['X-Active-Role'], ROLE_KEYS.SUPER_ADMIN);

        assert.strictEqual(res.logs.length, 1);
        assert.strictEqual(res.logs[0].action, 'property.verification.approve');
        // PII Masking verification (SRS §13.3)
        assert.strictEqual(res.logs[0].before?.['bankDetails'], '[REDACTED]');
        assert.strictEqual(res.logs[0].after?.['bankDetails'], '[REDACTED]');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('getAuditLogById should retrieve single audit record detail', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                log: {
                  id: 'audit-999',
                  action: 'property.verification.approve',
                  activeRole: 'super_admin',
                  entityType: 'Property',
                  entityId: 'prop-abc-123',
                  occurredAt: '2026-11-23T00:00:00.000Z',
                },
              },
            }),
          } as Response;
        };

        const res = await auditApi.getAuditLogById(fakeToken, 'audit-999', ROLE_KEYS.SUPER_ADMIN);
        assert.ok(capturedUrl.includes('/api/v1/audit-logs/audit-999'));
        assert.strictEqual(res.log.id, 'audit-999');
        assert.strictEqual(res.log.action, 'property.verification.approve');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('4. Role Permissions & Scope Boundary Checks (SRS §5.2)', () => {
    it('Super Admin holds wildcard platform authority including audit logs and support', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.SUPER_ADMIN, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.SUPER_ADMIN, SYSTEM_PERMISSIONS.SUPPORT_TICKET_MANAGE),
        true
      );
    });

    it('Platform Manager has assigned scope audit and support management permissions', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.SUPPORT_TICKET_MANAGE),
        true
      );
    });

    it('Hostel Owner has owned-property audit view permissions', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW),
        true
      );
    });

    it('Warden and Student do NOT have platform audit view permissions', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW),
        false
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW),
        false
      );
    });
  });
});
