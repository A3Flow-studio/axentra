import {
  createUserHourlyAiLimiter,
  DEFAULT_USER_HOURLY_AI_LIMIT,
  enforceAiQuota,
  USER_HOURLY_WINDOW_MS,
} from '../services/aiQuota.service.js';
import { costAlertService } from '../services/costAlert.service.js';

const defaultLogger = {
  warn(meta, msg) {
    console.warn(JSON.stringify({ level: 'warn', msg, ...meta }));
  },
};

/**
 * Task A04 & J05: Express middleware enforcing per-tenant daily, global monthly budget, and per-user hourly AI limits.
 * Expects req.session (from requireSession) or req.tenant to provide tenantId and clientUserId.
 */
export function createAiQuotaMiddleware({
  queryFn,
  maxPerUserPerHour = DEFAULT_USER_HOURLY_AI_LIMIT,
  windowMs = USER_HOURLY_WINDOW_MS,
  globalBudgetConfig,
  alertService = costAlertService,
  now = () => Date.now(),
  log = defaultLogger,
} = {}) {
  const userLimiter = createUserHourlyAiLimiter({
    maxPerHour: maxPerUserPerHour,
    windowMs,
    now,
  });

  // Questions per tenant that passed the check but have not been recorded yet.
  const inFlight = new Map();
  const release = (tenantId) => {
    const left = (inFlight.get(tenantId) ?? 1) - 1;
    if (left <= 0) inFlight.delete(tenantId);
    else inFlight.set(tenantId, left);
  };

  return async (req, res, next) => {
    try {
      const tenantId = req.tenant?.id ?? req.session?.tenantId;
      const clientUserId =
        req.clientUser?.id ?? req.session?.clientUserId ?? req.session?.userId ?? 'anonymous';

      // Reserve first, then check: concurrent requests see each other and cannot overshoot the limit.
      const ahead = inFlight.get(tenantId) ?? 0;
      inFlight.set(tenantId, ahead + 1);
      let released = false;
      const releaseOnce = () => {
        if (released) return;
        released = true;
        release(tenantId);
      };
      res.once('close', releaseOnce);
      res.once('finish', releaseOnce);

      const result = await enforceAiQuota({
        tenantReserved: ahead,
        tenantId,
        clientUserId,
        queryFn,
        userLimiter,
        globalBudgetConfig,
        now,
      });

      if (result.tenantQuota && typeof result.tenantQuota.limit === 'number') {
        res.setHeader('X-AI-Daily-Limit', String(result.tenantQuota.limit));
        res.setHeader('X-AI-Daily-Remaining', String(result.tenantQuota.remaining ?? 0));
      }

      if (result.globalBudget && typeof result.globalBudget.limit === 'number' && result.globalBudget.limit > 0) {
        res.setHeader('X-AI-Monthly-Budget-Limit', String(result.globalBudget.limit));
        res.setHeader('X-AI-Monthly-Budget-Remaining', String(result.globalBudget.remaining ?? 0));
      }

      if (result.userQuota && typeof result.userQuota.limit === 'number') {
        res.setHeader('X-AI-Hourly-Limit', String(result.userQuota.limit));
        res.setHeader('X-AI-Hourly-Remaining', String(result.userQuota.remaining ?? 0));
      }

      if (!result.allowed) {
        if (result.retryAfterSec) {
          res.setHeader('Retry-After', String(result.retryAfterSec));
        }

        log.warn(
          {
            event: 'ai_quota_blocked',
            code: result.code,
            tenantId,
            clientUserId,
            limit: result.limit,
            used: result.used,
            retryAfterSec: result.retryAfterSec ?? null,
          },
          'AI assistant request blocked by quota'
        );

        if (result.code === 'TENANT_DAILY_AI_LIMIT_EXCEEDED' && result.usageDate) {
          alertService
            ?.evaluateAndNotifyUsage?.({
              scope: 'tenant-daily',
              tenantId,
              periodKey: result.usageDate,
              used: result.used,
              limit: result.limit,
            })
            ?.catch?.(() => {});
        } else if (result.code === 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED' && result.month) {
          alertService
            ?.evaluateAndNotifyUsage?.({
              scope: 'global-monthly',
              tenantId: null,
              periodKey: result.month,
              used: result.used,
              limit: result.limit,
              estimatedCostUsd: result.estimatedCostUsd,
              budgetUsd: result.monthlyBudgetUsd,
              thresholdPercent: result.alertThresholdPercent,
            })
            ?.catch?.(() => {});
        }

        return res.status(result.status || 429).json({
          error: result.error,
          code: result.code,
          limit: result.limit,
          used: result.used,
          retryAfterSec: result.retryAfterSec,
        });
      }

      req.aiQuota = result;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
