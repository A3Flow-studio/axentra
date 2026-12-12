import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';
import { ensureTenant } from '../middleware/ensureTenant.js';
import { clearDemoData, loadDemoData } from '../services/demo.service.js';
import { getAiBudgetSummary } from '../services/aiQuota.service.js';
import { costAlertService } from '../services/costAlert.service.js';
import { getSyncHistory } from '../services/sync.service.js';

/**
 * Creates the Forge Admin Console router protected by FIT + tenant auto-registration.
 */
export function createAdminRouter({
  verifyFitMiddleware = verifyFit,
  ensureTenantMiddleware = ensureTenant,
  getSyncHistoryFn = getSyncHistory,
  getAiBudgetSummaryFn = getAiBudgetSummary,
  loadDemoDataFn = loadDemoData,
  clearDemoDataFn = clearDemoData,
} = {}) {
  const router = Router();

  router.use(verifyFitMiddleware);
  router.use(ensureTenantMiddleware);

  router.get('/overview', (req, res) => {
    const tenant = req.tenant;
    res.json({
      status: 'ok',
      message: 'Axentra backend connected via Forge Remote.',
      cloudId: req.forgeContext?.cloudId || null,
      tenantId: tenant?.id ?? null,
      slug: tenant?.slug ?? null,
      setupCompleted: Boolean(tenant?.setup_completed),
      demoMode: Boolean(tenant?.demo_mode),
      lastSyncAt: tenant?.last_sync_at || null,
    });
  });

  router.get('/settings', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.put('/settings', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/orgs', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.put('/orgs', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/articles', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/preview/search', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/questions', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/stats', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));

  router.get('/sync-runs', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const history = await getSyncHistoryFn({
        tenantId,
        limit: req.query?.limit,
      });
      return res.json(history);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/budget', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const summary = await getAiBudgetSummaryFn({
        tenantId,
        notificationConfig: costAlertService.getNotificationConfig(),
      });
      return res.json(summary);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/demo/load', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const result = await loadDemoDataFn({ tenantId });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/demo/clear', async (req, res, next) => {
    try {
      const tenantId = req.tenantId ?? req.tenant?.id;
      const result = await clearDemoDataFn({ tenantId });
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export const adminRouter = createAdminRouter();
