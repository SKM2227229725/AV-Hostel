'use client';

import React from 'react';
import { usePermissions } from '../../hooks/usePermissions';
import { RoleKey } from '../../types/auth';

interface CanProps {
  permission?: string;
  role?: RoleKey | RoleKey[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Declarative conditional rendering component based on active permissions and roles.
 * Note: Frontend checks are for UI visibility only; backend remains authoritative.
 */
export const Can: React.FC<CanProps> = ({
  permission,
  role,
  fallback = null,
  children,
}) => {
  const { hasPermission, hasRole } = usePermissions();

  let isAllowed = true;

  if (permission && !hasPermission(permission)) {
    isAllowed = false;
  }

  if (role && !hasRole(role)) {
    isAllowed = false;
  }

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};
