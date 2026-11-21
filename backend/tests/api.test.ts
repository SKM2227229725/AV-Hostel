import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app';

async function startServer() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const port = (server.address() as any).port;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe('API Infrastructure & Error Handling', () => {
  it('should return public health check status and envelope', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`);
      // Status is 200 if MongoDB is connected, or 503 if disconnected
      assert.ok([200, 503].includes(res.status));

      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.data.appName);
      assert.ok(['operational', 'degraded'].includes(json.data.status));
      assert.ok(json.data.services.process.status === 'up');
      assert.ok(res.headers.get('x-request-id'));
      assert.equal(json.meta.requestId, res.headers.get('x-request-id'));
    } finally {
      await serverInstance.close();
    }
  });

  it('should accept and propagate custom X-Request-Id header', async () => {
    const serverInstance = await startServer();
    const customId = 'client-custom-req-id-888';

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`, {
        headers: {
          'X-Request-Id': customId,
        },
      });

      assert.equal(res.headers.get('x-request-id'), customId);
      const json = await res.json();
      assert.equal(json.meta.requestId, customId);
    } finally {
      await serverInstance.close();
    }
  });

  it('should return standardized HTTP 400 INVALID_JSON on malformed JSON payload', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/auth/protected`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-Id': 'req-bad-json-01',
        },
        body: '{ malformed json payload :::',
      });

      assert.equal(res.status, 400);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'INVALID_JSON');
      assert.equal(json.meta.requestId, 'req-bad-json-01');
      assert.ok(typeof json.error.message === 'string');
    } finally {
      await serverInstance.close();
    }
  });

  it('should return standardized HTTP 404 NOT_FOUND on unmatched routes', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/non-existent-route`, {
        headers: {
          'X-Request-Id': 'req-notfound-01',
        },
      });

      assert.equal(res.status, 404);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'NOT_FOUND');
      assert.equal(json.meta.requestId, 'req-notfound-01');
      assert.ok(json.error.message.includes('NOT_FOUND') || json.error.message.includes('not found'));
    } finally {
      await serverInstance.close();
    }
  });
});
