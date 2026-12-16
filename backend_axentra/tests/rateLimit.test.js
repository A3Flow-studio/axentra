import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLoginRateLimiter,
  LOGIN_RATE_LIMIT_WINDOW_MS,
  NEUTRAL_RATE_LIMIT_MESSAGE,
} from '../src/middleware/rateLimit.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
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

function runMiddleware(middleware, req) {
  const res = createMockRes();
  let nextCalled = false;
  middleware(req, res, () => {
    nextCalled = true;
  });
  return { res, nextCalled };
}

test('I03: with a per-IP ceiling of 5, the 6th request from the same IP is blocked', () => {
  let currentTime = 1_000_000;
  const warnings = [];
  const limiter = createLoginRateLimiter({
    ipMax: 5,
    now: () => currentTime,
    log: { warn: (meta, msg) => warnings.push({ meta, msg }) },
  });

  for (let i = 1; i <= 5; i += 1) {
    const { nextCalled } = runMiddleware(limiter, {
      ip: '203.0.113.10',
      params: { slug: 'nusa' },
      body: { email: `user${i}@alfa.com` },
    });
    assert.equal(nextCalled, true, `Request #${i} should be allowed`);
  }

  // 6th request from same IP with a brand-new email must be rejected
  const blocked = runMiddleware(limiter, {
    ip: '203.0.113.10',
    params: { slug: 'nusa' },
    body: { email: 'user6@alfa.com' },
  });

  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.deepEqual(blocked.res.body, { error: NEUTRAL_RATE_LIMIT_MESSAGE });
  assert.ok(Number(blocked.res.headers['retry-after']) >= 1);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].meta.ipExceeded, true);
});

test('I03: blocks the 6th request for the same email across different IPs and casing with identical neutral message', () => {
  let currentTime = 2_000_000;
  const warnings = [];
  const limiter = createLoginRateLimiter({
    now: () => currentTime,
    log: { warn: (meta, msg) => warnings.push({ meta, msg }) },
  });

  const variants = [
    'bima@alfa.com',
    'Bima@Alfa.com',
    '  bima@alfa.com  ',
    'BIMA@ALFA.COM',
    'bima@ALFA.com',
  ];

  variants.forEach((email, idx) => {
    const { nextCalled } = runMiddleware(limiter, {
      ip: `198.51.100.${idx + 1}`,
      params: { slug: 'nusa' },
      body: { email },
    });
    assert.equal(nextCalled, true);
  });

  const blocked = runMiddleware(limiter, {
    ip: '198.51.100.99',
    params: { slug: 'nusa' },
    body: { email: 'bima@alfa.com' },
  });

  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.deepEqual(blocked.res.body, { error: NEUTRAL_RATE_LIMIT_MESSAGE });
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].meta.emailExceeded, true);
  assert.equal(warnings[0].meta.ipExceeded, false);
});

test('I03: resets rate-limit counter after 15 minutes', () => {
  let currentTime = 3_000_000;
  const limiter = createLoginRateLimiter({
    now: () => currentTime,
    log: { warn: () => {} },
  });

  for (let i = 0; i < 6; i += 1) {
    runMiddleware(limiter, {
      ip: '192.0.2.5',
      params: { slug: 'nusa' },
      body: { email: 'cici@beta.com' },
    });
  }

  // Advance clock past 15-minute window
  currentTime += LOGIN_RATE_LIMIT_WINDOW_MS + 1;

  const afterReset = runMiddleware(limiter, {
    ip: '192.0.2.5',
    params: { slug: 'nusa' },
    body: { email: 'cici@beta.com' },
  });

  assert.equal(afterReset.nextCalled, true);
  assert.equal(afterReset.res.statusCode, 200);
});

test('VER-02: one shared IP (e.g. a client office) can serve many different people', () => {
  const limiter = createLoginRateLimiter({
    now: () => 5_000_000,
    log: { warn() {} },
  });
  for (let i = 1; i <= 30; i += 1) {
    const { nextCalled } = runMiddleware(limiter, {
      ip: '198.51.100.7',
      params: { slug: 'nusa' },
      body: { email: `person${i}@alfa.com` },
    });
    assert.equal(nextCalled, true, `person #${i} from the shared IP must be allowed`);
  }
  // ...but a single address is still capped per email.
  for (let i = 1; i <= 5; i += 1) {
    runMiddleware(limiter, { ip: '198.51.100.7', params: { slug: 'nusa' }, body: { email: 'victim@alfa.com' } });
  }
  const blocked = runMiddleware(limiter, {
    ip: '198.51.100.9',
    params: { slug: 'nusa' },
    body: { email: 'victim@alfa.com' },
  });
  assert.equal(blocked.res.statusCode, 429);
});
