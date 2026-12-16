import { env } from '../config/env.js';
import { pruneExpiredMap, startMapPruner } from '../utils/expiringMap.js';

/**
 * Task A04 & J05: AI usage quota & global LLM monthly budget enforcement.
 * Enforces:
 * 1. Tenant assistant_enabled flag and daily_ai_limit against ai_usage (per UTC day).
 * 2. Global monthly LLM budget / question cap across all tenants (per UTC month).
 * 3. Per-user hourly question cap to prevent single-user abuse or cost spikes.
 */

export const DEFAULT_TENANT_DAILY_AI_LIMIT = env.AI_TENANT_DAILY_DEFAULT_LIMIT;
export const DEFAULT_USER_HOURLY_AI_LIMIT = env.AI_USER_HOURLY_LIMIT;
export const USER_HOURLY_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export const ASSISTANT_DISABLED_MESSAGE =
  'AI assistant is currently disabled by your workspace administrator.';
export const TENANT_DAILY_LIMIT_MESSAGE =
  'Daily AI assistant limit reached for this portal. Please search the knowledge base or create a support request.';
export const GLOBAL_MONTHLY_LIMIT_MESSAGE =
  'Monthly AI assistant budget limit reached across the service. Please search the knowledge base or create a support request.';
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

export function formatUtcMonth(timestampMs = Date.now()) {
  return new Date(timestampMs).toISOString().slice(0, 7);
}

export function getUtcMonthBounds(timestampMs = Date.now()) {
  const d = new Date(timestampMs);
  const year = d.getUTCFullYear();
  const monthIdx = d.getUTCMonth();
  const startDate = new Date(Date.UTC(year, monthIdx, 1)).toISOString().slice(0, 10);
  const nextMonthStartDate = new Date(Date.UTC(year, monthIdx + 1, 1)).toISOString().slice(0, 10);
  return {
    month: startDate.slice(0, 7),
    startDate,
    nextMonthStartDate,
  };
}

export function secondsUntilNextUtcMonth(timestampMs = Date.now()) {
  const d = new Date(timestampMs);
  const nextMonthMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0, 0);
  return Math.max(1, Math.ceil((nextMonthMs - timestampMs) / 1000));
}

/**
 * Computes global monthly LLM question & USD budget limits from overrides or environment config (Task J05).
 */
export function resolveGlobalMonthlyBudgetConfig(overrides = {}) {
  const rawBudgetUsd = Number(overrides.monthlyBudgetUsd ?? env.LLM_MONTHLY_BUDGET_USD);
  const monthlyBudgetUsd = Number.isFinite(rawBudgetUsd) && rawBudgetUsd >= 0 ? rawBudgetUsd : 25;

  const rawCostPerQ = Number(
    overrides.estimatedCostPerQuestionUsd ?? env.LLM_ESTIMATED_COST_PER_QUESTION_USD
  );
  const estimatedCostPerQuestionUsd =
    Number.isFinite(rawCostPerQ) && rawCostPerQ > 0 ? rawCostPerQ : 0.003;

  const rawQuestionLimit = Number(
    overrides.monthlyQuestionLimit ?? env.LLM_GLOBAL_MONTHLY_QUESTION_LIMIT
  );
  const monthlyQuestionLimit =
    Number.isInteger(rawQuestionLimit) && rawQuestionLimit >= 0 ? rawQuestionLimit : 0;

  const rawThreshold = Number(overrides.alertThresholdPercent ?? env.LLM_ALERT_THRESHOLD_PERCENT);
  const alertThresholdPercent =
    Number.isFinite(rawThreshold) && rawThreshold >= 1 && rawThreshold <= 100 ? rawThreshold : 80;

  const effectiveQuestionLimit =
    monthlyQuestionLimit > 0
      ? monthlyQuestionLimit
      : monthlyBudgetUsd > 0
      ? Math.max(1, Math.floor(monthlyBudgetUsd / estimatedCostPerQuestionUsd))
      : 0;

  return {
    monthlyBudgetUsd,
    estimatedCostPerQuestionUsd,
    monthlyQuestionLimit,
    effectiveQuestionLimit,
    alertThresholdPercent,
  };
}

/**
 * Checks aggregate global monthly AI usage against configured USD/question budget (Task J05).
 */
export async function checkGlobalMonthlyAiBudget({
  queryFn,
  now = () => Date.now(),
  ...budgetOverrides
} = {}) {
  const runQuery = await resolveQueryFn(queryFn);
  const currentTime = now();
  const { month, startDate, nextMonthStartDate } = getUtcMonthBounds(currentTime);
  const config = resolveGlobalMonthlyBudgetConfig(budgetOverrides);

  const usageRes = await runQuery(
    `SELECT COALESCE(SUM(question_count), 0) AS monthly_questions
     FROM ai_usage
     WHERE usage_date >= $1 AND usage_date < $2`,
    [startDate, nextMonthStartDate]
  );

  const used = Math.max(0, Number(usageRes?.rows?.[0]?.monthly_questions || 0));
  const limit = config.effectiveQuestionLimit;
  const estimatedCostUsd = Number((used * config.estimatedCostPerQuestionUsd).toFixed(4));
  const percentUsed = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const remaining = limit > 0 ? Math.max(0, limit - used) : null;

  if (limit > 0 && used >= limit) {
    return {
      allowed: false,
      status: 429,
      code: 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED',
      error: GLOBAL_MONTHLY_LIMIT_MESSAGE,
      limit,
      used,
      remaining: 0,
      month,
      estimatedCostUsd,
      monthlyBudgetUsd: config.monthlyBudgetUsd,
      percentUsed,
      alertThresholdPercent: config.alertThresholdPercent,
      retryAfterSec: secondsUntilNextUtcMonth(currentTime),
    };
  }

  return {
    allowed: true,
    limit,
    used,
    remaining,
    month,
    estimatedCostUsd,
    monthlyBudgetUsd: config.monthlyBudgetUsd,
    percentUsed,
    alertThresholdPercent: config.alertThresholdPercent,
  };
}

