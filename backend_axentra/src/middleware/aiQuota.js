import {
  createUserHourlyAiLimiter,
  DEFAULT_USER_HOURLY_AI_LIMIT,
  enforceAiQuota,
  USER_HOURLY_WINDOW_MS,
} from '../services/aiQuota.service.js';

const defaultLogger = {
  warn(meta, msg) {
    console.warn(JSON.stringify({ level: 'warn', msg, ...meta }));
  },
};

/**
 * Task A04: Express middleware enforcing per-tenant daily and per-user hourly AI limits.
 * Expects req.session (from requireSession) or req.tenant to provide tenantId and clientUserId.
 */
export function createAiQuotaMiddleware({
  queryFn,
  maxPerUserPerHour = DEFAULT_USER_HOURLY_AI_LIMIT,
  windowMs = USER_HOURLY_WINDOW_MS,
  now = () => Date.now(),
  log = defaultLogger,
} = {}) {
  const userLimiter = createUserHourlyAiLimiter({
    maxPerHour: maxPerUserPerHour,
    windowMs,
    now,
  });

  return async (req, res, next) => {
    try {
      const tenantId = req.tenant?.id ?? req.session?.tenantId;
      const clientUserId =
        req.clientUser?.id ?? req.session?.clientUserId ?? req.session?.userId ?? 'anonymous';

      const result = await enforceAiQuota({
        tenantId,
        clientUserId,
        queryFn,
        userLimiter,
        now,
      });

      if (result.tenantQuota && typeof result.tenantQuota.limit === 'number') {
        res.setHeader('X-AI-Daily-Limit', String(result.tenantQuota.limit));
        res.setHeader('X-AI-Daily-Remaining', String(result.tenantQuota.remaining ?? 0));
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
