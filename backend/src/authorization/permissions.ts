import { RoleKey, ROLE_KEYS, ScopeType, SUPPORTED_SCOPES } from './types';

/**
 * Standard regex for permission keys: module.resource.action
 * Lowercase alphanumeric and underscores separated by periods.
 */
export const PERMISSION_KEY_REGEX = /^[a-z0-9_]+\.[a-z0-9_]+\.[a-z0-9_]+$/;

/**
 * Validates whether a permission key matches module.resource.action format.
 */
export function isValidPermissionKey(key: string): boolean {
  return PERMISSION_KEY_REGEX.test(key.trim());
}

/**
 * Formats a permission with its scope as specified in SRS §5.1:
 * "module.resource.action + scope"
 * Example: "property.verification.approve + assigned_city"
 */
export function formatScopedPermission(permissionKey: string, scope: ScopeType): string {
  if (!isValidPermissionKey(permissionKey)) {
    throw new Error(`Invalid permission key format: ${permissionKey}. Expected format: module.resource.action`);
  }
  if (!SUPPORTED_SCOPES.includes(scope)) {
    throw new Error(`Unsupported scope: ${scope}. Supported scopes: ${SUPPORTED_SCOPES.join(', ')}`);
  }
  return `${permissionKey} + ${scope}`;
}

/**
 * Parses a scoped permission string formatted as "module.resource.action + scope"
 */
export function parseScopedPermission(scopedPermission: string): { permissionKey: string; scope: ScopeType } {
  const parts = scopedPermission.split('+').map((p) => p.trim());
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error(
      `Invalid scoped permission format: "${scopedPermission}". Expected format: "module.resource.action + scope"`
    );
  }

  const [permissionKey, scopeStr] = parts;

  if (!isValidPermissionKey(permissionKey)) {
    throw new Error(`Invalid permission key: "${permissionKey}". Expected module.resource.action`);
  }

  if (!SUPPORTED_SCOPES.includes(scopeStr as ScopeType)) {
    throw new Error(
      `Invalid scope in permission string: "${scopeStr}". Supported scopes: ${SUPPORTED_SCOPES.join(', ')}`
    );
  }

  return {
    permissionKey,
    scope: scopeStr as ScopeType,
  };
}

/**
 * Authoritative system permission keys derived from SRS §5.2 (Role Permission Matrix).
 */
export const SYSTEM_PERMISSIONS = {
  // Platform settings & management
  PLATFORM_SETTINGS_VIEW: 'platform.settings.view',
  PLATFORM_SETTINGS_MANAGE: 'platform.settings.manage',
  PLATFORM_MANAGERS_VIEW: 'platform.manager_accounts.view',
  PLATFORM_MANAGERS_MANAGE: 'platform.manager_accounts.manage',

  // Owner onboarding & verification
  OWNER_ONBOARDING_VIEW: 'owner.onboarding.view',
  OWNER_ONBOARDING_MANAGE: 'owner.onboarding.manage',
  PROPERTY_VERIFICATION_VIEW: 'property.verification.view',
  PROPERTY_VERIFICATION_APPROVE: 'property.verification.approve',
  PROPERTY_VERIFICATION_REJECT: 'property.verification.reject',
  PROPERTY_VERIFICATION_OVERRIDE: 'property.verification.override',

  // Property profile
  PROPERTY_PROFILE_VIEW: 'property.profile.view',
  PROPERTY_PROFILE_CREATE: 'property.profile.create',
  PROPERTY_PROFILE_UPDATE: 'property.profile.update',
  PROPERTY_PROFILE_DELETE: 'property.profile.delete',

  // Inventory
  INVENTORY_VIEW: 'inventory.item.view',
  INVENTORY_MANAGE: 'inventory.item.manage',

  // Marketplace listings
  MARKETPLACE_LISTINGS_VIEW: 'marketplace.listing.view',
  MARKETPLACE_LISTINGS_MANAGE: 'marketplace.listing.manage',
  MARKETPLACE_LISTINGS_MODERATE: 'marketplace.listing.moderate',

  // Enquiries & visits
  ENQUIRIES_VIEW: 'enquiry.visit.view',
  ENQUIRIES_MANAGE: 'enquiry.visit.manage',

  // Bookings
  BOOKINGS_VIEW: 'booking.request.view',
  BOOKINGS_MANAGE: 'booking.request.manage',

  // Tenant & allocation
  TENANT_ALLOCATION_VIEW: 'tenant.allocation.view',
  TENANT_ALLOCATION_MANAGE: 'tenant.allocation.manage',

  // Financial records
  FINANCE_INVOICE_VIEW: 'finance.invoice.view',
  FINANCE_INVOICE_MANAGE: 'finance.invoice.manage',
  FINANCE_PAYMENT_VIEW: 'finance.payment.view',
  FINANCE_PAYMENT_VERIFY: 'finance.payment.verify',
  FINANCE_DEPOSIT_VIEW: 'finance.deposit.view',
  FINANCE_DEPOSIT_MANAGE: 'finance.deposit.manage',

  // Operations: complaints & maintenance
  COMPLAINTS_VIEW: 'operations.complaint.view',
  COMPLAINTS_MANAGE: 'operations.complaint.manage',
  MAINTENANCE_VIEW: 'operations.maintenance.view',
  MAINTENANCE_MANAGE: 'operations.maintenance.manage',

  // Staff assignments
  STAFF_ASSIGNMENTS_VIEW: 'staff.assignment.view',
  STAFF_ASSIGNMENTS_MANAGE: 'staff.assignment.manage',

  // Reports & audit
  REPORTS_VIEW: 'report.metric.view',
  REPORTS_EXPORT: 'report.metric.export',
  AUDIT_LOGS_VIEW: 'audit.log.view',
} as const;

