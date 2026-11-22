import { PermissionModel } from '../database/models/access-control/Permission';
import {
  PERMISSION_CATALOG,
  PERMISSION_CATALOG_MAP,
  ROLE_BASELINE_PERMISSIONS,
  isPermissionKeyInCatalog,
  isValidPermissionKey,
} from './permissions';
import {
  ActivePermissionGrant,
  GrantEffect,
  ResourceContext,
  RoleKey,
  ROLE_KEYS,
  ScopeType,
  UserAuthorizationContext,
} from './types';
import { evaluateAuthorization } from './evaluator';

export interface ResolvedUserPermissions {
  internalUserId: string;
  clerkUserId: string;
  activeRole: RoleKey;
  scopeType: ScopeType;
  scopeIds: string[];
  effectivePermissionKeys: string[];
  deniedPermissionKeys: string[];
  hasPermission: (key: string) => boolean;
}

export interface ValidateGrantParams {
  permissionKey: string;
  roleKey: RoleKey;
  scopeType: ScopeType;
  effect: GrantEffect;
  propertyId?: string;
  cityId?: string;
}

export class PermissionResolutionService {
  /**
   * Resolves the complete set of effective permissions for the authenticated user's active role context.
   *
   * Enforces authoritative rules:
   * 1. Account status must be active.
   * 2. Platform Manager receives NO baseline permissions; only explicit grants with effect 'allow' are resolved.
   * 3. For all roles, explicit 'deny' grants take absolute precedence over role baseline permissions (deny-overrides-allow).
   * 4. Multi-role accounts are strictly partitioned; only permissions for the active role are returned.
   */
  public static resolveEffectivePermissions(
    userContext: UserAuthorizationContext
  ): ResolvedUserPermissions {
    const {
      internalUserId,
      clerkUserId,
      activeRole,
      activeRoleAssignment,
      explicitGrants,
      userStatus,
    } = userContext;

    // Inactive account has zero effective permissions
    if (userStatus !== 'active' || !activeRoleAssignment) {
      return {
        internalUserId,
        clerkUserId,
        activeRole,
        scopeType: activeRoleAssignment?.scopeType || 'own_record',
        scopeIds: activeRoleAssignment?.scopeIds || [],
        effectivePermissionKeys: [],
        deniedPermissionKeys: [],
        hasPermission: () => false,
      };
    }

    const effectiveKeys = new Set<string>();
    const deniedKeys = new Set<string>();

    if (activeRole === ROLE_KEYS.SUPER_ADMIN) {
      // Super Admin: baseline has all catalog permissions
      for (const def of PERMISSION_CATALOG) {
        effectiveKeys.add(def.key);
      }
    } else if (activeRole === ROLE_KEYS.PLATFORM_MANAGER) {
      // Platform Manager: baseline is EMPTY (SRS §5.3: each permission must be explicitly granted)
      // Only explicit allow grants are considered
    } else {
      // Baseline permissions for active role
      const baseline = ROLE_BASELINE_PERMISSIONS[activeRole];
      if (baseline) {
        for (const key of baseline) {
          effectiveKeys.add(key);
        }
      }
    }

    // Process explicit grants attached to active role assignment
    if (explicitGrants) {
      for (const [permKey, grant] of explicitGrants.entries()) {
        if (grant.effect === 'deny') {
          // Explicit deny overrides baseline allow
          effectiveKeys.delete(permKey);
          deniedKeys.add(permKey);
        } else if (grant.effect === 'allow') {
          // Explicit allow adds permission
          effectiveKeys.add(permKey);
          deniedKeys.delete(permKey);
        }
      }
    }

    const effectiveKeysArray = Array.from(effectiveKeys);
    const deniedKeysArray = Array.from(deniedKeys);

    return {
      internalUserId,
      clerkUserId,
      activeRole,
      scopeType: activeRoleAssignment.scopeType,
      scopeIds: activeRoleAssignment.scopeIds || [],
      effectivePermissionKeys: effectiveKeysArray,
      deniedPermissionKeys: deniedKeysArray,
      hasPermission: (key: string) => effectiveKeys.has(key),
    };
  }

  /**
   * Evaluates whether a user context possesses a permission and valid scope for a target resource.
   */
  public static evaluate(
    userContext: UserAuthorizationContext,
    permissionKey: string,
    resourceContext?: ResourceContext,
    requiredScope?: ScopeType
  ) {
    return evaluateAuthorization({
      userContext,
      permissionKey,
      resourceContext,
      requiredScope,
    });
  }

  /**
   * Validates a permission grant proposal before persistence in database.
   * Prevents inconsistent, unsupported or invalid grants.
   */
  public static validateGrant(params: ValidateGrantParams): { valid: boolean; reason?: string } {
    const { permissionKey, roleKey, scopeType, effect } = params;

    // 1. Format validation
    if (!isValidPermissionKey(permissionKey)) {
      return {
        valid: false,
        reason: `Invalid permission key format: '${permissionKey}'. Expected module.resource.action.`,
      };
    }

    // 2. Catalog existence check
    const catalogDef = PERMISSION_CATALOG_MAP.get(permissionKey);
    if (!catalogDef) {
      return {
        valid: false,
        reason: `Permission key '${permissionKey}' does not exist in the authoritative permission catalog.`,
      };
    }

    // 3. Effect validation
    if (effect !== 'allow' && effect !== 'deny') {
      return {
        valid: false,
        reason: `Invalid grant effect: '${effect}'. Must be 'allow' or 'deny'.`,
      };
    }

    // 4. Role-scope compatibility (Platform Manager must not be granted platform_all)
    if (roleKey === ROLE_KEYS.PLATFORM_MANAGER && scopeType === 'platform_all') {
      return {
        valid: false,
        reason: 'Platform Manager cannot be granted platform_all scope authority (SRS §2.1, §5.3).',
      };
    }

    // 5. Allowed scopes check from catalog definition
    if (!catalogDef.allowedScopes.includes(scopeType)) {
      return {
        valid: false,
        reason: `Scope '${scopeType}' is not allowed for permission '${permissionKey}'. Allowed scopes: ${catalogDef.allowedScopes.join(
          ', '
        )}`,
      };
    }

    return { valid: true };
  }

  /**
   * Seeds the authoritative permission catalog into MongoDB 'permissions' collection.
   * Performs idempotent upserts to prevent duplicate records.
   */
  public static async seedPermissionCatalog(): Promise<{
    inserted: number;
    updated: number;
    total: number;
  }> {
    let inserted = 0;
    let updated = 0;

    for (const def of PERMISSION_CATALOG) {
      const result = await PermissionModel.updateOne(
        { key: def.key },
        {
          $set: {
            module: def.module,
            resource: def.resource,
            action: def.action,
            description: def.description,
            allowedScopes: def.allowedScopes,
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        inserted++;
      } else {
        updated++;
      }
    }

    return {
      inserted,
      updated,
      total: PERMISSION_CATALOG.length,
    };
  }
}
