import { connectDatabase } from '../src/database';
import { RoleModel } from '../src/database/models/access-control/Role';
import { UserModel } from '../src/database/models/users/User';
import { OwnerProfileModel } from '../src/database/models/owners/OwnerProfile';
import { PropertyModel } from '../src/database/models/properties/Property';
import mongoose from 'mongoose';

async function main() {
  try {
    console.log('Connecting to database...');
    await connectDatabase();
    console.log('Connected! DB name:', mongoose.connection.name);

    const roles = await RoleModel.find({}).lean();
    console.log('Roles in DB:', roles.map(r => ({ key: r.key, name: r.name })));

    const users = await UserModel.find({}).lean();
    console.log('Users in DB count:', users.length);
    for (const u of users) {
      console.log(`- User: ${u.displayName} (${u.email}), clerkUserId: ${u.clerkUserId}, id: ${u._id}`);
    }

    const owners = await OwnerProfileModel.find({}).lean();
    console.log('OwnerProfiles in DB count:', owners.length);

    const properties = await PropertyModel.find({}).lean();
    console.log('Properties in DB count:', properties.length);
    for (const p of properties) {
      console.log(`- Property: ${p.name} (${p.city}, ${p.propertyType}, status: ${p.status}, verified: ${p.verificationStatus})`);
    }

    process.exit(0);
  } catch (error) {
    console.error('Error during inspection:', error);
    process.exit(1);
  }
}

main();
