import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sendSuccess, sendError } from '../src/shared/response';

describe('Shared Utilities - Standardized API Response', () => {
  function createMockResponse() {
    const res: any = {
      statusCode: 200,
      locals: {},
      req: { id: 'req_12345' },
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: any) {
        this.body = payload;
        return this;
      },
    };
    return res;
  }

  describe('sendSuccess', () => {
    it('should format successful response with default 200 and requestId', () => {
      const res = createMockResponse();
      sendSuccess(res, { id: 'item_1', name: 'Test Item' });

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.deepStrictEqual(res.body.data, { id: 'item_1', name: 'Test Item' });
      assert.strictEqual(res.body.meta.requestId, 'req_12345');
    });

    it('should support custom HTTP status codes and additional metadata', () => {
      const res = createMockResponse();
      res.locals.requestId = 'custom_local_req_id';
      sendSuccess(res, { created: true }, 201, { page: 1, total: 10 });

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.meta.requestId, 'custom_local_req_id');
      assert.strictEqual(res.body.meta.page, 1);
      assert.strictEqual(res.body.meta.total, 10);
    });
  });

  describe('sendError', () => {
    it('should format error response with default 400 and error code', () => {
      const res = createMockResponse();
      sendError(res, 'VALIDATION_ERROR', 'Input data invalid.');

      assert.strictEqual(res.statusCode, 400);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
      assert.strictEqual(res.body.error.message, 'Input data invalid.');
      assert.strictEqual(res.body.meta.requestId, 'req_12345');
    });

    it('should format error response with error details and custom status code', () => {
      const res = createMockResponse();
      const details = [{ field: 'email', message: 'Required' }];
      sendError(res, 'BAD_REQUEST', 'Validation failed.', 422, details, { trace: 'err_trace_99' });

      assert.strictEqual(res.statusCode, 422);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(res.body.error.code, 'BAD_REQUEST');
      assert.deepStrictEqual(res.body.error.details, details);
      assert.strictEqual(res.body.meta.trace, 'err_trace_99');
    });
  });
});
