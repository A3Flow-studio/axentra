import { upsertTenantFromFit } from '../services/tenant.service.js';

/**
 * Creates middleware that auto-registers/resolves the tenant from req.forgeContext (Task B03).
 */
export function createEnsureTenant({ upsertFn = upsertTenantFromFit } = {}) {
  return async function ensureTenant(req, res, next) {
    const cloudId = req.forgeContext?.cloudId;
    if (!cloudId) {
      return res.status(401).json({ error: 'Missing Forge Invocation Token' });
    }

    try {
      const tenant = await upsertFn({
        cloudId,
        siteUrl: req.forgeContext?.siteUrl ?? null,
      });
      req.tenant = tenant;
      req.tenantId = tenant.id;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export const ensureTenant = createEnsureTenant();
