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

describe('Authentication Endpoint Hardening', () => {
  it('should reject protected route request missing Authorization header with HTTP 401', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/auth/protected`, {
        headers: {
          'X-Request-Id': 'req-no-auth-01',
        },
      });

      assert.equal(res.status, 401);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'UNAUTHORIZED');
      assert.equal(json.meta.requestId, 'req-no-auth-01');
      assert.ok(json.error.message.includes('Authorization header is missing'));
    } finally {
      await serverInstance.close();
    }
  });

  it('should reject protected route request with malformed Authorization header with HTTP 401', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/auth/protected`, {
        headers: {
          Authorization: 'TokenWithoutBearer 12345',
          'X-Request-Id': 'req-malformed-01',
        },
      });

      assert.equal(res.status, 401);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'MALFORMED_AUTHORIZATION_HEADER');
      assert.equal(json.meta.requestId, 'req-malformed-01');
      assert.ok(json.error.message.includes('Bearer <token>'));
    } finally {
      await serverInstance.close();
    }
  });

  it('should reject protected route request with invalid/forged Bearer token with HTTP 401', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/auth/protected`, {
        headers: {
          Authorization: 'Bearer invalid_random_token_string_999',
          'X-Request-Id': 'req-invalid-token-01',
        },
      });

      assert.equal(res.status, 401);
      const json = await res.json();

      assert.equal(json.success, false);
      assert.equal(json.error.code, 'UNAUTHORIZED');
      assert.equal(json.meta.requestId, 'req-invalid-token-01');
    } finally {
      await serverInstance.close();
    }
  });

  it('should keep public health endpoint accessible without authentication', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`);
      assert.ok([200, 503].includes(res.status));
      const json = await res.json();
      assert.equal(json.success, true);
    } finally {
      await serverInstance.close();
    }
  });
});
