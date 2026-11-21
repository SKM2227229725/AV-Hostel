import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express, { Request, Response } from 'express';
import { z } from 'zod';
import { validate } from '../src/middleware/validate';
import { sendSuccess } from '../src/shared/response';
import { errorHandler } from '../src/middleware/errorHandler';
import { requestIdMiddleware } from '../src/middleware/requestId';

async function startTestServer(app: express.Application) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const port = (server.address() as any).port;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function createTestApp() {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(express.json());

  // Test endpoint using validate middleware for body, query, and params
  const testSchema = {
    params: z.object({
      id: z.string().regex(/^hostel-[0-9]+$/, 'ID must match hostel-<number> format'),
    }),
    query: z.object({
      page: z.coerce.number().min(1, 'Page must be at least 1'),
      sort: z.enum(['asc', 'desc']).default('asc'),
    }),
    body: z.object({
      name: z.string().min(3, 'Name must be at least 3 characters'),
      capacity: z.number().int().positive('Capacity must be a positive integer'),
    }),
  };

  app.post(
    '/api/v1/test/:id',
    validate(testSchema),
    (req: Request, res: Response) => {
      sendSuccess(res, {
        params: req.params,
        query: req.query,
        body: req.body,
        validated: req.validated,
      });
    }
  );

  app.use(errorHandler);
  return app;
}

describe('Validation Middleware Infrastructure', () => {
  it('should accept valid body, query, and params, and perform type coercion', async () => {
    const app = createTestApp();
    const serverInstance = await startTestServer(app);

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/test/hostel-123?page=2&sort=desc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-Id': 'req-val-valid-01',
        },
        body: JSON.stringify({
          name: 'Greenwood Hostel',
          capacity: 50,
        }),
      });

      assert.equal(res.status, 200);
      const json = await res.json();

      assert.equal(json.success, true);
      assert.equal(json.meta.requestId, 'req-val-valid-01');
      assert.equal(json.data.params.id, 'hostel-123');
      // Coerced from string to number
      assert.equal(json.data.query.page, 2);
      assert.equal(typeof json.data.query.page, 'number');
      assert.equal(json.data.query.sort, 'desc');
      assert.equal(json.data.body.name, 'Greenwood Hostel');
      assert.equal(json.data.body.capacity, 50);
    } finally {
      await serverInstance.close();
    }
  });

  it('should reject invalid request body with HTTP 400 and format field errors', async () => {
    const app = createTestApp();
    const serverInstance = await startTestServer(app);

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/test/hostel-123?page=1`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'AB', // too short (< 3)
          capacity: -5, // not positive
        }),
      });

      assert.equal(res.status, 400);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(json.error.details));
      assert.ok(json.error.details.length >= 2);

      const fields = json.error.details.map((d: any) => d.field);
      assert.ok(fields.includes('name'));
      assert.ok(fields.includes('capacity'));
    } finally {
      await serverInstance.close();
    }
  });

  it('should reject invalid query parameters with HTTP 400', async () => {
    const app = createTestApp();
    const serverInstance = await startTestServer(app);

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/test/hostel-123?page=invalid-number`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Greenwood Hostel',
          capacity: 50,
        }),
      });

      assert.equal(res.status, 400);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'VALIDATION_ERROR');
      const pageError = json.error.details.find((d: any) => d.field === 'page');
      assert.ok(pageError);
    } finally {
      await serverInstance.close();
    }
  });

  it('should reject invalid route parameters with HTTP 400', async () => {
    const app = createTestApp();
    const serverInstance = await startTestServer(app);

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/test/invalid-id-format?page=1`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'Greenwood Hostel',
          capacity: 50,
        }),
      });

      assert.equal(res.status, 400);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'VALIDATION_ERROR');
      const idError = json.error.details.find((d: any) => d.field === 'id');
      assert.ok(idError);
    } finally {
      await serverInstance.close();
    }
  });
});
