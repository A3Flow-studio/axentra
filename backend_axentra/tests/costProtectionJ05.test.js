import test from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import {
  checkGlobalMonthlyAiBudget,
  enforceAiQuota,
  getAiBudgetSummary,
  GLOBAL_MONTHLY_LIMIT_MESSAGE,
} from '../src/services/aiQuota.service.js';
import { createAiQuotaMiddleware } from '../src/middleware/aiQuota.js';
import { createCostAlertService, parseAlertEmails } from '../src/services/costAlert.service.js';
import { createChatService } from '../src/services/chat.service.js';
import { runTenantSync, syncConfluenceArticles } from '../src/services/sync.service.js';
import { createRequestRateLimiter } from '../src/middleware/rateLimit.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { renderCostAlertEmail, sendCostAlertEmail } from '../src/clients/email.client.js';

function createBudgetFakeDb({
  assistantEnabled = true,
  dailyLimit = 200,
  tenantUsedToday = 0,
  globalMonthlyUsed = 0,
} = {}) {
  let monthlyUsed = globalMonthlyUsed;
  let todayUsed = tenantUsedToday;

  async function queryFn(sql) {
    if (sql.includes('FROM tenants')) {
      return { rows: [{ assistant_enabled: assistantEnabled, daily_ai_limit: dailyLimit }] };
    }
    if (sql.includes('SELECT question_count FROM ai_usage')) {
      return { rows: todayUsed > 0 ? [{ question_count: todayUsed }] : [] };
    }
    if (sql.includes('COALESCE(SUM(question_count), 0) AS monthly_questions')) {
      return { rows: [{ monthly_questions: monthlyUsed }] };
    }
    if (sql.includes('INSERT INTO ai_usage')) {
      todayUsed += 1;
      monthlyUsed += 1;
      return { rows: [{ question_count: todayUsed }] };
    }
    return { rows: [] };
  }

  return {
    queryFn,
    setMonthlyUsed(n) {
      monthlyUsed = n;
    },
    setTodayUsed(n) {
      todayUsed = n;
    },
  };
}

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

async function runMiddleware(middleware, req) {
  const res = createMockRes();
  let nextCalled = false;
  let nextErr = null;
  await middleware(req, res, (err) => {
    if (err) nextErr = err;
    else nextCalled = true;
  });
  return { res, nextCalled, nextErr };
}

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('J05: global monthly LLM budget allows under limit and blocks at 100% with 429 & Retry-After', async () => {
  const fixedNow = Date.UTC(2026, 11, 15, 10, 0, 0); // Dec 15, 2026
  const db = createBudgetFakeDb({ dailyLimit: 500, tenantUsedToday: 5, globalMonthlyUsed: 99 });
  const dispatchedAlerts = [];

  const alertService = createCostAlertService({
    alertEmails: 'ops@axentra.test',
    webhookUrl: '',
    thresholdPercent: 80,
    sendEmailFn: async (payload) => {
      dispatchedAlerts.push(payload);
      return { ok: true };
    },
    log: { warn: () => {}, error: () => {} },
    now: () => fixedNow,
  });

  const guard = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour: 20,
    globalBudgetConfig: {
      monthlyBudgetUsd: 10,
      estimatedCostPerQuestionUsd: 0.1,
      monthlyQuestionLimit: 100,
      alertThresholdPercent: 80,
    },
    alertService,
    now: () => fixedNow,
    log: { warn: () => {} },
  });

  // 99/100 allowed with monthly headers
  const pass = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 10 } });
  assert.equal(pass.nextCalled, true);
  assert.equal(pass.res.headers['x-ai-monthly-budget-limit'], '100');
  assert.equal(pass.res.headers['x-ai-monthly-budget-remaining'], '1');

  // 100/100 blocked with GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED
  db.setMonthlyUsed(100);
  const blocked = await runMiddleware(guard, { session: { tenantId: 1, clientUserId: 11 } });
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.equal(blocked.res.body.code, 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED');
  assert.equal(blocked.res.body.error, GLOBAL_MONTHLY_LIMIT_MESSAGE);
  assert.ok(Number(blocked.res.headers['retry-after']) >= 1);

  // Give fire-and-forget alert promise a microtask tick
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(dispatchedAlerts.length, 1);
  assert.equal(dispatchedAlerts[0].severity, 'critical');
});

