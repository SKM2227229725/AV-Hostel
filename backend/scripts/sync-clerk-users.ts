import { connectDatabase } from '../src/database';
import { UserModel } from '../src/database/models/users/User';
import { RoleModel, UserRoleAssignmentModel } from '../src/database/models/access-control';
import { createClerkClient } from '@clerk/express';
import { config } from '../src/config';
import { ROLE_KEYS, SYSTEM_ROLES } from '../src/authorization/types';

export async function syncClerkUsersWithDatabase(): Promise<{
  totalClerkUsers: number;
  createdCount: number;
  updatedCount: number;
}> {
  await connectDatabase();

  const clerk = createClerkClient({ secretKey: config.clerkSecretKey });
  const clerkUsers = await clerk.users.getUserList({ limit: 100 });

  // Ensure default student_tenant role exists
  let studentRole = await RoleModel.findOne({ key: ROLE_KEYS.STUDENT_TENANT });
  if (!studentRole) {
    studentRole = await RoleModel.create({
      key: ROLE_KEYS.STUDENT_TENANT,
      name: SYSTEM_ROLES.student_tenant.name,
      description: SYSTEM_ROLES.student_tenant.description,
      isSystemRole: true,
    });
  }

  let createdCount = 0;
  let updatedCount = 0;

  for (const clerkUser of clerkUsers.data || []) {
    const primaryEmail =
      clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)
        ?.emailAddress ||
      clerkUser.emailAddresses[0]?.emailAddress ||
      `${clerkUser.id}@clerk.local`;

    const displayName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
      clerkUser.username ||
      primaryEmail.split('@')[0] ||
      'User';

    const phone = clerkUser.phoneNumbers?.[0]?.phoneNumber || undefined;

    let user = await UserModel.findOne({ clerkUserId: clerkUser.id });

    if (!user) {
      // Also check if user exists by email (to avoid duplicate email index violations)
      user = await UserModel.findOne({ email: primaryEmail.toLowerCase() });
      if (user) {
        user.clerkUserId = clerkUser.id;
        user.displayName = displayName;
        if (phone) user.phone = phone;
        user.lastSeenAt = new Date(clerkUser.lastSignInAt || clerkUser.createdAt || Date.now());
        await user.save();
        updatedCount++;
      } else {
        user = await UserModel.create({
          clerkUserId: clerkUser.id,
          email: primaryEmail.toLowerCase(),
          displayName,
          phone,
          status: 'active',
          lastSeenAt: new Date(clerkUser.lastSignInAt || clerkUser.createdAt || Date.now()),
          createdAt: new Date(clerkUser.createdAt || Date.now()),
        });
        createdCount++;
      }
    } else {
      let changed = false;
      if (user.email !== primaryEmail.toLowerCase()) {
        user.email = primaryEmail.toLowerCase();
        changed = true;
      }
      if (user.displayName !== displayName && displayName !== 'User') {
        user.displayName = displayName;
        changed = true;
      }
      if (phone && user.phone !== phone) {
        user.phone = phone;
        changed = true;
      }
      if (changed) {
        await user.save();
        updatedCount++;
      }
    }

    // Check if user has any active role assignment
    const existingAssignment = await UserRoleAssignmentModel.findOne({
      userId: user._id,
      isActive: true,
    });

    if (!existingAssignment) {
      await UserRoleAssignmentModel.create({
        userId: user._id,
        roleId: studentRole._id,
        scopeType: 'own_record',
        scopeIds: [],
        isActive: true,
      });
      console.log(`Assigned default student_tenant role to ${user.displayName} (${user.email})`);
    }
  }

  console.log(`Sync complete: ${clerkUsers.data.length} Clerk users. Created: ${createdCount}, Updated: ${updatedCount}`);
  return {
    totalClerkUsers: clerkUsers.data.length,
    createdCount,
    updatedCount,
  };
}

if (require.main === module || process.argv[1]?.includes('sync-clerk-users')) {
  syncClerkUsersWithDatabase()
    .then((res) => {
      console.log('Sync Result:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Sync failed:', err);
      process.exit(1);
    });
}
