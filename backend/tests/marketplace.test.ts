import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { marketplaceRouter } from '../src/modules/marketplace/routes/marketplace.routes';
import {
  MarketplaceService,
  MarketplacePropertyNotFoundError,
} from '../src/modules/marketplace/services/marketplace.service';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Public Marketplace Discovery & Property Details (Task 3.1)', () => {
  function createTestApp() {
    const app = express();
    app.use(express.json());
    app.use('/api/v1/marketplace', marketplaceRouter);
    app.use(errorHandler);
    return app;
  }

  const sampleCard = {
    id: '709b1f77bcf86cd799439033',
    name: 'Green View Luxury PG',
    slug: 'green-view-luxury-pg-bengaluru',
    city: 'Bengaluru',
    locality: 'Koramangala',
    address: '123 4th Cross, Koramangala',
    propertyType: 'pg' as const,
    genderCategory: 'coed' as const,
    description: 'Premier student PG with attached washrooms and high-speed wifi.',
    amenities: ['Wifi', 'AC', 'Power Backup', 'Food'],
    images: [
      {
        id: 'img_1',
        assetId: 'properties/709b1f77bcf86cd799439033/images/facade.jpg',
        caption: 'Building Facade',
        isCover: true,
      },
    ],
    pricing: {
      minRentAmountMinor: 900000,
      maxRentAmountMinor: 1500000,
      currency: 'INR',
    },
    availability: {
      totalBeds: 12,
      availableBeds: 5,
      hasAvailability: true,
    },
    status: 'active' as const,
    publishedAt: new Date('2026-11-20T10:00:00.000Z'),
  };

  const sampleCard2 = {
    id: '709b1f77bcf86cd799439044',
    name: 'Sunrise Boys Hostel',
    slug: 'sunrise-boys-hostel-bengaluru',
    city: 'Bengaluru',
    locality: 'Indiranagar',
    address: '456 100ft Road, Indiranagar',
    propertyType: 'hostel' as const,
    genderCategory: 'boys' as const,
    description: 'Clean boys hostel near metro station.',
    amenities: ['Wifi', 'Power Backup', 'Laundry'],
    images: [
      {
        id: 'img_2',
        assetId: 'properties/709b1f77bcf86cd799439044/images/main.jpg',
        caption: 'Hostel View',
        isCover: true,
      },
    ],
    pricing: {
      minRentAmountMinor: 650000,
      maxRentAmountMinor: 850000,
      currency: 'INR',
    },
    availability: {
      totalBeds: 20,
      availableBeds: 0,
      hasAvailability: false,
    },
    status: 'active' as const,
    publishedAt: new Date('2026-11-21T10:00:00.000Z'),
  };

  const sampleDetail = {
    id: '709b1f77bcf86cd799439033',
    name: 'Green View Luxury PG',
    slug: 'green-view-luxury-pg-bengaluru',
    address: '123 4th Cross, Koramangala',
    locality: 'Koramangala',
    city: 'Bengaluru',
    propertyType: 'pg' as const,
    genderCategory: 'coed' as const,
    description: 'Premier student PG with attached washrooms and high-speed wifi.',
    rules: ['Gate closes at 11 PM', 'No smoking'],
    amenities: ['Wifi', 'AC', 'Power Backup', 'Food'],
    images: [
      {
        id: 'img_1',
        assetId: 'properties/709b1f77bcf86cd799439033/images/facade.jpg',
        caption: 'Building Facade',
        isCover: true,
      },
    ],
    pricing: {
      minRentAmountMinor: 900000,
      maxRentAmountMinor: 1500000,
      currency: 'INR',
    },
    availability: {
      totalBeds: 12,
      availableBeds: 5,
      hasAvailability: true,
    },
    inventorySummary: {
      totalBuildings: 1,
      totalFloors: 3,
      totalRooms: 6,
      totalBeds: 12,
      roomConfigurations: [
        {
          roomId: 'room_101',
          roomNumber: '101',
          sharingType: 'double',
          capacity: 2,
          amenities: ['AC', 'Attached Washroom'],
          totalBeds: 2,
          availableBeds: 1,
          rentAmountMinor: 1200000,
          depositAmountMinor: 2400000,
        },
        {
          roomId: 'room_102',
          roomNumber: '102',
          sharingType: 'triple',
          capacity: 3,
          amenities: ['Geyser'],
          totalBeds: 3,
          availableBeds: 2,
          rentAmountMinor: 900000,
          depositAmountMinor: 1800000,
        },
      ],
    },
    publishedAt: new Date('2026-11-20T10:00:00.000Z'),
  };

  // =========================================================================
  // 1. PUBLIC MARKETPLACE SEARCH & FILTERING (SRS §6.5, §7.5)
  // =========================================================================
  describe('1. Public Marketplace Search API: GET /api/v1/marketplace/properties', () => {
    it('Public Access: allows unauthenticated public access (no auth header needed)', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;

      MarketplaceService.searchProperties = async () => ({
        properties: [sampleCard],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/marketplace/properties`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(Array.isArray(body.data), true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].slug, 'green-view-luxury-pg-bengaluru');
        assert.strictEqual(body.meta.pagination.total, 1);
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Filtering: passes validated location and category filters to service', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;
      let capturedQuery: any = null;

      MarketplaceService.searchProperties = async (q) => {
        capturedQuery = q;
        return {
          properties: [sampleCard],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const queryParams = new URLSearchParams({
          city: 'Bengaluru',
          locality: 'Koramangala',
          genderCategory: 'coed',
          propertyType: 'pg',
          page: '1',
          limit: '10',
        });

        const res = await fetch(`http://127.0.0.1:${port}/api/v1/marketplace/properties?${queryParams.toString()}`);
        assert.strictEqual(res.status, 200);

        assert.strictEqual(capturedQuery.city, 'Bengaluru');
        assert.strictEqual(capturedQuery.locality, 'Koramangala');
        assert.strictEqual(capturedQuery.genderCategory, 'coed');
        assert.strictEqual(capturedQuery.propertyType, 'pg');
        assert.strictEqual(capturedQuery.limit, 10);
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Text Search: passes validated search parameter for text matching', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;
      let capturedQuery: any = null;

      MarketplaceService.searchProperties = async (q) => {
        capturedQuery = q;
        return {
          properties: [sampleCard],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties?search=Luxury+PG`
        );
        assert.strictEqual(res.status, 200);
        assert.strictEqual(capturedQuery.search, 'Luxury PG');
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Inventory Filters: correctly parses minPrice, maxPrice, and availableOnly parameters', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;
      let capturedQuery: any = null;

      MarketplaceService.searchProperties = async (q) => {
        capturedQuery = q;
        return {
          properties: [sampleCard],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const queryParams = new URLSearchParams({
          minPrice: '800000',
          maxPrice: '1500000',
          availableOnly: 'true',
        });

        const res = await fetch(`http://127.0.0.1:${port}/api/v1/marketplace/properties?${queryParams.toString()}`);
        assert.strictEqual(res.status, 200);

        assert.strictEqual(capturedQuery.minPrice, 800000);
        assert.strictEqual(capturedQuery.maxPrice, 1500000);
        assert.strictEqual(capturedQuery.availableOnly, true);
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Amenities Filter: correctly parses comma-separated amenities', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;
      let capturedQuery: any = null;

      MarketplaceService.searchProperties = async (q) => {
        capturedQuery = q;
        return {
          properties: [sampleCard],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties?amenities=Wifi,AC,Food`
        );
        assert.strictEqual(res.status, 200);

        assert.deepStrictEqual(capturedQuery.amenities, ['Wifi', 'AC', 'Food']);
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Sorting: passes allow-listed sortBy and sortOrder parameters', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;
      let capturedQuery: any = null;

      MarketplaceService.searchProperties = async (q) => {
        capturedQuery = q;
        return {
          properties: [sampleCard2, sampleCard],
          pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties?sortBy=price&sortOrder=asc`
        );
        assert.strictEqual(res.status, 200);

        assert.strictEqual(capturedQuery.sortBy, 'price');
        assert.strictEqual(capturedQuery.sortOrder, 'asc');
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });

    it('Pagination Cap: enforces max limit of 100 per SRS §7.1', async () => {
      const app = createTestApp();

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/marketplace/properties?limit=150`);
        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Strict Schema Validation: rejects unrecognized or forbidden query parameters with HTTP 400', async () => {
      const app = createTestApp();

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties?forbiddenParam=exploit&limit=20`
        );
        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Privacy & Data Sanitization: listing card excludes owner KYC, documents, and internal IDs', async () => {
      const app = createTestApp();
      const originalSearch = MarketplaceService.searchProperties;

      MarketplaceService.searchProperties = async () => ({
        properties: [sampleCard],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/marketplace/properties`);
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        const card = body.data[0];

        // Allowed public fields
        assert.ok(card.id);
        assert.ok(card.name);
        assert.ok(card.slug);
        assert.ok(card.pricing.minRentAmountMinor);
        assert.ok(card.availability.availableBeds !== undefined);

        // Disallowed private fields
        assert.strictEqual(card.ownerId, undefined);
        assert.strictEqual(card.clerkUserId, undefined);
        assert.strictEqual(card.verificationDecision, undefined);
        assert.strictEqual(card.kycRecord, undefined);
      } finally {
        MarketplaceService.searchProperties = originalSearch;
        server.close();
      }
    });
  });

  // =========================================================================
  // 2. PUBLIC PROPERTY DETAILS BY SLUG (SRS §6.5, §7.5)
  // =========================================================================
  describe('2. Public Property Detail API: GET /api/v1/marketplace/properties/:slug', () => {
    it('Public Access: retrieves approved property details by slug without authentication', async () => {
      const app = createTestApp();
      const originalGetBySlug = MarketplaceService.getPropertyBySlug;

      MarketplaceService.getPropertyBySlug = async (slug) => {
        if (slug === 'green-view-luxury-pg-bengaluru') {
          return sampleDetail;
        }
        throw new MarketplacePropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties/green-view-luxury-pg-bengaluru`
        );
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.name, 'Green View Luxury PG');
        assert.strictEqual(body.data.slug, 'green-view-luxury-pg-bengaluru');
        assert.strictEqual(body.data.inventorySummary.totalBuildings, 1);
        assert.strictEqual(body.data.inventorySummary.totalRooms, 6);
        assert.strictEqual(body.data.inventorySummary.totalBeds, 12);
        assert.strictEqual(body.data.inventorySummary.roomConfigurations.length, 2);
        assert.strictEqual(body.data.availability.availableBeds, 5);
      } finally {
        MarketplaceService.getPropertyBySlug = originalGetBySlug;
        server.close();
      }
    });

    it('ID & State Probing Mitigation: returns HTTP 404 for non-existent or unapproved property', async () => {
      const app = createTestApp();
      const originalGetBySlug = MarketplaceService.getPropertyBySlug;

      MarketplaceService.getPropertyBySlug = async () => {
        throw new MarketplacePropertyNotFoundError(
          'Property not found or is not available on the marketplace.'
        );
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties/unverified-hostel-pg`
        );
        assert.strictEqual(res.status, 404);

        const body = (await res.json()) as any;
        assert.strictEqual(body.success, false);
        assert.strictEqual(body.error.code, 'PROPERTY_NOT_FOUND');
      } finally {
        MarketplaceService.getPropertyBySlug = originalGetBySlug;
        server.close();
      }
    });

    it('Validation: rejects malformed slug containing invalid characters with HTTP 400', async () => {
      const app = createTestApp();

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties/invalid_slug_with_special%21%40`
        );
        assert.strictEqual(res.status, 400);

        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Zero Document Leakage: public detail response never includes private verification documents', async () => {
      const app = createTestApp();
      const originalGetBySlug = MarketplaceService.getPropertyBySlug;

      MarketplaceService.getPropertyBySlug = async () => sampleDetail;

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/marketplace/properties/green-view-luxury-pg-bengaluru`
        );
        assert.strictEqual(res.status, 200);

        const body = (await res.json()) as any;
        const prop = body.data;

        // Image check
        assert.ok(prop.images);
        const hasDocument = prop.images.some((img: any) => img.category === 'document');
        assert.strictEqual(hasDocument, false);

        // Security check: no owner internal user ID
        assert.strictEqual(prop.ownerId, undefined);
        assert.strictEqual(prop.internalUserId, undefined);
      } finally {
        MarketplaceService.getPropertyBySlug = originalGetBySlug;
        server.close();
      }
    });
  });
});
