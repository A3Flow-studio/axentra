import { pathToFileURL } from 'node:url';
import { createCostAlertService } from '../src/services/costAlert.service.js';
import { stripTrailingChar } from '../src/utils/stringSafety.js';

export const DEFAULT_HEALTH_BASE_URL = 'https://axentra-backend-0kv9.onrender.com';
export const DEFAULT_PROBE_TIMEOUT_MS = 15_000;
export const DEFAULT_PROBE_RETRIES = 1;
export const DEFAULT_RETRY_DELAY_MS = 3_000;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Probes a single HTTP health endpoint with timeout and retry support (Task Q05).
 */
export async function probeEndpoint({
  url,
  timeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
  retries = DEFAULT_PROBE_RETRIES,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  fetchFn = globalThis.fetch,
  sleepFn = defaultSleep,
}) {
  let lastError = null;
  let lastStatus = null;
  let attempts = 0;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    attempts = attempt + 1;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      const latencyMs = Date.now() - startedAt;
      lastStatus = response.status;

      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }

      if (response.ok && body?.status === 'ok') {
        return {
          ok: true,
          url,
          status: response.status,
          latencyMs,
          attempts,
          body,
        };
      }

      lastError = `HTTP ${response.status}${body?.db ? ` (db=${body.db})` : ''}`;
    } catch (err) {
      lastError =
        err?.name === 'AbortError'
          ? `Timeout after ${timeoutMs}ms`
          : err?.message || 'Network error';
    } finally {
      clearTimeout(timer);
    }

    if (attempt < retries && retryDelayMs > 0) {
      await sleepFn(retryDelayMs);
    }
  }

  return {
    ok: false,
    url,
    status: lastStatus,
    latencyMs: null,
    attempts,
    error: lastError || 'Unknown health check failure',
  };
}

/**
 * Checks `/health` and `/health/db` and dispatches downtime alerts via email + webhook on failure (Task Q05).
 */
export async function checkServerHealth({
  baseUrl = process.env.BACKEND_HEALTH_URL || DEFAULT_HEALTH_BASE_URL,
  checkDb = true,
  timeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
  retries = DEFAULT_PROBE_RETRIES,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  fetchFn = globalThis.fetch,
  sleepFn = defaultSleep,
  alertService = createCostAlertService({
    alertEmails: process.env.COST_ALERT_EMAIL || '',
    webhookUrl: process.env.COST_ALERT_WEBHOOK_URL || '',
    fetchFn,
  }),
  now = () => Date.now(),
} = {}) {
  const cleanBase = stripTrailingChar(
    String(baseUrl || DEFAULT_HEALTH_BASE_URL).trim(),
    '/'
  );
  const checkedAt = new Date(now()).toISOString();

  const health = await probeEndpoint({
    url: `${cleanBase}/health`,
    timeoutMs,
    retries,
    retryDelayMs,
    fetchFn,
    sleepFn,
  });

  const db = checkDb
    ? await probeEndpoint({
        url: `${cleanBase}/health/db`,
        timeoutMs,
        retries,
        retryDelayMs,
        fetchFn,
        sleepFn,
      })
    : { ok: true, skipped: true };

  const ok = Boolean(health.ok && db.ok);
  let alertResult = null;

  if (!ok) {
    const failedParts = [];
    if (!health.ok) failedParts.push(`/health (${health.error})`);
    if (!db.ok) failedParts.push(`/health/db (${db.error})`);

    alertResult = await alertService.notifyCostAlert({
      alertKey: `server-down:${cleanBase}:${checkedAt.slice(0, 15)}`,
      severity: 'critical',
      event: 'server_health_failed',
      title: `Axentra backend health check FAILED`,
      summary: `Monitor detected downtime or unhealthy response on ${cleanBase}: ${failedParts.join('; ')}.`,
      metrics: {
        baseUrl: cleanBase,
        healthStatus: health.ok ? `200 (${health.latencyMs}ms)` : `FAIL (${health.error})`,
        dbStatus: db.skipped
          ? 'skipped'
          : db.ok
          ? `200 (${db.latencyMs}ms)`
          : `FAIL (${db.error})`,
        checkedAt,
      },
      actionNote: 'Check Render service logs and PostgreSQL status immediately.',
    });
  }

  return {
    ok,
    baseUrl: cleanBase,
    checkedAt,
    health,
    db,
    alertResult,
  };
}

function parseCliArgs(argv) {
  let baseUrl = process.env.BACKEND_HEALTH_URL || DEFAULT_HEALTH_BASE_URL;
  let json = false;
  let checkDb = true;

  for (const arg of argv) {
    if (arg.startsWith('--url=')) {
      baseUrl = arg.slice('--url='.length);
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--skip-db') {
      checkDb = false;
    }
  }

  return { baseUrl, json, checkDb };
}

async function runCli() {
  const { baseUrl, json, checkDb } = parseCliArgs(process.argv.slice(2));
  const result = await checkServerHealth({ baseUrl, checkDb });

  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const statusLabel = result.ok ? 'HEALTHY' : 'UNHEALTHY';
    console.log(`[Axentra Monitor] ${statusLabel} (${result.baseUrl}) @ ${result.checkedAt}`);
    console.log(
      `  /health    : ${result.health.ok ? `OK ${result.health.status} (${result.health.latencyMs}ms)` : `FAIL (${result.health.error})`}`
    );
    if (!result.db.skipped) {
      console.log(
        `  /health/db : ${result.db.ok ? `OK ${result.db.status} (${result.db.latencyMs}ms)` : `FAIL (${result.db.error})`}`
      );
    }
  }

  if (!result.ok) {
    process.exitCode = 1;
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runCli().catch((err) => {
    console.error('[Axentra Monitor] Fatal error:', err?.message || err);
    process.exitCode = 1;
  });
}
