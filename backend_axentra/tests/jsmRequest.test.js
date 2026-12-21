import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createJsmRequest, AtlassianApiError } from '../src/clients/atlassian.client.js';
import { createJsmRequestService, JsmRequestError } from '../src/services/jsmRequest.service.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryRequestDb() {
  let reqSeq = 0;
  let logSeq = 0;

  const state = {
    tenants: [
      {
        id: 1,
        cloud_id: 'cloud-nusa-1',
        jsm_service_desk_id: '10',
        jsm_request_type_id: '100',
        demo_mode: false,
      },
      {
        id: 2,
        cloud_id: 'cloud-unconfigured',
        jsm_service_desk_id: null,
        jsm_request_type_id: null,
        demo_mode: false,
      },
      {
        id: 3,
        cloud_id: 'cloud-demo-backup',
        jsm_service_desk_id: null,
        jsm_request_type_id: null,
        demo_mode: true,
      },
    ],
    users: [
      {
        id: 101,
        tenant_id: 1,
        email: 'bima@alfa.example',
        name: 'Bima Pratama',
        jsm_account_id: 'acc-bima-101',
      },
      {
        id: 102,
        tenant_id: 1,
        email: 'cici@beta.example',
        name: 'Cici Wulandari',
        jsm_account_id: 'acc-portal-only-102',
      },
    ],
    conversations: [
      { id: 11, tenant_id: 1, client_user_id: 101 },
      { id: 12, tenant_id: 1, client_user_id: 102 },
    ],
    messages: [
      { id: 1, conversation_id: 11, role: 'user', content: 'Cara setup SSO kantor Alfa?' },
      { id: 2, conversation_id: 11, role: 'assistant', content: 'Maaf, informasi tidak ditemukan.' },
    ],
    requests: [],
    accessLogs: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('FROM conversations') && sql.includes('WHERE id = $1')) {
      const [convId, tenantId, clientUserId] = params;
      const conv = state.conversations.find(
        (c) => c.id === convId && c.tenant_id === tenantId && c.client_user_id === clientUserId
      );
      return { rows: conv ? [conv] : [] };
    }

    if (sql.includes('FROM messages') && sql.includes('conversation_id = $1')) {
      const [convId] = params;
      return {
        rows: state.messages.filter((m) => m.conversation_id === convId).sort((a, b) => a.id - b.id),
      };
    }

    if (sql.includes('FROM tenants') && sql.includes('jsm_service_desk_id')) {
      const [tenantId] = params;
      const t = state.tenants.find((x) => x.id === tenantId);
      return { rows: t ? [t] : [] };
    }

    if (sql.includes('FROM client_users') && sql.includes('jsm_account_id')) {
      const [userId, tenantId] = params;
      const u = state.users.find((x) => x.id === userId && x.tenant_id === tenantId);
      return { rows: u ? [u] : [] };
    }

    if (sql.includes('INSERT INTO requests')) {
      const [tenantId, clientUserId, conversationId, summary, details, jsmKey, status, orgName, priority] =
        params;
      const row = {
        id: ++reqSeq,
        tenant_id: tenantId,
        client_user_id: clientUserId,
        conversation_id: conversationId,
        summary,
        details,
        jsm_request_key: jsmKey,
        status,
        org_name: orgName ?? null,
        priority: priority ?? null,
        created_at: new Date(Date.now() + reqSeq * 1000).toISOString(),
      };
      state.requests.push(row);
      return { rows: [row] };
    }

    if (sql.includes('INSERT INTO access_log')) {
      const [tenantId, clientUserId] = params;
      state.accessLogs.push({ id: ++logSeq, tenant_id: tenantId, client_user_id: clientUserId, action: 'create_request' });
      return { rows: [] };
    }

    if (sql.includes('COUNT(*)::int AS cnt FROM requests')) {
      const [tenantId] = params;
      const cnt = state.requests.filter(
        (r) => r.tenant_id === tenantId && String(r.jsm_request_key || '').startsWith('DEMO-')
      ).length;
      return { rows: [{ cnt }] };
    }

    if (sql.includes('FROM requests') && sql.includes('ORDER BY created_at DESC')) {
      const [tenantId, clientUserId, limit] = params;
      return {
        rows: state.requests
          .filter((r) => r.tenant_id === tenantId && r.client_user_id === clientUserId)
          .sort((a, b) => b.id - a.id)
          .slice(0, limit),
      };
    }

    throw new Error(`Unexpected SQL in jsmRequest test DB: ${sql}`);
  }

  return { state, queryFn };
}