test('J05: costAlertService sends deduplicated email + webhook alerts at 80% warning and 100% critical', async () => {
  let currentTime = Date.UTC(2026, 11, 11, 12, 0, 0);
  const sentEmails = [];
  const webhookCalls = [];
  const logs = [];

  assert.deepEqual(parseAlertEmails('a@b.com; A@B.COM, c@d.com '), ['a@b.com', 'c@d.com']);

  const service = createCostAlertService({
    alertEmails: 'finops@axentra.test, founder@axentra.test',
    webhookUrl: 'https://hooks.example.test/axentra-alerts',
    thresholdPercent: 80,
    sendEmailFn: async (payload) => {
      sentEmails.push(payload);
      return { ok: true, id: 'email-1' };
    },
    fetchFn: async (url, init) => {
      webhookCalls.push({ url, body: JSON.parse(init.body) });
      return { ok: true, status: 204 };
    },
    log: {
      warn: (meta, msg) => logs.push({ level: 'warn', meta, msg }),
      error: (meta, msg) => logs.push({ level: 'error', meta, msg }),
    },
    now: () => currentTime,
    cooldownMs: 60 * 60 * 1000,
  });

  // Below threshold: no alert
  const okRes = await service.evaluateAndNotifyUsage({
    scope: 'global-monthly',
    periodKey: '2026-12',
    used: 50,
    limit: 100,
    estimatedCostUsd: 0.15,
    budgetUsd: 25,
  });
  assert.equal(okRes.triggered, false);
  assert.equal(sentEmails.length, 0);

  // Cross 80% threshold: triggers warning once
  const warn1 = await service.evaluateAndNotifyUsage({
    scope: 'global-monthly',
    periodKey: '2026-12',
    used: 80,
    limit: 100,
    estimatedCostUsd: 20,
    budgetUsd: 25,
  });
  assert.equal(warn1.triggered, true);
  assert.equal(warn1.level, 'warning');
  assert.equal(warn1.channels.email, true);
  assert.equal(warn1.channels.webhook, true);
  assert.equal(sentEmails.length, 1);
  assert.equal(webhookCalls.length, 1);

  // Repeated warning within cooldown is deduplicated
  const warn2 = await service.evaluateAndNotifyUsage({
    scope: 'global-monthly',
    periodKey: '2026-12',
    used: 85,
    limit: 100,
  });
  assert.equal(warn2.deduplicated, true);
  assert.equal(sentEmails.length, 1);

  // Reaching 100% triggers distinct critical alert
  const crit = await service.evaluateAndNotifyUsage({
    scope: 'global-monthly',
    periodKey: '2026-12',
    used: 100,
    limit: 100,
  });
  assert.equal(crit.triggered, true);
  assert.equal(crit.level, 'critical');
  assert.equal(sentEmails.length, 2);
  assert.equal(webhookCalls.length, 2);
  assert.equal(webhookCalls[1].body.severity, 'critical');
  assert.equal(logs[logs.length - 1].level, 'error');
});

test('J05: costAlertService and renderCostAlertEmail stay resilient when delivery fails', async () => {
  const rendered = renderCostAlertEmail({
    title: 'Budget <Alert> & Spike',
    severity: 'critical',
    summary: 'Usage crossed limit',
    metrics: { tenantId: 1, usage: '100/100' },
    actionNote: 'Check OpenAI limits',
  });
  assert.match(rendered.subject, /^\[Axentra CRITICAL\]/);
  assert.match(rendered.html, /&lt;Alert&gt; &amp; Spike/);
  assert.match(rendered.text, /Check OpenAI limits/);

  const consoleSend = await sendCostAlertEmail(
    { to: 'ops@example.com', title: 'Test', summary: 'Hi' },
    { provider: 'console' },
  );
  assert.equal(consoleSend.ok, true);
  assert.deepEqual(consoleSend.to, ['ops@example.com']);

  const service = createCostAlertService({
    alertEmails: 'ops@example.com',
    webhookUrl: 'https://hooks.example.test/fail',
    sendEmailFn: async () => {
      throw new Error('Resend 503');
    },
    fetchFn: async () => {
      throw new Error('Webhook network down');
    },
    log: { warn: () => {}, error: () => {} },
  });

  const out = await service.notifyCostAlert({
    alertKey: 'resilience-test',
    severity: 'warning',
    title: 'Should not throw',
    summary: 'Testing graceful degradation',
  });
  assert.equal(out.sent, true);
  assert.equal(out.channels.log, true);
  assert.equal(out.channels.email, false);
  assert.equal(out.channels.webhook, false);
});

