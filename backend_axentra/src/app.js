import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { forgeRouter } from './routes/forge.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { portalRouter } from './routes/portal.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  // Trust Render / reverse-proxy X-Forwarded-For so req.ip reflects the real client IP
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/health', healthRouter);
  app.use('/forge/admin', adminRouter);
  app.use('/forge', forgeRouter);
  app.use('/portal/:slug', portalRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
