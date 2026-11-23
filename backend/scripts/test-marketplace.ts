import { connectDatabase } from '../src/database';
import { MarketplaceService } from '../src/modules/marketplace/services/marketplace.service';

async function main() {
  await connectDatabase();
  const res = await MarketplaceService.searchProperties({ page: 1, limit: 12 });
  console.log('MARKETPLACE_SEARCH_TOTAL:', res.pagination.total);
  for (const p of res.properties) {
    console.log(`- ${p.name} | ${p.city} | ${p.locality} | minRent: ${p.pricing.minRentAmountMinor} | availableBeds: ${p.availability.availableBeds}/${p.availability.totalBeds}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