/**
 * Reads tenants.daily_ai_limit (and assistant_enabled) and compares with ai_usage for today.
 */
export async function checkTenantDailyAiQuota({
  tenantId,
  queryFn,
  now = () => Date.now(),
  reserved = 0,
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

  // `reserved` = questions of this tenant that are in flight but not recorded yet (usage is written
  // after the LLM answers), so parallel requests cannot all slip under the limit.
  if (used + Math.max(0, reserved) >= limit) {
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

export function createUserHourlyAiLimiter({
  maxPerHour = DEFAULT_USER_HOURLY_AI_LIMIT,
  windowMs = USER_HOURLY_WINDOW_MS,
  now = () => Date.now(),
  pruneIntervalMs = windowMs,
} = {}) {
  const buckets = new Map();
  startMapPruner([buckets], { intervalMs: pruneIntervalMs, now });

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
    if (buckets.size >= 1000) {
      pruneExpiredMap(buckets, currentTime);
    }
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
 * Combined quota check: verifies tenant daily limit, global monthly LLM budget, then consumes a per-user hourly slot.
 */
export async function enforceAiQuota({
  tenantId,
  clientUserId,
  queryFn,
  userLimiter,
  globalBudgetConfig,
  now = () => Date.now(),
  tenantReserved = 0,
}) {
  const tenantQuota = await checkTenantDailyAiQuota({ tenantId, queryFn, now, reserved: tenantReserved });
  if (!tenantQuota.allowed) {
    return {
      ...tenantQuota,
      tenantQuota,
      globalBudget: null,
      userQuota: null,
    };
  }

  const globalBudget = await checkGlobalMonthlyAiBudget({
    queryFn,
    now,
    ...(globalBudgetConfig || {}),
  });
  if (!globalBudget.allowed) {
    return {
      ...globalBudget,
      tenantQuota,
      globalBudget,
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
      globalBudget,
      userQuota,
    };
  }

  return {
    allowed: true,
    tenantQuota,
    globalBudget,
    userQuota,
  };
}

/**
 * Returns live AI budget, quota, and abuse-cap telemetry for the Admin Console (Task J05).
 */
export async function getAiBudgetSummary({
  tenantId,
  queryFn,
  now = () => Date.now(),
  globalBudgetConfig,
  notificationConfig = null,
} = {}) {
  const currentTime = now();
  const [globalBudget, tenantQuota] = await Promise.all([
    checkGlobalMonthlyAiBudget({ queryFn, now: () => currentTime, ...(globalBudgetConfig || {}) }),
    tenantId ? checkTenantDailyAiQuota({ tenantId, queryFn, now: () => currentTime }) : null,
  ]);

  const globalStatus =
    !globalBudget.allowed
      ? 'exceeded'
      : globalBudget.limit > 0 && globalBudget.percentUsed >= globalBudget.alertThresholdPercent
      ? 'warning'
      : 'ok';

  let tenantSummary = null;
  if (tenantQuota) {
    const tenantLimit = tenantQuota.limit ?? DEFAULT_TENANT_DAILY_AI_LIMIT;
    const tenantUsed = tenantQuota.used ?? 0;
    const tenantPct = tenantLimit > 0 ? Math.round((tenantUsed / tenantLimit) * 100) : 0;
    tenantSummary = {
      date: tenantQuota.usageDate ?? formatUtcDate(currentTime),
      assistantEnabled: tenantQuota.code !== 'ASSISTANT_DISABLED',
      questionsUsed: tenantUsed,
      dailyLimit: tenantLimit,
      remaining: tenantQuota.remaining ?? 0,
      percentUsed: tenantPct,
      status: !tenantQuota.allowed
        ? tenantQuota.code === 'ASSISTANT_DISABLED'
          ? 'disabled'
          : 'exceeded'
        : tenantPct >= globalBudget.alertThresholdPercent
        ? 'warning'
        : 'ok',
    };
  }

  return {
    globalMonthly: {
      month: globalBudget.month,
      questionsUsed: globalBudget.used,
      questionLimit: globalBudget.limit,
      remaining: globalBudget.remaining,
      estimatedCostUsd: globalBudget.estimatedCostUsd,
      monthlyBudgetUsd: globalBudget.monthlyBudgetUsd,
      percentUsed: globalBudget.percentUsed,
      alertThresholdPercent: globalBudget.alertThresholdPercent,
      status: globalStatus,
    },
    tenantDaily: tenantSummary,
    limits: {
      defaultTenantDailyAiLimit: env.AI_TENANT_DAILY_DEFAULT_LIMIT,
      userHourlyAiLimit: env.AI_USER_HOURLY_LIMIT,
      portalRequestHourlyLimit: env.PORTAL_REQUEST_HOURLY_LIMIT,
      maxArticlesPerTenant: env.SYNC_MAX_ARTICLES_PER_TENANT,
      maxArticleChars: env.SYNC_MAX_ARTICLE_CHARS,
      maxRawHtmlChars: env.SYNC_MAX_RAW_HTML_CHARS,
    },
    notifications: notificationConfig,
  };
}
