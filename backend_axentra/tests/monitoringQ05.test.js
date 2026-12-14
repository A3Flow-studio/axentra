import test from 'node:test';
import assert from 'node:assert/strict';
import { checkServerHealth, probeEndpoint } from '../scripts/checkServerHealth.js';
import { formatCostReport } from '../scripts/checkLlmCost.js';
import { createCostAlertService } from '../src/services/costAlert.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

test('Q05: probeEndpoint succeeds on 200 ok and recovers from transient cold-start failure on retry', async () => {
  let attempt = 0;
  const result = await probeEndpoint({
    url: 'https://axentra-backend.test/health',
    retries: 1,
    retryDelayMs: 0,
    fetchFn: async () => {
      attempt += 1;
      if (attempt === 1) {
        return { ok: false, status: 503, json: async () => ({ status: 'starting' }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: 'ok', service: 'axentra-backend' }) };
    },
    sleepFn: async () => {},
  });

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.attempts, 2);
});

test('Q05: checkServerHealth returns ok when /health and /health/db are both 200 without sending alerts', async () => {
  const alerts = [];
  const alertService = createCostAlertService({
    alertEmails: 'ops@axentra.test',
    sendEmailFn: async (payload) => {
      alerts.push(payload);
      return { ok: true };
    },
    log: { warn: () => {}, error: () => {} },
  });

  const out = await checkServerHealth({
    baseUrl: 'https://axentra-backend.test/',
    retries: 0,
    retryDelayMs: 0,
    fetchFn: async (url) => {
      if (url.endsWith('/health')) {
        return { ok: true, status: 200, json: async () => ({ status: 'ok', service: 'axentra-backend' }) };
      }
      return { ok: true, status: 200, json: async () => ({ status: 'ok', service: 'axentra-backend', db: 'ok' }) };
    },
    alertService,
  });

  assert.equal(out.ok, true);
  assert.equal(out.health.ok, true);
  assert.equal(out.db.ok, true);
  assert.equal(out.alertResult, null);
  assert.equal(alerts.length, 0);
});

test('Q05: checkServerHealth sends critical email + webhook alert when /health/db fails', async () => {
  const sentEmails = [];
  const webhookBodies = [];

  const alertService = createCostAlertService({
    alertEmails: 'ops@axentra.test',
    webhookUrl: 'https://hooks.example.test/uptime',
    sendEmailFn: async (payload) => {
      sentEmails.push(payload);
      return { ok: true };
    },
    fetchFn: async (_url, init) => {
      webhookBodies.push(JSON.parse(init.body));
      return { ok: true, status: 204 };
    },
    log: { warn: () => {}, error: () => {} },
  });

  const out = await checkServerHealth({
    baseUrl: 'https://axentra-backend.test',
    retries: 1,
    retryDelayMs: 0,
    sleepFn: async () => {},
    fetchFn: async (url) => {
      if (url.endsWith('/health')) {
        return { ok: true, status: 200, json: async () => ({ status: 'ok' }) };
      }
      return { ok: false, status: 503, json: async () => ({ status: 'error', db: 'unavailable' }) };
    },
    alertService,
  });

  assert.equal(out.ok, false);
  assert.equal(out.health.ok, true);
  assert.equal(out.db.ok, false);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].severity, 'critical');
  assert.equal(webhookBodies.length, 1);
  assert.equal(webhookBodies[0].event, 'server_health_failed');
});

test('Q05: formatCostReport renders concise LLM spend & cap summary and errorHandler masks 500 safely', () => {
  const report = formatCostReport({
    globalMonthly: {
      month: '2026-12',
      status: 'warning',
      questionsUsed: 6800,
      questionLimit: 8333,
      percentUsed: 82,
      estimatedCostUsd: 20.4,
      monthlyBudgetUsd: 25,
      alertThresholdPercent: 80,
    },
    limits: {
      defaultTenantDailyAiLimit: 200,
      userHourlyAiLimit: 20,
      maxArticlesPerTenant: 200,
    },
    notifications: {
      emailConfigured: true,
      webhookConfigured: false,
    },
  });

  assert.match(report, /2026-12 UTC/);
  assert.match(report, /WARNING/);
  assert.match(report, /\$20\.4 \/ \$25 USD/);
  assert.match(report, /email=configured/);

  let statusCode = 200;
  let body = null;
  const res = {
    status(c) {
      statusCode = c;
      return this;
    },
    json(b) {
      body = b;
      return this;
    },
  };
  errorHandler(new Error('sensitive db password leak'), { method: 'GET', originalUrl: '/portal/nusa/home' }, res, () => {});
  assert.equal(statusCode, 500);
  assert.deepEqual(body, { error: 'Internal server error' });
});
