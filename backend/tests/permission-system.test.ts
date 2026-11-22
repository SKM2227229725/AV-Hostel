import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PERMISSION_CATALOG,
  PERMISSION_CATALOG_MAP,
  SYSTEM_PERMISSIONS,
  formatScopedPermission,
  getPermissionsByModule,
  isPermissionKeyInCatalog,
  isValidPermissionKey,
  parseScopedPermission,
} from '../src/authorization/permissions';
import {
  ROLE_KEYS,
  SUPPORTED_SCOPES,
  UserAuthorizationContext,
} from '../src/authorization/types';
import { PermissionResolutionService } from '../src/authorization/permission-resolution.service';
import {
  PermissionModel,
  PermissionGrantModel,
  RoleModel,
  UserRoleAssignmentModel,
} from '../src/database/models';

describe('AV-Hostel Permission System (Task 1.3)', () => {
  describe('1. Permission Key Validation, Formatting & Scoped Parsing (SRS §5.1)', () => {
    it('should validate valid module.resource.action format', () => {
      assert.strictEqual(isValidPermissionKey('property.verification.approve'), true);
      assert.strictEqual(isValidPermissionKey('platform.settings.manage'), true);
      assert.strictEqual(isValidPermissionKey('operations.complaint.view'), true);
      assert.strictEqual(isValidPermissionKey('finance.invoice.manage'), true);
    });

    it('should reject invalid permission key formats', () => {
      assert.strictEqual(isValidPermissionKey('invalid'), false);
      assert.strictEqual(isValidPermissionKey('module.action'), false);
      assert.strictEqual(isValidPermissionKey('MODULE.RESOURCE.ACTION'), false);
      assert.strictEqual(isValidPermissionKey('module.resource.action.extra'), false);
      assert.strictEqual(isValidPermissionKey(''), false);
      assert.strictEqual(isValidPermissionKey(null as any), false);
      assert.strictEqual(isValidPermissionKey(undefined as any), false);
    });

    it('should format scoped permission string as module.resource.action + scope', () => {
      const formatted = formatScopedPermission(
        'property.verification.approve',
        'assigned_city'
      );
      assert.strictEqual(formatted, 'property.verification.approve + assigned_city');
    });

    it('should parse scoped permission string cleanly', () => {
      const parsed = parseScopedPermission('property.verification.approve + assigned_city');
      assert.strictEqual(parsed.permissionKey, 'property.verification.approve');
      assert.strictEqual(parsed.scope, 'assigned_city');
    });

    it('should throw when formatting or parsing with invalid keys or scopes', () => {
      assert.throws(
        () => formatScopedPermission('invalid_key', 'assigned_city'),
        /Invalid permission key format/
      );
      assert.throws(
        () => formatScopedPermission('property.verification.approve', 'invalid_scope' as any),
        /Unsupported scope/
      );
      assert.throws(
        () => parseScopedPermission('property.verification.approve'),
        /Invalid scoped permission format/
      );
      assert.throws(
        () => parseScopedPermission('invalid.key + assigned_city'),
        /Invalid permission key/
      );
      assert.throws(
        () => parseScopedPermission('property.verification.approve + unknown_scope'),
        /Invalid scope in permission string/
      );
    });
  });

  describe('2. Centralized Permission Catalog Consistency (SRS §5.2)', () => {
    it('should contain all system permission definitions with valid format and unique keys', () => {
      const keysSeen = new Set<string>();

      assert.ok(PERMISSION_CATALOG.length >= 40, 'Catalog must contain all authoritative SRS permissions');

      for (const def of PERMISSION_CATALOG) {
        // Valid key format
        assert.ok(
          isValidPermissionKey(def.key),
          `Catalog key '${def.key}' must match module.resource.action format`
        );

        // No duplicates
        assert.ok(!keysSeen.has(def.key), `Duplicate permission key in catalog: '${def.key}'`);
        keysSeen.add(def.key);

        // Valid module, resource, action matches key
        const [mod, res, act] = def.key.split('.');
        assert.strictEqual(def.module, mod);
        assert.strictEqual(def.resource, res);
        assert.strictEqual(def.action, act);

        // Allowed scopes must be valid subset of SUPPORTED_SCOPES
        assert.ok(def.allowedScopes.length > 0, `Permission '${def.key}' must define allowed scopes`);
        for (const scope of def.allowedScopes) {
          assert.ok(
            SUPPORTED_SCOPES.includes(scope),
            `Scope '${scope}' in permission '${def.key}' must be a supported scope`
          );
        }
      }
    });

    it('should verify fast lookup map and module filtering', () => {
      assert.strictEqual(isPermissionKeyInCatalog(SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE), true);
      assert.strictEqual(isPermissionKeyInCatalog('unregistered.resource.action'), false);

      const platformPermissions = getPermissionsByModule('platform');
      assert.ok(platformPermissions.length >= 4);
      for (const p of platformPermissions) {
        assert.strictEqual(p.module, 'platform');
      }

      const financePermissions = getPermissionsByModule('finance');
      assert.ok(financePermissions.length >= 6);
      for (const p of financePermissions) {
        assert.strictEqual(p.module, 'finance');
      }
    });
  });

  describe('3. Database Models Organization & Validation (src/database/models/)', () => {
    it('PermissionModel: should require key, module, resource, action, and validate allowedScopes', async () => {
      const doc = new PermissionModel({});
      await assert.rejects(
        async () => doc.validate(),
        (err: any) => {
          assert.ok(err?.errors['key']);
          assert.ok(err?.errors['module']);
          assert.ok(err?.errors['resource']);
          assert.ok(err?.errors['action']);
          return true;
        }
      );

      const validDoc = new PermissionModel({
        key: 'property.verification.approve',
        module: 'property',
        resource: 'verification',
        action: 'approve',
        description: 'Approve property verification',
        allowedScopes: ['assigned_city'],
      });
      await validDoc.validate();
    });

    it('PermissionGrantModel: should require roleAssignmentId, permissionKey, and validate effect', async () => {
      const doc = new PermissionGrantModel({});
      await assert.rejects(
        async () => doc.validate(),
        (err: any) => {
          assert.ok(err?.errors['roleAssignmentId']);
          assert.ok(err?.errors['permissionKey']);
          return true;
        }
      );

      const validGrant = new PermissionGrantModel({
        roleAssignmentId: '507f1f77bcf86cd799439011',
        permissionKey: 'property.verification.approve',
        effect: 'allow',
        cityId: 'city-hyd',
      });
      await validGrant.validate();

      const invalidEffectGrant = new PermissionGrantModel({
        roleAssignmentId: '507f1f77bcf86cd799439011',
        permissionKey: 'property.verification.approve',
        effect: 'unsupported_effect',
      });
      await assert.rejects(
        async () => invalidEffectGrant.validate(),
        (err: any) => {
          assert.ok(err?.errors['effect']);
          return true;
        }
      );
    });
  });

  describe('4. Permission Resolution Service Logic (SRS §2.2, §5.2, §5.3)', () => {
    function createMockContext(overrides?: Partial<UserAuthorizationContext>): UserAuthorizationContext {
      return {
        internalUserId: 'user-001',
        clerkUserId: 'clerk-user-001',
        email: 'user@example.com',
        displayName: 'Test User',
        userStatus: 'active',
        activeRole: ROLE_KEYS.HOSTEL_OWNER,
        activeRoleAssignment: {
          assignmentId: 'assign-owner',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: ['prop-10'],
        },
        availableRoleAssignments: [],
        explicitGrants: new Map(),
        ...overrides,
      };
    }

    it('Super Admin: resolves all catalog permissions under platform_all scope', () => {
      const adminContext = createMockContext({
        activeRole: ROLE_KEYS.SUPER_ADMIN,
        activeRoleAssignment: {
          assignmentId: 'assign-admin',
          roleKey: ROLE_KEYS.SUPER_ADMIN,
          roleName: 'AV Platform Super Admin',
          scopeType: 'platform_all',
          scopeIds: [],
        },
      });

      const resolved = PermissionResolutionService.resolveEffectivePermissions(adminContext);
      assert.strictEqual(resolved.activeRole, 'super_admin');
      assert.strictEqual(resolved.scopeType, 'platform_all');
      assert.ok(resolved.hasPermission(SYSTEM_PERMISSIONS.PLATFORM_SETTINGS_MANAGE));
      assert.ok(resolved.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_OVERRIDE));
      assert.strictEqual(resolved.effectivePermissionKeys.length, PERMISSION_CATALOG.length);
    });

    it('Platform Manager: receives ZERO baseline permissions, resolving only explicit allow grants (SRS §5.3)', () => {
      const pmContextWithoutGrants = createMockContext({
        activeRole: ROLE_KEYS.PLATFORM_MANAGER,
        activeRoleAssignment: {
          assignmentId: 'assign-pm',
          roleKey: ROLE_KEYS.PLATFORM_MANAGER,
          roleName: 'Platform Manager / Sub-Super Admin',
          scopeType: 'assigned_city',
          scopeIds: ['city-hyd'],
        },
        explicitGrants: new Map(),
      });

      // No baseline permissions!
      const resolvedEmpty = PermissionResolutionService.resolveEffectivePermissions(pmContextWithoutGrants);
      assert.strictEqual(resolvedEmpty.effectivePermissionKeys.length, 0);
      assert.strictEqual(resolvedEmpty.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE), false);

      // Add explicit grant for property.verification.approve
      const pmContextWithGrant = createMockContext({
        activeRole: ROLE_KEYS.PLATFORM_MANAGER,
        activeRoleAssignment: {
          assignmentId: 'assign-pm',
          roleKey: ROLE_KEYS.PLATFORM_MANAGER,
          roleName: 'Platform Manager / Sub-Super Admin',
          scopeType: 'assigned_city',
          scopeIds: ['city-hyd'],
        },
        explicitGrants: new Map([
          [
            SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE,
            {
              permissionKey: SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE,
              effect: 'allow',
              cityId: 'city-hyd',
            },
          ],
        ]),
      });

      const resolvedGranted = PermissionResolutionService.resolveEffectivePermissions(pmContextWithGrant);
      assert.strictEqual(resolvedGranted.effectivePermissionKeys.length, 1);
      assert.strictEqual(resolvedGranted.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE), true);
      assert.strictEqual(resolvedGranted.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_REJECT), false);
    });

    it('Deny Overrides Allow: explicit deny grant removes permission from active role baseline', () => {
      const ownerContext = createMockContext({
        activeRole: ROLE_KEYS.HOSTEL_OWNER,
        activeRoleAssignment: {
          assignmentId: 'assign-owner',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: ['prop-10'],
        },
        explicitGrants: new Map([
          [
            SYSTEM_PERMISSIONS.PROPERTY_PROFILE_DELETE,
            {
              permissionKey: SYSTEM_PERMISSIONS.PROPERTY_PROFILE_DELETE,
              effect: 'deny',
            },
          ],
        ]),
      });

      const resolved = PermissionResolutionService.resolveEffectivePermissions(ownerContext);
      assert.strictEqual(resolved.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_PROFILE_VIEW), true);
      assert.strictEqual(resolved.hasPermission(SYSTEM_PERMISSIONS.PROPERTY_PROFILE_DELETE), false);
      assert.ok(resolved.deniedPermissionKeys.includes(SYSTEM_PERMISSIONS.PROPERTY_PROFILE_DELETE));
    });

    it('Inactive Account: returns zero effective permissions', () => {
      const suspendedContext = createMockContext({
        userStatus: 'suspended',
      });

      const resolved = PermissionResolutionService.resolveEffectivePermissions(suspendedContext);
      assert.strictEqual(resolved.effectivePermissionKeys.length, 0);
      assert.strictEqual(resolved.hasPermission(SYSTEM_PERMISSIONS.INVENTORY_VIEW), false);
    });

    it('validateGrant: should validate permission existence, effect, and role-scope constraints', () => {
      // Valid grant
      const valid = PermissionResolutionService.validateGrant({
        permissionKey: SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE,
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        scopeType: 'assigned_city',
        effect: 'allow',
      });
      assert.strictEqual(valid.valid, true);

      // Invalid permission format
      const invalidKey = PermissionResolutionService.validateGrant({
        permissionKey: 'invalid_format',
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        scopeType: 'assigned_city',
        effect: 'allow',
      });
      assert.strictEqual(invalidKey.valid, false);
      assert.match(invalidKey.reason || '', /Invalid permission key format/);

      // Permission not in catalog
      const notInCatalog = PermissionResolutionService.validateGrant({
        permissionKey: 'nonexistent.resource.action',
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        scopeType: 'assigned_city',
        effect: 'allow',
      });
      assert.strictEqual(notInCatalog.valid, false);
      assert.match(notInCatalog.reason || '', /does not exist in the authoritative permission catalog/);

      // Platform Manager cannot have platform_all scope
      const pmGlobal = PermissionResolutionService.validateGrant({
        permissionKey: SYSTEM_PERMISSIONS.PLATFORM_SETTINGS_MANAGE,
        roleKey: ROLE_KEYS.PLATFORM_MANAGER,
        scopeType: 'platform_all',
        effect: 'allow',
      });
      assert.strictEqual(pmGlobal.valid, false);
      assert.match(pmGlobal.reason || '', /Platform Manager cannot be granted platform_all/);

      // Scope not allowed for permission (e.g. approve verification only allowed for platform_all or assigned_city, not own_record)
      const badScope = PermissionResolutionService.validateGrant({
        permissionKey: SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_APPROVE,
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        scopeType: 'own_record',
        effect: 'allow',
      });
      assert.strictEqual(badScope.valid, false);
      assert.match(badScope.reason || '', /is not allowed for permission/);
    });
  });
});
