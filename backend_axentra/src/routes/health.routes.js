import { Router } from 'express';
import { query } from '../db/pool.js';
import { logger } from '../config/logger.js';

export function createHealthRouter({ queryFn = query } = {}) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'axentra-backend' });
  });

  router.get('/db', async (_req, res) => {
    try {
      await queryFn('SELECT 1');
      return res.json({ status: 'ok', service: 'axentra-backend', db: 'ok' });
    } catch (err) {
      logger.error({ err }, 'Database health check failed');
      return res.status(503).json({ status: 'error', service: 'axentra-backend', db: 'unavailable' });
    }
  });

  return router;
}

export const healthRouter = createHealthRouter();
