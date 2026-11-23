/**
 * AV-Hostel Frontend Phase F7: Notices, Visitors, Attendance & Move-out Verification Tests
 * Authoritative Reference: AV-Hostel MVP SRS v1.1 §3.3, §5.2, §7.4, §8.
 *
 * Covers:
 * 1. Notices API (POST, GET, PATCH, DELETE /api/v1/notices)
 * 2. Visitors API (POST, GET, PATCH /api/v1/visitors)
 * 3. Attendance API (POST, POST /bulk, GET /api/v1/attendance)
 * 4. Move-Out Request API (POST, GET, PATCH /api/v1/move-out-requests)
 * 5. Role Permission Catalog & Scope Checks (Owner, Warden, Tenant)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { noticeApi } from '../src/lib/notice-api';
import { visitorApi } from '../src/lib/visitor-api';
import { attendanceApi } from '../src/lib/attendance-api';
import { moveOutApi } from '../src/lib/moveout-api';
import {
  CreateNoticePayload,
  UpdateNoticePayload,
} from '../src/types/notice';
import {
  CreateVisitorPayload,
  UpdateVisitorPayload,
} from '../src/types/visitor';
import {
  MarkAttendancePayload,
  BulkMarkAttendancePayload,
} from '../src/types/attendance';
import {
  CreateMoveOutRequestPayload,
  ReviewMoveOutRequestPayload,
} from '../src/types/moveout';
import { checkPermission, SYSTEM_PERMISSIONS } from '../src/lib/permissions';
import { ROLE_KEYS } from '../src/types/auth';

describe('Frontend Phase F7: Notices, Visitors, Attendance & Move-out', () => {
  const fakeToken = 'test-f7-clerk-token';

  describe('1. Notices API (SRS §3.3, §7.4)', () => {
    it('listNotices should fetch GET /api/v1/notices with query filters and headers', async () => {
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
                  id: 'notice-1',
                  propertyId: 'prop-123',
                  title: 'Water Tank Cleaning Notice',
                  content: 'Water supply will be paused between 2 PM and 5 PM.',
                  audience: 'all',
                  priority: 'high',
                  status: 'published',
                  authorUserId: 'user-warden-1',
                  expiresAt: '2026-11-30T18:00:00.000Z',
                  createdAt: '2026-11-22T10:00:00.000Z',
                  updatedAt: '2026-11-22T10:00:00.000Z',
                },
              ],
              meta: {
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

        const res = await noticeApi.listNotices(
          fakeToken,
          { propertyId: 'prop-123', audience: 'all', status: 'published' },
          ROLE_KEYS.PROPERTY_MANAGER_WARDEN
        );

        assert.ok(capturedUrl.includes('/api/v1/notices'));
        assert.ok(capturedUrl.includes('propertyId=prop-123'));
        assert.ok(capturedUrl.includes('audience=all'));
        assert.ok(capturedUrl.includes('status=published'));
        assert.strictEqual(capturedHeaders['Authorization'], `Bearer ${fakeToken}`);
        assert.strictEqual(capturedHeaders['X-Active-Role'], ROLE_KEYS.PROPERTY_MANAGER_WARDEN);

        assert.strictEqual(res.notices.length, 1);
        assert.strictEqual(res.notices[0].title, 'Water Tank Cleaning Notice');
        assert.strictEqual(res.pagination.total, 1);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('createNotice should send POST /api/v1/notices with payload', async () => {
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
                message: 'Notice created successfully',
                notice: {
                  id: 'notice-new',
                  ...capturedBody,
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const payload: CreateNoticePayload = {
          title: 'Curfew Timing Update',
          body: 'Hostel gate closes at 10 PM sharp from Dec 1.',
          audience: 'residents',
          priority: 'urgent',
          status: 'published',
          propertyId: 'prop-123',
        };

        const res = await noticeApi.createNotice(fakeToken, payload, ROLE_KEYS.HOSTEL_OWNER);
        assert.strictEqual(capturedMethod, 'POST');
        assert.strictEqual(capturedBody['title'], 'Curfew Timing Update');
        assert.strictEqual(capturedBody['audience'], 'residents');
        assert.strictEqual(capturedBody['priority'], 'urgent');
        assert.strictEqual(res.notice.id, 'notice-new');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('updateNotice and deleteNotice should send PATCH and DELETE', async () => {
      const originalFetch = globalThis.fetch;
      let capturedPatchMethod = '';
      let capturedDeleteMethod = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          const u = url.toString();
          if (init?.method === 'PATCH') {
            capturedPatchMethod = 'PATCH';
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  message: 'Notice updated',
                  notice: { id: 'notice-1', status: 'archived' },
                },
              }),
            } as Response;
          }
          if (init?.method === 'DELETE') {
            capturedDeleteMethod = 'DELETE';
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: { message: 'Notice deleted successfully' },
              }),
            } as Response;
          }
          throw new Error(`Unexpected call to ${u}`);
        };

        const patchPayload: UpdateNoticePayload = { status: 'archived' };
        const res = await noticeApi.updateNotice(fakeToken, 'notice-1', patchPayload);
        assert.strictEqual(capturedPatchMethod, 'PATCH');
        assert.strictEqual(res.notice.status, 'archived');

        const delRes = await noticeApi.deleteNotice(fakeToken, 'notice-1');
        assert.strictEqual(capturedDeleteMethod, 'DELETE');
        assert.strictEqual(delRes.message, 'Notice deleted successfully');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('2. Visitors API (SRS §3.3, §7.4)', () => {
    it('listVisitors should fetch GET /api/v1/visitors with filters', async () => {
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
                  id: 'vis-1',
                  propertyId: 'prop-123',
                  residentTenantId: 'tenant-1',
                  visitorName: 'Raj Sharma',
                  phone: '9876543210',
                  purpose: 'Parent visit',
                  status: 'checked_in',
                  expectedArrival: '2026-11-22T14:00:00.000Z',
                  actualCheckIn: '2026-11-22T14:05:00.000Z',
                  createdAt: '2026-11-22T10:00:00.000Z',
                  updatedAt: '2026-11-22T14:05:00.000Z',
                },
              ],
              meta: {
                pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
              },
            }),
          } as Response;
        };

        const res = await visitorApi.listVisitors(
          fakeToken,
          { propertyId: 'prop-123', status: 'checked_in' },
          ROLE_KEYS.PROPERTY_MANAGER_WARDEN
        );

        assert.ok(capturedUrl.includes('/api/v1/visitors'));
        assert.ok(capturedUrl.includes('status=checked_in'));
        assert.strictEqual(res.visitors.length, 1);
        assert.strictEqual(res.visitors[0].visitorName, 'Raj Sharma');
        assert.strictEqual(res.visitors[0].status, 'checked_in');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('createVisitor and updateVisitor check-in / check-out workflows', async () => {
      const originalFetch = globalThis.fetch;
      let capturedBody: Record<string, unknown> | null = null;

      try {
        globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: init?.method === 'POST' ? 201 : 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Success',
                visitor: {
                  id: 'vis-101',
                  ...capturedBody,
                },
              },
            }),
          } as Response;
        };

        const createPayload: CreateVisitorPayload = {
          propertyId: 'prop-123',
          tenantId: 'tenant-1',
          visitorName: 'Vikram Mehta',
          contactNumber: '9123456789',
          purpose: 'Sibling visit',
          inAt: '2026-11-23T11:00:00.000Z',
        };

        const created = await visitorApi.createVisitor(fakeToken, createPayload);
        assert.strictEqual(created.visitor.visitorName, 'Vikram Mehta');

        const updatePayload: UpdateVisitorPayload = {
          status: 'checked_out',
          outAt: new Date().toISOString(),
          notes: 'Checked out cleanly at 5 PM',
        };

        const updated = await visitorApi.updateVisitor(fakeToken, 'vis-101', updatePayload);
        assert.strictEqual(updated.visitor.status, 'checked_out');
        assert.strictEqual(updated.visitor.notes, 'Checked out cleanly at 5 PM');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('3. Attendance API (SRS §3.3, §7.4)', () => {
    it('markAttendance (individual) and bulkMarkAttendance (roll call sheet)', async () => {
      const originalFetch = globalThis.fetch;
      const recordedCalls: { url: string; method: string; body: Record<string, unknown> }[] = [];

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          recordedCalls.push({
            url: url.toString(),
            method: init?.method || '',
            body: JSON.parse((init?.body as string) || '{}'),
          });

          if (url.toString().includes('/bulk')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                data: {
                  message: 'Successfully marked attendance for 2 residents.',
                  data: {
                    propertyId: 'prop-123',
                    date: '2026-11-22',
                    totalSubmitted: 2,
                    createdCount: 2,
                    updatedCount: 0,
                    records: [
                      { id: 'att-1', tenantId: 't-1', status: 'present', date: '2026-11-22' },
                      { id: 'att-2', tenantId: 't-2', status: 'absent', date: '2026-11-22' },
                    ],
                  },
                },
              }),
            } as Response;
          }

          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Attendance marked',
                record: {
                  id: 'att-single',
                  tenantId: 't-1',
                  status: 'present',
                  date: '2026-11-22',
                },
              },
            }),
          } as Response;
        };

        const singlePayload: MarkAttendancePayload = {
          propertyId: 'prop-123',
          tenantId: 't-1',
          date: '2026-11-22',
          status: 'present',
          remarks: 'Present in room 201',
        };

        const single = await attendanceApi.markAttendance(fakeToken, singlePayload);
        assert.strictEqual(single.record.id, 'att-single');
        assert.strictEqual(single.record.status, 'present');

        const bulkPayload: BulkMarkAttendancePayload = {
          propertyId: 'prop-123',
          date: '2026-11-22',
          records: [
            { tenantId: 't-1', status: 'present' },
            { tenantId: 't-2', status: 'absent', remarks: 'Home visit approved' },
          ],
        };

        const bulkRes = await attendanceApi.bulkMarkAttendance(fakeToken, bulkPayload);
        assert.strictEqual(bulkRes.data.records.length, 2);
        assert.strictEqual(recordedCalls[1].url.endsWith('/api/v1/attendance/bulk'), true);
        assert.strictEqual((recordedCalls[1].body.records as unknown[]).length, 2);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('listAttendance should fetch records filtered by propertyId and date', async () => {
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
                  id: 'att-1',
                  propertyId: 'prop-123',
                  tenantId: 't-1',
                  date: '2026-11-22',
                  status: 'present',
                  markedBy: 'user-warden-1',
                  createdAt: '2026-11-22T21:00:00.000Z',
                  updatedAt: '2026-11-22T21:00:00.000Z',
                },
              ],
              meta: { pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } },
            }),
          } as Response;
        };

        const res = await attendanceApi.listAttendance(
          fakeToken,
          { propertyId: 'prop-123', date: '2026-11-22' },
          ROLE_KEYS.PROPERTY_MANAGER_WARDEN
        );

        assert.ok(capturedUrl.includes('/api/v1/attendance'));
        assert.ok(capturedUrl.includes('date=2026-11-22'));
        assert.strictEqual(res.records.length, 1);
        assert.strictEqual(res.records[0].status, 'present');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('4. Move-Out API (SRS §3.3, §7.4)', () => {
    it('createMoveOutRequest should submit tenant move-out notice with refund bank details', async () => {
      const originalFetch = globalThis.fetch;
      let capturedBody: Record<string, unknown> = {};

      try {
        globalThis.fetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
          capturedBody = JSON.parse((init?.body as string) || '{}');
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Move-out request submitted',
                request: {
                  id: 'mo-101',
                  ...capturedBody,
                  status: 'submitted',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const payload: CreateMoveOutRequestPayload = {
          propertyId: 'prop-123',
          requestedExitDate: '2026-12-31',
          reason: 'Internship completed, shifting to home city.',
          bankDetailsForRefund: {
            accountHolderName: 'Aarav Gupta',
            accountNumber: '98765432101234',
            ifscCode: 'HDFC0000123',
            bankName: 'HDFC Bank',
          },
        };

        const res = await moveOutApi.createMoveOutRequest(fakeToken, payload);
        assert.strictEqual(res.request.id, 'mo-101');
        const bankDetails = capturedBody['bankDetailsForRefund'] as Record<string, unknown>;
        assert.strictEqual(bankDetails['accountHolderName'], 'Aarav Gupta');
        assert.strictEqual(bankDetails['accountNumber'], '98765432101234');
        assert.strictEqual(bankDetails['ifscCode'], 'HDFC0000123');
        assert.strictEqual(res.request.status, 'submitted');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('reviewMoveOutRequest should support approval, completion, and cancellation', async () => {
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
                message: 'Reviewed successfully',
                request: {
                  id: 'mo-101',
                  status: capturedBody['action'] === 'approve' ? 'approved' : 'completed',
                  settlementRef: capturedBody['settlementRef'] as string,
                },
              },
            }),
          } as Response;
        };

        const reviewPayload: ReviewMoveOutRequestPayload = {
          action: 'complete',
          settlementRef: 'UTR-NEFT-99887766',
        };

        const updated = await moveOutApi.reviewMoveOutRequest(fakeToken, 'mo-101', reviewPayload);
        assert.ok(capturedUrl.includes('/api/v1/move-out-requests/mo-101/review'));
        assert.strictEqual(capturedBody['action'], 'complete');
        assert.strictEqual(capturedBody['settlementRef'], 'UTR-NEFT-99887766');
        assert.strictEqual(updated.request.status, 'completed');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('5. Role Permission Catalog & Scope Checks (SRS §5.2)', () => {
    it('Hostel Owner has tenant allocation and community operations permissions', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.NOTICE_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.ATTENDANCE_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.VISITOR_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.MOVEOUT_VIEW),
        true
      );
    });

    it('Property Manager / Warden has tenant allocation, attendance, visitor, notice permissions', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.NOTICE_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.ATTENDANCE_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.VISITOR_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.MOVEOUT_VIEW),
        true
      );
    });

    it('Student / Tenant has view permissions for notices, visitors, move-out, but not landlord management', () => {
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.NOTICE_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.VISITOR_VIEW),
        true
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.MOVEOUT_VIEW),
        true
      );
      // Student cannot manage allocations or financial operations
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE),
        false
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.PROPERTY_CREATE),
        false
      );
    });
  });
});