export type SystemPermissionKey = typeof SYSTEM_PERMISSIONS[keyof typeof SYSTEM_PERMISSIONS];

/**
 * Authoritative Role Baseline Permissions.
 *
 * SRS §2.2 & §5.3 Critical Rules:
 * - Super Admin has platform-wide authority.
 * - Platform Manager has NO automatic baseline permissions; every permission must be explicitly granted.
 * - Hostel Owner has full permissions over owned properties.
 * - Student/Tenant has permissions over own records and discovering listings.
 * - Property Manager / Warden has operational permissions over assigned properties.
 */
export const ROLE_BASELINE_PERMISSIONS: Record<RoleKey, ReadonlySet<string>> = {
  // Super Admin: Inherits all platform permissions with platform_all scope
  [ROLE_KEYS.SUPER_ADMIN]: new Set(Object.values(SYSTEM_PERMISSIONS)),

  // Platform Manager: EMPTY SET! SRS §5.3: "A Platform Manager must never infer global authority
  // from the label 'Sub-Super Admin'; each permission must be explicitly granted."
  [ROLE_KEYS.PLATFORM_MANAGER]: new Set<string>(),

  // Hostel Owner: Full management over owned properties (SRS §5.2)
  [ROLE_KEYS.HOSTEL_OWNER]: new Set([
    SYSTEM_PERMISSIONS.OWNER_ONBOARDING_VIEW,
    SYSTEM_PERMISSIONS.OWNER_ONBOARDING_MANAGE,
    SYSTEM_PERMISSIONS.PROPERTY_VERIFICATION_VIEW,
    SYSTEM_PERMISSIONS.PROPERTY_PROFILE_VIEW,
    SYSTEM_PERMISSIONS.PROPERTY_PROFILE_CREATE,
    SYSTEM_PERMISSIONS.PROPERTY_PROFILE_UPDATE,
    SYSTEM_PERMISSIONS.PROPERTY_PROFILE_DELETE,
    SYSTEM_PERMISSIONS.INVENTORY_VIEW,
    SYSTEM_PERMISSIONS.INVENTORY_MANAGE,
    SYSTEM_PERMISSIONS.MARKETPLACE_LISTINGS_VIEW,
    SYSTEM_PERMISSIONS.MARKETPLACE_LISTINGS_MANAGE,
    SYSTEM_PERMISSIONS.ENQUIRIES_VIEW,
    SYSTEM_PERMISSIONS.ENQUIRIES_MANAGE,
    SYSTEM_PERMISSIONS.BOOKINGS_VIEW,
    SYSTEM_PERMISSIONS.BOOKINGS_MANAGE,
    SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW,
    SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE,
    SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_INVOICE_MANAGE,
    SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VERIFY,
    SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_MANAGE,
    SYSTEM_PERMISSIONS.COMPLAINTS_VIEW,
    SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE,
    SYSTEM_PERMISSIONS.MAINTENANCE_VIEW,
    SYSTEM_PERMISSIONS.MAINTENANCE_MANAGE,
    SYSTEM_PERMISSIONS.STAFF_ASSIGNMENTS_VIEW,
    SYSTEM_PERMISSIONS.STAFF_ASSIGNMENTS_MANAGE,
    SYSTEM_PERMISSIONS.REPORTS_VIEW,
    SYSTEM_PERMISSIONS.REPORTS_EXPORT,
    SYSTEM_PERMISSIONS.AUDIT_LOGS_VIEW,
  ]),

  // Student / Tenant: Discover listings and manage own profile, enquiries, bookings, stay, payments (SRS §5.2)
  [ROLE_KEYS.STUDENT_TENANT]: new Set([
    SYSTEM_PERMISSIONS.MARKETPLACE_LISTINGS_VIEW,
    SYSTEM_PERMISSIONS.ENQUIRIES_VIEW,
    SYSTEM_PERMISSIONS.ENQUIRIES_MANAGE,
    SYSTEM_PERMISSIONS.BOOKINGS_VIEW,
    SYSTEM_PERMISSIONS.BOOKINGS_MANAGE,
    SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_DEPOSIT_VIEW,
    SYSTEM_PERMISSIONS.COMPLAINTS_VIEW,
    SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE,
    SYSTEM_PERMISSIONS.MAINTENANCE_VIEW,
    SYSTEM_PERMISSIONS.MAINTENANCE_MANAGE,
  ]),

  // Property Manager / Warden: Operational access on assigned properties (SRS §5.2)
  [ROLE_KEYS.PROPERTY_MANAGER_WARDEN]: new Set([
    SYSTEM_PERMISSIONS.PROPERTY_PROFILE_VIEW,
    SYSTEM_PERMISSIONS.INVENTORY_VIEW,
    SYSTEM_PERMISSIONS.INVENTORY_MANAGE,
    SYSTEM_PERMISSIONS.ENQUIRIES_VIEW,
    SYSTEM_PERMISSIONS.ENQUIRIES_MANAGE,
    SYSTEM_PERMISSIONS.BOOKINGS_VIEW,
    SYSTEM_PERMISSIONS.BOOKINGS_MANAGE,
    SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW,
    SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE,
    SYSTEM_PERMISSIONS.FINANCE_INVOICE_VIEW,
    SYSTEM_PERMISSIONS.FINANCE_PAYMENT_VIEW,
    SYSTEM_PERMISSIONS.COMPLAINTS_VIEW,
    SYSTEM_PERMISSIONS.COMPLAINTS_MANAGE,
    SYSTEM_PERMISSIONS.MAINTENANCE_VIEW,
    SYSTEM_PERMISSIONS.MAINTENANCE_MANAGE,
    SYSTEM_PERMISSIONS.REPORTS_VIEW,
  ]),
};
