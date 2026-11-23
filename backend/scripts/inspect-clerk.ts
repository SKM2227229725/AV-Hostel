import { createClerkClient } from '@clerk/express';
import { config } from '../src/config';

async function main() {
  const clerk = createClerkClient({ secretKey: config.clerkSecretKey });
  const response = await clerk.users.getUserList({ limit: 50 });
  console.log('Total users in Clerk:', response.totalCount ?? response.data?.length);
  for (const u of response.data || []) {
    const primaryEmail = u.emailAddresses.find(e => e.id === u.primaryEmailAddressId)?.emailAddress || u.emailAddresses[0]?.emailAddress;
    const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || primaryEmail?.split('@')[0] || 'User';
    console.log(`- Clerk User: ${name} (${primaryEmail}), id: ${u.id}, createdAt: ${new Date(u.createdAt).toISOString()}`);
  }
}

main().catch(err => {
  console.error('Error querying Clerk:', err);
  process.exit(1);
});
