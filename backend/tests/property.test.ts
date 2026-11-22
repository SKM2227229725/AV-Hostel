import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express, { Request, Response } from 'express';
import { propertyRouter } from '../src/modules/properties/routes/property.routes';
import {
  PropertyService,
  PropertyNotFoundError,
  slugify,
} from '../src/modules/properties/services/property.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Property Management API Foundation (Task 2.2)', () => {
  function createTestApp(authConfig?: {
    userId?: string;
    userContext?: UserAuthorizationContext;
  }) {
    const app = express();
    app.use(express.json());

    if (authConfig?.userId) {
      app.use((req, res, next) => {
        req.auth = {
          userId: authConfig.userId!,
          sessionId: 'test_session_prop',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1/properties', propertyRouter);
    app.use(errorHandler);
    return app;
  }

  const ownerUserId = '507f1f77bcf86cd799439011';
  const ownerClerkId = 'clerk_owner_456';
  const otherOwnerUserId = '609b1f77bcf86cd799439022';
  const validPropertyId = '709b1f77bcf86cd799439033';

  function createOwnerContext(overrides?: Partial<UserAuthorizationContext>): UserAuthorizationContext {
    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner@example.com',
      displayName: 'Property Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_prop_owner_1',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_prop_owner_1',
          roleKey: ROLE_KEYS.HOSTEL_OWNER,
          roleName: 'Hostel Owner',
          scopeType: 'owned_property',
          scopeIds: [],
        },
      ],
      explicitGrants: new Map(),
      ...overrides,
    };
  }

  describe('1. Slug Utility Validation (SRS §9.2)', () => {
    it('should generate clean URL-friendly slugs', () => {
      assert.strictEqual(slugify('Sunshine Executive PG - Kormangala'), 'sunshine-executive-pg-kormangala');
      assert.strictEqual(slugify('Hostel @ #123 & Stays!!!'), 'hostel-123-stays');
      assert.strictEqual(slugify('  Leading   and  Trailing  '), 'leading-and-trailing');
    });
  });

  describe('2. Authentication & Authorization Enforcement (SRS §4.4, §5.1, §7.4)', () => {
    it('should reject unauthenticated requests with HTTP 401 across property endpoints', async () => {
      const app = createTestApp(); // No auth
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const endpoints = [
          { method: 'GET', path: '/api/v1/properties' },
          { method: 'POST', path: '/api/v1/properties' },
          { method: 'GET', path: `/api/v1/properties/${validPropertyId}` },
          { method: 'PATCH', path: `/api/v1/properties/${validPropertyId}` },
        ];

        for (const ep of endpoints) {
          const res = await fetch(`http://127.0.0.1:${port}${ep.path}`, {
            method: ep.method,
            headers: { 'Content-Type': 'application/json' },
            body: ep.method !== 'GET' ? JSON.stringify({ name: 'Test' }) : undefined,
          });

          assert.strictEqual(res.status, 401, `Endpoint ${ep.method} ${ep.path} must require authentication`);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'UNAUTHORIZED');
        }
      } finally {
        server.close();
      }
    });

    it('Property Creation: should reject non-Owner roles (e.g. Student / Tenant) with HTTP 403', async () => {
      const studentContext: UserAuthorizationContext = {
        internalUserId: 'student_999',
        clerkUserId: 'clerk_student_999',
        email: 'student@example.com',
        displayName: 'Student',
        userStatus: 'active',
        activeRole: ROLE_KEYS.STUDENT_TENANT,
        activeRoleAssignment: {
          assignmentId: 'assign_st_999',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
        availableRoleAssignments: [],
        explicitGrants: new Map(),
      };

      const app = createTestApp({ userId: 'clerk_student_999', userContext: studentContext });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Malicious Student Property',
            address: '123 Main St',
            locality: 'Koramangala',
            city: 'Bengaluru',
          }),
        });

        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'FORBIDDEN');
      } finally {
        server.close();
      }
    });

    it('should reject suspended Owner accounts with HTTP 403 USER_INACTIVE', async () => {
      const suspendedOwner = createOwnerContext({ userStatus: 'suspended' });
      const app = createTestApp({ userId: ownerClerkId, userContext: suspendedOwner });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`);
        assert.strictEqual(res.status, 403);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'USER_INACTIVE');
      } finally {
        server.close();
      }
    });
  });

  describe('3. Property Creation: POST /api/v1/properties (SRS §4.4, §7.4, §9)', () => {
    it('should create property draft with status "draft" and unverified verificationStatus', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalCreate = PropertyService.createProperty;
      PropertyService.createProperty = async (ownerId, dto) => {
        assert.strictEqual(ownerId, ownerUserId);
        assert.strictEqual(dto.name, 'Green Meadows Hostel');
        return {
          id: validPropertyId,
          ownerId: ownerUserId,
          name: dto.name,
          slug: 'green-meadows-hostel-bengaluru',
          address: dto.address,
          locality: dto.locality,
          city: dto.city,
          geo: dto.geo,
          propertyType: dto.propertyType || 'hostel',
          genderCategory: dto.genderCategory || 'coed',
          description: dto.description,
          rules: dto.rules || [],
          amenities: dto.amenities || [],
          status: 'draft',
          verificationStatus: 'unverified',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const payload = {
          name: 'Green Meadows Hostel',
          address: '42 Orchid Way, Outer Ring Road',
          locality: 'Bellandur',
          city: 'Bengaluru',
          geo: {
            type: 'Point',
            coordinates: [77.6784, 12.9298],
          },
          propertyType: 'hostel',
          genderCategory: 'boys',
          description: 'Spacious accommodation with high-speed WiFi and mess facility.',
          rules: ['No loud music after 10 PM', 'Guests allowed till 8 PM'],
          amenities: ['wifi', 'ro_water', 'cctv', 'power_backup'],
        };

        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.property.name, 'Green Meadows Hostel');
        assert.strictEqual(body.data.property.ownerId, ownerUserId);
        assert.strictEqual(body.data.property.status, 'draft');
        assert.strictEqual(body.data.property.verificationStatus, 'unverified');
        assert.strictEqual(body.data.property.slug, 'green-meadows-hostel-bengaluru');
      } finally {
        server.close();
        PropertyService.createProperty = originalCreate;
      }
    });

    it('Mass Assignment Safeguard: should reject client-supplied ownerId or verificationStatus with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Hacked Property',
            address: '123 Fake Street',
            locality: 'Central',
            city: 'Bengaluru',
            ownerId: otherOwnerUserId,
            verificationStatus: 'verified',
            slug: 'injected-slug',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Validation: should reject missing required address/city with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Incomplete Property',
            // Missing address, locality, city
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('Validation: should reject invalid geo coordinates with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Geo Invalid Hostel',
            address: 'Road 5',
            locality: 'Madhapur',
            city: 'Hyderabad',
            geo: {
              type: 'Point',
              coordinates: [999, 999], // Invalid longitude/latitude (>180 / >90)
            },
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });
  });

  describe('4. Property Listing: GET /api/v1/properties (SRS §5.3, §7.4)', () => {
    it('Hostel Owner: should list only properties owned by the authenticated owner with pagination', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalList = PropertyService.listProperties;
      PropertyService.listProperties = async (userCtx, query) => {
        assert.strictEqual(userCtx.internalUserId, ownerUserId);
        return {
          properties: [
            {
              id: validPropertyId,
              ownerId: ownerUserId,
              name: 'Sunrise Boys Hostel',
              slug: 'sunrise-boys-hostel-bengaluru',
              address: '5th Main, HSR Layout',
              locality: 'HSR Layout',
              city: 'Bengaluru',
              propertyType: 'hostel',
              genderCategory: 'boys',
              rules: [],
              amenities: ['wifi'],
              status: 'draft',
              verificationStatus: 'unverified',
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
          pagination: {
            page: query.page || 1,
            limit: query.limit || 20,
            total: 1,
            totalPages: 1,
          },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties?page=1&limit=10`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;

        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].ownerId, ownerUserId);
        assert.strictEqual(body.meta.pagination.total, 1);
      } finally {
        server.close();
        PropertyService.listProperties = originalList;
      }
    });
  });

  describe('5. Property Details: GET /api/v1/properties/:propertyId (SRS §5.3, §7.4)', () => {
    it('should retrieve own property details successfully', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async (propId, userCtx) => {
        assert.strictEqual(propId, validPropertyId);
        assert.strictEqual(userCtx.internalUserId, ownerUserId);
        return {
          id: validPropertyId,
          ownerId: ownerUserId,
          name: 'Sunrise Boys Hostel',
          slug: 'sunrise-boys-hostel-bengaluru',
          address: '5th Main, HSR Layout',
          locality: 'HSR Layout',
          city: 'Bengaluru',
          propertyType: 'hostel',
          genderCategory: 'boys',
          rules: [],
          amenities: ['wifi'],
          status: 'draft',
          verificationStatus: 'unverified',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`);
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.id, validPropertyId);
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('ID Probing Mitigation: accessing unowned property returns HTTP 404 (SRS §5.3)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async () => {
        // ID guessing mitigation: throw PropertyNotFoundError even if record belongs to someone else
        throw new PropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const foreignPropertyId = '809b1f77bcf86cd799439044';
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${foreignPropertyId}`);
        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('should reject invalid 24-character hexadecimal ObjectId with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/not-a-valid-hex-id`);
        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });
  });

  describe('6. Property Update: PATCH /api/v1/properties/:propertyId (SRS §4.4, §7.4)', () => {
    it('should update permitted fields on draft property successfully', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalUpdate = PropertyService.updateProperty;
      PropertyService.updateProperty = async (propId, dto, userCtx) => {
        assert.strictEqual(propId, validPropertyId);
        assert.strictEqual(dto.name, 'Renamed Grand Hostel');
        return {
          id: validPropertyId,
          ownerId: ownerUserId,
          name: dto.name || 'Sunrise Boys Hostel',
          slug: 'renamed-grand-hostel-bengaluru',
          address: '5th Main, HSR Layout',
          locality: 'HSR Layout',
          city: 'Bengaluru',
          propertyType: 'hostel',
          genderCategory: 'boys',
          rules: ['Updated Rule'],
          amenities: ['wifi', 'gym'],
          status: 'draft',
          verificationStatus: 'unverified',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Renamed Grand Hostel',
            amenities: ['wifi', 'gym'],
            rules: ['Updated Rule'],
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.property.name, 'Renamed Grand Hostel');
        assert.strictEqual(body.data.property.slug, 'renamed-grand-hostel-bengaluru');
      } finally {
        server.close();
        PropertyService.updateProperty = originalUpdate;
      }
    });

    it('Mass Assignment Safeguard: should reject client attempts to update verificationStatus or ownerId with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verificationStatus: 'verified',
            ownerId: otherOwnerUserId,
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });

    it('should reject empty update request (no fields provided) with HTTP 400', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
      } finally {
        server.close();
      }
    });
  });
});
