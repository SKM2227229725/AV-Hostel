import { RoleKey, ScopeType } from '../../../authorization/types';
import { SanitizedUser } from '../../users/types';

export interface UserRoleAssignmentSummary {
  id: string;
  roleKey: RoleKey;
  roleName: string;
  scopeType: ScopeType;
  scopeIds: string[];
  isActive: boolean;
}

export interface AdminUserListItem extends SanitizedUser {
  roleAssignments: UserRoleAssignmentSummary[];
}

export interface PlatformManagerPermissionGrant {
  id: string;
  permissionKey: string;
  effect: 'allow' | 'deny';
  cityId?: string;
}

export interface PlatformManagerSummary {
  id: string;
  clerkUserId: string;
  email: string;
  phone?: string;
  displayName: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  assignment: {
    id: string;
    roleKey: RoleKey;
    scopeType: ScopeType;
    scopeIds: string[];
    isActive: boolean;
  };
  permissions: PlatformManagerPermissionGrant[];
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type DataAvailabilityStatus = 'available' | 'unavailable';

export interface UsersKpiSummary {
  total: number;
  active: number;
  suspended: number;
  pending: number;
  status: 'available';
}

export interface OwnersKpiSummary {
  total: number;
  active: number;
  status: 'available';
}

export interface PlatformManagersKpiSummary {
  total: number;
  active: number;
  status: 'available';
}

export interface PropertiesKpiSummary {
  total: null;
  verified: null;
  status: 'unavailable';
  message: string;
}

export interface BedsKpiSummary {
  total: null;
  occupied: null;
  available: null;
  status: 'unavailable';
  message: string;
}

export interface BookingsKpiSummary {
  total: null;
  status: 'unavailable';
  message: string;
}

export interface PendingQueueItem<T = number> {
  count: T | null;
  status: DataAvailabilityStatus;
  message?: string;
}

export interface SuperAdminDashboardKpis {
  users: UsersKpiSummary;
  owners: OwnersKpiSummary;
  platformManagers: PlatformManagersKpiSummary;
  properties: PropertiesKpiSummary;
  beds: BedsKpiSummary;
  bookings: BookingsKpiSummary;
}

export interface SuperAdminDashboardPendingQueues {
  pendingUsers: PendingQueueItem<number>;
  propertyVerifications: PendingQueueItem<null>;
  ownerOnboarding: PendingQueueItem<null>;
  bookingRequests: PendingQueueItem<null>;
}

export interface SuperAdminDashboardData {
  kpis: SuperAdminDashboardKpis;
  pendingQueues: SuperAdminDashboardPendingQueues;
  generatedAt: string;
}
