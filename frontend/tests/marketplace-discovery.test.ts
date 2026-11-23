import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  marketplaceApi,
  savedPropertiesApi,
} from '../src/lib/marketplace-api';
import { enquiryApi } from '../src/lib/enquiry-api';
import { visitApi } from '../src/lib/visit-api';
import { bookingApi } from '../src/lib/booking-api';
import {
  MarketplacePropertyDetail,
} from '../src/types/marketplace';
import { SanitizedEnquiry } from '../src/types/enquiry';
import { SanitizedVisit } from '../src/types/visit';
import { SanitizedBooking } from '../src/types/booking';

describe('Frontend Phase F3: Marketplace, Discovery, Enquiries, Visits & Booking', () => {
  describe('1. API Client Contracts & Method Availability', () => {
    it('marketplaceApi should expose listProperties and getPropertyBySlug', () => {
      assert.strictEqual(typeof marketplaceApi.listProperties, 'function');
      assert.strictEqual(typeof marketplaceApi.getPropertyBySlug, 'function');
    });

    it('savedPropertiesApi should expose save, remove, check, and list', () => {
      assert.strictEqual(typeof savedPropertiesApi.saveProperty, 'function');
      assert.strictEqual(typeof savedPropertiesApi.removeSavedProperty, 'function');
      assert.strictEqual(typeof savedPropertiesApi.checkSaved, 'function');
      assert.strictEqual(typeof savedPropertiesApi.listSavedProperties, 'function');
    });

    it('enquiryApi should expose create, list, get, and update', () => {
      assert.strictEqual(typeof enquiryApi.createEnquiry, 'function');
      assert.strictEqual(typeof enquiryApi.listEnquiries, 'function');
      assert.strictEqual(typeof enquiryApi.getEnquiry, 'function');
      assert.strictEqual(typeof enquiryApi.updateEnquiry, 'function');
    });

    it('visitApi should expose create, list, get, and update', () => {
      assert.strictEqual(typeof visitApi.createVisit, 'function');
      assert.strictEqual(typeof visitApi.listVisits, 'function');
      assert.strictEqual(typeof visitApi.getVisit, 'function');
      assert.strictEqual(typeof visitApi.updateVisit, 'function');
    });

    it('bookingApi should expose create, list, get, submitDecision, cancel, and confirm', () => {
      assert.strictEqual(typeof bookingApi.createBooking, 'function');
      assert.strictEqual(typeof bookingApi.listBookings, 'function');
      assert.strictEqual(typeof bookingApi.getBooking, 'function');
      assert.strictEqual(typeof bookingApi.submitDecision, 'function');
      assert.strictEqual(typeof bookingApi.cancelBooking, 'function');
      assert.strictEqual(typeof bookingApi.confirmBooking, 'function');
    });
  });

  describe('2. Query Parameter & URL Building Verification', () => {
    it('should correctly format query params for marketplace searches', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                properties: [],
                pagination: { total: 0, page: 2, limit: 10, totalPages: 0 },
              },
            }),
          } as Response;
        };

        const res = await marketplaceApi.listProperties({
          city: 'Bangalore',
          locality: 'Koramangala',
          genderCategory: 'boys',
          minPrice: 5000,
          maxPrice: 15000,
          amenities: ['wifi', 'ac'],
          availableOnly: true,
          sortBy: 'price',
          sortOrder: 'asc',
          page: 2,
          limit: 10,
        });

        assert.ok(capturedUrl.includes('/api/v1/marketplace/properties'));
        assert.ok(capturedUrl.includes('city=Bangalore'));
        assert.ok(capturedUrl.includes('locality=Koramangala'));
        assert.ok(capturedUrl.includes('genderCategory=boys'));
        assert.ok(capturedUrl.includes('minPrice=5000'));
        assert.ok(capturedUrl.includes('maxPrice=15000'));
        assert.ok(capturedUrl.includes('amenities=wifi%2Cac') || capturedUrl.includes('amenities=wifi,ac'));
        assert.ok(capturedUrl.includes('availableOnly=true'));
        assert.ok(capturedUrl.includes('sortBy=price'));
        assert.ok(capturedUrl.includes('sortOrder=asc'));
        assert.ok(capturedUrl.includes('page=2'));
        assert.ok(capturedUrl.includes('limit=10'));
        assert.strictEqual(res.pagination.page, 2);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should URL encode slugs when fetching property details', async () => {
      const originalFetch = globalThis.fetch;
      let capturedUrl = '';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedUrl = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                id: 'prop-123',
                name: 'Test Residency',
                slug: 'test-residency-123',
                city: 'Bangalore',
                address: '123 Main St',
                genderPolicy: 'boys_only',
                verificationStatus: 'verified',
                status: 'active',
                rooms: [],
              },
            }),
          } as Response;
        };

        const result = await marketplaceApi.getPropertyBySlug('test residency/slug');
        assert.ok(capturedUrl.includes('test%20residency%2Fslug'));
        assert.strictEqual(result.id, 'prop-123');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('3. Saved Properties API Verification', () => {
    it('should invoke correct endpoints for saving, checking and deleting', async () => {
      const originalFetch = globalThis.fetch;
      const calls: string[] = [];
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          const method = init?.method || 'GET';
          calls.push(`${method} ${url.toString()}`);
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                isSaved: true,
                savedAt: new Date().toISOString(),
                savedProperties: [],
              },
            }),
          } as Response;
        };

        await savedPropertiesApi.saveProperty(fakeToken, 'prop-999');
        await savedPropertiesApi.checkSaved(fakeToken, 'prop-999');
        await savedPropertiesApi.removeSavedProperty(fakeToken, 'prop-999');
        await savedPropertiesApi.listSavedProperties(fakeToken);

        assert.ok(calls[0].startsWith('POST') && calls[0].includes('/api/v1/saved-properties/prop-999'));
        assert.ok(calls[1].startsWith('GET') && calls[1].includes('/api/v1/saved-properties/prop-999'));
        assert.ok(calls[2].startsWith('DELETE') && calls[2].includes('/api/v1/saved-properties/prop-999'));
        assert.ok(calls[3].startsWith('GET') && calls[3].includes('/api/v1/saved-properties'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('4. Enquiry API & Lifecycle Transitions', () => {
    it('should submit an enquiry with validated payload', async () => {
      const originalFetch = globalThis.fetch;
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Enquiry submitted successfully',
                enquiry: {
                  id: 'enq-1',
                  propertyId: 'prop-1',
                  studentId: 'user-1',
                  message: 'Do you have dual sharing rooms?',
                  status: 'new',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await enquiryApi.createEnquiry(fakeToken, {
          propertyId: 'prop-1',
          message: 'Do you have dual sharing rooms?',
        });

        assert.strictEqual(res.enquiry.id, 'enq-1');
        assert.strictEqual(res.enquiry.status, 'new');
        assert.ok(sentBody.includes('dual sharing'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should support updating status and response by owner', async () => {
      const originalFetch = globalThis.fetch;
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Enquiry updated successfully',
                enquiry: {
                  id: 'enq-1',
                  propertyId: 'prop-1',
                  studentId: 'user-1',
                  message: 'Question',
                  status: 'contacted',
                  response: 'Yes, we have 2 rooms available.',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await enquiryApi.updateEnquiry(fakeToken, 'enq-1', {
          status: 'contacted',
          response: 'Yes, we have 2 rooms available.',
        });

        assert.strictEqual(res.enquiry.status, 'contacted');
        assert.ok(sentBody.includes('Yes, we have 2 rooms available.'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('5. Visit Scheduling & Workflow Verification', () => {
    it('should submit visit request with ISO timestamp', async () => {
      const originalFetch = globalThis.fetch;
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        const visitTime = new Date(Date.now() + 86400000).toISOString();
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Visit requested successfully',
                visit: {
                  id: 'vis-1',
                  propertyId: 'prop-1',
                  studentId: 'user-1',
                  requestedAt: visitTime,
                  status: 'requested',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await visitApi.createVisit(fakeToken, {
          propertyId: 'prop-1',
          requestedAt: visitTime,
          notes: 'Would like to see 2nd floor room',
        });

        assert.strictEqual(res.visit.id, 'vis-1');
        assert.strictEqual(res.visit.status, 'requested');
        assert.ok(sentBody.includes('2nd floor'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should allow student cancellation and owner confirmation', async () => {
      const originalFetch = globalThis.fetch;
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Visit updated successfully',
                visit: {
                  id: 'vis-1',
                  propertyId: 'prop-1',
                  studentId: 'user-1',
                  requestedAt: new Date().toISOString(),
                  status: 'cancelled',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await visitApi.updateVisit(fakeToken, 'vis-1', {
          status: 'cancelled',
        });

        assert.strictEqual(res.visit.status, 'cancelled');
        assert.ok(sentBody.includes('cancelled'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('6. Booking Workflow, Decision, Cancel & Confirmation', () => {
    it('should submit booking request with start and end dates', async () => {
      const originalFetch = globalThis.fetch;
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        const startDate = new Date(Date.now() + 86400000 * 2).toISOString();
        const endDate = new Date(Date.now() + 86400000 * 180).toISOString();

        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 201,
            json: async () => ({
              success: true,
              data: {
                message: 'Booking created successfully',
                booking: {
                  id: 'bk-1',
                  propertyId: 'prop-1',
                  bedId: 'bed-1',
                  studentId: 'user-1',
                  requestedStart: startDate,
                  requestedEnd: endDate,
                  status: 'pending',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await bookingApi.createBooking(fakeToken, {
          propertyId: 'prop-1',
          bedId: 'bed-1',
          requestedStart: startDate,
          requestedEnd: endDate,
          notes: 'Semester stay',
        });

        assert.strictEqual(res.booking.id, 'bk-1');
        assert.strictEqual(res.booking.status, 'pending');
        assert.ok(sentBody.includes('Semester stay'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should support owner decision (accept/reject)', async () => {
      const originalFetch = globalThis.fetch;
      let capturedPath = '';
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedPath = url.toString();
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Booking accepted',
                booking: {
                  id: 'bk-1',
                  propertyId: 'prop-1',
                  bedId: 'bed-1',
                  studentId: 'user-1',
                  requestedStart: new Date().toISOString(),
                  requestedEnd: new Date().toISOString(),
                  status: 'accepted',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await bookingApi.submitDecision(fakeToken, 'bk-1', {
          decision: 'accept',
        });

        assert.strictEqual(res.booking.status, 'accepted');
        assert.ok(capturedPath.includes('/api/v1/bookings/bk-1/decision'));
        assert.ok(sentBody.includes('accept'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should support cancellation with reason', async () => {
      const originalFetch = globalThis.fetch;
      let capturedPath = '';
      let sentBody = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedPath = url.toString();
          sentBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Booking cancelled',
                booking: {
                  id: 'bk-1',
                  propertyId: 'prop-1',
                  bedId: 'bed-1',
                  studentId: 'user-1',
                  requestedStart: new Date().toISOString(),
                  requestedEnd: new Date().toISOString(),
                  status: 'cancelled',
                  cancellationReason: 'Found alternative accommodation',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await bookingApi.cancelBooking(fakeToken, 'bk-1', {
          reason: 'Found alternative accommodation',
        });

        assert.strictEqual(res.booking.status, 'cancelled');
        assert.ok(capturedPath.includes('/api/v1/bookings/bk-1/cancel'));
        assert.ok(sentBody.includes('Found alternative accommodation'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('should support confirming accepted booking', async () => {
      const originalFetch = globalThis.fetch;
      let capturedPath = '';
      const fakeToken = 'mock-test-jwt-token';

      try {
        globalThis.fetch = async (url: RequestInfo | URL) => {
          capturedPath = url.toString();
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                message: 'Booking confirmed',
                booking: {
                  id: 'bk-1',
                  propertyId: 'prop-1',
                  bedId: 'bed-1',
                  studentId: 'user-1',
                  requestedStart: new Date().toISOString(),
                  requestedEnd: new Date().toISOString(),
                  status: 'confirmed',
                  createdAt: new Date().toISOString(),
                },
              },
            }),
          } as Response;
        };

        const res = await bookingApi.confirmBooking(fakeToken, 'bk-1');

        assert.strictEqual(res.booking.status, 'confirmed');
        assert.ok(capturedPath.includes('/api/v1/bookings/bk-1/confirm'));
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('7. Data Model Integrity & State Representation', () => {
    it('should validate complete MarketplacePropertyDetail type contract', () => {
      const sampleDetail: MarketplacePropertyDetail = {
        id: 'prop-100',
        name: 'Oakwood Student Villa',
        slug: 'oakwood-student-villa',
        city: 'Pune',
        locality: 'Viman Nagar',
        address: '12 Phoenix Road, Viman Nagar, Pune',
        genderCategory: 'coed',
        propertyType: 'hostel',
        description: 'Comprehensive living spaces for undergraduates.',
        rules: ['No loud music after 10 PM', 'No smoking'],
        amenities: ['wifi', 'power_backup', 'laundry', 'security'],
        images: [{ assetId: 'asset-1', caption: 'facade', isCover: true }],
        pricing: {
          minRentAmountMinor: 1200000,
          maxRentAmountMinor: 2000000,
          currency: 'INR',
        },
        availability: {
          totalBeds: 2,
          availableBeds: 1,
          hasAvailability: true,
        },
        inventorySummary: {
          totalBuildings: 1,
          totalFloors: 1,
          totalRooms: 1,
          totalBeds: 2,
          roomConfigurations: [
            {
              roomId: 'room-1',
              roomNumber: '101',
              sharingType: 'double',
              capacity: 2,
              amenities: ['attached_bathroom'],
              totalBeds: 2,
              availableBeds: 1,
              rentAmountMinor: 1200000,
              depositAmountMinor: 2400000,
            },
          ],
        },
      };

      assert.strictEqual(sampleDetail.availability.availableBeds, 1);
      assert.strictEqual(sampleDetail.genderCategory, 'coed');
      assert.strictEqual(sampleDetail.inventorySummary.roomConfigurations[0].roomNumber, '101');
    });

    it('should validate Enquiry, Visit and Booking lifecycle status values', () => {
      const validEnquiryStatuses: SanitizedEnquiry['status'][] = ['new', 'contacted', 'visit_scheduled', 'visited', 'converted', 'closed'];
      const validVisitStatuses: SanitizedVisit['status'][] = ['requested', 'scheduled', 'completed', 'cancelled'];
      const validBookingStatuses: SanitizedBooking['status'][] = ['requested', 'accepted', 'rejected', 'confirmed', 'cancelled', 'checked_in', 'completed'];

      assert.strictEqual(validEnquiryStatuses.length, 6);
      assert.strictEqual(validVisitStatuses.length, 4);
      assert.strictEqual(validBookingStatuses.length, 7);
    });
  });
});
