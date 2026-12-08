import { Router } from 'express';
import { requireSession } from '../middleware/requireSession.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';
import { createAiQuotaMiddleware } from '../middleware/aiQuota.js';

export const portalRouter = Router({ mergeParams: true });

const loginRateLimit = createLoginRateLimiter();
const aiQuotaGuard = createAiQuotaMiddleware();

// Public portal auth endpoints
portalRouter.post('/auth/request-link', loginRateLimit, (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task I01)' });
});
portalRouter.get('/auth/verify', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task I01)' });
});
portalRouter.post('/auth/logout', (_req, res) => {
  res.status(501).json({ error: 'Not implemented yet (Task I01)' });
});

// Protected portal endpoints
portalRouter.use(requireSession);

portalRouter.get('/me', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.get('/home', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.get('/search', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.get('/articles/:id', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.post('/articles/:id/feedback', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.post('/chat', aiQuotaGuard, (_req, res) =>
  res.status(501).json({ error: 'Not implemented yet' })
);
portalRouter.get('/conversations', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.post('/requests', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
portalRouter.get('/requests', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
