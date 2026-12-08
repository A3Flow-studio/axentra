/**
 * Task A04: AI usage quota enforcement.
 * Enforces:
 * 1. Tenant assistant_enabled flag and daily_ai_limit against ai_usage (per UTC day).
 * 2. Per-user hourly question cap to prevent single-user abuse or cost spikes.
 */

export const DEFAULT_TENANT_DAILY_AI_LIMIT = 200;
export const DEFAULT_USER_HOURLY_AI_LIMIT = 20;
export const USER_HOURLY_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export const ASSISTANT_DISABLED_MESSAGE =
  'AI assistant is currently disabled by your workspace administrator.';
export const TENANT_DAILY_LIMIT_MESSAGE =
  'Daily AI assistant limit reached for this portal. Please search the knowledge base or create a support request.';
export const USER_HOURLY_LIMIT_MESSAGE =
  'Hourly AI question limit reached for your account. Please wait before asking another question, or create a support request.';

async function resolveQueryFn(queryFn) {
  if (typeof queryFn === 'function') return queryFn;
  const { query } = await import('../db/pool.js');
  return query;
}

export function formatUtcDate(timestampMs = Date.now()) {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export function secondsUntilNextUtcMidnight(timestampMs = Date.now()) {
  const d = new Date(timestampMs);
  const nextMidnightMs = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(1, Math.ceil((nextMidnightMs - timestampMs) / 1000));
}

/**
 * Reads tenants.daily_ai_limit (and assistant_enabled) and compares with ai_usage for today.
 */
export async function checkTenantDailyAiQuota({
  tenantId,
  queryFn,
  now = () => Date.now(),
}) {
  if (!tenantId) {
    return {
      allowed: false,
      status: 400,
      code: 'TENANT_REQUIRED',
      error: 'Tenant context is required for AI assistant requests.',
    };
  }

  const runQuery = await resolveQueryFn(queryFn);
  const currentTime = now();
  const usageDate = formatUtcDate(currentTime);

  const tenantRes = await runQuery(
    'SELECT assistant_enabled, daily_ai_limit FROM tenants WHERE id = $1',
    [tenantId]
  );

  const tenantRow = tenantRes?.rows?.[0];
  if (!tenantRow) {
    return {
      allowed: false,
      status: 404,
      code: 'TENANT_NOT_FOUND',
      error: 'Tenant not found.',
    };
  }

  if (tenantRow.assistant_enabled === false) {
    return {
      allowed: false,
      status: 403,
      code: 'ASSISTANT_DISABLED',
      error: ASSISTANT_DISABLED_MESSAGE,
    };
  }

  const parsedLimit = Number(tenantRow.daily_ai_limit);
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit >= 0
      ? parsedLimit
      : DEFAULT_TENANT_DAILY_AI_LIMIT;

  const usageRes = await runQuery(
    'SELECT question_count FROM ai_usage WHERE tenant_id = $1 AND usage_date = $2',
    [tenantId, usageDate]
  );

  const used = Number(usageRes?.rows?.[0]?.question_count || 0);

  if (used >= limit) {
    return {
      allowed: false,
      status: 429,
      code: 'TENANT_DAILY_AI_LIMIT_EXCEEDED',
      error: TENANT_DAILY_LIMIT_MESSAGE,
      limit,
      used,
      remaining: 0,
      usageDate,
      retryAfterSec: secondsUntilNextUtcMidnight(currentTime),
    };
  }

  return {
    allowed: true,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    usageDate,
  };
}

/**
 * Atomically increments daily ai_usage count for a tenant (call when an AI question is handled).
 */
export async function recordTenantAiUsage({
  tenantId,
  queryFn,
  now = () => Date.now(),
}) {
  const runQuery = await resolveQueryFn(queryFn);
  const usageDate = formatUtcDate(now());

  const res = await runQuery(
    `INSERT INTO ai_usage (tenant_id, usage_date, question_count)
     VALUES ($1, $2, 1)
     ON CONFLICT (tenant_id, usage_date)
     DO UPDATE SET question_count = ai_usage.question_count + 1
     RETURNING question_count`,
    [tenantId, usageDate]
  );

  return {
    usageDate,
    questionCount: Number(res?.rows?.[0]?.question_count || 1),
  };
}

function pruneExpired(store, currentTime) {
  if (store.size < 1000) return;
  for (const [key, entry] of store.entries()) {
    if (currentTime >= entry.resetAt) {
      store.delete(key);
    }
  }
}

/**
 * In-memory per-user hourly AI question limiter scoped by (tenantId, clientUserId).
 */
export function createUserHourlyAiLimiter({
  maxPerHour = DEFAULT_USER_HOURLY_AI_LIMIT,
  windowMs = USER_HOURLY_WINDOW_MS,
  now = () => Date.now(),
} = {}) {
  const buckets = new Map();

  function getKey(tenantId, clientUserId) {
    return `${tenantId}:${clientUserId}`;
  }

  function peek({ tenantId, clientUserId }) {
    const currentTime = now();
    const key = getKey(tenantId, clientUserId);
    const entry = buckets.get(key);
    if (!entry || currentTime >= entry.resetAt) {
      return {
        allowed: maxPerHour > 0,
        limit: maxPerHour,
        used: 0,
        remaining: Math.max(0, maxPerHour),
        retryAfterSec: 0,
      };
    }
    const remaining = Math.max(0, maxPerHour - entry.count);
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));
    return {
      allowed: entry.count < maxPerHour,
      limit: maxPerHour,
      used: entry.count,
      remaining,
      retryAfterSec,
    };
  }

  function checkAndConsume({ tenantId, clientUserId }) {
    const currentTime = now();
    pruneExpired(buckets, currentTime);
    const key = getKey(tenantId, clientUserId);
    let entry = buckets.get(key);

    if (!entry || currentTime >= entry.resetAt) {
      entry = { count: 0, resetAt: currentTime + windowMs };
    }

    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));

    if (entry.count >= maxPerHour) {
      buckets.set(key, entry);
      return {
        allowed: false,
        status: 429,
        code: 'USER_HOURLY_AI_LIMIT_EXCEEDED',
        error: USER_HOURLY_LIMIT_MESSAGE,
        limit: maxPerHour,
        used: entry.count,
        remaining: 0,
        retryAfterSec,
      };
    }

    entry.count += 1;
    buckets.set(key, entry);

    return {
      allowed: true,
      limit: maxPerHour,
      used: entry.count,
      remaining: Math.max(0, maxPerHour - entry.count),
      retryAfterSec,
    };
  }

  return { peek, checkAndConsume };
}

/**
 * Combined quota check: verifies tenant daily limit first, then consumes a per-user hourly slot.
 */
export async function enforceAiQuota({
  tenantId,
  clientUserId,
  queryFn,
  userLimiter,
  now = () => Date.now(),
}) {
  const tenantQuota = await checkTenantDailyAiQuota({ tenantId, queryFn, now });
  if (!tenantQuota.allowed) {
    return {
      ...tenantQuota,
      tenantQuota,
      userQuota: null,
    };
  }

  const limiter = userLimiter || createUserHourlyAiLimiter({ now });
  const userQuota = limiter.checkAndConsume({
    tenantId,
    clientUserId: clientUserId ?? 'anonymous',
  });

  if (!userQuota.allowed) {
    return {
      ...userQuota,
      tenantQuota,
      userQuota,
    };
  }

  return {
    allowed: true,
    tenantQuota,
    userQuota,
  };
}
