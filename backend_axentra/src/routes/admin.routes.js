import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';
import { query } from '../db/pool.js';
import { clearDemoData, loadDemoData } from '../services/demo.service.js';
import { getSyncHistory } from '../services/sync.service.js';

export const adminRouter = Router();

adminRouter.use(verifyFit);

async function resolveTenantId(req) {
  if (req.body?.tenantId && Number.isInteger(Number(req.body.tenantId))) {
    return Number(req.body.tenantId);
  }
  const cloudId = req.forgeContext?.cloudId;
  if (!cloudId) return null;
  const res = await query('SELECT id FROM tenants WHERE cloud_id = $1', [cloudId]);
  return res.rows[0]?.id ?? null;
}

adminRouter.get('/overview', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Axentra backend connected via Forge Remote.',
    cloudId: req.forgeContext?.cloudId || null,
    setupCompleted: false,
    lastSyncAt: null,
  });
});

adminRouter.get('/settings', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.put('/settings', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.get('/orgs', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.put('/orgs', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.get('/articles', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.get('/preview/search', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.get('/questions', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.get('/stats', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));

adminRouter.get('/sync-runs', async (req, res, next) => {
  try {
    const tenantId = await resolveTenantId(req);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant not registered yet' });
    }
    const history = await getSyncHistory({
      tenantId,
      limit: req.query?.limit,
    });
    return res.json(history);
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/demo/load', async (req, res, next) => {
  try {
    const tenantId = await resolveTenantId(req);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant not registered yet' });
    }
    const result = await loadDemoData({ tenantId });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

adminRouter.post('/demo/clear', async (req, res, next) => {
  try {
    const tenantId = await resolveTenantId(req);
    if (!tenantId) {
      return res.status(404).json({ error: 'Tenant not registered yet' });
    }
    const result = await clearDemoData({ tenantId });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});
