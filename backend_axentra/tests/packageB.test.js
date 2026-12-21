import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';
import { createForgeRouter } from '../src/routes/forge.routes.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { createDemoSession, listDemoPersonas } from '../src/services/auth.service.js';
import {
  ensureJsmRequestType,
  markSetupCompleted,
  pickRequestType,
} from '../src/services/setup.service.js';

async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test('ADM-01: settings accept the wizard payload of a brand-new tenant (empty portalTitle)', async () => {
  const seenPatches = [];
  const router = createAdminRouter({
    verifyFitMiddleware: (_req, _res, next) => next(),
    ensureTenantMiddleware: (req, _res, next) => {
      req.tenantId = 1;
      req.tenant = { id: 1 };
      next();
    },
    updateAdminSettingsFn: async ({ patch }) => {
      seenPatches.push(patch);
      return { ok: true };
    },
  });
  const app = express();
  app.use(express.json());
  app.use('/forge/admin', router);
  app.use(errorHandler);

  await withServer(app, async (base) => {
    const wizardPayload = {
      kbSpaceId: '65538',
      jsmProjectKey: '',
      jsmServiceDeskId: '',
      portalTitle: '',
      slug: 'site-abc123',
      defaultLanguage: 'en',
      setupCompleted: false,
    };
    const res = await fetch(`${base}/forge/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wizardPayload),
    });
    assert.equal(res.status, 200);
    assert.equal(seenPatches[0].portalTitle, undefined, 'empty title must not overwrite anything');
    assert.equal(seenPatches[0].kbSpaceId, '65538');
    assert.equal(seenPatches[0].slug, 'site-abc123');
  });
});

test('ADM-02: pickRequestType prefers a general support type, else the first one', () => {
  const types = [
    { id: '1', name: 'Report a system problem' },
    { id: '2', name: 'Get IT help' },
    { id: '3', name: 'Request a new account' },
  ];
  assert.equal(pickRequestType(types).id, '2');
  assert.equal(pickRequestType([{ id: '9', name: 'Zzz' }, { id: '8', name: 'Yyy' }]).id, '9');
  assert.equal(pickRequestType([]), null);
});

test('ADM-02: ensureJsmRequestType stores a request type only when a desk exists and none is set', async () => {
  const calls = [];
  const queryFn = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.startsWith('SELECT')) {
      return { rows: [{ cloud_id: 'c1', jsm_service_desk_id: '7', jsm_request_type_id: null }] };
    }
    return { rows: [] };
  };
  const fetchTypesFn = async () => [{ id: '42', name: 'Get IT help' }];
  const quiet = { info() {}, warn() {} };

  const result = await ensureJsmRequestType({
    tenantId: 5, apiBaseUrl: 'x', systemToken: 'y', queryFn, fetchTypesFn, log: quiet,
  });
  assert.deepEqual(result, { changed: true, requestTypeId: '42', name: 'Get IT help' });
  const update = calls.find((c) => c.sql.startsWith('UPDATE'));
  assert.deepEqual(update.params, [5, '42']);
  assert.match(update.sql, /jsm_request_type_id IS NULL/);

  const alreadySet = await ensureJsmRequestType({
    tenantId: 5, apiBaseUrl: 'x', systemToken: 'y', log: quiet, fetchTypesFn,
    queryFn: async () => ({ rows: [{ cloud_id: 'c1', jsm_service_desk_id: '7', jsm_request_type_id: '1' }] }),
  });
  assert.equal(alreadySet.changed, false);

  const failing = await ensureJsmRequestType({
    tenantId: 5, apiBaseUrl: 'x', systemToken: 'y', queryFn, log: quiet,
    fetchTypesFn: async () => { throw new Error('403'); },
  });
  assert.equal(failing.changed, false, 'a failing lookup must never break the sync');
});

test('ADM-02b: ensureJsmRequestType falls back to stored system token and warns when unavailable', async () => {
  const warnings = [];
  const log = { info() {}, warn(meta, msg) { warnings.push({ meta, msg }); } };
  const queryFn = async (sql) => {
    if (sql.startsWith('SELECT')) {
      return { rows: [{ cloud_id: 'c1', jsm_service_desk_id: '7', jsm_request_type_id: null }] };
    }
    return { rows: [] };
  };

  let fetchedAuth = null;
  const fallbackOk = await ensureJsmRequestType({
    tenantId: 9,
    systemToken: null,
    apiBaseUrl: null,
    queryFn,
    getSystemTokenFn: async () => ({
      apiBaseUrl: 'https://api.atlassian.com/ex/jira/c1',
      systemToken: 'stored-sys-token',
    }),
    fetchTypesFn: async (args) => {
      fetchedAuth = args;
      return [{ id: '88', name: 'General support' }];
    },
    log,
  });
  assert.deepEqual(fallbackOk, { changed: true, requestTypeId: '88', name: 'General support' });
  assert.equal(fetchedAuth.systemToken, 'stored-sys-token');
  assert.equal(fetchedAuth.apiBaseUrl, 'https://api.atlassian.com/ex/jira/c1');

  const noToken = await ensureJsmRequestType({
    tenantId: 9,
    systemToken: null,
    queryFn,
    getSystemTokenFn: async () => {
      const err = new Error('missing');
      err.code = 'SYSTEM_TOKEN_MISSING';
      throw err;
    },
    fetchTypesFn: async () => { throw new Error('must not be called'); },
    log,
  });
  assert.deepEqual(noToken, { changed: false, reason: 'no_system_token' });
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].meta.code, 'SYSTEM_TOKEN_MISSING');
});

test('ADM-02c: POST /forge/sync calls ensureJsmRequestTypeFn even without x-forge-oauth-system header', async () => {
  const ensureCalls = [];
  const router = createForgeRouter({
    verifyFitMiddleware: (req, _res, next) => {
      req.forgeContext = { cloudId: 'c1', apiBaseUrl: 'https://api.atlassian.com/ex/confluence/c1' };
      next();
    },
    ensureTenantMiddleware: (req, _res, next) => {
      req.tenantId = 1;
      req.tenant = { id: 1 };
      next();
    },
    runTenantSyncFn: async () => ({ ok: true, articlesFound: 2, orgsFound: 1 }),
    markSetupCompletedFn: async () => true,
    ensureJsmRequestTypeFn: async (args) => {
      ensureCalls.push(args);
      return { changed: true, requestTypeId: '12', name: 'Get IT help' };
    },
  });
  const app = express();
  app.use(express.json());
  app.use('/forge', router);
  app.use(errorHandler);

  await withServer(app, async (base) => {
    const res = await fetch(`${base}/forge/sync`, { method: 'POST' });
    assert.equal(res.status, 200);
  });

  assert.equal(ensureCalls.length, 1);
  assert.equal(ensureCalls[0].tenantId, 1);
  assert.equal(ensureCalls[0].systemToken, null);
});

test('ADM-02d: ensureJsmRequestType resolves jsm_service_desk_id from jsm_project_key when desk ID is missing', async () => {
  const updates = [];
  const queryFn = async (sql, params) => {
    if (sql.startsWith('SELECT')) {
      return {
        rows: [
          {
            cloud_id: 'c1',
            jsm_project_key: 'SUP',
            jsm_service_desk_id: null,
            jsm_request_type_id: null,
          },
        ],
      };
    }
    if (sql.startsWith('UPDATE')) {
      updates.push({ sql, params });
    }
    return { rows: [] };
  };

  let requestedDeskId = null;
  const result = await ensureJsmRequestType({
    tenantId: 12,
    apiBaseUrl: 'https://api.atlassian.com/ex/jira/c1',
    systemToken: 'sys-tok',
    queryFn,
    fetchDesksFn: async () => [
      { id: '3', projectKey: 'ENT', projectName: 'Enterprise' },
      { id: '7', projectKey: 'SUP', projectName: 'Support' },
    ],
    fetchTypesFn: async ({ serviceDeskId }) => {
      requestedDeskId = serviceDeskId;
      return [{ id: '55', name: 'Get IT help' }];
    },
    log: { info() {}, warn() {} },
  });

  assert.equal(requestedDeskId, '7');
  assert.deepEqual(result, {
    changed: true,
    requestTypeId: '55',
    name: 'Get IT help',
    serviceDeskId: '7',
  });
  assert.equal(updates.length, 2);
  assert.deepEqual(updates[0].params, [12, '7']);
  assert.deepEqual(updates[1].params, [12, '55']);
});

test('ADM-03: markSetupCompleted only flips tenants that have a Confluence space', async () => {
  let seen;
  const changed = await markSetupCompleted({
    tenantId: 3,
    queryFn: async (sql, params) => {
      seen = { sql, params };
      return { rows: [{ id: 3 }] };
    },
  });
  assert.equal(changed, true);
  assert.match(seen.sql, /kb_space_id IS NOT NULL/);
  assert.deepEqual(seen.params, [3]);
});

test('PRT-01: demo personas and demo sessions are limited to demo users of demo tenants', async () => {
  const personaSql = [];
  const personas = await listDemoPersonas(
    { tenantSlug: 'Nusa' },
    {
      queryFn: async (sql, params) => {
        personaSql.push({ sql, params });
        return { rows: [{ email: 'bima@alfa.example', name: 'Bima', org_names: ['PT Alfa'] }] };
      },
    }
  );
  assert.deepEqual(personas, [{ email: 'bima@alfa.example', name: 'Bima', orgNames: ['PT Alfa'] }]);
  assert.match(personaSql[0].sql, /demo_mode = true/);
  assert.match(personaSql[0].sql, /is_demo = true/);
  assert.deepEqual(personaSql[0].params, ['nusa']);

  const denied = await createDemoSession(
    { tenantSlug: 'nusa', email: 'real@client.com' },
    { queryFn: async () => ({ rows: [] }) }
  );
  assert.equal(denied.ok, false);

  const inserts = [];
  const granted = await createDemoSession(
    { tenantSlug: 'nusa', email: 'BIMA@alfa.example' },
    {
      queryFn: async (sql, params) => {
        if (sql.startsWith('SELECT')) {
          assert.match(sql, /demo_mode = true/);
          assert.match(sql, /is_demo = true/);
          assert.equal(params[1], 'bima@alfa.example');
          return { rows: [{ id: 1, email: 'bima@alfa.example' }] };
        }
        inserts.push(params);
        return { rows: [] };
      },
    }
  );
  assert.equal(granted.ok, true);
  assert.equal(inserts.length, 1);
  assert.notEqual(inserts[0][1], granted.sessionToken, 'only the hash of the token is stored');
});

test('PRT-01: /auth/demo-login sets the session cookie, and answers 404 when unavailable', async () => {
  const passthrough = (_req, _res, next) => next();
  let allow = true;
  const router = createPortalRouter({
    loginRateLimitMiddleware: passthrough,
    demoRateLimitMiddleware: passthrough,
    requireSessionMiddleware: passthrough,
    createDemoSessionFn: async ({ tenantSlug, email }) =>
      allow
        ? { ok: true, email, tenantSlug, sessionToken: 'tok123' }
        : { ok: false, reason: 'not_available' },
    listDemoPersonasFn: async () => [{ email: 'bima@alfa.example', name: 'Bima', orgNames: [] }],
  });
  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);

  await withServer(app, async (base) => {
    const list = await fetch(`${base}/portal/nusa/auth/demo-personas`);
    assert.equal(list.status, 200);
    assert.equal((await list.json()).personas.length, 1);

    const ok = await fetch(`${base}/portal/nusa/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bima@alfa.example' }),
    });
    assert.equal(ok.status, 200);
    const cookie = ok.headers.get('set-cookie') || '';
    assert.match(cookie, /axentra_session=tok123/);
    assert.match(cookie, /HttpOnly/);

    allow = false;
    const denied = await fetch(`${base}/portal/nusa/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'real@client.com' }),
    });
    assert.equal(denied.status, 404);
    assert.equal(denied.headers.get('set-cookie'), null);
  });
});

test('VER-01: parallel questions cannot overshoot the tenant daily limit', async () => {
  const { createAiQuotaMiddleware } = await import('../src/middleware/aiQuota.js');
  const { EventEmitter } = await import('node:events');
  const queryFn = async (sql) => {
    if (sql.includes('FROM tenants')) {
      return { rows: [{ assistant_enabled: true, daily_ai_limit: 3 }] };
    }
    if (sql.includes('FROM ai_usage') && sql.includes('SUM')) {
      return { rows: [{ monthly_questions: 0 }] };
    }
    if (sql.includes('FROM ai_usage')) return { rows: [{ question_count: 0 }] };
    return { rows: [] };
  };
  const mw = createAiQuotaMiddleware({
    queryFn,
    maxPerUserPerHour: 100,
    globalBudgetConfig: { monthlyQuestionLimit: 0 },
    alertService: null,
    log: { warn() {} },
  });

  const makeRes = () => {
    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.setHeader = (k, v) => { res.headers[k] = v; };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; res.emit('finish'); return res; };
    return res;
  };

  let passed = 0;
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) => {
      const req = { tenant: { id: 1 }, session: { tenantId: 1, clientUserId: 100 + i } };
      const res = makeRes();
      return new Promise((resolve) => {
        mw(req, res, () => { passed += 1; resolve('ok'); });
        res.once('finish', () => resolve('blocked'));
      });
    })
  );
  assert.equal(passed, 3, 'exactly the limit gets through while all are in flight');
  assert.equal(results.filter((r) => r === 'blocked').length, 7);
});

test('PRT-12: request list refreshes open JSM statuses, skips closed/demo ones, and survives failures', async () => {
  const { createJsmRequestService } = await import('../src/services/jsmRequest.service.js');
  const rows = [
    { id: 1, summary: 'a', jsm_request_key: 'SD-1', status: 'Open', created_at: new Date() },
    { id: 2, summary: 'b', jsm_request_key: 'SD-2', status: 'Resolved', created_at: new Date() },
    { id: 3, summary: 'c', jsm_request_key: 'DEMO-1', status: 'Open', created_at: new Date() },
    { id: 4, summary: 'd', jsm_request_key: 'SD-4', status: 'Open', created_at: new Date() },
  ];
  const updates = [];
  const asked = [];
  let t = 1_000_000;
  const svc = createJsmRequestService({
    now: () => t,
    queryFn: async (sql, params) => {
      if (sql.startsWith('SELECT cloud_id')) return { rows: [{ cloud_id: 'c1' }] };
      if (sql.startsWith('UPDATE requests')) { updates.push(params); return { rows: [] }; }
      return { rows: rows.map((r) => ({ ...r })) };
    },
    getSystemTokenFn: async () => ({ apiBaseUrl: 'x', systemToken: 'tok' }),
    fetchRequestStatusFn: async ({ issueKey }) => {
      asked.push(issueKey);
      if (issueKey === 'SD-4') throw new Error('JSM down');
      return 'In Progress';
    },
  });

  const first = await svc.listClientRequests({ tenantId: 1, clientUserId: 5 });
  assert.deepEqual(asked.sort(), ['SD-1', 'SD-4']);
  assert.equal(first.requests.find((r) => r.id === 1).status, 'In Progress');
  assert.equal(first.requests.find((r) => r.id === 4).status, 'Open', 'failed lookup keeps stored status');
  assert.equal(first.requests.find((r) => r.id === 2).status, 'Resolved');
  assert.equal(updates.length, 1);

  await svc.listClientRequests({ tenantId: 1, clientUserId: 5 });
  assert.equal(asked.length, 2, 'throttled within a minute');
  t += 61_000;
  await svc.listClientRequests({ tenantId: 1, clientUserId: 5 });
  assert.equal(asked.length, 4, 'checked again after the interval');
});
