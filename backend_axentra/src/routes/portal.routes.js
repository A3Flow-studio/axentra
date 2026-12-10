import { Router } from 'express';
import { requireSession } from '../middleware/requireSession.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';
import { createAiQuotaMiddleware } from '../middleware/aiQuota.js';
import {
  parseCookies,
  requestMagicLink,
  revokeSession,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  verifyMagicLink,
} from '../services/auth.service.js';

function getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }) {
  const isHttps =
    nodeEnv === 'production' ||
    String(portalBaseUrl || process.env.PORTAL_BASE_URL || '').startsWith('https://') ||
    Boolean(req?.secure);

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  };
}

/**
 * Creates the Client Portal router (`/portal/:slug/*`) with magic-link auth and session guards.
 */
export function createPortalRouter({
  requestMagicLinkFn = requestMagicLink,
  verifyMagicLinkFn = verifyMagicLink,
  revokeSessionFn = revokeSession,
  requireSessionMiddleware = requireSession,
  loginRateLimitMiddleware = createLoginRateLimiter(),
  aiQuotaMiddleware = createAiQuotaMiddleware(),
  nodeEnv = process.env.NODE_ENV || 'development',
  portalBaseUrl = process.env.PORTAL_BASE_URL || '',
} = {}) {
  const router = Router({ mergeParams: true });

  // Public portal auth endpoints
  router.post('/auth/request-link', loginRateLimitMiddleware, async (req, res, next) => {
    try {
      const result = await requestMagicLinkFn({
        tenantSlug: req.params.slug,
        email: req.body?.email,
        locale: req.body?.locale,
      });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/auth/verify', async (req, res, next) => {
    try {
      const result = await verifyMagicLinkFn({
        tenantSlug: req.params.slug,
        token: req.query?.token,
      });
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: 'Sign-in link is invalid or has expired.' });
      }

      const cookieOptions = {
        ...getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }),
        maxAge: SESSION_TTL_MS,
      };
      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions);

      return res.status(200).json({
        ok: true,
        email: result.email,
        tenantSlug: result.tenantSlug,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers?.cookie);
      const sessionToken = cookies[SESSION_COOKIE_NAME];
      if (sessionToken) {
        await revokeSessionFn({ sessionToken });
      }

      res.clearCookie(
        SESSION_COOKIE_NAME,
        getSessionCookieBaseOptions({ req, nodeEnv, portalBaseUrl }),
      );
      return res.status(200).json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  // Protected portal endpoints
  router.use(requireSessionMiddleware);

  router.get('/me', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/home', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/search', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/articles/:id', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.post('/articles/:id/feedback', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.post('/chat', aiQuotaMiddleware, (_req, res) =>
    res.status(501).json({ error: 'Not implemented yet' })
  );
  router.get('/conversations', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.post('/requests', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));
  router.get('/requests', (_req, res) => res.status(501).json({ error: 'Not implemented yet' }));

  return router;
}

export const portalRouter = createPortalRouter();
