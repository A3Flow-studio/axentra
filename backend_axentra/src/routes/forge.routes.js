import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';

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

forgeRouter.post('/sync', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Tasks B05-B09)' });
});

forgeRouter.post('/token-refresh', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task B04)' });
});
