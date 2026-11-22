import { Types } from 'mongoose';
import { UserModel, IUser } from '../../../database/models/users/User';
import { RoleModel, UserRoleAssignmentModel, IRole } from '../../../database/models/access-control';
import { UserAuthorizationContext, RoleKey } from '../../../authorization/types';
import { sanitizeUser } from '../../users/services/user.service';
import { SanitizedUser } from '../../users/types';
import { AdminUserListItem, PaginationInfo, UserRoleAssignmentSummary } from '../types';
import { AdminUserQueryDto } from '../validation/admin.validation';

export class UserNotFoundError extends Error {
  constructor(message = 'User not found.') {
    super(message);
    this.name = 'UserNotFoundError';
  }
}

export class SelfSuspensionError extends Error {
  constructor(message = 'Super Admin cannot suspend their own account.') {
    super(message);
    this.name = 'SelfSuspensionError';
  }
}

/**
 * Escapes special characters for safe use in MongoDB RegExp queries to prevent regex injection.
 */
function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

export class AdminUserService {
  /**
   * Search and filter platform users with pagination and populated role assignments.
   */
  public static async listUsers(
    query: AdminUserQueryDto
  ): Promise<{ users: AdminUserListItem[]; pagination: PaginationInfo }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const mongoFilter: Record<string, unknown> = {};

    // 1. Status filter
    if (query.status) {
      mongoFilter.status = query.status;
    }

    // 2. Role filter
    if (query.role) {
      const roleDoc = await RoleModel.findOne({ key: query.role });
      if (roleDoc) {
        const assignments = await UserRoleAssignmentModel.find({
          roleId: roleDoc._id,
          isActive: true,
        }).select('userId');
        const userIds = assignments.map((a) => a.userId);
        mongoFilter._id = { $in: userIds };
      } else {
        // Role key does not exist; return empty result
        return {
          users: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        };
      }
    }

    // 3. Search filter across displayName, email, phone
    if (query.search) {
      const safeSearch = escapeRegex(query.search);
      const searchRegex = new RegExp(safeSearch, 'i');
      const searchCondition = [
        { displayName: { $regex: searchRegex } },
        { email: { $regex: searchRegex } },
        { phone: { $regex: searchRegex } },
      ];

      if (mongoFilter._id) {
        mongoFilter.$and = [{ _id: mongoFilter._id }, { $or: searchCondition }];
        delete mongoFilter._id;
      } else {
        mongoFilter.$or = searchCondition;
      }
    }

    // 4. Query total count and paginated items
    const [total, userDocs] = await Promise.all([
      UserModel.countDocuments(mongoFilter),
      UserModel.find(mongoFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    const totalPages = Math.ceil(total / limit) || 0;

    if (userDocs.length === 0) {
      return {
        users: [],
        pagination: { page, limit, total, totalPages },
      };
    }

    // 5. Populate role assignments for all returned users
    const userIds = userDocs.map((u) => u._id);
    const allAssignments = await UserRoleAssignmentModel.find({
      userId: { $in: userIds },
    }).populate<{ roleId: IRole }>('roleId');

    // Group assignments by userId
    const assignmentsByUser = new Map<string, UserRoleAssignmentSummary[]>();
    for (const assignment of allAssignments) {
      const uId = assignment.userId.toString();
      const role = assignment.roleId as IRole;
      if (!assignmentsByUser.has(uId)) {
        assignmentsByUser.set(uId, []);
      }
      assignmentsByUser.get(uId)!.push({
        id: assignment._id.toString(),
        roleKey: role ? (role.key as RoleKey) : ('student_tenant' as RoleKey),
        roleName: role ? role.name : 'Unknown Role',
        scopeType: assignment.scopeType,
        scopeIds: assignment.scopeIds || [],
        isActive: assignment.isActive,
      });
    }

    // 6. Assemble sanitized results
    const items: AdminUserListItem[] = userDocs.map((user) => {
      const sanitized = sanitizeUser(user);
      const roleAssignments = assignmentsByUser.get(user._id.toString()) || [];
      return {
        ...sanitized,
        roleAssignments,
      };
    });

    return {
      users: items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Suspend or reactivate an account with self-lockout safeguard.
   */
  public static async updateUserStatus(
    targetUserId: string,
    newStatus: 'active' | 'suspended',
    adminContext: UserAuthorizationContext
  ): Promise<SanitizedUser> {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new UserNotFoundError('Invalid user ID.');
    }

    const targetUser = await UserModel.findById(targetUserId);
    if (!targetUser) {
      throw new UserNotFoundError();
    }

    // Self-lockout safeguard: Super Admin cannot suspend themselves
    if (
      (targetUser._id.toString() === adminContext.internalUserId ||
        targetUser.clerkUserId === adminContext.clerkUserId) &&
      newStatus === 'suspended'
    ) {
      throw new SelfSuspensionError();
    }

    targetUser.status = newStatus;
    await targetUser.save();

    return sanitizeUser(targetUser);
  }
}
