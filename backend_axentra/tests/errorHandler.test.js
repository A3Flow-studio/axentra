import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { AtlassianApiError } from '../src/clients/atlassian.client.js';
import { JsmRequestError } from '../src/services/jsmRequest.service.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const mockReq = { method: 'POST', originalUrl: '/portal/nusa/requests' };

test('FE-09: 500 internal error returns exact Internal server error without exposing SQL/stack details', () => {
  const err = new Error('relation "requests" does not exist at column foo_bar');
  err.statusCode = 500;
  const res = createMockRes();

  errorHandler(err, mockReq, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: 'Internal server error' });
});

test('FE-09: malformed JSON SyntaxError returns 400 INVALID_JSON without exposing parser token error', () => {
  const err = new SyntaxError('Unexpected token } in JSON at position 14');
  err.type = 'entity.parse.failed';
  err.status = 400;
  const res = createMockRes();

  errorHandler(err, mockReq, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    error: 'Invalid request payload',
    code: 'INVALID_JSON',
  });
});

test('FE-09: upstream AtlassianApiError returns 502 Internal server error without leaking Atlassian message', () => {
  const err = new AtlassianApiError('Forbidden: insufficient scope read:servicedesk-request', {
    status: 403,
  });
  const res = createMockRes();

  errorHandler(err, mockReq, res, () => {});

  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: 'Internal server error' });
});

test('FE-09: domain 4xx error preserves status and attaches machine code', () => {
  const err = new JsmRequestError(
    'JSM support integration is not configured yet for this portal.',
    409,
    'JSM_NOT_CONFIGURED'
  );
  const res = createMockRes();

  errorHandler(err, mockReq, res, () => {});

  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, {
    error: 'JSM support integration is not configured yet for this portal.',
    code: 'JSM_NOT_CONFIGURED',
  });
});
