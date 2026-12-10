import {
  getSessionContext,
  parseCookies,
  SESSION_COOKIE_NAME,
} from '../services/auth.service.js';

/**
 * Validates httpOnly portal session cookie (`axentra_session`) and ensures
 * the authenticated user belongs to the requested tenant `:slug` (Task I01).
 */
export function createRequireSession({ getSessionFn = getSessionContext } = {}) {
  return async function requireSession(req, res, next) {
    try {
      const cookies = parseCookies(req.headers?.cookie);
      const sessionToken = cookies[SESSION_COOKIE_NAME];
      if (!sessionToken) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const session = await getSessionFn({
        tenantSlug: req.params?.slug,
        sessionToken,
      });
      if (!session) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      req.sessionId = session.sessionId;
      req.clientUser = session.clientUser;
      req.tenant = session.tenant;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export const requireSession = createRequireSession();
