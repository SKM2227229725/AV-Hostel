import { UserModel } from '../../../database/models/users/User';
import {
  RoleModel,
  UserRoleAssignmentModel,
  IRole,
} from '../../../database/models/access-control';
import { ROLE_KEYS } from '../../../authorization/types';
import { SuperAdminDashboardData } from '../types';

export class AdminDashboardService {
  /**
   * Retrieves authoritative platform KPIs and pending queue statistics for the Super Admin dashboard (SRS §4.2, §6.2, §7.3).
   *
   * Utilizes database-level aggregation to prevent loading entire collections into memory.
   * Transparently reports unimplemented future-phase domains as 'unavailable' with clean API contracts.
   */
  public static async getDashboardData(): Promise<SuperAdminDashboardData> {
    // 1. Concurrently execute database aggregations for users and role assignments
    const [userStatusAggregation, roleDocs] = await Promise.all([
      UserModel.aggregate<{ _id: string; count: number }>([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      RoleModel.find({
        key: { $in: [ROLE_KEYS.HOSTEL_OWNER, ROLE_KEYS.PLATFORM_MANAGER] },
      }).select('_id key'),
    ]);

    // 2. Parse User status metrics
    let totalUsers = 0;
    let activeUsers = 0;
    let suspendedUsers = 0;
    let pendingUsers = 0;

    for (const item of userStatusAggregation) {
      totalUsers += item.count;
      if (item._id === 'active') activeUsers = item.count;
      else if (item._id === 'suspended') suspendedUsers = item.count;
      else if (item._id === 'pending') pendingUsers = item.count;
    }

    // 3. Resolve role-based metrics for Owners and Platform Managers
    const ownerRole = roleDocs.find((r) => r.key === ROLE_KEYS.HOSTEL_OWNER);
    const pmRole = roleDocs.find((r) => r.key === ROLE_KEYS.PLATFORM_MANAGER);

    let totalOwners = 0;
    let activeOwners = 0;
    let totalPMs = 0;
    let activePMs = 0;

    const roleIdsToMatch = [ownerRole?._id, pmRole?._id].filter(Boolean);

    if (roleIdsToMatch.length > 0) {
      const assignmentAggregation = await UserRoleAssignmentModel.aggregate<{
        _id: { roleId: unknown; isActive: boolean };
        userCount: number;
      }>([
        {
          $match: {
            roleId: { $in: roleIdsToMatch },
          },
        },
        {
          $group: {
            _id: {
              roleId: '$roleId',
              isActive: '$isActive',
            },
            uniqueUsers: { $addToSet: '$userId' },
          },
        },
        {
          $project: {
            _id: 1,
            userCount: { $size: '$uniqueUsers' },
          },
        },
      ]);

      const ownerRoleIdStr = ownerRole?._id.toString();
      const pmRoleIdStr = pmRole?._id.toString();

      for (const item of assignmentAggregation) {
        const itemRoleIdStr = (item._id.roleId as { toString(): string }).toString();
        const isActive = item._id.isActive;

        if (itemRoleIdStr === ownerRoleIdStr) {
          totalOwners += item.userCount;
          if (isActive) {
            activeOwners += item.userCount;
          }
        } else if (itemRoleIdStr === pmRoleIdStr) {
          totalPMs += item.userCount;
          if (isActive) {
            activePMs += item.userCount;
          }
        }
      }
    }

    // 4. Assemble authoritative dashboard payload
    return {
      kpis: {
        users: {
          total: totalUsers,
          active: activeUsers,
          suspended: suspendedUsers,
          pending: pendingUsers,
          status: 'available',
        },
        owners: {
          total: totalOwners,
          active: activeOwners,
          status: 'available',
        },
        platformManagers: {
          total: totalPMs,
          active: activePMs,
          status: 'available',
        },
        properties: {
          total: null,
          verified: null,
          status: 'unavailable',
          message:
            'Property domain models and verification workflows are scheduled for Phase 2 implementation.',
        },
        beds: {
          total: null,
          occupied: null,
          available: null,
          status: 'unavailable',
          message:
            'Inventory and bed allocation domain models are scheduled for Phase 2 implementation.',
        },
        bookings: {
          total: null,
          status: 'unavailable',
          message:
            'Booking request workflow and data models are scheduled for Phase 3 implementation.',
        },
      },
      pendingQueues: {
        pendingUsers: {
          count: pendingUsers,
          status: 'available',
        },
        propertyVerifications: {
          count: null,
          status: 'unavailable',
          message:
            'Property verification queue workflow is scheduled for Phase 2 implementation.',
        },
        ownerOnboarding: {
          count: null,
          status: 'unavailable',
          message:
            'Owner onboarding verification queue is scheduled for Phase 2 implementation.',
        },
        bookingRequests: {
          count: null,
          status: 'unavailable',
          message:
            'Booking request workflow is scheduled for Phase 3 implementation.',
        },
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