async function requestJson(baseUrl, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

test('A05: POST & GET /portal/:slug/requests validates inputs, escalates to JSM with fallback, isolates ownership, and logs access', async () => {
  const db = createInMemoryRequestDb();
  const capturedJsmCalls = [];

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://api.atlassian.com/')) {
      const payload = JSON.parse(init.body);
      capturedJsmCalls.push(payload);
      // Simulate portal-only rejection when raiseOnBehalfOf === 'acc-portal-only-102'
      if (payload.raiseOnBehalfOf === 'acc-portal-only-102') {
        return new Response(
          JSON.stringify({ errorMessage: 'User does not have permission to act on behalf' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          issueId: String(900 + capturedJsmCalls.length),
          issueKey: `SUP-${10 + capturedJsmCalls.length}`,
          serviceDeskId: payload.serviceDeskId,
          requestTypeId: payload.requestTypeId,
          currentStatus: { status: 'Waiting for support' },
          reporter: { accountId: payload.raiseOnBehalfOf || 'app-account' },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(url, init);
  };

  const activeUserRef = {
    tenant: { id: 1, slug: 'nusa' },
    clientUser: { id: 101, email: 'bima@alfa.example', name: 'Bima Pratama', orgIds: [10] },
  };

  const jsmRequestService = createJsmRequestService({
    queryFn: db.queryFn,
    getSystemTokenFn: async (tenantId) => {
      if (tenantId === 999) {
        throw new JsmRequestError('System token missing', 409, 'SYSTEM_TOKEN_MISSING');
      }
      return {
        tenantId,
        apiBaseUrl: `https://api.atlassian.com/ex/jira/cloud-nusa-${tenantId}`,
        systemToken: 'mock-sys-token',
      };
    },
    createJsmRequestFn: createJsmRequest,
  });

  const router = createPortalRouter({
    requireSessionMiddleware: (req, _res, next) => {
      req.tenant = activeUserRef.tenant;
      req.clientUser = activeUserRef.clientUser;
      next();
    },
    jsmRequestService,
  });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Zod validation rejects short summary
    const badRes = await requestJson(baseUrl, '/portal/nusa/requests', {
      method: 'POST',
      body: { summary: 'ab' },
    });
    assert.equal(badRes.status, 400);

    // 2. Bima escalates conversation #11 with no manual details -> auto-populates transcript & uses raiseOnBehalfOf
    const bimaEsc = await requestJson(baseUrl, '/portal/nusa/requests', {
      method: 'POST',
      body: {
        summary: 'Cara setup SSO kantor Alfa?',
        conversationId: 11,
      },
    });
    assert.equal(bimaEsc.status, 201);
    assert.equal(bimaEsc.body.jsmRequestKey, 'SUP-11');
    assert.equal(bimaEsc.body.conversationId, 11);
    assert.equal(bimaEsc.body.usedFallback, false);
    assert.match(bimaEsc.body.description, /Cara setup SSO kantor Alfa\?/);
    assert.equal(capturedJsmCalls[0].raiseOnBehalfOf, 'acc-bima-101');

    // 3. Anti-IDOR: Cici cannot escalate Bima's conversation #11 -> 404
    activeUserRef.clientUser = { id: 102, email: 'cici@beta.example', name: 'Cici Wulandari', orgIds: [20] };
    const idorRes = await requestJson(baseUrl, '/portal/nusa/requests', {
      method: 'POST',
      body: { summary: 'Steal context', conversationId: 11 },
    });
    assert.equal(idorRes.status, 404);
    assert.equal(idorRes.body.error, 'Conversation not found');

    // 4. Cici submits frontend payload ({ summary, description, orgName, priority }) -> 403 triggers S5 fallback cleanly
    const ciciReq = await requestJson(baseUrl, '/portal/nusa/requests', {
      method: 'POST',
      body: {
        summary: 'Sync ERP Beta lambat',
        description: 'Terjadi timeout setiap pagi pukul 08.00 WIB.',
        orgName: 'PT Beta',
        priority: 'High',
      },
    });
    assert.equal(ciciReq.status, 201);
    assert.equal(ciciReq.body.usedFallback, true);
    assert.equal(ciciReq.body.orgName, 'PT Beta');
    assert.equal(ciciReq.body.priority, 'High');
    assert.equal(ciciReq.body.jsmRequestKey, 'SUP-13');
    // Fallback call omitted raiseOnBehalfOf and prefixed reporter identity
    const lastCall = capturedJsmCalls[capturedJsmCalls.length - 1];
    assert.equal(lastCall.raiseOnBehalfOf, undefined);
    assert.match(lastCall.requestFieldValues.description, /Reported on behalf of: Cici Wulandari \(cici@beta\.example\)/);
    assert.match(lastCall.requestFieldValues.description, /Organization: PT Beta \| Priority: High/);

    // 5. GET /requests is strictly scoped per client user
    const ciciList = await requestJson(baseUrl, '/portal/nusa/requests');
    assert.equal(ciciList.status, 200);
    assert.equal(ciciList.body.requests.length, 1);
    assert.equal(ciciList.body.requests[0].jsmRequestKey, 'SUP-13');
    assert.equal(ciciList.body.requests[0].orgName, 'PT Beta');
    assert.equal(ciciList.body.requests[0].priority, 'High');

    activeUserRef.clientUser = { id: 101, email: 'bima@alfa.example', name: 'Bima Pratama', orgIds: [10] };
    const bimaList = await requestJson(baseUrl, '/portal/nusa/requests');
    assert.equal(bimaList.status, 200);
    assert.equal(bimaList.body.requests.length, 1);
    assert.equal(bimaList.body.requests[0].jsmRequestKey, 'SUP-11');

    // 6. Audit logs recorded for both created requests
    assert.equal(db.state.accessLogs.length, 2);

    // 7. Tenant without JSM config returns 409
    activeUserRef.tenant = { id: 2, slug: 'unconfigured' };
    const unconfiguredRes = await requestJson(baseUrl, '/portal/unconfigured/requests', {
      method: 'POST',
      body: { summary: 'Need support please' },
    });
    assert.equal(unconfiguredRes.status, 409);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('A05: propagates upstream JSM error when both primary and fallback fail', async () => {
  const db = createInMemoryRequestDb();
  const svc = createJsmRequestService({
    queryFn: db.queryFn,
    getSystemTokenFn: async () => ({ apiBaseUrl: 'https://api.atlassian.com/ex/jira/x', systemToken: 'tok' }),
    createJsmRequestFn: async () => {
      throw new AtlassianApiError('JSM downstream outage', { status: 502 });
    },
  });

  await assert.rejects(
    () =>
      svc.createEscalationRequest({
        tenantId: 1,
        clientUserId: 101,
        summary: 'Cannot login to VPN',
      }),
    (err) => err instanceof AtlassianApiError && err.status === 502
  );
  assert.equal(db.state.requests.length, 0);
});

test('J02/A05: demo_mode simulates DEMO tickets when JSM is unconfigured or system token is missing', async () => {
  const db = createInMemoryRequestDb();
  const svc = createJsmRequestService({
    queryFn: db.queryFn,
    getSystemTokenFn: async () => {
      throw new JsmRequestError('System token missing', 409, 'SYSTEM_TOKEN_MISSING');
    },
    createJsmRequestFn: async () => {
      throw new Error('Should not call external JSM in demo simulation fallback');
    },
  });

  // Tenant 3 has demo_mode=true & no JSM config -> simulates DEMO-101
  const demo1 = await svc.createEscalationRequest({
    tenantId: 3,
    clientUserId: 101,
    summary: 'Demo backup escalation #1',
    orgName: 'PT Alfa',
  });
  assert.equal(demo1.jsmRequestKey, 'DEMO-101');
  assert.equal(demo1.demoSimulated, true);

  // Even if tenant 1 sets demo_mode=true with JSM IDs set, missing system token still falls back to DEMO ticket
  db.state.tenants[0].demo_mode = true;
  const demo2 = await svc.createEscalationRequest({
    tenantId: 1,
    clientUserId: 101,
    summary: 'Demo backup escalation #2',
  });
  assert.equal(demo2.jsmRequestKey, 'DEMO-101');
  assert.equal(demo2.demoSimulated, true);
});

test('CodeRabbit: rotates forced status refresh candidates across >10 open requests', async () => {
  let currentNow = 100_000;
  const fetchedKeys = [];
  const rows = Array.from({ length: 11 }, (_, idx) => ({
    id: idx + 1,
    conversation_id: null,
    summary: `Open issue #${idx + 1}`,
    details: '',
    jsm_request_key: `SUP-${100 + idx}`,
    status: 'Open',
    org_name: 'PT Alfa',
    priority: 'Normal',
    created_at: new Date(currentNow - idx * 1000).toISOString(),
  }));

  const svc = createJsmRequestService({
    now: () => currentNow,
    getSystemTokenFn: async () => ({
      apiBaseUrl: 'https://api.atlassian.com/ex/jira/x',
      systemToken: 'tok',
    }),
    fetchRequestStatusFn: async ({ issueKey }) => {
      fetchedKeys.push(issueKey);
      return 'In Progress';
    },
    queryFn: async (sql, params = []) => {
      if (sql.includes('FROM requests') && sql.includes('ORDER BY created_at DESC')) {
        return { rows };
      }
      if (sql.includes('SELECT cloud_id FROM tenants')) {
        return { rows: [{ cloud_id: 'cloud-1' }] };
      }
      if (sql.startsWith('UPDATE requests SET status =')) {
        const target = rows.find((r) => r.id === params[0]);
        if (target) target.status = params[1];
        return { rows: [] };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  });

  await svc.listClientRequests({ tenantId: 1, clientUserId: 101, forceRefresh: true });
  assert.equal(fetchedKeys.length, 10);
  assert.equal(fetchedKeys.includes('SUP-110'), false);

  // Advance 6s (> 5s forced cooldown) with row 11 still 'Open' and older ones already 'In Progress',
  // or keep all 'Open' so rotation relies strictly on least-recently-checked sorting:
  for (const r of rows) r.status = 'Open';
  currentNow += 6_000;
  await svc.listClientRequests({ tenantId: 1, clientUserId: 101, forceRefresh: true });
  assert.equal(fetchedKeys.includes('SUP-110'), true);
});

test('A05: self-heals missing jsm_request_type_id when jsm_service_desk_id is set', async () => {
  const db = createInMemoryRequestDb();
  db.state.tenants[0].jsm_request_type_id = null;

  let ensureCalled = false;
  let capturedRequestTypeId = null;

  const svc = createJsmRequestService({
    queryFn: db.queryFn,
    getSystemTokenFn: async () => ({
      apiBaseUrl: 'https://api.atlassian.com/ex/jira/cloud-nusa-1',
      systemToken: 'mock-sys-token',
    }),
    ensureJsmRequestTypeFn: async ({ tenantId, apiBaseUrl, systemToken }) => {
      ensureCalled = true;
      assert.equal(tenantId, 1);
      assert.equal(apiBaseUrl, 'https://api.atlassian.com/ex/jira/cloud-nusa-1');
      assert.equal(systemToken, 'mock-sys-token');
      db.state.tenants[0].jsm_request_type_id = '105';
      return { changed: true, requestTypeId: '105', name: 'Get IT help' };
    },
    createJsmRequestFn: async (args) => {
      capturedRequestTypeId = args.requestTypeId;
      return {
        issueId: '999',
        issueKey: 'SUP-99',
        status: 'Waiting for support',
        usedFallback: false,
      };
    },
  });

  const created = await svc.createEscalationRequest({
    tenantId: 1,
    clientUserId: 101,
    summary: 'Need help with SSO login',
  });

  assert.equal(ensureCalled, true);
  assert.equal(capturedRequestTypeId, '105');
  assert.equal(created.jsmRequestKey, 'SUP-99');
});

test('A05: self-heals when jsm_project_key is set and both desk ID and request type ID are null', async () => {
  const db = createInMemoryRequestDb();
  db.state.tenants[0].jsm_project_key = 'SUP';
  db.state.tenants[0].jsm_service_desk_id = null;
  db.state.tenants[0].jsm_request_type_id = null;

  let captured = null;
  const svc = createJsmRequestService({
    queryFn: db.queryFn,
    getSystemTokenFn: async () => ({
      apiBaseUrl: 'https://api.atlassian.com/ex/jira/cloud-nusa-1',
      systemToken: 'mock-sys-token',
    }),
    ensureJsmRequestTypeFn: async () => ({
      changed: true,
      serviceDeskId: '42',
      requestTypeId: '108',
      name: 'General support',
    }),
    createJsmRequestFn: async (args) => {
      captured = args;
      return {
        issueId: '1001',
        issueKey: 'SUP-101',
        status: 'Waiting for support',
        usedFallback: false,
      };
    },
  });

  const created = await svc.createEscalationRequest({
    tenantId: 1,
    clientUserId: 101,
    summary: 'Cannot reach portal SSO',
  });

  assert.equal(captured.serviceDeskId, '42');
  assert.equal(captured.requestTypeId, '108');
  assert.equal(created.jsmRequestKey, 'SUP-101');
});
