import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';
import { query } from '../db/pool.js';
import { runTenantSync } from '../services/sync.service.js';

export const forgeRouter = Router();

forgeRouter.use(verifyFit);

function handleFitPing(req, res) {
  return res.json({
    ok: true,
    cloudId: req.forgeContext.cloudId,
    apiBaseUrl: req.forgeContext.apiBaseUrl,
    appId: req.forgeContext.appId,
    hasPrincipal: Boolean(req.forgeContext.accountId),
  });
}

forgeRouter.get('/ping', handleFitPing);
forgeRouter.post('/ping', handleFitPing);

forgeRouter.post('/sync', async (req, res, next) => {
  const triggerSource =
    req.headers['x-axentra-trigger'] || req.body?.trigger || 'scheduled';

  try {
    const cloudId = req.forgeContext?.cloudId;
    const tenantRes = cloudId
      ? await query('SELECT id FROM tenants WHERE cloud_id = $1', [cloudId])
      : { rows: [] };
    const tenantId = tenantRes.rows[0]?.id;

    if (!tenantId) {
      return res.status(404).json({
        error: 'Tenant not registered yet (Task B03)',
        triggerSource,
      });
    }

    const summary = await runTenantSync({
      tenantId,
      apiBaseUrl: req.forgeContext.apiBaseUrl,
      systemToken: req.headers['x-forge-oauth-system'] || null,
      triggerSource,
    });

    return res.json(summary);
  } catch (err) {
    if (err?.code === 'SYNC_CONNECTOR_NOT_IMPLEMENTED') {
      return res.status(501).json({
        error: err.message,
        runId: err.runId ?? null,
        triggerSource,
      });
    }
    return next(err);
  }
});

forgeRouter.post('/token-refresh', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task B04)' });
});
