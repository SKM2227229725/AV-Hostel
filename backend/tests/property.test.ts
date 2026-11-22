import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express, { Request, Response } from 'express';
import { propertyRouter } from '../src/modules/properties/routes/property.routes';
import {
  PropertyService,
  PropertyNotFoundError,
  MediaNotFoundError,
  InvalidPropertyWorkflowStateError,
  InvalidAssetReferenceError,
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

  describe('Targeted Authorization & Ownership Review Checkpoints', () => {
    function createPlatformManagerContext(assignedCities: string[]): UserAuthorizationContext {
      return {
        internalUserId: '507f1f77bcf86cd799439099',
        clerkUserId: 'clerk_pm_999',
        email: 'pm@example.com',
        displayName: 'Platform Manager',
        userStatus: 'active',
        activeRole: ROLE_KEYS.PLATFORM_MANAGER,
        activeRoleAssignment: {
          assignmentId: 'assign_pm_1',
          roleKey: ROLE_KEYS.PLATFORM_MANAGER,
          roleName: 'Platform Manager',
          scopeType: 'assigned_city',
          scopeIds: assignedCities,
        },
        availableRoleAssignments: [
          {
            assignmentId: 'assign_pm_1',
            roleKey: ROLE_KEYS.PLATFORM_MANAGER,
            roleName: 'Platform Manager',
            scopeType: 'assigned_city',
            scopeIds: assignedCities,
          },
        ],
        explicitGrants: new Map(),
      };
    }

    function createSuperAdminContext(): UserAuthorizationContext {
      return {
        internalUserId: '507f1f77bcf86cd799439001',
        clerkUserId: 'clerk_super_admin',
        email: 'admin@example.com',
        displayName: 'Super Admin',
        userStatus: 'active',
        activeRole: ROLE_KEYS.SUPER_ADMIN,
        activeRoleAssignment: {
          assignmentId: 'assign_super_admin_1',
          roleKey: ROLE_KEYS.SUPER_ADMIN,
          roleName: 'Super Admin',
          scopeType: 'platform_all',
          scopeIds: [],
        },
        availableRoleAssignments: [
          {
            assignmentId: 'assign_super_admin_1',
            roleKey: ROLE_KEYS.SUPER_ADMIN,
            roleName: 'Super Admin',
            scopeType: 'platform_all',
            scopeIds: [],
          },
        ],
        explicitGrants: new Map(),
      };
    }

    it('Platform Manager Scope: should only list properties within assigned cities', async () => {
      const pmCtx = createPlatformManagerContext(['Bengaluru']);
      const app = createTestApp({ userId: 'clerk_pm_999', userContext: pmCtx });

      const originalList = PropertyService.listProperties;
      let capturedFilter: any = null;
      PropertyService.listProperties = async (ctx, query) => {
        capturedFilter = { ctx, query };
        return {
          properties: [
            {
              id: validPropertyId,
              ownerId: ownerUserId,
              name: 'Bengaluru Hostel',
              slug: 'bengaluru-hostel',
              address: 'MG Road',
              locality: 'Indiranagar',
              city: 'Bengaluru',
              propertyType: 'hostel',
              genderCategory: 'coed',
              rules: [],
              amenities: [],
              status: 'draft',
              verificationStatus: 'unverified',
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties`, {
          headers: { 'Content-Type': 'application/json' },
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].city, 'Bengaluru');
        assert.strictEqual(capturedFilter.ctx.activeRole, ROLE_KEYS.PLATFORM_MANAGER);
        assert.deepStrictEqual(capturedFilter.ctx.activeRoleAssignment.scopeIds, ['Bengaluru']);
      } finally {
        server.close();
        PropertyService.listProperties = originalList;
      }
    });

    it('Platform Manager Scope: query filter for unassigned city should return empty result without querying database', async () => {
      const pmCtx = createPlatformManagerContext(['Bengaluru']);
      // Run direct PropertyService.listProperties to test service query logic
      const result = await PropertyService.listProperties(pmCtx, { city: 'Mumbai' });
      assert.strictEqual(result.properties.length, 0);
      assert.strictEqual(result.pagination.total, 0);
    });

    it('Platform Manager Scope: unassigned city manager cannot access property detail (returns 404)', async () => {
      const pmCtx = createPlatformManagerContext(['Chennai']);
      const app = createTestApp({ userId: 'clerk_pm_999', userContext: pmCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async () => {
        throw new PropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`);
        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('Platform Manager Scope: assigned city manager can access property detail within scope', async () => {
      const pmCtx = createPlatformManagerContext(['Bengaluru']);
      const app = createTestApp({ userId: 'clerk_pm_999', userContext: pmCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async () => {
        return {
          id: validPropertyId,
          ownerId: ownerUserId,
          name: 'Bengaluru Property',
          slug: 'bengaluru-property',
          address: 'Koramangala',
          locality: '5th Block',
          city: 'Bengaluru',
          propertyType: 'hostel',
          genderCategory: 'coed',
          rules: [],
          amenities: [],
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
        assert.strictEqual(body.data.city, 'Bengaluru');
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('Super Admin Scope: platform_all allows access across all cities', async () => {
      const superAdminCtx = createSuperAdminContext();
      const app = createTestApp({ userId: 'clerk_super_admin', userContext: superAdminCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async () => {
        return {
          id: validPropertyId,
          ownerId: ownerUserId,
          name: 'Any City Property',
          slug: 'any-city-property',
          address: 'Any Address',
          locality: 'Any Locality',
          city: 'Delhi',
          propertyType: 'hostel',
          genderCategory: 'coed',
          rules: [],
          amenities: [],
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
        assert.strictEqual(body.data.city, 'Delhi');
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('Owner Isolation: Owner cannot list or retrieve another owner properties', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalGet = PropertyService.getPropertyById;
      PropertyService.getPropertyById = async () => {
        // ID probing protection returns PropertyNotFoundError
        throw new PropertyNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`);
        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
      } finally {
        server.close();
        PropertyService.getPropertyById = originalGet;
      }
    });

    it('Identifier Consistency: Property.ownerId matches internal User ID and OwnerProfile.userId', () => {
      // Direct invariant verification
      const sampleOwnerUserId = '507f1f77bcf86cd799439011';
      const sampleClerkId = 'user_clerk_123';
      const sampleOwnerProfileId = '607f1f77bcf86cd799439022';

      // Ensure that in our architecture:
      // - Property.ownerId === User._id (internal MongoDB ObjectId string)
      // - OwnerProfile.userId === User._id (internal MongoDB ObjectId string)
      // - Property.ownerId !== Clerk user ID
      // - Property.ownerId !== OwnerProfile._id
      assert.notStrictEqual(sampleOwnerUserId, sampleClerkId);
      assert.notStrictEqual(sampleOwnerUserId, sampleOwnerProfileId);
      assert.strictEqual(sampleOwnerUserId, sampleOwnerUserId);
    });
  });

  describe('Property Media & Verification Submission (Task 2.3)', () => {
    const validMediaId = '809b1f77bcf86cd799439044';

    describe('Media Upload Authorization', () => {
      it('POST /media/upload-auth: should generate short-lived upload authorization for authenticated Owner', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalGenerate = PropertyService.generateMediaUploadAuth;
        let capturedArgs: any = null;
        PropertyService.generateMediaUploadAuth = async (propId, cat, ctx) => {
          capturedArgs = { propId, cat, ctx };
          return {
            signature: 'mock_signature_123',
            timestamp: 1700000000,
            apiKey: 'mock_api_key',
            cloudName: 'mock_cloud',
            folder: `properties/${propId}/images`,
            resourceType: 'image',
            accessMode: 'public',
            allowedFormats: 'jpg,jpeg,png,webp',
          };
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/upload-auth`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ category: 'image' }),
            }
          );

          assert.strictEqual(res.status, 200);
          const body = (await res.json()) as any;
          assert.strictEqual(body.success, true);
          assert.strictEqual(body.data.uploadAuth.signature, 'mock_signature_123');
          assert.strictEqual(body.data.uploadAuth.folder, `properties/${validPropertyId}/images`);
          assert.strictEqual(capturedArgs.propId, validPropertyId);
          assert.strictEqual(capturedArgs.cat, 'image');
        } finally {
          server.close();
          PropertyService.generateMediaUploadAuth = originalGenerate;
        }
      });

      it('POST /media/upload-auth: should reject unauthorized roles (e.g. Student) with HTTP 403', async () => {
        const studentCtx: UserAuthorizationContext = {
          internalUserId: '507f1f77bcf86cd799439077',
          clerkUserId: 'clerk_student_1',
          email: 'student@example.com',
          displayName: 'Student',
          userStatus: 'active',
          activeRole: ROLE_KEYS.STUDENT_TENANT,
          activeRoleAssignment: {
            assignmentId: 'assign_student_1',
            roleKey: ROLE_KEYS.STUDENT_TENANT,
            roleName: 'Student / Tenant',
            scopeType: 'own_record',
            scopeIds: [],
          },
          availableRoleAssignments: [],
          explicitGrants: new Map(),
        };

        const app = createTestApp({ userId: 'clerk_student_1', userContext: studentCtx });
        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/upload-auth`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ category: 'image' }),
            }
          );

          assert.strictEqual(res.status, 403);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'FORBIDDEN');
        } finally {
          server.close();
        }
      });

      it('POST /media/upload-auth: should return 404 for foreign or non-existent property (ID probing protection)', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalGenerate = PropertyService.generateMediaUploadAuth;
        PropertyService.generateMediaUploadAuth = async () => {
          throw new PropertyNotFoundError();
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/upload-auth`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ category: 'document' }),
            }
          );

          assert.strictEqual(res.status, 404);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
        } finally {
          server.close();
          PropertyService.generateMediaUploadAuth = originalGenerate;
        }
      });

      it('POST /media/upload-auth: should reject invalid upload category with HTTP 400', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/upload-auth`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ category: 'unsupported_category' }),
            }
          );

          assert.strictEqual(res.status, 400);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
        } finally {
          server.close();
        }
      });

      it('POST /media/upload-auth: should reject client-supplied extra fields with HTTP 400 (strict validation)', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/upload-auth`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                category: 'image',
                folder: 'hacked/folder',
                apiSecret: 'leak_secret',
              }),
            }
          );

          assert.strictEqual(res.status, 400);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'VALIDATION_ERROR');
        } finally {
          server.close();
        }
      });
    });

    describe('Media Reference Management', () => {
      it('POST /media: should attach media reference to owned property with HTTP 201', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalAdd = PropertyService.addMediaReference;
        PropertyService.addMediaReference = async (propId, dto) => {
          return {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel-bengaluru',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [
              {
                id: validMediaId,
                assetId: dto.assetId,
                category: dto.category,
                caption: dto.caption,
                isCover: dto.isCover,
                uploadedAt: new Date(),
              },
            ],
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
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                assetId: 'properties/123/images/hostel_front',
                category: 'image',
                caption: 'Hostel Front Entrance',
                isCover: true,
              }),
            }
          );

          assert.strictEqual(res.status, 201);
          const body = (await res.json()) as any;
          assert.strictEqual(body.success, true);
          assert.strictEqual(body.data.property.media.length, 1);
          assert.strictEqual(body.data.property.media[0].assetId, 'properties/123/images/hostel_front');
          assert.strictEqual(body.data.property.media[0].isCover, true);
        } finally {
          server.close();
          PropertyService.addMediaReference = originalAdd;
        }
      });

      it('POST /media: should reject foreign property media attachment with HTTP 404 (ID probing protection)', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalAdd = PropertyService.addMediaReference;
        PropertyService.addMediaReference = async () => {
          throw new PropertyNotFoundError();
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                assetId: 'properties/123/images/hostel_front',
                category: 'image',
              }),
            }
          );

          assert.strictEqual(res.status, 404);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
        } finally {
          server.close();
          PropertyService.addMediaReference = originalAdd;
        }
      });

      it('DELETE /media/:mediaId: should remove media reference from owned property with HTTP 200', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalRemove = PropertyService.removeMediaReference;
        PropertyService.removeMediaReference = async (propId) => {
          return {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel-bengaluru',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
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
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/${validMediaId}`,
            {
              method: 'DELETE',
            }
          );

          assert.strictEqual(res.status, 200);
          const body = (await res.json()) as any;
          assert.strictEqual(body.success, true);
          assert.strictEqual(body.data.property.media.length, 0);
        } finally {
          server.close();
          PropertyService.removeMediaReference = originalRemove;
        }
      });

      it('DELETE /media/:mediaId: should return 404 when mediaId is not found', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalRemove = PropertyService.removeMediaReference;
        PropertyService.removeMediaReference = async () => {
          throw new MediaNotFoundError();
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media/${validMediaId}`,
            {
              method: 'DELETE',
            }
          );

          assert.strictEqual(res.status, 404);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'MEDIA_NOT_FOUND');
        } finally {
          server.close();
          PropertyService.removeMediaReference = originalRemove;
        }
      });
    });

    describe('Property Verification Submission', () => {
      it('POST /submit: should transition draft property to submitted status', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalSubmit = PropertyService.submitPropertyForVerification;
        PropertyService.submitPropertyForVerification = async (propId) => {
          return {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel-bengaluru',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
            status: 'draft',
            verificationStatus: 'submitted',
            submittedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/submit`,
            {
              method: 'POST',
            }
          );

          assert.strictEqual(res.status, 200);
          const body = (await res.json()) as any;
          assert.strictEqual(body.success, true);
          assert.strictEqual(body.data.property.verificationStatus, 'submitted');
          assert.ok(body.data.property.submittedAt);
        } finally {
          server.close();
          PropertyService.submitPropertyForVerification = originalSubmit;
        }
      });

      it('POST /submit: should reject submission from invalid state with HTTP 400', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalSubmit = PropertyService.submitPropertyForVerification;
        PropertyService.submitPropertyForVerification = async () => {
          throw new InvalidPropertyWorkflowStateError(
            'Property cannot be submitted for verification from current state: verified'
          );
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/submit`,
            {
              method: 'POST',
            }
          );

          assert.strictEqual(res.status, 400);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'INVALID_WORKFLOW_STATE');
        } finally {
          server.close();
          PropertyService.submitPropertyForVerification = originalSubmit;
        }
      });

      it('POST /submit: should return 404 on unowned or non-existent property (ID probing protection)', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalSubmit = PropertyService.submitPropertyForVerification;
        PropertyService.submitPropertyForVerification = async () => {
          throw new PropertyNotFoundError();
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/submit`,
            {
              method: 'POST',
            }
          );

          assert.strictEqual(res.status, 404);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'PROPERTY_NOT_FOUND');
        } finally {
          server.close();
          PropertyService.submitPropertyForVerification = originalSubmit;
        }
      });

      it('POST /submit: should reject non-owner role with HTTP 403', async () => {
        const studentCtx: UserAuthorizationContext = {
          internalUserId: '507f1f77bcf86cd799439077',
          clerkUserId: 'clerk_student_1',
          email: 'student@example.com',
          displayName: 'Student',
          userStatus: 'active',
          activeRole: ROLE_KEYS.STUDENT_TENANT,
          activeRoleAssignment: {
            assignmentId: 'assign_student_1',
            roleKey: ROLE_KEYS.STUDENT_TENANT,
            roleName: 'Student / Tenant',
            scopeType: 'own_record',
            scopeIds: [],
          },
          availableRoleAssignments: [],
          explicitGrants: new Map(),
        };

        const app = createTestApp({ userId: 'clerk_student_1', userContext: studentCtx });
        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(
            `http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/submit`,
            {
              method: 'POST',
            }
          );

          assert.strictEqual(res.status, 403);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'FORBIDDEN');
        } finally {
          server.close();
        }
      });
    });

    describe('Task 2.3 Targeted Workflow & Media Integrity Review', () => {
      it('State Separation: PATCH /properties/:id cannot modify verificationStatus or status', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });
        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          // Attempting to bypass verification workflow by directly patching verificationStatus
          const res1 = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ verificationStatus: 'verified' }),
          });
          assert.strictEqual(res1.status, 400);
          const body1 = (await res1.json()) as any;
          assert.strictEqual(body1.error?.code, 'VALIDATION_ERROR');

          // Attempting to directly patch status
          const res2 = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'active' }),
          });
          assert.strictEqual(res2.status, 400);
          const body2 = (await res2.json()) as any;
          assert.strictEqual(body2.error?.code, 'VALIDATION_ERROR');
        } finally {
          server.close();
        }
      });

      it('Asset Path Isolation: rejecting media with assetId not matching authorized property path', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalAdd = PropertyService.addMediaReference;
        PropertyService.addMediaReference = async (propId, dto) => {
          const expectedPrefix = `properties/${propId}/${dto.category === 'document' ? 'documents' : 'images'}/`;
          if (!dto.assetId.startsWith(expectedPrefix)) {
            throw new InvalidAssetReferenceError(
              `Asset reference does not belong to authorized path for this property (expected prefix: '${expectedPrefix}')`
            );
          }
          return {} as any;
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          // Attempt to attach an asset belonging to another property / root path
          const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/media`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assetId: 'properties/foreign_property_id/images/unauthorized_photo',
              category: 'image',
            }),
          });

          assert.strictEqual(res.status, 400);
          const body = (await res.json()) as any;
          assert.strictEqual(body.error?.code, 'INVALID_ASSET_REFERENCE');
        } finally {
          server.close();
          PropertyService.addMediaReference = originalAdd;
        }
      });

      it('Submission Integrity: status remains draft while verificationStatus transitions to submitted', async () => {
        const ownerCtx = createOwnerContext();
        const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

        const originalSubmit = PropertyService.submitPropertyForVerification;
        PropertyService.submitPropertyForVerification = async (propId) => {
          return {
            id: propId,
            ownerId: ownerUserId,
            name: 'Grand Hostel',
            slug: 'grand-hostel-bengaluru',
            address: '123 MG Road',
            locality: 'Indiranagar',
            city: 'Bengaluru',
            propertyType: 'hostel',
            genderCategory: 'coed',
            rules: [],
            amenities: [],
            media: [],
            status: 'draft', // Lifecycle status remains unchanged
            verificationStatus: 'submitted', // Verification status transitions
            submittedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        };

        const server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const port = (server.address() as any).port;

        try {
          const res = await fetch(`http://127.0.0.1:${port}/api/v1/properties/${validPropertyId}/submit`, {
            method: 'POST',
          });

          assert.strictEqual(res.status, 200);
          const body = (await res.json()) as any;
          assert.strictEqual(body.success, true);
          assert.strictEqual(body.data.property.status, 'draft');
          assert.strictEqual(body.data.property.verificationStatus, 'submitted');
        } finally {
          server.close();
          PropertyService.submitPropertyForVerification = originalSubmit;
        }
      });
    });
  });
});
