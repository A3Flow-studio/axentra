import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createAudienceFilter } from '../src/services/audienceFilter.service.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { createLoginRateLimiter } from '../src/middleware/rateLimit.js';

test('Q01: errorHandler preserves 400/413 HTTP status codes without leaking stack traces', async () => {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.post('/echo', (req, res) => res.json({ ok: true, body: req.body }));
  app.get('/boom', () => {
    const err = new Error('Sensitive SQL detail: SELECT * FROM users');
    err.statusCode = 500;
    throw err;
  });
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const badJson = await fetch(`${baseUrl}/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);
    const badBody = await badJson.json();
    assert.equal(badBody.stack, undefined);

    const oversized = await fetch(`${baseUrl}/echo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'x'.repeat(2500) }),
    });
    assert.equal(oversized.status, 413);
    const bigBody = await oversized.json();
    assert.equal(bigBody.stack, undefined);

    const internalErr = await fetch(`${baseUrl}/boom`);
    assert.equal(internalErr.status, 500);
    const errBody = await internalErr.json();
    assert.equal(errBody.error, 'Internal server error');
    assert.equal(errBody.stack, undefined);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Q01: audienceFilter strips null bytes from search queries before PostgreSQL tsvector execution', async () => {
  const seenParams = [];
  const filter = createAudienceFilter({
    queryFn: async (_sql, params) => {
      seenParams.push(params);
      return { rows: [] };
    },
  });

  const rows = await filter.searchVisibleArticles({
    tenantId: 1,
    orgIds: [10],
    searchQuery: 'vpn\u0000alfa\0',
  });
  assert.deepEqual(rows, []);
  assert.equal(seenParams[0][1].includes('\u0000'), false);
  assert.equal(seenParams[0][1], 'vpnalfa');
});

test('Q01: request-link returns identical neutral response for registered vs unknown emails and enforces 429 rate limit', async () => {
  let emailCalls = 0;
  const router = createPortalRouter({
    loginRateLimitMiddleware: createLoginRateLimiter({
      max: 2,
      ipMax: 2,
      windowMs: 60_000,
    }),
    requestMagicLinkFn: async ({ email }) => {
      if (email === 'registered@alfa.example') emailCalls += 1;
      return {
        ok: true,
        message: 'If your email is registered for this portal, a sign-in link has been sent.',
        retryAfterSec: 60,
      };
    },
  });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const res1 = await fetch(`${baseUrl}/portal/nusa/auth/request-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'registered@alfa.example' }),
    });
    const res2 = await fetch(`${baseUrl}/portal/nusa/auth/request-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'stranger@unknown.example' }),
    });
    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.deepEqual(await res1.json(), await res2.json());
    assert.equal(emailCalls, 1);

    // 3rd request from same IP hits rate limit -> 429
    const res3 = await fetch(`${baseUrl}/portal/nusa/auth/request-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'registered@alfa.example' }),
    });
    assert.equal(res3.status, 429);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
