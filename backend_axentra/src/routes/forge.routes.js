import { Router } from 'express';
import { verifyFit } from '../middleware/verifyFit.js';

export const forgeRouter = Router();

forgeRouter.use(verifyFit);

forgeRouter.post('/sync', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Tasks B05-B09)' });
});

forgeRouter.post('/token-refresh', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task B04)' });
});
