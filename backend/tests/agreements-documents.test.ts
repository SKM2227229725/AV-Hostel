import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { apiRouter } from '../src/routes';
import {
  AgreementService,
  AgreementNotFoundError,
  IneligibleTenantError,
  InvalidAgreementStateError,
  UnauthorizedAgreementAccessError,
  AgreementDocumentNotFoundError,
} from '../src/modules/tenants/services/agreement.service';
import {
  DocumentService,
  DocumentNotFoundError,
  UnauthorizedDocumentAccessError,
} from '../src/modules/tenants/services/document.service';
import { ROLE_KEYS, UserAuthorizationContext } from '../src/authorization/types';
import { SYSTEM_PERMISSIONS } from '../src/authorization/permissions';
import { errorHandler } from '../src/middleware/errorHandler';

describe('Agreement & Document Management Implementation (Task 4.2)', () => {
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
          sessionId: 'test_session_agreement',
          claims: {},
        };
        if (authConfig.userContext) {
          req.userContext = authConfig.userContext;
        }
        next();
      });
    }

    app.use('/api/v1', apiRouter);
    app.use(errorHandler);
    return app;
  }

  const studentUserId = '507f1f77bcf86cd799439011';
  const studentClerkId = 'clerk_student_agr_1';
  const ownerUserId = '609b1f77bcf86cd799439022';
  const ownerClerkId = 'clerk_owner_agr_1';
  const validPropertyId = '709b1f77bcf86cd799439033';
  const validTenantId = '809b1f77bcf86cd799439044';
  const validAgreementId = '909b1f77bcf86cd799439055';
  const validDocId = '909b1f77bcf86cd799439066';
  const sampleAssetId = 'properties/709b1f77bcf86cd799439033/agreements/lease_agreement_signed';

  function createStudentContext(
    overrides?: Partial<UserAuthorizationContext>
  ): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW, { effect: 'allow' });

    return {
      internalUserId: studentUserId,
      clerkUserId: studentClerkId,
      email: 'student@example.com',
      displayName: 'Student User',
      userStatus: 'active',
      activeRole: ROLE_KEYS.STUDENT_TENANT,
      activeRoleAssignment: {
        assignmentId: 'assign_student_agr',
        roleKey: ROLE_KEYS.STUDENT_TENANT,
        roleName: 'Student / Tenant',
        scopeType: 'own_record',
        scopeIds: [],
      },
      availableRoleAssignments: [
        {
          assignmentId: 'assign_student_agr',
          roleKey: ROLE_KEYS.STUDENT_TENANT,
          roleName: 'Student / Tenant',
          scopeType: 'own_record',
          scopeIds: [],
        },
      ],
      explicitGrants: grants,
      ...overrides,
    };
  }

  function createOwnerContext(
    overrides?: Partial<UserAuthorizationContext>
  ): UserAuthorizationContext {
    const grants = new Map<string, any>();
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_MANAGE, { effect: 'allow' });
    grants.set(SYSTEM_PERMISSIONS.TENANT_ALLOCATION_VIEW, { effect: 'allow' });

    return {
      internalUserId: ownerUserId,
      clerkUserId: ownerClerkId,
      email: 'owner@example.com',
      displayName: 'Hostel Owner',
      userStatus: 'active',
      activeRole: ROLE_KEYS.HOSTEL_OWNER,
      activeRoleAssignment: {
        assignmentId: 'assign_owner_agr',
        roleKey: ROLE_KEYS.HOSTEL_OWNER,
        roleName: 'Hostel Owner',
        scopeType: 'owned_property',
        scopeIds: [],
      },
      availableRoleAssignments: [],
      explicitGrants: grants,
      ...overrides,
    };
  }

  const sampleAgreement = {
    id: validAgreementId,
    tenantId: validTenantId,
    propertyId: validPropertyId,
    startDate: new Date('2026-12-01T00:00:00.000Z'),
    endDate: new Date('2027-05-31T00:00:00.000Z'),
    status: 'draft' as const,
    termsSummary: 'Academic semester tenancy agreement with standard house rules.',
    hasDocument: false,
    property: {
      id: validPropertyId,
      name: 'Sunrise Luxury PG',
      slug: 'sunrise-luxury-pg-bengaluru',
      city: 'Bengaluru',
      locality: 'Koramangala',
      address: '100 Feet Road, 4th Block',
    },
    tenant: {
      id: validTenantId,
      fullName: 'Rahul Sharma',
      email: 'rahul.sharma@example.com',
      phone: '+919876543210',
      status: 'active',
    },
    createdAt: new Date('2026-11-22T11:00:00.000Z'),
    updatedAt: new Date('2026-11-22T11:00:00.000Z'),
  };

  const sampleTenantDoc = {
    id: validDocId,
    tenantId: validTenantId,
    propertyId: validPropertyId,
    documentType: 'id_proof' as const,
    cloudinaryPublicId: 'properties/709b1f77bcf86cd799439033/tenants/aadhaar_proof_authenticated',
    originalFilename: 'aadhaar_card.pdf',
    format: 'pdf',
    sizeBytes: 1048576,
    accessMode: 'authenticated' as const,
    verificationStatus: 'pending' as const,
    uploadedBy: studentUserId,
    createdAt: new Date('2026-11-22T11:30:00.000Z'),
    updatedAt: new Date('2026-11-22T11:30:00.000Z'),
  };

  // =========================================================================
  // 1. AGREEMENT MANAGEMENT (SRS §4.4, §9.1, Table 26)
  // =========================================================================
  describe('1. Agreement Management API: /api/v1/agreements', () => {
    it('Owner creates agreement (HTTP 201)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalCreate = AgreementService.createAgreement;
      AgreementService.createAgreement = async (ctx, dto) => {
        assert.strictEqual(dto.propertyId, validPropertyId);
        assert.strictEqual(dto.tenantId, validTenantId);
        return sampleAgreement;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            startDate: '2026-12-01T00:00:00.000Z',
            endDate: '2027-05-31T00:00:00.000Z',
            termsSummary: 'Academic semester tenancy agreement with standard house rules.',
          }),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.agreement.id, validAgreementId);
      } finally {
        server.close();
        AgreementService.createAgreement = originalCreate;
      }
    });

    it('Rejects unauthenticated request with HTTP 401', async () => {
      const app = createTestApp();

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            startDate: '2026-12-01T00:00:00.000Z',
            endDate: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 401);
      } finally {
        server.close();
      }
    });

    it('Rejects unauthorized role (e.g. Student) with HTTP 403', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            startDate: '2026-12-01T00:00:00.000Z',
            endDate: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 403);
      } finally {
        server.close();
      }
    });

    it('Rejects ineligible tenant with HTTP 400 INELIGIBLE_TENANT', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalCreate = AgreementService.createAgreement;
      AgreementService.createAgreement = async () => {
        throw new IneligibleTenantError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: validTenantId,
            propertyId: validPropertyId,
            startDate: '2026-12-01T00:00:00.000Z',
            endDate: '2027-05-31T00:00:00.000Z',
          }),
        });

        assert.strictEqual(res.status, 400);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'INELIGIBLE_TENANT');
      } finally {
        server.close();
        AgreementService.createAgreement = originalCreate;
      }
    });

    it('Owner lists agreements within owned property scope', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalList = AgreementService.listAgreements;
      AgreementService.listAgreements = async (ctx, q) => {
        assert.strictEqual(ctx.activeRole, ROLE_KEYS.HOSTEL_OWNER);
        return {
          agreements: [sampleAgreement],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
      } finally {
        server.close();
        AgreementService.listAgreements = originalList;
      }
    });

    it('Anti-probing 404: returns HTTP 404 for foreign agreement ID (SRS §5.3)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalGet = AgreementService.getAgreementById;
      AgreementService.getAgreementById = async () => {
        throw new AgreementNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements/507f1f77bcf86cd799439099`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'AGREEMENT_NOT_FOUND');
      } finally {
        server.close();
        AgreementService.getAgreementById = originalGet;
      }
    });

    it('Owner terminates agreement with reason (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalTerm = AgreementService.terminateAgreement;
      AgreementService.terminateAgreement = async (aId, dto, ctx) => {
        assert.strictEqual(aId, validAgreementId);
        assert.strictEqual(dto.reason, 'Tenant relocated to another city.');
        return {
          ...sampleAgreement,
          status: 'terminated',
          terminationReason: dto.reason,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements/${validAgreementId}/terminate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: 'Tenant relocated to another city.',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.agreement.status, 'terminated');
      } finally {
        server.close();
        AgreementService.terminateAgreement = originalTerm;
      }
    });
  });

  // =========================================================================
  // 2. AGREEMENT DOCUMENT MANAGEMENT (SRS §7.7, Table 24)
  // =========================================================================
  describe('2. Agreement Document Management', () => {
    it('Generates signed upload parameters for agreement document (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalAuth = AgreementService.generateAgreementUploadAuth;
      AgreementService.generateAgreementUploadAuth = async (aId, ctx) => {
        assert.strictEqual(aId, validAgreementId);
        return {
          signature: 'test_sig_123',
          timestamp: 1700000000,
          apiKey: 'mock_key',
          cloudName: 'mock_cloud',
          folder: `properties/${validPropertyId}/agreements/${validAgreementId}`,
          resourceType: 'image',
          accessMode: 'authenticated',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements/${validAgreementId}/upload-auth`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.uploadAuth.accessMode, 'authenticated');
        assert.ok(!body.data.uploadAuth.apiSecret, 'API secret must never be exposed');
      } finally {
        server.close();
        AgreementService.generateAgreementUploadAuth = originalAuth;
      }
    });

    it('Attaches signed document to agreement and activates agreement (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalAttach = AgreementService.attachAgreementDocument;
      AgreementService.attachAgreementDocument = async (aId, dto, ctx) => {
        assert.strictEqual(aId, validAgreementId);
        assert.strictEqual(dto.documentAssetId, sampleAssetId);
        return {
          ...sampleAgreement,
          status: 'active',
          documentAssetId: sampleAssetId,
          hasDocument: true,
          signedAt: new Date(),
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements/${validAgreementId}/document`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documentAssetId: sampleAssetId,
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.agreement.status, 'active');
        assert.strictEqual(body.data.agreement.hasDocument, true);
      } finally {
        server.close();
        AgreementService.attachAgreementDocument = originalAttach;
      }
    });

    it('Issues short-lived signed access URL for private agreement document (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalAccess = AgreementService.getAgreementDocumentAccess;
      AgreementService.getAgreementDocumentAccess = async (aId, ctx) => {
        assert.strictEqual(aId, validAgreementId);
        return {
          accessUrl: 'https://res.cloudinary.com/mock/image/authenticated/s--signed--/lease.pdf',
          expiresInSeconds: 300,
          documentAssetId: sampleAssetId,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/agreements/${validAgreementId}/document-access`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.expiresInSeconds, 300);
        assert.ok(body.data.accessUrl.includes('https://'));
      } finally {
        server.close();
        AgreementService.getAgreementDocumentAccess = originalAccess;
      }
    });
  });

  // =========================================================================
  // 3. TENANT DOCUMENT MANAGEMENT (SRS §7.7, §10, Table 24)
  // =========================================================================
  describe('3. Tenant Document Management API: /api/v1/tenants/:id/documents', () => {
    it('Generates signed upload parameters for tenant KYC document (HTTP 200)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalAuth = DocumentService.generateTenantDocumentUploadAuth;
      DocumentService.generateTenantDocumentUploadAuth = async (tId, ctx) => {
        assert.strictEqual(tId, validTenantId);
        return {
          signature: 'tenant_doc_sig_456',
          timestamp: 1700000000,
          apiKey: 'mock_key',
          cloudName: 'mock_cloud',
          folder: `properties/${validPropertyId}/tenants/${validTenantId}/documents`,
          resourceType: 'image',
          accessMode: 'authenticated',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/tenants/${validTenantId}/documents/upload-auth`, {
          method: 'POST',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.uploadAuth.accessMode, 'authenticated');
      } finally {
        server.close();
        DocumentService.generateTenantDocumentUploadAuth = originalAuth;
      }
    });

    it('Attaches uploaded document reference to tenant record (HTTP 201)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalAttach = DocumentService.attachTenantDocument;
      DocumentService.attachTenantDocument = async (tId, dto, ctx) => {
        assert.strictEqual(tId, validTenantId);
        assert.strictEqual(dto.documentType, 'id_proof');
        return sampleTenantDoc;
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/tenants/${validTenantId}/documents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            documentType: 'id_proof',
            cloudinaryPublicId: sampleTenantDoc.cloudinaryPublicId,
            originalFilename: 'aadhaar_card.pdf',
            format: 'pdf',
            sizeBytes: 1048576,
          }),
        });

        assert.strictEqual(res.status, 201);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.document.id, validDocId);
        assert.strictEqual(body.data.document.accessMode, 'authenticated');
      } finally {
        server.close();
        DocumentService.attachTenantDocument = originalAttach;
      }
    });

    it('Lists documents attached to tenant record', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalList = DocumentService.listTenantDocuments;
      DocumentService.listTenantDocuments = async (tId, ctx) => {
        assert.strictEqual(tId, validTenantId);
        return [sampleTenantDoc];
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/tenants/${validTenantId}/documents`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.length, 1);
        assert.strictEqual(body.data[0].id, validDocId);
      } finally {
        server.close();
        DocumentService.listTenantDocuments = originalList;
      }
    });

    it('Issues short-lived signed access URL for private tenant document', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalAccess = DocumentService.getTenantDocumentAccess;
      DocumentService.getTenantDocumentAccess = async (tId, dId, ctx) => {
        assert.strictEqual(tId, validTenantId);
        assert.strictEqual(dId, validDocId);
        return {
          accessUrl: 'https://res.cloudinary.com/mock/image/authenticated/s--signed--/aadhaar.pdf',
          expiresInSeconds: 300,
          publicId: sampleTenantDoc.cloudinaryPublicId,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/tenants/${validTenantId}/documents/${validDocId}/access`,
          { method: 'GET' }
        );

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.expiresInSeconds, 300);
      } finally {
        server.close();
        DocumentService.getTenantDocumentAccess = originalAccess;
      }
    });

    it('Soft-deletes a tenant document reference (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalDel = DocumentService.deleteTenantDocument;
      DocumentService.deleteTenantDocument = async (tId, dId, ctx) => {
        assert.strictEqual(tId, validTenantId);
        assert.strictEqual(dId, validDocId);
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(
          `http://127.0.0.1:${port}/api/v1/tenants/${validTenantId}/documents/${validDocId}`,
          { method: 'DELETE' }
        );

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
      } finally {
        server.close();
        DocumentService.deleteTenantDocument = originalDel;
      }
    });
  });

  // =========================================================================
  // 4. GENERIC UPLOAD & FILE ACCESS ENDPOINTS (SRS Table 24)
  // =========================================================================
  describe('4. Generic Upload & File Access API: /api/v1/uploads and /api/v1/files', () => {
    it('POST /api/v1/uploads/signature generates signed upload parameters (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalGen = DocumentService.generateGenericUploadSignature;
      DocumentService.generateGenericUploadSignature = async (dto, ctx) => {
        return {
          signature: 'generic_sig_789',
          timestamp: 1700000000,
          apiKey: 'mock_key',
          cloudName: 'mock_cloud',
          folder: dto.folder,
          resourceType: 'image',
          accessMode: 'authenticated',
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/uploads/signature`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            folder: `properties/${validPropertyId}/agreements`,
            category: 'agreement',
          }),
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.uploadAuth.accessMode, 'authenticated');
      } finally {
        server.close();
        DocumentService.generateGenericUploadSignature = originalGen;
      }
    });

    it('GET /api/v1/files/:assetId/access issues private access URL for authorized viewer (HTTP 200)', async () => {
      const ownerCtx = createOwnerContext();
      const app = createTestApp({ userId: ownerClerkId, userContext: ownerCtx });

      const originalFileAccess = DocumentService.getFileAssetAccess;
      DocumentService.getFileAssetAccess = async (assetId, ctx) => {
        assert.strictEqual(assetId, 'properties_doc_123');
        return {
          accessUrl: 'https://res.cloudinary.com/mock/image/authenticated/s--signed--/doc.pdf',
          expiresInSeconds: 300,
          publicId: assetId,
        };
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/files/properties_doc_123/access`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as any;
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.expiresInSeconds, 300);
      } finally {
        server.close();
        DocumentService.getFileAssetAccess = originalFileAccess;
      }
    });

    it('GET /api/v1/files/:assetId/access returns HTTP 404 for non-existent or unauthorized asset (SRS §5.3)', async () => {
      const studentCtx = createStudentContext();
      const app = createTestApp({ userId: studentClerkId, userContext: studentCtx });

      const originalFileAccess = DocumentService.getFileAssetAccess;
      DocumentService.getFileAssetAccess = async () => {
        throw new DocumentNotFoundError();
      };

      const server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const port = (server.address() as any).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/files/unauthorized_foreign_doc/access`, {
          method: 'GET',
        });

        assert.strictEqual(res.status, 404);
        const body = (await res.json()) as any;
        assert.strictEqual(body.error.code, 'FILE_NOT_FOUND');
      } finally {
        server.close();
        DocumentService.getFileAssetAccess = originalFileAccess;
      }
    });
  });
});
