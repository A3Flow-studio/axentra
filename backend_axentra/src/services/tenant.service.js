import crypto from 'node:crypto';
import { decodeJwt } from 'jose';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { logger } from '../config/logger.js';

export const TENANT_PROVISION_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const TENANT_PROVISION_MAX_PER_WINDOW = 20;
export const SYSTEM_TOKEN_FALLBACK_TTL_MS = 110 * 60 * 1000; // 110 min (< 2h guaranteed minimum)
const MAX_CLOUD_ID_LENGTH = 128;
const MAX_SLUG_COLLISION_RETRIES = 3;
const ENCRYPTED_TOKEN_VERSION = 'v1';
const AES_GCM_IV_BYTES = 12;

export class TenantServiceError extends Error {
  constructor(message, statusCode = 400, code = undefined) {
    super(message);
    this.name = 'TenantServiceError';
    this.statusCode = statusCode;
    if (code) this.code = code;
  }
}

function parseEncryptionKey(rawKey) {
  if (typeof rawKey !== 'string' || !/^[0-9a-fA-F]{64}$/.test(rawKey.trim())) {
    throw new TenantServiceError(
      'TOKEN_ENCRYPTION_KEY must be configured as a 64-character hex string (32 bytes)',
      500,
      'TOKEN_ENCRYPTION_KEY_INVALID'
    );
  }
  return Buffer.from(rawKey.trim(), 'hex');
}

/**
 * Encrypts a plaintext token with AES-256-GCM (v1:<ivHex>:<authTagHex>:<cipherHex>).
 */
export function encryptToken(plainToken, rawKey = env.TOKEN_ENCRYPTION_KEY) {
  if (typeof plainToken !== 'string' || !plainToken.trim()) {
    throw new TenantServiceError('System token must be a non-empty string', 400);
  }
  const key = parseEncryptionKey(rawKey);
  const iv = crypto.randomBytes(AES_GCM_IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTED_TOKEN_VERSION}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts a token previously encrypted with encryptToken().
 */
export function decryptToken(encryptedPayload, rawKey = env.TOKEN_ENCRYPTION_KEY) {
  if (typeof encryptedPayload !== 'string' || !encryptedPayload.trim()) {
    throw new TenantServiceError('Missing encrypted token payload', 500, 'SYSTEM_TOKEN_INVALID');
  }
  const parts = encryptedPayload.split(':');
  if (parts.length !== 4 || parts[0] !== ENCRYPTED_TOKEN_VERSION) {
    throw new TenantServiceError('Malformed encrypted token payload', 500, 'SYSTEM_TOKEN_INVALID');
  }

  const key = parseEncryptionKey(rawKey);
  const [, ivHex, authTagHex, cipherHex] = parts;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    throw new TenantServiceError(
      'Stored system token could not be decrypted. Please click "Sync now" (Sinkron sekarang) in the Admin Console.',
      500,
      'SYSTEM_TOKEN_INVALID'
    );
  }
}

