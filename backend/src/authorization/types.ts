/**
 * AV-Hostel Access Control & Role/Scope Foundation
 * Authoritative implementation strictly following AV-Hostel MVP SRS v1.1 (§2, §5, §9).
 */

/**
 * The 5 primary system role keys defined in SRS §2.1.
 */
export const ROLE_KEYS = {
  SUPER_ADMIN: 'super_admin',
  PLATFORM_MANAGER: 'platform_manager',
  HOSTEL_OWNER: 'hostel_owner',
  STUDENT_TENANT: 'student_tenant',
  PROPERTY_MANAGER_WARDEN: 'property_manager_warden',
} as const;

export type RoleKey = typeof ROLE_KEYS[keyof typeof ROLE_KEYS];

/**
 * The 5 supported MVP authority scopes defined in SRS §5.1.
 */
export const SUPPORTED_SCOPES = [
  'platform_all',
  'assigned_city',
  'owned_property',
  'assigned_property',
  'own_record',
] as const;

export type ScopeType = typeof SUPPORTED_SCOPES[number];

/**
 * System role definitions with authoritative names and default scope constraints (SRS §2.1, §2.2).
 */
export interface RoleMetadata {
  key: RoleKey;
  name: string;
  description: string;
  allowedScopes: readonly ScopeType[];
}

export const SYSTEM_ROLES: Record<RoleKey, RoleMetadata> = {
  [ROLE_KEYS.SUPER_ADMIN]: {
    key: ROLE_KEYS.SUPER_ADMIN,
    name: 'AV Platform Super Admin',
    description: 'Platform governance, configuration, security, escalations and oversight.',
    allowedScopes: ['platform_all'],
  },
  [ROLE_KEYS.PLATFORM_MANAGER]: {
    key: ROLE_KEYS.PLATFORM_MANAGER,
    name: 'Platform Manager / Sub-Super Admin',
    description: 'Owner onboarding, verification, support and marketplace operations within delegated scope.',
    allowedScopes: ['assigned_city'],
  },
  [ROLE_KEYS.HOSTEL_OWNER]: {
    key: ROLE_KEYS.HOSTEL_OWNER,
    name: 'Hostel Owner',
    description: 'Property, inventory, staff, tenants, finances and property performance.',
    allowedScopes: ['owned_property', 'own_record'],
  },
  [ROLE_KEYS.STUDENT_TENANT]: {
    key: ROLE_KEYS.STUDENT_TENANT,
    name: 'Student / Tenant',
    description: 'Discover, enquire, visit, book, view rent and manage resident requests.',
    allowedScopes: ['own_record'],
  },
  [ROLE_KEYS.PROPERTY_MANAGER_WARDEN]: {
    key: ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
    name: 'Property Manager / Warden',
    description: 'Daily operations, allocation, resident support, visitors, incidents and maintenance.',
    allowedScopes: ['assigned_property'],
  },
};

/**
 * Resource context passed to scope evaluation.
 */
export interface ResourceContext {
  /** Target property ID (e.g. for owned_property or assigned_property scope) */
  propertyId?: string;
  /** Target city ID (e.g. for assigned_city scope) */
  cityId?: string;
  /** Target owner / user ID (e.g. for own_record scope) */
  ownerId?: string;
  /** Target tenant ID (e.g. for tenant stay records) */
  tenantId?: string;
  /** Flag indicating whether the underlying record exists in database (for ID guessing mitigation) */
  recordExists?: boolean;
}

/**
 * Permission grant effect.
 */
export type GrantEffect = 'allow' | 'deny';

/**
 * Active permission grant representation.
 */
export interface ActivePermissionGrant {
  permissionKey: string;
  effect: GrantEffect;
  propertyId?: string;
  cityId?: string;
}

/**
 * Resolved active role assignment in context.
 */
export interface ActiveRoleAssignmentSummary {
  assignmentId: string;
  roleKey: RoleKey;
  roleName: string;
  scopeType: ScopeType;
  scopeIds: string[];
}

/**
 * User authorization context attached to Express request after authentication.
 */
export interface UserAuthorizationContext {
  internalUserId: string;
  clerkUserId: string;
  email: string;
  displayName: string;
  userStatus: 'active' | 'suspended' | 'pending';
  /** The actively selected role for this request (SRS §2.1: no silent permission merging) */
  activeRole: RoleKey;
  activeRoleAssignment: ActiveRoleAssignmentSummary;
  /** All active role assignments assigned to this user */
  availableRoleAssignments: ActiveRoleAssignmentSummary[];
  /** Explicit permission grants attached to the active role assignment */
  explicitGrants: Map<string, ActivePermissionGrant>;
}

/**
 * Result of an authorization evaluation.
 */
export interface AuthorizationResult {
  allowed: boolean;
  code?: string;
  reason?: string;
  matchedScope?: ScopeType;
}

declare global {
  namespace Express {
    interface Request {
      userContext?: UserAuthorizationContext;
    }
  }
}
