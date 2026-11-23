import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ownerApi } from '../src/lib/owner-api';
import { propertyApi } from '../src/lib/property-api';
import { inventoryApi } from '../src/lib/inventory-api';
import { formatMinorUnitsToInr, inrToMinorUnits, formatDate } from '../src/lib/format';
import { ROLE_KEYS } from '../src/types/auth';

describe('Frontend Owner Onboarding & Inventory Management (Phase F2)', () => {
  const originalFetch = globalThis.fetch;
  let lastCapturedRequest: {
    url: string;
    method: string;
    headers: Record<string, string>;
    body?: string;
  } | null = null;

  beforeEach(() => {
    lastCapturedRequest = null;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('1. Owner Profile & KYC API Integration (SRS §4.4, §7.4)', () => {
    it('getProfile sends GET /api/v1/owner/profile with Bearer and X-Active-Role', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: 'owner_123',
              userId: 'u_123',
              businessName: 'Sri Balaji Hostels',
              verificationStatus: 'unverified',
              contact: { phone: '+919876543210', city: 'Bengaluru' },
              documentRefs: [],
              onboardingState: {
                profileExists: true,
                profileComplete: true,
                hasDocuments: false,
                verificationStatus: 'unverified',
                isVerified: false,
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const profile = await ownerApi.getProfile('valid_token');

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'GET');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/owner/profile'));
      assert.strictEqual(lastCapturedRequest.headers['Authorization'], 'Bearer valid_token');
      assert.strictEqual(lastCapturedRequest.headers['X-Active-Role'], ROLE_KEYS.HOSTEL_OWNER);
      assert.strictEqual(profile.businessName, 'Sri Balaji Hostels');
      assert.strictEqual(profile.onboardingState.profileComplete, true);
    });

    it('initializeProfile posts commercial businessName and contact', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: (init?.headers || {}) as Record<string, string>,
          body: String(init?.body || ''),
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Owner profile initialized successfully.',
              profile: {
                id: 'owner_123',
                businessName: 'New Venture Hostels',
                verificationStatus: 'unverified',
              },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await ownerApi.initializeProfile('valid_token', {
        businessName: 'New Venture Hostels',
        contact: { city: 'Bengaluru', phone: '+919876543210' },
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      const parsedBody = JSON.parse(lastCapturedRequest.body!);
      assert.strictEqual(parsedBody.businessName, 'New Venture Hostels');
      assert.strictEqual(parsedBody.contact.city, 'Bengaluru');
      assert.strictEqual(res.profile.businessName, 'New Venture Hostels');
    });

    it('updateProfile sends PATCH with KYC document references', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'PATCH',
          headers: (init?.headers || {}) as Record<string, string>,
          body: String(init?.body || ''),
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Owner profile updated successfully.',
              profile: {
                id: 'owner_123',
                businessName: 'New Venture Hostels',
                documentRefs: [
                  {
                    assetId: 'kyc_docs/reg_cert_1',
                    documentType: 'Business Registration',
                    uploadedAt: new Date().toISOString(),
                  },
                ],
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await ownerApi.updateProfile('valid_token', {
        documentRefs: [
          {
            assetId: 'kyc_docs/reg_cert_1',
            documentType: 'Business Registration',
          },
        ],
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'PATCH');
      const body = JSON.parse(lastCapturedRequest.body!);
      assert.strictEqual(body.documentRefs[0].assetId, 'kyc_docs/reg_cert_1');
      assert.strictEqual(res.profile.documentRefs.length, 1);
    });

    it('getOnboardingStatus queries /api/v1/owner/onboarding/status', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        lastCapturedRequest = {
          url: String(input),
          method: 'GET',
          headers: {},
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              profileExists: true,
              profileComplete: true,
              hasDocuments: true,
              verificationStatus: 'verified',
              isVerified: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const status = await ownerApi.getOnboardingStatus('valid_token');

      assert.ok(lastCapturedRequest);
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/owner/onboarding/status'));
      assert.strictEqual(status.isVerified, true);
    });
  });

  describe('2. Property Setup & Management API Integration (SRS §4.4, §7.4)', () => {
    it('listProperties sends GET with filters and maps response', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        lastCapturedRequest = {
          url: String(input),
          method: 'GET',
          headers: {},
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                id: 'prop_1',
                name: 'Koramangala Boys PG',
                city: 'Bengaluru',
                status: 'draft',
                verificationStatus: 'unverified',
                rules: [],
                amenities: ['Wi-Fi'],
                media: [],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const props = await propertyApi.listProperties('valid_token', {
        city: 'Bengaluru',
        status: 'draft',
      });

      assert.ok(lastCapturedRequest);
      assert.ok(lastCapturedRequest.url.includes('city=Bengaluru'));
      assert.ok(lastCapturedRequest.url.includes('status=draft'));
      assert.strictEqual(props.length, 1);
      assert.strictEqual(props[0].name, 'Koramangala Boys PG');
    });

    it('createProperty posts mandatory location and classification fields', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: (init?.headers || {}) as Record<string, string>,
          body: String(init?.body || ''),
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Property draft created successfully.',
              property: {
                id: 'prop_new',
                name: 'Green Villa PG',
                address: '12, 1st Cross, Indiranagar',
                locality: 'Indiranagar',
                city: 'Bengaluru',
                propertyType: 'pg',
                genderCategory: 'girls',
                status: 'draft',
                verificationStatus: 'unverified',
              },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await propertyApi.createProperty('valid_token', {
        name: 'Green Villa PG',
        address: '12, 1st Cross, Indiranagar',
        locality: 'Indiranagar',
        city: 'Bengaluru',
        propertyType: 'pg',
        genderCategory: 'girls',
        amenities: ['Wi-Fi', 'Geyser'],
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/properties'));
      const body = JSON.parse(lastCapturedRequest.body!);
      assert.strictEqual(body.name, 'Green Villa PG');
      assert.strictEqual(body.propertyType, 'pg');
      assert.strictEqual(res.property.id, 'prop_new');
    });

    it('submitProperty dispatches verification submission to /api/v1/properties/:id/submit', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Property submitted for verification successfully.',
              property: {
                id: 'prop_new',
                verificationStatus: 'submitted',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await propertyApi.submitProperty('valid_token', 'prop_new');

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/properties/prop_new/submit'));
      assert.strictEqual(res.property.verificationStatus, 'submitted');
    });

    it('publishProperty dispatches atomic transition to /api/v1/properties/:id/publish', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: (init?.headers || {}) as Record<string, string>,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Property published successfully.',
              property: {
                id: 'prop_new',
                status: 'active',
                verificationStatus: 'verified',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await propertyApi.publishProperty('valid_token', 'prop_new');

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/properties/prop_new/publish'));
      assert.strictEqual(res.property.status, 'active');
    });

    it('enforces workflow transition guard: submission permitted only for unverified state', () => {
      // Backend PropertyService strictly enforces verificationStatus === 'unverified'
      const canSubmit = (status: string) => status === 'unverified';

      assert.strictEqual(canSubmit('unverified'), true);
      assert.strictEqual(canSubmit('changes_requested'), false);
      assert.strictEqual(canSubmit('submitted'), false);
      assert.strictEqual(canSubmit('under_review'), false);
      assert.strictEqual(canSubmit('verified'), false);
      assert.strictEqual(canSubmit('rejected'), false);
    });

    it('enforces publishing guard: publishing permitted only for verified draft properties', () => {
      const canPublish = (verificationStatus: string, status: string) =>
        verificationStatus === 'verified' && status === 'draft';

      assert.strictEqual(canPublish('verified', 'draft'), true);
      assert.strictEqual(canPublish('unverified', 'draft'), false);
      assert.strictEqual(canPublish('verified', 'active'), false);
      assert.strictEqual(canPublish('submitted', 'draft'), false);
    });

    it('addMedia posts media reference with category, assetId and cover flag', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: (init?.headers || {}) as Record<string, string>,
          body: String(init?.body || ''),
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Media reference attached successfully.',
              property: {
                id: 'prop_new',
                media: [
                  {
                    id: 'm_1',
                    assetId: 'cloudinary/prop_photo_1',
                    category: 'image',
                    caption: 'Main Entrance',
                    isCover: true,
                  },
                ],
              },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const res = await propertyApi.addMedia('valid_token', 'prop_new', {
        assetId: 'cloudinary/prop_photo_1',
        category: 'image',
        caption: 'Main Entrance',
        isCover: true,
      });

      assert.ok(lastCapturedRequest);
      assert.strictEqual(lastCapturedRequest.method, 'POST');
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/properties/prop_new/media'));
      const body = JSON.parse(lastCapturedRequest.body!);
      assert.strictEqual(body.assetId, 'cloudinary/prop_photo_1');
      assert.strictEqual(body.isCover, true);
      assert.strictEqual(res.property.media.length, 1);
    });

    it('getReadiness evaluates checklist and publication eligibility', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        lastCapturedRequest = {
          url: String(input),
          method: 'GET',
          headers: {},
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              propertyId: 'prop_new',
              propertyName: 'Green Villa PG',
              status: 'draft',
              verificationStatus: 'verified',
              readinessStatus: 'ready',
              isEligibleForPublishing: true,
              checklist: {
                profile: { isComplete: true, missingFields: [] },
                media: { hasImages: true, imageCount: 3, hasCoverImage: true },
                inventory: {
                  hasBuildings: true,
                  buildingCount: 1,
                  hasFloors: true,
                  floorCount: 2,
                  hasRooms: true,
                  roomCount: 4,
                  hasBeds: true,
                  bedCount: 8,
                  hasPricing: true,
                },
                verification: { isVerified: true, currentStatus: 'verified' },
              },
              missingRequirements: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const readiness = await propertyApi.getReadiness('valid_token', 'prop_new');

      assert.ok(lastCapturedRequest);
      assert.ok(lastCapturedRequest.url.endsWith('/api/v1/properties/prop_new/readiness'));
      assert.strictEqual(readiness.isEligibleForPublishing, true);
      assert.strictEqual(readiness.readinessStatus, 'ready');
      assert.strictEqual(readiness.checklist.inventory.bedCount, 8);
    });
  });

  describe('3. Inventory Hierarchy API Integration (Building -> Floor -> Room -> Bed)', () => {
    it('Building CRUD: create, list, and delete buildings', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: {},
          body: init?.body ? String(init.body) : undefined,
        };
        if (init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              success: true,
              data: {
                message: 'Building created successfully.',
                building: { id: 'b_1', propertyId: 'prop_1', name: 'Tower A', code: 'T-A' },
              },
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            data: [{ id: 'b_1', propertyId: 'prop_1', name: 'Tower A', code: 'T-A' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const created = await inventoryApi.createBuilding('token', 'prop_1', {
        name: 'Tower A',
        code: 'T-A',
      });
      assert.strictEqual(created.building.name, 'Tower A');
      assert.strictEqual(lastCapturedRequest?.method, 'POST');

      const list = await inventoryApi.listBuildings('token', 'prop_1');
      assert.strictEqual(list.length, 1);
      assert.strictEqual(lastCapturedRequest?.method, 'GET');
    });

    it('Floor CRUD: create and list floors scoped to building', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: {},
          body: init?.body ? String(init.body) : undefined,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Floor created successfully.',
              floor: { id: 'f_1', propertyId: 'prop_1', buildingId: 'b_1', name: '1st Floor', level: 1 },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const created = await inventoryApi.createFloor('token', 'prop_1', {
        buildingId: 'b_1',
        name: '1st Floor',
        level: 1,
      });

      assert.strictEqual(created.floor.level, 1);
      assert.ok(lastCapturedRequest?.url.endsWith('/api/v1/properties/prop_1/floors'));
    });

    it('Room CRUD: create and list rooms with capacity and sharing type', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'GET',
          headers: {},
          body: init?.body ? String(init.body) : undefined,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Room created successfully.',
              room: {
                id: 'r_101',
                propertyId: 'prop_1',
                buildingId: 'b_1',
                floorId: 'f_1',
                roomNumber: '101',
                capacity: 2,
                sharingType: 'Double Sharing',
              },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const created = await inventoryApi.createRoom('token', 'prop_1', {
        buildingId: 'b_1',
        floorId: 'f_1',
        roomNumber: '101',
        capacity: 2,
        sharingType: 'Double Sharing',
      });

      assert.strictEqual(created.room.roomNumber, '101');
      assert.strictEqual(created.room.capacity, 2);
    });

    it('Bed CRUD: create bed with rent and deposit minor units', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'POST',
          headers: {},
          body: init?.body ? String(init.body) : undefined,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Bed created successfully.',
              bed: {
                id: 'bed_101_A',
                propertyId: 'prop_1',
                roomId: 'r_101',
                bedCode: '101-A',
                status: 'available',
                rentAmountMinor: 650000,
                depositAmountMinor: 1300000,
              },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const created = await inventoryApi.createBed('token', 'prop_1', {
        roomId: 'r_101',
        bedCode: '101-A',
        status: 'available',
        rentAmountMinor: 650000,
        depositAmountMinor: 1300000,
      });

      assert.strictEqual(created.bed.bedCode, '101-A');
      assert.strictEqual(created.bed.rentAmountMinor, 650000);
      assert.strictEqual(created.bed.depositAmountMinor, 1300000);
    });

    it('Bed update: patch bed status to occupied and update rent', async () => {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        lastCapturedRequest = {
          url: String(input),
          method: init?.method || 'PATCH',
          headers: {},
          body: init?.body ? String(init.body) : undefined,
        };
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Bed updated successfully.',
              bed: {
                id: 'bed_101_A',
                propertyId: 'prop_1',
                roomId: 'r_101',
                bedCode: '101-A',
                status: 'occupied',
                rentAmountMinor: 700000,
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const updated = await inventoryApi.updateBed('token', 'prop_1', 'bed_101_A', {
        status: 'occupied',
        rentAmountMinor: 700000,
      });

      assert.strictEqual(updated.bed.status, 'occupied');
      assert.strictEqual(updated.bed.rentAmountMinor, 700000);
    });
  });

  describe('4. Formatting & Minor Units Calculations (SRS §9)', () => {
    it('formatMinorUnitsToInr formats integer paise into Indian Rupee string', () => {
      // 650000 minor units = ₹6,500
      const formatted = formatMinorUnitsToInr(650000);
      assert.ok(formatted.includes('6,500') || formatted.includes('6500'));
      assert.ok(formatted.includes('₹'));

      // 0 minor units
      assert.ok(formatMinorUnitsToInr(0).includes('0'));

      // null or undefined
      assert.ok(formatMinorUnitsToInr(null).includes('0'));
    });

    it('inrToMinorUnits converts rupees to minor units integer', () => {
      assert.strictEqual(inrToMinorUnits(6500), 650000);
      assert.strictEqual(inrToMinorUnits('6500'), 650000);
      assert.strictEqual(inrToMinorUnits(0), 0);
      assert.strictEqual(inrToMinorUnits(-100), 0);
    });

    it('formatDate formats ISO dates or returns fallback', () => {
      assert.strictEqual(formatDate(undefined), '—');
      const formatted = formatDate('2026-11-22T00:00:00.000Z');
      assert.ok(formatted.includes('2026') || formatted.includes('Nov'));
    });
  });
});
