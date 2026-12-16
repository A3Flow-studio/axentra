import test from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import {
  ASSISTANT_DISABLED_MESSAGE,
  recordTenantAiUsage,
  TENANT_DAILY_LIMIT_MESSAGE,
  USER_HOURLY_LIMIT_MESSAGE,
  USER_HOURLY_WINDOW_MS,
} from '../src/services/aiQuota.service.js';
import { createAiQuotaMiddleware } from '../src/middleware/aiQuota.js';

function createMockRes() {
  const headers = {};
  return Object.assign(new EventEmitter(), {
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
      this.emit('finish');
      return this;
    },
  });
}

function createFakeDb({ assistantEnabled = true, dailyLimit = 200, usedToday = 0 } = {}) {
  const calls = [];
  let currentUsed = usedToday;

  async function queryFn(sql, params = []) {
    calls.push({ sql, params });
    if (sql.includes('FROM tenants')) {
      return {
        rows: [{ assistant_enabled: assistantEnabled, daily_ai_limit: dailyLimit }],
      };
    }
    if (sql.includes('SELECT question_count FROM ai_usage')) {
      return {
        rows: currentUsed > 0 ? [{ question_count: currentUsed }] : [],
      };
    }
    if (sql.includes('INSERT INTO ai_usage')) {
      currentUsed += 1;
      return {
        rows: [{ question_count: currentUsed }],
      };
    }
    return { rows: [] };
  }

  return {
    queryFn,
    calls,
    setUsedToday(n) {
      currentUsed = n;
    },
  };
}

async function runMiddleware(middleware, req) {
  const res = createMockRes();
  let nextCalled = false;
  let nextErr = null;
  await middleware(req, res, (err) => {
    if (err) {
      nextErr = err;
    } else {
      nextCalled = true;
    }
  });
  return { res, nextCalled, nextErr };
}

test('A04: allows requests under tenant daily limit and user hourly limit with quota headers', async () => {
  const db = createFakeDb({ dailyLimit: 50, usedToday: 10 });
  const guard = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour: 5,
    log: { warn: () => {} },
  });

  const req = { session: { tenantId: 1, clientUserId: 101 } };
  const { res, nextCalled, nextErr } = await runMiddleware(guard, req);

  assert.equal(nextErr, null);
  assert.equal(nextCalled, true);
  assert.equal(res.headers['x-ai-daily-limit'], '50');
  assert.equal(res.headers['x-ai-daily-remaining'], '40');
  assert.equal(res.headers['x-ai-hourly-limit'], '5');
  assert.equal(res.headers['x-ai-hourly-remaining'], '4');
  assert.equal(req.aiQuota.allowed, true);
});

test('A04: blocks with 403 ASSISTANT_DISABLED when assistant_enabled is false', async () => {
  const db = createFakeDb({ assistantEnabled: false, dailyLimit: 200, usedToday: 0 });
  const warnings = [];
  const guard = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour: 5,
    log: { warn: (meta, msg) => warnings.push({ meta, msg }) },
  });

  const { res, nextCalled } = await runMiddleware(guard, {
    session: { tenantId: 1, clientUserId: 101 },
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, 'ASSISTANT_DISABLED');
  assert.equal(res.body.error, ASSISTANT_DISABLED_MESSAGE);
  assert.equal(warnings.length, 1);
});

test('A04: blocks with 429 TENANT_DAILY_AI_LIMIT_EXCEEDED when daily ai_usage reaches tenant limit', async () => {
  const fixedNow = Date.UTC(2026, 11, 8, 12, 0, 0);
  const db = createFakeDb({ dailyLimit: 100, usedToday: 100 });
  const guard = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour: 20,
    now: () => fixedNow,
    log: { warn: () => {} },
  });

  const { res, nextCalled } = await runMiddleware(guard, {
    session: { tenantId: 1, clientUserId: 101 },
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 429);
  assert.equal(res.body.code, 'TENANT_DAILY_AI_LIMIT_EXCEEDED');
  assert.equal(res.body.error, TENANT_DAILY_LIMIT_MESSAGE);
  assert.equal(res.body.limit, 100);
  assert.equal(res.body.used, 100);
  assert.equal(Number(res.headers['retry-after']), 12 * 3600);
});

test('A04: blocks single user after hourly limit while allowing another user in the same tenant, and resets after 1 hour', async () => {
  let currentTime = Date.UTC(2026, 11, 8, 10, 0, 0);
  const db = createFakeDb({ dailyLimit: 200, usedToday: 5 });
  const guard = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour: 3,
    now: () => currentTime,
    log: { warn: () => {} },
  });

  // 3 allowed requests for user 101
  for (let i = 1; i <= 3; i += 1) {
    const out = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 101 } });
    assert.equal(out.nextCalled, true, `User 101 request #${i} should pass`);
  }

  // 4th request for user 101 is blocked
  const blocked = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 101 } });
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.equal(blocked.res.body.code, 'USER_HOURLY_AI_LIMIT_EXCEEDED');
  assert.equal(blocked.res.body.error, USER_HOURLY_LIMIT_MESSAGE);
  assert.ok(Number(blocked.res.headers['retry-after']) >= 1);

  // User 102 in same tenant is still allowed
  const otherUser = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 102 } });
  assert.equal(otherUser.nextCalled, true);

  // Advance clock past 1-hour window -> user 101 is allowed again
  currentTime += USER_HOURLY_WINDOW_MS + 1;
  const afterReset = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 101 } });
  assert.equal(afterReset.nextCalled, true);
});

test('A04: recordTenantAiUsage atomically upserts ai_usage for current UTC date', async () => {
  const fixedNow = Date.UTC(2026, 11, 8, 15, 30, 0);
  const db = createFakeDb({ usedToday: 4 });

  const res = await recordTenantAiUsage({
    tenantId: 7,
    queryFn: db.queryFn,
    now: () => fixedNow,
  });

  assert.equal(res.usageDate, '2026-12-08');
  assert.equal(res.questionCount, 5);
  assert.equal(db.calls.length, 1);
  assert.match(db.calls[0].sql, /ON CONFLICT \(tenant_id, usage_date\)/);
  assert.deepEqual(db.calls[0].params, [7, '2026-12-08']);
});
