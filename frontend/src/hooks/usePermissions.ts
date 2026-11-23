import { useMemo } from 'react';
import { useWorkspaceContext } from '../context/WorkspaceContext';
import { checkPermission, SYSTEM_PERMISSIONS } from '../lib/permissions';
import { RoleKey, ROLE_KEYS } from '../types/auth';

export function usePermissions() {
  const { activeRoleKey, availableRoles } = useWorkspaceContext();

  const userRoles = useMemo(
    () => availableRoles.map((r) => r.roleKey),
    [availableRoles]
  );

  return useMemo(() => {
    const hasPermission = (permissionKey: string): boolean => {
      return checkPermission(activeRoleKey, permissionKey);
    };

    const hasRole = (role: RoleKey | RoleKey[]): boolean => {
      if (Array.isArray(role)) {
        return activeRoleKey ? role.includes(activeRoleKey) : false;
      }
      return activeRoleKey === role;
    };

    const hasAssignedRole = (role: RoleKey): boolean => {
      return userRoles.includes(role);
    };

    return {
      activeRole: activeRoleKey,
      availableRoles: userRoles,
      hasPermission,
      can: hasPermission,
      hasRole,
      hasAssignedRole,
      isSuperAdmin: activeRoleKey === ROLE_KEYS.SUPER_ADMIN,
      isPlatformManager: activeRoleKey === ROLE_KEYS.PLATFORM_MANAGER,
      isOwner: activeRoleKey === ROLE_KEYS.HOSTEL_OWNER,
      isWarden: activeRoleKey === ROLE_KEYS.PROPERTY_MANAGER_WARDEN,
      isStudent: activeRoleKey === ROLE_KEYS.STUDENT_TENANT,
      permissions: SYSTEM_PERMISSIONS,
    };
  }, [activeRoleKey, userRoles]);
}
