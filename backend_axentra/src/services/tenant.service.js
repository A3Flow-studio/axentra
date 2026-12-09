import crypto from 'node:crypto';
import { query } from '../db/pool.js';
import { logger } from '../config/logger.js';

export const TENANT_PROVISION_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const TENANT_PROVISION_MAX_PER_WINDOW = 20;
const MAX_CLOUD_ID_LENGTH = 128;
const MAX_SLUG_COLLISION_RETRIES = 3;

export class TenantServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'TenantServiceError';
    this.statusCode = statusCode;
  }
}

/**
 * Generates a URL-safe random portal slug for newly auto-registered tenants.
 */
export function generateRandomSlug() {
  return `site-${crypto.randomBytes(5).toString('hex')}`;
}

/**
 * Sliding/fixed-window limiter guarding brand-new tenant provisioning against abuse
 * while leaving already-registered tenants unaffected.
 */
export function createTenantProvisionLimiter({
  windowMs = TENANT_PROVISION_WINDOW_MS,
  max = TENANT_PROVISION_MAX_PER_WINDOW,
  now = () => Date.now(),
} = {}) {
  let windowStart = now();
  let count = 0;

  return {
    consume(cloudId) {
      const currentTime = now();
      if (currentTime - windowStart >= windowMs) {
        windowStart = currentTime;
        count = 0;
      }
      count += 1;
      if (count > max) {
        logger.warn({ cloudId, count, max }, 'Tenant auto-registration rate limit exceeded');
        throw new TenantServiceError(
          'Too many new tenant registrations, please try again later.',
          429
        );
      }
    },
    reset() {
      windowStart = now();
      count = 0;
    },
  };
}

function normalizeCloudId(rawCloudId) {
  if (typeof rawCloudId !== 'string') return '';
  return rawCloudId.trim();
}

function normalizeSiteUrl(rawSiteUrl) {
  if (typeof rawSiteUrl !== 'string') return null;
  const trimmed = rawSiteUrl.trim();
  return trimmed || null;
}

/**
 * Creates a tenant provisioning service with injectable query/limiter/slug dependencies.
 */
export function createTenantService({
  queryFn = query,
  limiter = createTenantProvisionLimiter(),
  slugGenerator = generateRandomSlug,
  log = logger,
} = {}) {
  async function upsertTenantFromFit({ cloudId, siteUrl = null } = {}) {
    const cleanCloudId = normalizeCloudId(cloudId);
    if (!cleanCloudId || cleanCloudId.length > MAX_CLOUD_ID_LENGTH) {
      throw new TenantServiceError('Invalid or missing cloudId in FIT context', 400);
    }

    const cleanSiteUrl = normalizeSiteUrl(siteUrl);

    const existingRes = await queryFn('SELECT * FROM tenants WHERE cloud_id = $1', [cleanCloudId]);
    const existing = existingRes.rows[0];

    if (existing) {
      if (cleanSiteUrl && existing.site_url !== cleanSiteUrl) {
        const updatedRes = await queryFn(
          'UPDATE tenants SET site_url = $2 WHERE id = $1 RETURNING *',
          [existing.id, cleanSiteUrl]
        );
        return updatedRes.rows[0];
      }
      return existing;
    }

    limiter.consume(cleanCloudId);

    for (let attempt = 0; attempt < MAX_SLUG_COLLISION_RETRIES; attempt += 1) {
      const generatedSlug = slugGenerator();
      try {
        const insertRes = await queryFn(
          `INSERT INTO tenants (cloud_id, site_url, slug)
           VALUES ($1, $2, $3)
           ON CONFLICT (cloud_id) DO UPDATE
             SET site_url = COALESCE(EXCLUDED.site_url, tenants.site_url),
                 slug = COALESCE(tenants.slug, EXCLUDED.slug)
           RETURNING *`,
          [cleanCloudId, cleanSiteUrl, generatedSlug]
        );
        const tenant = insertRes.rows[0];
        log.info(
          { tenantId: tenant.id, cloudId: tenant.cloud_id, slug: tenant.slug },
          'Auto-registered tenant from FIT'
        );
        return tenant;
      } catch (err) {
        const isSlugConflict = err?.code === '23505' && err?.constraint === 'tenants_slug_key';
        if (!isSlugConflict || attempt === MAX_SLUG_COLLISION_RETRIES - 1) {
          throw err;
        }
      }
    }

    throw new TenantServiceError('Failed to allocate unique tenant slug', 500);
  }

  return { upsertTenantFromFit };
}

const defaultTenantService = createTenantService();

/**
 * Auto-registers (or fetches) a tenant row using verified FIT claims (Task B03).
 */
export async function upsertTenantFromFit({ cloudId, siteUrl = null } = {}) {
  return defaultTenantService.upsertTenantFromFit({ cloudId, siteUrl });
}
