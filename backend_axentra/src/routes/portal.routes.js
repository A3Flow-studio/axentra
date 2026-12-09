import { Router } from 'express';
import { requireSession } from '../middleware/requireSession.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';
import { createAiQuotaMiddleware } from '../middleware/aiQuota.js';
import { requestMagicLink, verifyMagicLink } from '../services/auth.service.js';

export const portalRouter = Router({ mergeParams: true });

const loginRateLimit = createLoginRateLimiter();
const aiQuotaGuard = createAiQuotaMiddleware();

// Public portal auth endpoints
portalRouter.post('/auth/request-link', loginRateLimit, async (req, res, next) => {
  try {
    const result = await requestMagicLink({
      tenantSlug: req.params.slug,
      email: req.body?.email,
      locale: req.body?.locale,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

portalRouter.get('/auth/verify', async (req, res, next) => {
  try {
    const result = await verifyMagicLink({
      tenantSlug: req.params.slug,
      token: req.query?.token,
    });
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: 'Sign-in link is invalid or has expired.' });
    }

    res.cookie('axentra_session', result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      ok: true,
      email: result.email,
      tenantSlug: result.tenantSlug,
    });
  } catch (err) {
    return next(err);
  }
});

portalRouter.post('/auth/logout', (_req, res) => {
  res.clearCookie('axentra_session');
  res.status(200).json({ ok: true });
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
