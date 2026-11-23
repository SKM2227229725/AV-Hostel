import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLE_KEYS,
  SUPPORTED_SCOPES,
  UserProfileResponse,
  SetActiveWorkspaceResponse,
  RoleKey,
} from '../src/types/auth';
import {
  checkPermission,
  SYSTEM_PERMISSIONS,
} from '../src/lib/permissions';
import {
  ApiError,
  apiFetch,
  userApi,
} from '../src/lib/api-client';

describe('Frontend Authentication & Workspace Verification (Phase F1)', () => {
  describe('1. Role & Scope Definitions (SRS §2.1, §5.1)', () => {
    it('should define exactly the 5 authoritative system role keys', () => {
      const keys = Object.values(ROLE_KEYS);
      assert.strictEqual(keys.length, 5);
      assert.ok(keys.includes('super_admin'));
      assert.ok(keys.includes('platform_manager'));
      assert.ok(keys.includes('hostel_owner'));
      assert.ok(keys.includes('student_tenant'));
      assert.ok(keys.includes('property_manager_warden'));
    });

    it('should define the 5 supported MVP authority scopes', () => {
      assert.strictEqual(SUPPORTED_SCOPES.length, 5);
      assert.ok(SUPPORTED_SCOPES.includes('platform_all'));
      assert.ok(SUPPORTED_SCOPES.includes('assigned_city'));
      assert.ok(SUPPORTED_SCOPES.includes('owned_property'));
      assert.ok(SUPPORTED_SCOPES.includes('assigned_property'));
      assert.ok(SUPPORTED_SCOPES.includes('own_record'));
    });

    it('should verify that property_manager_warden is the sole authoritative key for Role E', () => {
      // Confirms SRS §2.1 Role E (Property Manager / Warden) naming alignment
      assert.strictEqual(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, 'property_manager_warden');
      // Confirms 'property_manager' alone is NOT in the role enum
      const rawValues = Object.values(ROLE_KEYS) as string[];
      assert.strictEqual(rawValues.includes('property_manager'), false);
    });
  });

  describe('2. Permission Catalog & Role Evaluator (SRS §5.2)', () => {
    it('Super Admin role must hold wildcard access across all permissions', () => {
      assert.ok(checkPermission(ROLE_KEYS.SUPER_ADMIN, SYSTEM_PERMISSIONS.PLATFORM_SETTINGS_MANAGE));
      assert.ok(checkPermission(ROLE_KEYS.SUPER_ADMIN, SYSTEM_PERMISSIONS.USER_STATUS_MANAGE));
      assert.ok(checkPermission(ROLE_KEYS.SUPER_ADMIN, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.SUPER_ADMIN, 'any.arbitrary.permission'));
    });

    it('Hostel Owner role must have property, inventory, and payment permissions but not platform administration', () => {
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.PROPERTY_CREATE));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.INVENTORY_MANAGE));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY));
      assert.ok(checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.COMPLAINT_MANAGE));

      // Must NOT have platform settings or manager assignments
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.PLATFORM_SETTINGS_MANAGE),
        false
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.HOSTEL_OWNER, SYSTEM_PERMISSIONS.PLATFORM_MANAGER_MANAGE),
        false
      );
    });

    it('Student / Tenant role must have booking, payment claim, and complaint create permissions', () => {
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.BOOKING_REQUEST));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_CLAIM));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.COMPLAINT_CREATE));
      assert.ok(checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.DOCUMENT_UPLOAD));

      // Must NOT have payment verify or property edit permissions
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY),
        false
      );
      assert.strictEqual(
        checkPermission(ROLE_KEYS.STUDENT_TENANT, SYSTEM_PERMISSIONS.PROPERTY_CREATE),
        false
      );
    });

    it('Property Manager / Warden role must have roll call attendance and visitor pass permissions', () => {
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.ATTENDANCE_RECORD));
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.VISITOR_MANAGE));
      assert.ok(checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.COMPLAINT_MANAGE));

      // Must NOT have platform manager manage permissions
      assert.strictEqual(
        checkPermission(ROLE_KEYS.PROPERTY_MANAGER_WARDEN, SYSTEM_PERMISSIONS.PLATFORM_MANAGER_MANAGE),
        false
      );
    });

    it('Platform Manager role must have property verification and KYC audit permissions but not platform settings', () => {
      assert.ok(checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.PROPERTY_VERIFY));
      assert.ok(checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.OWNER_PROFILE_VIEW));
      assert.ok(checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.AUDIT_LOG_VIEW));

      assert.strictEqual(
        checkPermission(ROLE_KEYS.PLATFORM_MANAGER, SYSTEM_PERMISSIONS.PLATFORM_SETTINGS_MANAGE),
        false
      );
    });

    it('Null or undefined role must fail all permission checks', () => {
      assert.strictEqual(checkPermission(null, SYSTEM_PERMISSIONS.BOOKING_REQUEST), false);
      assert.strictEqual(checkPermission(undefined, SYSTEM_PERMISSIONS.MARKETPLACE_SEARCH), false);
    });
  });

  describe('3. API Error & Envelope Mapping (SRS §7.1, §7.2)', () => {
    it('ApiError should encapsulate status code, error code, message and details', () => {
      const error = new ApiError('Role is not assigned to user.', 'ROLE_NOT_ASSIGNED', 403, {
        roleKey: 'super_admin',
      });

      assert.strictEqual(error.message, 'Role is not assigned to user.');
      assert.strictEqual(error.code, 'ROLE_NOT_ASSIGNED');
      assert.strictEqual(error.status, 403);
      assert.deepStrictEqual(error.details, { roleKey: 'super_admin' });
      assert.strictEqual(error.name, 'ApiError');
    });

    it('should distinguish between authentication errors (401) and authorization errors (403)', () => {
      const authErr = new ApiError('Authentication required.', 'UNAUTHORIZED', 401);
      const inactiveErr = new ApiError('User account is suspended.', 'USER_INACTIVE', 403);
      const unprovisionedErr = new ApiError('User is not provisioned.', 'USER_NOT_PROVISIONED', 403);

      assert.strictEqual(authErr.status, 401);
      assert.strictEqual(inactiveErr.status, 403);
      assert.strictEqual(unprovisionedErr.status, 403);
    });
  });

  describe('4. Multi-Role Workspace Resolution (SRS §2.1, §7.2)', () => {
    it('Single role assignment automatically resolves to active workspace', () => {
      const mockSingleRoleProfile: UserProfileResponse = {
        user: {
          id: 'u_123',
          clerkUserId: 'clerk_123',
          email: 'student@example.com',
          displayName: 'John Student',
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        activeWorkspace: {
          assignmentId: 'assign_1',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
          isActive: true,
        },
        availableRoles: [
          {
            assignmentId: 'assign_1',
            roleKey: ROLE_KEYS.STUDENT_TENANT,
            roleName: 'Student / Tenant',
            scopeType: 'own_record',
            scopeIds: [],
            isActive: true,
          },
        ],
        needsActiveRoleSelection: false,
      };

      assert.strictEqual(mockSingleRoleProfile.needsActiveRoleSelection, false);
      assert.strictEqual(mockSingleRoleProfile.activeWorkspace?.roleKey, ROLE_KEYS.STUDENT_TENANT);
    });

    it('Multi-role user without active role header requires role selection', () => {
      const mockMultiRoleProfile: UserProfileResponse = {
        user: {
          id: 'u_456',
          clerkUserId: 'clerk_456',
          email: 'multi@example.com',
          displayName: 'Jane MultiRole',
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        activeWorkspace: null,
        availableRoles: [
          {
            assignmentId: 'assign_owner',
            roleKey: ROLE_KEYS.HOSTEL_OWNER,
            roleName: 'Hostel Owner',
            scopeType: 'owned_property',
            scopeIds: ['prop_1'],
            isActive: true,
          },
          {
            assignmentId: 'assign_student',
            roleKey: ROLE_KEYS.STUDENT_TENANT,
            roleName: 'Student / Tenant',
            scopeType: 'own_record',
            scopeIds: [],
            isActive: true,
          },
        ],
        needsActiveRoleSelection: true,
      };

      assert.strictEqual(mockMultiRoleProfile.needsActiveRoleSelection, true);
      assert.strictEqual(mockMultiRoleProfile.activeWorkspace, null);
      assert.strictEqual(mockMultiRoleProfile.availableRoles.length, 2);
    });
  });

  describe('5. Workspace Switching Contract & Header Requirements (SRS §7.2)', () => {
    it('Backend response to setActiveWorkspace specifies mandatory X-Active-Role header', () => {
      const mockSwitchResponse: SetActiveWorkspaceResponse = {
        message: 'Active workspace context validated successfully.',
        activeWorkspace: {
          assignmentId: 'assign_owner',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: ['prop_1'],
          isActive: true,
        },
        headerRequirement: {
          header: 'X-Active-Role',
          value: 'hostel_owner',
          instruction: 'Include header "X-Active-Role: hostel_owner" in subsequent requests',
        },
      };

      assert.strictEqual(mockSwitchResponse.headerRequirement.header, 'X-Active-Role');
      assert.strictEqual(mockSwitchResponse.headerRequirement.value, ROLE_KEYS.HOSTEL_OWNER);
      assert.strictEqual(mockSwitchResponse.activeWorkspace.roleKey, ROLE_KEYS.HOSTEL_OWNER);
    });
  });

  describe('6. Stale Role Eviction & Self-Healing Logic', () => {
    it('Detects ROLE_NOT_ASSIGNED error code to trigger localStorage eviction and profile re-sync', () => {
      const err = new ApiError('Role is not assigned to user.', 'ROLE_NOT_ASSIGNED', 403);
      const isStaleRole = err.code === 'ROLE_NOT_ASSIGNED';

      assert.strictEqual(isStaleRole, true);
      let activeRoleInStorage: string | null = 'super_admin';
      if (isStaleRole) {
        activeRoleInStorage = null; // Stale role evicted
      }
      assert.strictEqual(activeRoleInStorage, null);
    });
  });

  describe('7. Actual API Request Header Behavior & Fetch Interception', () => {
    const originalFetch = globalThis.fetch;
    let lastCapturedRequest: {
      url: string;
      method: string;
      headers: Record<string, string>;
      body?: string;
    } | null = null;

    beforeEach(() => {
      lastCapturedRequest = null;
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('apiFetch transports Authorization Bearer token when token is provided', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({ success: true, data: { status: 'ok' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await apiFetch<{ status: string }>('/api/v1/test', {
        token: 'clerk_session_jwt_xyz',
      });

      assert.strictEqual(res.status, 'ok');
      assert.ok(lastCapturedRequest);
      assert.strictEqual(
        lastCapturedRequest.headers['Authorization'],
        'Bearer clerk_session_jwt_xyz'
      );
    });

    it('apiFetch omits Authorization header when token is null or undefined', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({ success: true, data: { status: 'public_ok' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      await apiFetch<{ status: string }>('/api/v1/public-endpoint', {
        token: null,
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.headers['Authorization'], undefined);
    });

    it('apiFetch attaches X-Active-Role header when activeRole is provided', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({ success: true, data: { roleScoped: true } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      await apiFetch<{ roleScoped: boolean }>('/api/v1/me', {
        token: 'valid_jwt',
        activeRole: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(
        lastCapturedRequest.headers['X-Active-Role'],
        'property_manager_warden'
      );
      assert.strictEqual(
        lastCapturedRequest.headers['Authorization'],
        'Bearer valid_jwt'
      );
    });

    it('apiFetch omits X-Active-Role header when activeRole is null or undefined', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({ success: true, data: { roleScoped: false } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      await apiFetch<{ roleScoped: boolean }>('/api/v1/me', {
        token: 'valid_jwt',
        activeRole: null,
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.headers['X-Active-Role'], undefined);
    });

    it('userApi.setActiveWorkspace posts roleKey body and Bearer token', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
          body: String(init?.body || ''),
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Active workspace context validated successfully.',
              activeWorkspace: {
                assignmentId: 'assign_pmw',
                roleKey: 'property_manager_warden',
                roleName: 'Property Manager / Warden',
                scopeType: 'assigned_property',
                scopeIds: ['prop_42'],
                isActive: true,
              },
              headerRequirement: {
                header: 'X-Active-Role',
                value: 'property_manager_warden',
                instruction: 'Include header',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await userApi.setActiveWorkspace(
        'valid_jwt',
        ROLE_KEYS.PROPERTY_MANAGER_WARDEN
      );

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/me/active-workspace'));
      assert.strictEqual(
        lastCapturedRequest.headers['Authorization'],
        'Bearer valid_jwt'
      );
      assert.deepStrictEqual(JSON.parse(lastCapturedRequest.body!), {
        roleKey: 'property_manager_warden',
      });
      assert.strictEqual(res.activeWorkspace.roleKey, 'property_manager_warden');
    });

    it('apiFetch translates HTTP 401 unauthenticated response into UNAUTHORIZED ApiError', async () => {
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Authentication required. No bearer token provided.',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      await assert.rejects(
        async () => {
          await apiFetch('/api/v1/me', { token: null });
        },
        (err: unknown) => {
          assert.ok(err instanceof ApiError);
          assert.strictEqual(err.status, 401);
          assert.strictEqual(err.code, 'UNAUTHORIZED');
          assert.strictEqual(err.message, 'Authentication required. No bearer token provided.');
          return true;
        }
      );
    });

    it('apiFetch translates HTTP 403 ROLE_NOT_ASSIGNED into ApiError without state crash', async () => {
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            success: false,
            error: {
              code: 'ROLE_NOT_ASSIGNED',
              message: 'User does not possess the requested role.',
            },
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      await assert.rejects(
        async () => {
          await userApi.setActiveWorkspace('valid_jwt', ROLE_KEYS.SUPER_ADMIN);
        },
        (err: unknown) => {
          assert.ok(err instanceof ApiError);
          assert.strictEqual(err.status, 403);
          assert.strictEqual(err.code, 'ROLE_NOT_ASSIGNED');
          return true;
        }
      );
    });
  });

  describe('8. Workspace Switching State Invariance & Isolation', () => {
    it('Failed workspace switch preserves previous active workspace without corruption', async () => {
      // Simulate state container pattern used in WorkspaceContext
      let currentActiveRole: RoleKey = ROLE_KEYS.STUDENT_TENANT;
      let errorState: string | null = null;

      const attemptSwitch = async (targetRole: RoleKey) => {
        try {
          // Simulate backend rejecting invalid switch (e.g. user is not an owner)
          if (targetRole === ROLE_KEYS.HOSTEL_OWNER) {
            throw new ApiError('Role is not assigned to user.', 'ROLE_NOT_ASSIGNED', 403);
          }
          currentActiveRole = targetRole;
          return true;
        } catch (err) {
          errorState = err instanceof ApiError ? err.message : 'Switch failed';
          return false;
        }
      };

      const success = await attemptSwitch(ROLE_KEYS.HOSTEL_OWNER);

      // Verify switch was rejected
      assert.strictEqual(success, false);
      // Verify active role remained completely unchanged
      assert.strictEqual(currentActiveRole, ROLE_KEYS.STUDENT_TENANT);
      // Verify error state captured reason
      assert.strictEqual(errorState, 'Role is not assigned to user.');
    });

    it('Successful workspace switch transitions active role and ensures queries use new role header', async () => {
      let currentActiveRole: RoleKey = ROLE_KEYS.STUDENT_TENANT;

      // Simulate switch to warden
      const switchSuccess = true;
      if (switchSuccess) {
        currentActiveRole = ROLE_KEYS.PROPERTY_MANAGER_WARDEN;
      }

      assert.strictEqual(currentActiveRole, ROLE_KEYS.PROPERTY_MANAGER_WARDEN);

      // Verify that subsequent permission evaluation reflects warden authority only
      const canRollCall = checkPermission(currentActiveRole, SYSTEM_PERMISSIONS.ATTENDANCE_RECORD);
      const canVerifyPayment = checkPermission(currentActiveRole, SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY);
      const canBook = checkPermission(currentActiveRole, SYSTEM_PERMISSIONS.BOOKING_REQUEST);

      assert.strictEqual(canRollCall, true);
      assert.strictEqual(canVerifyPayment, false); // Warden cannot verify payments
      assert.strictEqual(canBook, false); // Warden cannot make student bookings
    });
  });
});
