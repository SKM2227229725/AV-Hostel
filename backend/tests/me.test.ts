import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express, { Request, Response } from 'express';
import { meRouter } from '../src/routes/me.routes';
import { UserService } from '../src/services/user.service';
import { ROLE_KEYS } from '../src/authorization/types';
import {
  RoleNotAssignedError,
  UserAccountInactiveError,
  UserNotProvisionedError,
} from '../src/authorization/service';

describe('Current User, Workspace & Profile APIs (Task 1.2)', () => {
  // Test Express application factory
  function createTestApp(authUserId?: string) {
    const app = express();
    app.use(express.json());

    // Inject mock auth if authUserId is provided
    if (authUserId) {
      app.use((req, res, next) => {
        req.auth = {
          userId: authUserId,
          sessionId: 'test_session_123',
          claims: {},
        };
        next();
      });
    }

    app.use('/api/v1/me', meRouter);

    return app;
  }

  describe('1. Authentication Enforcement', () => {
    it('GET /api/v1/me should reject unauthenticated requests with HTTP 401', async () => {
      const app = createTestApp(); // No auth attached
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
        assert.strictEqual(res.status, 401);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'UNAUTHORIZED');
      } finally {
        server.close();
      }
    });

    it('PATCH /api/v1/me should reject unauthenticated requests with HTTP 401', async () => {
      const app = createTestApp();
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName: 'New Name' }),
        });
        assert.strictEqual(res.status, 401);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'UNAUTHORIZED');
      } finally {
        server.close();
      }
    });

    it('GET /api/v1/me/workspaces should reject unauthenticated requests with HTTP 401', async () => {
      const app = createTestApp();
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me/workspaces`);
        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('POST /api/v1/me/active-workspace should reject unauthenticated requests with HTTP 401', async () => {
      const app = createTestApp();
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me/active-workspace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleKey: 'hostel_owner' }),
        });
        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });
  });

  describe('2. GET /api/v1/me Profile & Workspace Retrieval', () => {
    it('should return profile and default active workspace for single-role user', async () => {
      const app = createTestApp('clerk_user_single');

      const originalGetProfile = UserService.getUserProfile;
      UserService.getUserProfile = async (clerkUserId) => {
        assert.strictEqual(clerkUserId, 'clerk_user_single');
        return {
          user: {
            id: 'user_db_1',
            clerkUserId: 'clerk_user_single',
            email: 'single@example.com',
            displayName: 'Single Role User',
            phone: '+919876543210',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          activeWorkspace: {
            assignmentId: 'assign_1',
            roleKey: ROLE_KEYS.STUDENT_TENANT,
            roleName: 'Student / Tenant',
            scopeType: 'own_record' as const,
            scopeIds: [],
            isActive: true,
          },
          availableRoles: [
            {
              assignmentId: 'assign_1',
              roleKey: ROLE_KEYS.STUDENT_TENANT,
              roleName: 'Student / Tenant',
              scopeType: 'own_record' as const,
              scopeIds: [],
              isActive: true,
            },
          ],
          needsActiveRoleSelection: false,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.user.email, 'single@example.com');
        assert.strictEqual(body.data.activeWorkspace.roleKey, 'student_tenant');
        assert.strictEqual(body.data.needsActiveRoleSelection, false);
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
      }
    });

    it('should handle multi-role user without active role header (needsActiveRoleSelection)', async () => {
      const app = createTestApp('clerk_user_multi');

      const originalGetProfile = UserService.getUserProfile;
      UserService.getUserProfile = async (clerkUserId, requestedRole) => {
        assert.strictEqual(requestedRole, undefined);
        return {
          user: {
            id: 'user_db_2',
            clerkUserId: 'clerk_user_multi',
            email: 'multi@example.com',
            displayName: 'Multi Role User',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          activeWorkspace: null,
          availableRoles: [
            {
              assignmentId: 'assign_owner',
              roleKey: ROLE_KEYS.HOSTEL_OWNER,
              roleName: 'Hostel Owner',
              scopeType: 'owned_property' as const,
              scopeIds: ['p1'],
              isActive: true,
            },
            {
              assignmentId: 'assign_warden',
              roleKey: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
              roleName: 'Property Manager / Warden',
              scopeType: 'assigned_property' as const,
              scopeIds: ['p2'],
              isActive: true,
            },
          ],
          needsActiveRoleSelection: true,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.activeWorkspace, null);
        assert.strictEqual(body.data.needsActiveRoleSelection, true);
        assert.strictEqual(body.data.availableRoles.length, 2);
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
      }
    });

    it('should attach active workspace when X-Active-Role header is provided', async () => {
      const app = createTestApp('clerk_user_multi');

      const originalGetProfile = UserService.getUserProfile;
      UserService.getUserProfile = async (clerkUserId, requestedRole) => {
        assert.strictEqual(requestedRole, 'hostel_owner');
        return {
          user: {
            id: 'user_db_2',
            clerkUserId: 'clerk_user_multi',
            email: 'multi@example.com',
            displayName: 'Multi Role User',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          activeWorkspace: {
            assignmentId: 'assign_owner',
            roleKey: ROLE_KEYS.HOSTEL_OWNER,
            roleName: 'Hostel Owner',
            scopeType: 'owned_property' as const,
            scopeIds: ['p1'],
            isActive: true,
          },
          availableRoles: [],
          needsActiveRoleSelection: false,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          headers: { 'X-Active-Role': 'hostel_owner' },
        });
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.data.activeWorkspace.roleKey, 'hostel_owner');
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
      }
    });

    it('should reject with HTTP 403 ROLE_NOT_ASSIGNED when requesting unassigned role in header', async () => {
      const app = createTestApp('clerk_user_multi');

      const originalGetProfile = UserService.getUserProfile;
      UserService.getUserProfile = async () => {
        throw new RoleNotAssignedError('super_admin');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          headers: { 'X-Active-Role': 'super_admin' },
        });
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'ROLE_NOT_ASSIGNED');
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
      }
    });

    it('should reject with HTTP 403 USER_NOT_PROVISIONED when internal profile is missing', async () => {
      const app = createTestApp('clerk_user_unregistered');

      const originalGetProfile = UserService.getUserProfile;
      const originalReconcile = UserService.reconcileOrCreateUser;
      UserService.getUserProfile = async () => {
        throw new UserNotProvisionedError();
      };
      UserService.reconcileOrCreateUser = async () => {
        throw new UserNotProvisionedError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'USER_NOT_PROVISIONED');
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
        UserService.reconcileOrCreateUser = originalReconcile;
      }
    });

    it('should reject with HTTP 403 USER_INACTIVE when account is suspended (SRS §10.1)', async () => {
      const app = createTestApp('clerk_user_suspended');

      const originalGetProfile = UserService.getUserProfile;
      UserService.getUserProfile = async () => {
        throw new UserAccountInactiveError('suspended');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'USER_INACTIVE');
      } finally {
        server.close();
        UserService.getUserProfile = originalGetProfile;
      }
    });
  });

  describe('3. PATCH /api/v1/me Profile Update & Protected Field Protection', () => {
    it('should update permitted fields (displayName, phone, avatarAssetId) successfully', async () => {
      const app = createTestApp('clerk_user_update');

      const originalUpdate = UserService.updateUserProfile;
      UserService.updateUserProfile = async (clerkUserId, updateData) => {
        assert.strictEqual(clerkUserId, 'clerk_user_update');
        assert.strictEqual(updateData.displayName, 'Jane Doe');
        assert.strictEqual(updateData.phone, '+919876543210');
        return {
          id: 'user_db_3',
          clerkUserId: 'clerk_user_update',
          email: 'jane@example.com',
          displayName: 'Jane Doe',
          phone: '+919876543210',
          status: 'active',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            displayName: 'Jane Doe',
            phone: '+919876543210',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.user.displayName, 'Jane Doe');
      } finally {
        server.close();
        UserService.updateUserProfile = originalUpdate;
      }
    });

    it('should reject mass assignment attempts on protected fields with HTTP 400', async () => {
      const app = createTestApp('clerk_user_update');
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        // Attempt modifying role
        const roleRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            displayName: 'Attacker',
            role: 'super_admin',
          }),
        });
        assert.strictEqual(roleRes.status, 400);
        const roleBody = (await roleRes.json()) as any;
        assert.strictEqual(roleBody.error?.code, 'VALIDATION_ERROR');

        // Attempt modifying status
        const statusRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'active',
          }),
        });
        assert.strictEqual(statusRes.status, 400);

        // Attempt modifying email (managed by Clerk)
        const emailRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'hacked@example.com',
          }),
        });
        assert.strictEqual(emailRes.status, 400);

        // Empty body
        const emptyRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.strictEqual(emptyRes.status, 400);
      } finally {
        server.close();
      }
    });

    it('should reject invalid input formats (e.g. invalid phone number, short displayName)', async () => {
      const app = createTestApp('clerk_user_update');
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        // Invalid short displayName (< 2 chars)
        const shortNameRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName: 'a' }),
        });
        assert.strictEqual(shortNameRes.status, 400);

        // Invalid phone number
        const badPhoneRes = await fetch(`http://127.0.0.1:${port}/api/v1/me`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: 'not-a-phone' }),
        });
        assert.strictEqual(badPhoneRes.status, 400);
      } finally {
        server.close();
      }
    });
  });

  describe('4. GET /api/v1/me/workspaces Workspace Discovery', () => {
    it('should return available workspaces with scope information', async () => {
      const app = createTestApp('clerk_user_workspaces');

      const originalGetWorkspaces = UserService.getUserWorkspaces;
      UserService.getUserWorkspaces = async (clerkUserId, requestedRole) => {
        assert.strictEqual(clerkUserId, 'clerk_user_workspaces');
        return {
          activeRole: 'hostel_owner' as const,
          totalWorkspaces: 2,
          workspaces: [
            {
              assignmentId: 'assign_1',
              roleKey: ROLE_KEYS.HOSTEL_OWNER,
              roleName: 'Hostel Owner',
              description: 'Hostel Owner workspace',
              scopeType: 'owned_property' as const,
              scopeIds: ['prop-10', 'prop-20'],
              isActive: true,
              isCurrentActive: true,
              workspaceContext: {
                scopeType: 'owned_property' as const,
                scopeEntitiesCount: 2,
                allowedScopes: ['owned_property', 'own_record'] as const,
              },
            },
            {
              assignmentId: 'assign_2',
              roleKey: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
              roleName: 'Property Manager / Warden',
              description: 'Warden workspace',
              scopeType: 'assigned_property' as const,
              scopeIds: ['prop-30'],
              isActive: true,
              isCurrentActive: false,
              workspaceContext: {
                scopeType: 'assigned_property' as const,
                scopeEntitiesCount: 1,
                allowedScopes: ['assigned_property'] as const,
              },
            },
          ],
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me/workspaces`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.totalWorkspaces, 2);
        assert.strictEqual(body.data.workspaces[0].roleKey, 'hostel_owner');
        assert.strictEqual(body.data.workspaces[0].isCurrentActive, true);
        assert.strictEqual(body.data.workspaces[1].isCurrentActive, false);
      } finally {
        server.close();
        UserService.getUserWorkspaces = originalGetWorkspaces;
      }
    });
  });

  describe('5. POST /api/v1/me/active-workspace Workspace Selection', () => {
    it('should validate and set active workspace for an authorized role assignment', async () => {
      const app = createTestApp('clerk_user_select');

      const originalSetActive = UserService.setActiveWorkspace;
      UserService.setActiveWorkspace = async (clerkUserId, targetRole) => {
        assert.strictEqual(clerkUserId, 'clerk_user_select');
        assert.strictEqual(targetRole, 'hostel_owner');
        return {
          message: 'Active workspace context validated successfully.',
          activeWorkspace: {
            assignmentId: 'assign_owner',
            roleKey: ROLE_KEYS.HOSTEL_OWNER,
            roleName: 'Hostel Owner',
            scopeType: 'owned_property' as const,
            scopeIds: ['prop-10'],
          },
          headerRequirement: {
            header: 'X-Active-Role',
            value: 'hostel_owner',
            instruction: 'Include header "X-Active-Role: hostel_owner" in subsequent requests',
          },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me/active-workspace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleKey: 'hostel_owner' }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.activeWorkspace.roleKey, 'hostel_owner');
        assert.strictEqual(body.data.headerRequirement.value, 'hostel_owner');
      } finally {
        server.close();
        UserService.setActiveWorkspace = originalSetActive;
      }
    });

    it('should reject selection of unassigned role with HTTP 403 ROLE_NOT_ASSIGNED', async () => {
      const app = createTestApp('clerk_user_select');

      const originalSetActive = UserService.setActiveWorkspace;
      UserService.setActiveWorkspace = async () => {
        throw new RoleNotAssignedError('super_admin');
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/me/active-workspace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleKey: 'super_admin' }),
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'ROLE_NOT_ASSIGNED');
      } finally {
        server.close();
        UserService.setActiveWorkspace = originalSetActive;
      }
    });

    it('should reject invalid roleKey or unknown fields with HTTP 400', async () => {
      const app = createTestApp('clerk_user_select');
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        // Unknown role key
        const badRoleRes = await fetch(`http://127.0.0.1:${port}/api/v1/me/active-workspace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleKey: 'invented_role' }),
        });
        assert.strictEqual(badRoleRes.status, 400);

        // Unknown extra fields
        const extraFieldRes = await fetch(`http://127.0.0.1:${port}/api/v1/me/active-workspace`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleKey: 'hostel_owner', extra: 'malicious' }),
        });
        assert.strictEqual(extraFieldRes.status, 400);
      } finally {
        server.close();
      }
    });
  });
});