test('J05: chatService triggers proactive 80% warning alert when recordUsage crosses threshold', async () => {
  const db = createBudgetFakeDb({ dailyLimit: 10, tenantUsedToday: 7, globalMonthlyUsed: 79 });
  const alerts = [];
  const alertService = createCostAlertService({
    alertEmails: 'ops@axentra.test',
    sendEmailFn: async (payload) => {
      alerts.push(payload);
      return { ok: true };
    },
    log: { warn: () => {}, error: () => {} },
  });

  // Add conversation & message mocks onto db.queryFn
  const baseQuery = db.queryFn;
  const wrappedQuery = async (sql, params) => {
    if (sql.includes('INSERT INTO conversations')) {
      return { rows: [{ id: 55, created_at: new Date().toISOString() }] };
    }
    if (sql.includes('INSERT INTO messages')) {
      return { rows: [{ id: 77, created_at: new Date().toISOString() }] };
    }
    if (sql.includes('SELECT code, name FROM client_orgs')) {
      return { rows: [] };
    }
    return baseQuery(sql, params);
  };

  const chatService = createChatService({
    queryFn: wrappedQuery,
    assistantService: {
      answerClientQuestion: async () => ({
        answer: 'Jawaban resmi dari artikel.',
        answered: true,
        language: 'id',
        sourceIds: [1],
        sources: [{ id: 1, title: 'Panduan VPN', audienceBadge: 'public' }],
        usedLlm: true,
      }),
    },
    alertService,
    globalBudgetConfig: {
      monthlyQuestionLimit: 100,
      alertThresholdPercent: 80,
    },
  });

  const turn = await chatService.handleChatTurn({
    tenantId: 1,
    clientUserId: 9,
    orgIds: [],
    question: 'Bagaimana konfigurasi VPN?',
  });

  assert.equal(turn.answered, true);
  // Both tenant-daily (8/10 = 80%) and global-monthly (80/100 = 80%) triggered alerts
  assert.equal(alerts.length, 2);
});

test('J05: syncConfluenceArticles enforces per-tenant article count cap, raw HTML cap, and plain text cap', async () => {
  const storedBodies = [];
  const alerts = [];

  async function mockQuery(sql, params = []) {
    if (sql.includes('SELECT id, cloud_id, kb_space_id FROM tenants')) {
      return { rows: [{ id: 7, cloud_id: 'cloud-j05', kb_space_id: 'space-j05' }] };
    }
    if (sql.includes('SELECT id, confluence_page_id, source_version FROM articles')) {
      return { rows: [] };
    }
    if (sql.includes('SELECT id, code FROM client_orgs')) {
      return { rows: [] };
    }
    if (sql.includes('INSERT INTO articles')) {
      storedBodies.push({ pageId: params[1], bodyText: params[3] });
      return { rows: [{ id: storedBodies.length }] };
    }
    if (sql.includes('SELECT a.id, aa.audience_type')) {
      return { rows: [] };
    }
    return { rows: [] };
  }

  const fakePages = [
    { id: 'p1', title: 'Huge Page', bodyStorage: `<p>${'A'.repeat(2500)}</p>`, version: 1 },
    { id: 'p2', title: 'Normal Page', bodyStorage: '<p>Short content</p>', version: 1 },
    { id: 'p3', title: 'Excess Page Beyond Cap', bodyStorage: '<p>Should be sliced out</p>', version: 1 },
  ];

  const result = await syncConfluenceArticles({
    tenantId: 7,
    apiBaseUrl: 'https://api.atlassian.com',
    systemToken: 'tok-test',
    maxPages: 2,
    maxRawHtmlChars: 1200,
    maxArticleChars: 300,
    labelDelayMs: 0,
    fetchPagesFn: async () => fakePages,
    fetchLabelsFn: async () => ['aud-all'],
    alertService: {
      notifyCostAlert: async (payload) => {
        alerts.push(payload);
        return { sent: true };
      },
    },
    queryFn: mockQuery,
    withTransactionFn: async (work) => work(mockQuery),
    log: { info: () => {}, warn: () => {}, error: () => {} },
  });

  assert.equal(result.articlesFound, 2);
  assert.equal(result.articlesCapped, true);
  assert.equal(result.articlesTruncated, 1);
  assert.equal(result.maxArticlesPerTenant, 2);
  assert.equal(result.maxArticleChars, 300);
  assert.equal(storedBodies.length, 2);
  assert.ok(storedBodies[0].bodyText.length <= 300);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].event, 'sync_article_cap_reached');

  // Verify runTenantSync forwards cap metadata
  const runSummary = await runTenantSync({
    tenantId: 7,
    syncExecutor: async () => result,
    queryFn: async (sql) => {
      if (sql.includes('UPDATE sync_runs') && sql.includes('Interrupted')) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes('INSERT INTO sync_runs')) {
        return { rows: [{ id: 91, tenant_id: 7, started_at: '2026-12-11T00:00:00Z', status: 'running' }] };
      }
      if (sql.includes('UPDATE sync_runs')) {
        return { rows: [{ id: 91, finished_at: '2026-12-11T00:00:01Z' }] };
      }
      return { rows: [] };
    },
  });
  assert.equal(runSummary.articlesCapped, true);
  assert.equal(runSummary.articlesTruncated, 1);
});

