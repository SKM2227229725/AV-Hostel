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

describe('Backend CORS Configuration & Preflight Handling', () => {
  const prodOrigin = 'https://av-hostels-23pk.vercel.app';
  const localOrigin = 'http://localhost:3000';
  const localAltOrigin = 'http://127.0.0.1:3000';
  const unauthorizedOrigin = 'https://malicious-attacker.com';

  it('should handle preflight OPTIONS from production frontend origin correctly', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`, {
        method: 'OPTIONS',
        headers: {
          Origin: prodOrigin,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Authorization, Content-Type, X-Active-Role, X-Idempotency-Key',
        },
      });

      assert.equal(res.status, 204, 'Preflight response status must be 204 No Content');
      assert.equal(
        res.headers.get('access-control-allow-origin'),
        prodOrigin,
        'Access-Control-Allow-Origin must match the production frontend origin'
      );
      assert.equal(
        res.headers.get('access-control-allow-credentials'),
        'true',
        'Access-Control-Allow-Credentials must be true'
      );

      const allowMethods = res.headers.get('access-control-allow-methods') || '';
      assert.ok(allowMethods.includes('GET'), 'Methods must include GET');
      assert.ok(allowMethods.includes('POST'), 'Methods must include POST');
      assert.ok(allowMethods.includes('PATCH'), 'Methods must include PATCH');
      assert.ok(allowMethods.includes('OPTIONS'), 'Methods must include OPTIONS');

      const allowHeaders = (res.headers.get('access-control-allow-headers') || '').toLowerCase();
      assert.ok(allowHeaders.includes('authorization'), 'Allowed headers must include authorization');
      assert.ok(allowHeaders.includes('content-type'), 'Allowed headers must include content-type');
      assert.ok(allowHeaders.includes('x-active-role'), 'Allowed headers must include x-active-role');
      assert.ok(allowHeaders.includes('x-idempotency-key'), 'Allowed headers must include x-idempotency-key');

      assert.equal(
        res.headers.get('access-control-max-age'),
        '86400',
        'Preflight should have 24h cache (86400s)'
      );
    } finally {
      await serverInstance.close();
    }
  });

  it('should handle preflight OPTIONS on authenticated endpoint without triggering auth errors', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/auth/me`, {
        method: 'OPTIONS',
        headers: {
          Origin: prodOrigin,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Authorization, Content-Type, X-Active-Role',
        },
      });

      assert.equal(res.status, 204, 'Preflight on authenticated route must return 204 before auth middleware');
      assert.equal(res.headers.get('access-control-allow-origin'), prodOrigin);
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    } finally {
      await serverInstance.close();
    }
  });

  it('should allow simple GET requests from production frontend with correct CORS headers', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`, {
        method: 'GET',
        headers: {
          Origin: prodOrigin,
        },
      });

      assert.ok([200, 503].includes(res.status));
      assert.equal(res.headers.get('access-control-allow-origin'), prodOrigin);
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
      const varyHeader = res.headers.get('vary') || '';
      assert.ok(varyHeader.includes('Origin'), 'Vary header must include Origin');
    } finally {
      await serverInstance.close();
    }
  });

  it('should allow local development origins (localhost:3000 and 127.0.0.1:3000)', async () => {
    const serverInstance = await startServer();

    try {
      // Localhost
      const resLocal = await fetch(`${serverInstance.url}/api/v1/health`, {
        headers: { Origin: localOrigin },
      });
      assert.equal(resLocal.headers.get('access-control-allow-origin'), localOrigin);
      assert.equal(resLocal.headers.get('access-control-allow-credentials'), 'true');

      // 127.0.0.1
      const resAlt = await fetch(`${serverInstance.url}/api/v1/health`, {
        headers: { Origin: localAltOrigin },
      });
      assert.equal(resAlt.headers.get('access-control-allow-origin'), localAltOrigin);
      assert.equal(resAlt.headers.get('access-control-allow-credentials'), 'true');
    } finally {
      await serverInstance.close();
    }
  });

  it('should NOT allow unauthorized origins or set Access-Control-Allow-Origin', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`, {
        headers: { Origin: unauthorizedOrigin },
      });

      assert.equal(
        res.headers.get('access-control-allow-origin'),
        null,
        'Unauthorized origin must not receive Access-Control-Allow-Origin header'
      );
    } finally {
      await serverInstance.close();
    }
  });

  it('should NEVER return wildcard "*" when credentials are true', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`, {
        headers: { Origin: prodOrigin },
      });

      assert.notEqual(
        res.headers.get('access-control-allow-origin'),
        '*',
        'Access-Control-Allow-Origin must never be wildcard * when credentials are true'
      );
    } finally {
      await serverInstance.close();
    }
  });

  it('should allow requests with no Origin header (e.g. server-to-server or curl)', async () => {
    const serverInstance = await startServer();

    try {
      const res = await fetch(`${serverInstance.url}/api/v1/health`);
      assert.ok([200, 503].includes(res.status));
      assert.equal(res.headers.get('access-control-allow-origin'), null);
    } finally {
      await serverInstance.close();
    }
  });
});
