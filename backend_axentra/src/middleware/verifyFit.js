import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export const FORGE_FIT_ISSUER = 'forge/invocation-token';
export const FORGE_JWKS_URL = 'https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json';

let defaultJwks;

function getDefaultJwks() {
  if (!defaultJwks) {
    defaultJwks = createRemoteJWKSet(new URL(FORGE_JWKS_URL));
  }
  return defaultJwks;
}

/**
 * Creates a Forge Invocation Token (FIT) verification middleware (Tasks S2 / B02).
 * Accepts optional overrides for deterministic unit testing with local JWKs.
 */
export function createVerifyFit({
  getAppId = () => env.FORGE_APP_ID,
  jwks = getDefaultJwks(),
  issuer = FORGE_FIT_ISSUER,
} = {}) {
  return async function verifyFit(req, res, next) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing Forge Invocation Token' });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({ error: 'Missing Forge Invocation Token' });
    }

    const trustedAppId = getAppId();
    if (!trustedAppId) {
      logger.error('FORGE_APP_ID is not configured; rejecting FIT verification');
      return res.status(401).json({ error: 'Invalid Forge Invocation Token' });
    }

    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer,
        audience: trustedAppId,
        algorithms: ['RS256'],
        clockTolerance: 5,
      });

      if (payload.app?.id !== trustedAppId) {
        logger.warn({ tokenAppId: payload.app?.id }, 'FIT rejected due to mismatched app.id');
        return res.status(401).json({ error: 'Invalid Forge Invocation Token' });
      }

      const rawCloudId = payload.context?.cloudId;
      const cloudId = typeof rawCloudId === 'string' ? rawCloudId.trim() : '';
      if (!cloudId) {
        logger.warn('FIT rejected due to missing context.cloudId');
        return res.status(401).json({ error: 'Invalid Forge Invocation Token' });
      }

      const rawApiBaseUrl = payload.app?.apiBaseUrl;
      const apiBaseUrl =
        typeof rawApiBaseUrl === 'string' && rawApiBaseUrl.trim() ? rawApiBaseUrl.trim() : null;

      const rawSiteUrl = payload.context?.siteUrl ?? payload.context?.extension?.siteUrl ?? null;
      const siteUrl =
        typeof rawSiteUrl === 'string' && rawSiteUrl.trim() ? rawSiteUrl.trim() : null;

      req.forgeContext = {
        cloudId,
        apiBaseUrl,
        siteUrl,
        installationId: payload.app?.installationId ?? null,
        accountId: payload.principal ?? null,
        appId: payload.app.id,
      };

      logger.info(
        { cloudId, hasPrincipal: Boolean(req.forgeContext.accountId) },
        'FIT verified'
      );

      return next();
    } catch (err) {
      logger.warn({ code: err?.code, message: err?.message }, 'FIT verification failed');
      return res.status(401).json({ error: 'Invalid Forge Invocation Token' });
    }
  };
}

export const verifyFit = createVerifyFit();