test('J05: POST /portal/:slug/requests enforces hourly rate limit per user & GET /forge/admin/budget reports status', async () => {
  const fixedNow = Date.UTC(2026, 11, 11, 14, 0, 0);
  const app = express();
  app.use(express.json());

  let activeUserId = 101;
  const portalRouter = createPortalRouter({
    requireSessionMiddleware: (req, _res, next) => {
      req.tenant = { id: 1, slug: 'nusa' };
      req.clientUser = { id: activeUserId, email: `u${activeUserId}@alfa.test`, orgIds: [10] };
      next();
    },
    requestRateLimitMiddleware: createRequestRateLimiter({
      max: 2,
      windowMs: 60 * 60 * 1000,
      now: () => fixedNow,
      log: { warn: () => {} },
    }),
    jsmRequestService: {
      createEscalationRequest: async ({ summary }) => ({ id: 1, jsmRequestKey: 'SUP-1', summary }),
      listClientRequests: async () => ({ requests: [] }),
    },
  });

  const db = createBudgetFakeDb({ assistantEnabled: true, dailyLimit: 200, tenantUsedToday: 40, globalMonthlyUsed: 400 });
  const adminRouter = createAdminRouter({
    verifyFitMiddleware: (req, _res, next) => {
      req.forgeContext = { cloudId: 'cloud-1' };
      next();
    },
    ensureTenantMiddleware: (req, _res, next) => {
      req.tenant = { id: 1, slug: 'nusa' };
      req.tenantId = 1;
      next();
    },
    getAiBudgetSummaryFn: ({ tenantId, notificationConfig }) =>
      getAiBudgetSummary({
        tenantId,
        queryFn: db.queryFn,
        now: () => fixedNow,
        globalBudgetConfig: { monthlyBudgetUsd: 25, estimatedCostPerQuestionUsd: 0.003 },
        notificationConfig,
      }),
  });

  app.use('/portal/:slug', portalRouter);
  app.use('/forge/admin', adminRouter);

  const server = await startServer(app);
  try {
    // 2 requests for user 101 pass, 3rd hits 429
    for (let i = 1; i <= 2; i += 1) {
      const r = await fetch(`${server.baseUrl}/portal/nusa/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: `Help needed #${i}` }),
      });
      assert.equal(r.status, 201);
    }

    const r3 = await fetch(`${server.baseUrl}/portal/nusa/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: 'Spam request #3' }),
    });
    assert.equal(r3.status, 429);
    assert.ok(Number(r3.headers.get('retry-after')) >= 1);

    // Another user 102 is unaffected
    activeUserId = 102;
    const rOther = await fetch(`${server.baseUrl}/portal/nusa/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: 'Legitimate request from user 102' }),
    });
    assert.equal(rOther.status, 201);

    // Admin budget endpoint returns full budget & cap summary
    const budgetRes = await fetch(`${server.baseUrl}/forge/admin/budget`);
    assert.equal(budgetRes.status, 200);
    const budget = await budgetRes.json();
    assert.equal(budget.globalMonthly.questionsUsed, 400);
    assert.equal(budget.globalMonthly.monthlyBudgetUsd, 25);
    assert.equal(budget.globalMonthly.questionLimit, 8333);
    assert.equal(budget.globalMonthly.status, 'ok');
    assert.equal(budget.tenantDaily.questionsUsed, 40);
    assert.equal(budget.tenantDaily.dailyLimit, 200);
    assert.equal(budget.limits.maxArticlesPerTenant, 200);
  } finally {
    await server.close();
  }
});

test('J05: checkGlobalMonthlyAiBudget derives question cap from USD budget automatically', async () => {
  const db = createBudgetFakeDb({ globalMonthlyUsed: 250 });
  const res = await checkGlobalMonthlyAiBudget({
    queryFn: db.queryFn,
    monthlyBudgetUsd: 5,
    estimatedCostPerQuestionUsd: 0.02, // 5 / 0.02 = 250 questions
    monthlyQuestionLimit: 0,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.limit, 250);
  assert.equal(res.estimatedCostUsd, 5);
  assert.equal(res.percentUsed, 100);

  const enforced = await enforceAiQuota({
    tenantId: 1,
    clientUserId: 5,
    queryFn: db.queryFn,
    globalBudgetConfig: { monthlyBudgetUsd: 5, estimatedCostPerQuestionUsd: 0.02, monthlyQuestionLimit: 0 },
  });
  assert.equal(enforced.allowed, false);
  assert.equal(enforced.code, 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED');
});
