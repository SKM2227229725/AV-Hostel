import { UserModel } from '../../users/models/User';
import { RoleModel, UserRoleAssignmentModel, PermissionGrantModel, IRole } from '../models';
import {
  ActivePermissionGrant,
  ActiveRoleAssignmentSummary,
  RoleKey,
  ROLE_KEYS,
  SYSTEM_ROLES,
  UserAuthorizationContext,
} from '../../../authorization/types';

export class UserNotProvisionedError extends Error {
  constructor(message = 'Authenticated user has no internal AV-Hostel user profile') {
    super(message);
    this.name = 'UserNotProvisionedError';
  }
}

export class UserAccountInactiveError extends Error {
  constructor(status: string) {
    super(`User account is ${status}. Access denied.`);
    this.name = 'UserAccountInactiveError';
  }
}

export class NoActiveRolesError extends Error {
  constructor(message = 'User has no active role assignments in AV-Hostel') {
    super(message);
    this.name = 'NoActiveRolesError';
  }
}

export class RoleNotAssignedError extends Error {
  constructor(roleKey: string) {
    super(`User does not possess an active assignment for role: ${roleKey}`);
    this.name = 'RoleNotAssignedError';
  }
}

export class AmbiguousRoleSelectionError extends Error {
  public readonly availableRoles: string[];

  constructor(availableRoles: string[]) {
    super(
      `User has multiple active roles (${availableRoles.join(
        ', '
      )}). Explicit role selection is required via the X-Active-Role header.`
    );
    this.name = 'AmbiguousRoleSelectionError';
    this.availableRoles = availableRoles;
  }
}

export class AccessControlService {
  /**
   * Resolves the authoritative application-level authorization context for an authenticated user from MongoDB.
   *
   * Adheres strictly to AV-Hostel MVP SRS v1.1 (§2.1, §5.3, §5.4):
   * 1. Clerk identity is used purely as the identity link (clerkUserId); Clerk metadata is NOT the source of authority.
   * 2. Permissions are NEVER silently merged across multiple roles.
   * 3. If a user possesses multiple roles, an explicit active role selection (e.g. X-Active-Role) is mandatory.
   */
  public static async resolveUserAuthorizationContext(
    clerkUserId: string,
    requestedRoleKey?: string
  ): Promise<UserAuthorizationContext> {
    // 1. Fetch internal User document
    const user = await UserModel.findOne({ clerkUserId });
    if (!user) {
      throw new UserNotProvisionedError();
    }

    if (user.status !== 'active') {
      throw new UserAccountInactiveError(user.status);
    }

    // 2. Fetch all active role assignments for this user
    const assignments = await UserRoleAssignmentModel.find({
      userId: user._id,
      isActive: true,
    }).populate<{ roleId: IRole }>('roleId');

    if (!assignments || assignments.length === 0) {
      throw new NoActiveRolesError();
    }

    // Format all available assignments
    const availableRoleAssignments: ActiveRoleAssignmentSummary[] = assignments.map((assignment) => {
      const role = assignment.roleId as IRole;
      return {
        assignmentId: assignment._id.toString(),
        roleKey: role.key,
        roleName: role.name,
        scopeType: assignment.scopeType,
        scopeIds: assignment.scopeIds || [],
      };
    });

    // 3. Resolve active role assignment
    let activeAssignmentDoc = assignments[0];
    const availableRoleKeys = availableRoleAssignments.map((a) => a.roleKey);

    if (requestedRoleKey) {
      const matchIndex = assignments.findIndex(
        (a) => (a.roleId as IRole).key === requestedRoleKey
      );
      if (matchIndex === -1) {
        throw new RoleNotAssignedError(requestedRoleKey);
      }
      activeAssignmentDoc = assignments[matchIndex];
    } else {
      // If no active role requested, check role count
      if (assignments.length > 1) {
        // SRS §2.1: "A user may have more than one role. The user must explicitly select/switch the active workspace.
        // Permissions must not be silently merged."
        throw new AmbiguousRoleSelectionError(availableRoleKeys);
      }
      // Single active role: default to it
      activeAssignmentDoc = assignments[0];
    }

    const activeRole = (activeAssignmentDoc.roleId as IRole).key;
    const activeRoleAssignment: ActiveRoleAssignmentSummary = {
      assignmentId: activeAssignmentDoc._id.toString(),
      roleKey: activeRole,
      roleName: (activeAssignmentDoc.roleId as IRole).name,
      scopeType: activeAssignmentDoc.scopeType,
      scopeIds: activeAssignmentDoc.scopeIds || [],
    };

    // 4. Fetch explicit permission grants attached specifically to the active role assignment
    const grants = await PermissionGrantModel.find({
      roleAssignmentId: activeAssignmentDoc._id,
    });

    const explicitGrants = new Map<string, ActivePermissionGrant>();
    for (const grant of grants) {
      explicitGrants.set(grant.permissionKey, {
        permissionKey: grant.permissionKey,
        effect: grant.effect,
        propertyId: grant.propertyId,
        cityId: grant.cityId,
      });
    }

    return {
      internalUserId: user._id.toString(),
      clerkUserId: user.clerkUserId,
      email: user.email,
      displayName: user.displayName,
      userStatus: user.status,
      activeRole,
      activeRoleAssignment,
      availableRoleAssignments,
      explicitGrants,
    };
  }

  /**
   * Seed the 5 system roles into MongoDB if they do not exist.
   */
  public static async seedSystemRoles(): Promise<void> {
    for (const roleKey of Object.values(ROLE_KEYS)) {
      const meta = SYSTEM_ROLES[roleKey];
      await RoleModel.findOneAndUpdate(
        { key: roleKey },
        {
          $setOnInsert: {
            key: meta.key,
            name: meta.name,
            description: meta.description,
            isSystemRole: true,
          },
        },
        { upsert: true, new: true }
      );
    }
  }
}
