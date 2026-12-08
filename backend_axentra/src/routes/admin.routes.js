import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';

export const adminRouter = Router();

adminRouter.use(verifyFit);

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
adminRouter.post('/demo/load', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
adminRouter.post('/demo/clear', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
