import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';
import { logger } from '../config/logger.js';
import { ensureTenant } from '../middleware/ensureTenant.js';
import { saveSystemToken } from '../services/tenant.service.js';
import { runTenantSync } from '../services/sync.service.js';
import { ensureJsmRequestType, markSetupCompleted } from '../services/setup.service.js';

function handleFitPing(req, res) {
  return res.json({
    ok: true,
    cloudId: req.forgeContext.cloudId,
    apiBaseUrl: req.forgeContext.apiBaseUrl,
    appId: req.forgeContext.appId,
    hasPrincipal: Boolean(req.forgeContext.accountId),
  });
}

function resolveForgeApiBaseUrl(req) {
  if (req.forgeContext?.apiBaseUrl) {
    return req.forgeContext.apiBaseUrl;
  }
  if (req.forgeContext?.cloudId) {
    return `https://api.atlassian.com/ex/confluence/${encodeURIComponent(req.forgeContext.cloudId)}`;
  }
  return null;
}

/**
 * Creates the Forge Remote router protected by FIT verification and tenant provisioning.
 */
export function createForgeRouter({
  verifyFitMiddleware = verifyFit,
  ensureTenantMiddleware = ensureTenant,
  saveSystemTokenFn = saveSystemToken,
  runTenantSyncFn = runTenantSync,
  markSetupCompletedFn = markSetupCompleted,
  ensureJsmRequestTypeFn = ensureJsmRequestType,
} = {}) {
  const router = Router();

  router.use(verifyFitMiddleware);

  router.get('/ping', handleFitPing);
  router.post('/ping', handleFitPing);

  router.post('/sync', ensureTenantMiddleware, async (req, res, next) => {
    const triggerSource =
      req.headers['x-axentra-trigger'] || req.body?.trigger || 'scheduled';

    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const rawSystemToken = req.headers['x-forge-oauth-system'];
      const systemToken =
        typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : null;
      const apiBaseUrl = resolveForgeApiBaseUrl(req);

      // Hourly scheduledTrigger / sync invocations carry a fresh system token; persist it (Task B04).
      if (systemToken && apiBaseUrl) {
        await saveSystemTokenFn({ tenantId, apiBaseUrl, systemToken });
      }

      const summary = await runTenantSyncFn({
        tenantId,
        apiBaseUrl: req.forgeContext.apiBaseUrl,
        systemToken,
        triggerSource,
      });

      // Post-sync setup (best effort): a successful sync means the wizard is done, and
      // escalations need a JSM request type that nobody picks manually.
      await markSetupCompletedFn({ tenantId }).catch((err) =>
        logger.warn({ tenantId, err: err?.message }, 'Could not mark setup completed')
      );
      if (systemToken) {
        await ensureJsmRequestTypeFn({ tenantId, apiBaseUrl: req.forgeContext.apiBaseUrl, systemToken });
      }

      return res.json(summary);
    } catch (err) {
      if (err?.code === 'SYNC_IN_PROGRESS') {
        return res.status(409).json({ error: err.message, triggerSource });
      }
      if (err?.code === 'SYNC_CONNECTOR_NOT_IMPLEMENTED') {
        return res.status(501).json({
          error: err.message,
          runId: err.runId ?? null,
          triggerSource,
        });
      }
      if (err?.name === 'AtlassianApiError' && (err.status === 401 || err.statusCode === 401)) {
        return res.status(502).json({
          error:
            'Atlassian API authorization failed (401). Please ensure Axentra is installed on the required Atlassian product(s) with up-to-date permissions.',
          triggerSource,
        });
      }
      return next(err);
    }
  });

  router.post('/token-refresh', ensureTenantMiddleware, async (req, res, next) => {
    const rawSystemToken = req.headers['x-forge-oauth-system'];
    const systemToken =
      typeof rawSystemToken === 'string' && rawSystemToken.trim() ? rawSystemToken.trim() : '';
    if (!systemToken) {
      return res.status(401).json({ error: 'Missing x-forge-oauth-system header' });
    }

    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const apiBaseUrl = resolveForgeApiBaseUrl(req);
      const saved = await saveSystemTokenFn({
        tenantId,
        apiBaseUrl,
        systemToken,
      });

      return res.json({
        ok: true,
        tenantId: saved.tenantId,
        apiBaseUrl: saved.apiBaseUrl,
        expiresAt: saved.expiresAt,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const forgeRouter = createForgeRouter();