function resolveTokenExpiresAt(systemToken, explicitExpiresAt, nowMs) {
  if (explicitExpiresAt !== undefined && explicitExpiresAt !== null) {
    const parsed = explicitExpiresAt instanceof Date ? explicitExpiresAt : new Date(explicitExpiresAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  try {
    const claims = decodeJwt(systemToken);
    if (typeof claims?.exp === 'number' && Number.isFinite(claims.exp) && claims.exp > 0) {
      return new Date(claims.exp * 1000);
    }
  } catch {
    // Non-JWT test tokens fall back to the conservative 110-minute TTL.
  }

  return new Date(nowMs + SYSTEM_TOKEN_FALLBACK_TTL_MS);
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
  getEncryptionKey = () => env.TOKEN_ENCRYPTION_KEY,
  now = () => Date.now(),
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

  async function saveSystemToken({ tenantId, apiBaseUrl, systemToken, expiresAt = null } = {}) {
    if (!Number.isInteger(Number(tenantId)) || Number(tenantId) <= 0) {
      throw new TenantServiceError('Invalid tenantId for system token storage', 400);
    }
    const cleanApiBaseUrl = typeof apiBaseUrl === 'string' ? apiBaseUrl.trim() : '';
    if (!cleanApiBaseUrl) {
      throw new TenantServiceError('Missing apiBaseUrl for system token storage', 400);
    }
    const cleanToken = typeof systemToken === 'string' ? systemToken.trim() : '';
    if (!cleanToken) {
      throw new TenantServiceError('Missing system token', 401);
    }

    const tokenEncrypted = encryptToken(cleanToken, getEncryptionKey());
    const resolvedExpiresAt = resolveTokenExpiresAt(cleanToken, expiresAt, now());

    const res = await queryFn(
      `INSERT INTO tenant_tokens (tenant_id, api_base_url, token_encrypted, expires_at, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (tenant_id) DO UPDATE
         SET api_base_url = EXCLUDED.api_base_url,
             token_encrypted = EXCLUDED.token_encrypted,
             expires_at = EXCLUDED.expires_at,
             updated_at = now()
       RETURNING tenant_id, api_base_url, expires_at, updated_at`,
      [Number(tenantId), cleanApiBaseUrl, tokenEncrypted, resolvedExpiresAt.toISOString()]
    );

    const saved = res.rows[0];
    log.info(
      { tenantId: saved.tenant_id, expiresAt: saved.expires_at },
      'Saved encrypted system token'
    );

    return {
      tenantId: saved.tenant_id,
      apiBaseUrl: saved.api_base_url,
      expiresAt: saved.expires_at,
      updatedAt: saved.updated_at,
    };
  }

  async function getSystemToken(tenantId) {
    if (!Number.isInteger(Number(tenantId)) || Number(tenantId) <= 0) {
      throw new TenantServiceError('Invalid tenantId for system token lookup', 400);
    }

    const res = await queryFn(
      `SELECT tenant_id, api_base_url, token_encrypted, expires_at, updated_at
       FROM tenant_tokens
       WHERE tenant_id = $1`,
      [Number(tenantId)]
    );
    const row = res.rows[0];

    if (!row) {
      throw new TenantServiceError(
        'System token is not stored yet. Please press "Sync now" (Sinkron sekarang) in the Admin Console.',
        409,
        'SYSTEM_TOKEN_MISSING'
      );
    }

    const expiresAtMs = new Date(row.expires_at).getTime();
    if (Number.isNaN(expiresAtMs) || expiresAtMs <= now()) {
      throw new TenantServiceError(
        'System token has expired. Please press "Sync now" (Sinkron sekarang) in the Admin Console to refresh.',
        409,
        'SYSTEM_TOKEN_EXPIRED'
      );
    }

    const systemToken = decryptToken(row.token_encrypted, getEncryptionKey());
    return {
      tenantId: row.tenant_id,
      apiBaseUrl: row.api_base_url,
      systemToken,
      expiresAt: row.expires_at,
      updatedAt: row.updated_at,
    };
  }

  return { upsertTenantFromFit, saveSystemToken, getSystemToken };
}

const defaultTenantService = createTenantService();

/**
 * Auto-registers (or fetches) a tenant row using verified FIT claims (Task B03).
 */
export async function upsertTenantFromFit({ cloudId, siteUrl = null } = {}) {
  return defaultTenantService.upsertTenantFromFit({ cloudId, siteUrl });
}

/**
 * Encrypts and stores/refreshes a tenant's Forge system token (Task B04).
 */
export async function saveSystemToken({ tenantId, apiBaseUrl, systemToken, expiresAt = null } = {}) {
  return defaultTenantService.saveSystemToken({ tenantId, apiBaseUrl, systemToken, expiresAt });
}

/**
 * Retrieves and decrypts a valid (non-expired) Forge system token for a tenant (Task B04).
 */
export async function getSystemToken(tenantId) {
  return defaultTenantService.getSystemToken(tenantId);
}
