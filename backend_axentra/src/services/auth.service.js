import crypto from 'node:crypto';
import { EmailDeliveryError, sendMagicLinkEmail } from '../clients/email.client.js';

const MAGIC_LINK_TTL_MINUTES = 15;
const MAGIC_LINK_TTL_MS = MAGIC_LINK_TTL_MINUTES * 60 * 1000;
const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NEUTRAL_RESPONSE_MESSAGE =
  'If your email is registered for this portal, a sign-in link has been sent.';

// Dev-only in-memory store used only when NODE_ENV !== 'production' and Postgres is unavailable/unseeded.
const devMagicLinks = new Map();

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function clearDevMagicLinks() {
  devMagicLinks.clear();
}

async function defaultQuery(sql, params) {
  const { pool } = await import('../db/pool.js');
  return pool.query(sql, params);
}

function buildMagicLinkUrl({ portalBaseUrl, tenantSlug, rawToken }) {
  const base = String(portalBaseUrl || process.env.PORTAL_BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${base}/portal/${encodeURIComponent(tenantSlug)}/verify?token=${encodeURIComponent(rawToken)}`;
}

/**
 * Generate a single-use 15-minute magic link (hash-only persistence) and send it via email.client.js (I02).
 */
export async function requestMagicLink(
  { tenantSlug, email, locale = 'id' } = {},
  deps = {},
) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  const normalizedEmail = String(email ?? '').trim().toLowerCase();

  if (!normalizedSlug) {
    throw new EmailDeliveryError('Portal slug is required', {
      status: 400,
      code: 'INVALID_TENANT_SLUG',
    });
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new EmailDeliveryError('Please enter a valid email address', {
      status: 400,
      code: 'INVALID_EMAIL_ADDRESS',
    });
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const sendEmailFn = deps.sendEmailFn ?? sendMagicLinkEmail;
  const nowMs = deps.nowMs ?? Date.now();
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProd = nodeEnv === 'production';

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(nowMs + MAGIC_LINK_TTL_MS);
  const magicLinkUrl = buildMagicLinkUrl({
    portalBaseUrl: deps.portalBaseUrl,
    tenantSlug: normalizedSlug,
    rawToken,
  });

  let dbReachable = true;
  let tenant = null;
  let clientUser = null;

  try {
    const tenantRes = await queryFn(
      `SELECT id, slug, portal_title FROM tenants WHERE slug = $1 LIMIT 1`,
      [normalizedSlug],
    );
    tenant = tenantRes.rows?.[0] ?? null;

    if (tenant) {
      const userRes = await queryFn(
        `SELECT id, email, display_name FROM client_users WHERE tenant_id = $1 AND LOWER(email) = $2 LIMIT 1`,
        [tenant.id, normalizedEmail],
      );
      clientUser = userRes.rows?.[0] ?? null;
    }
  } catch (err) {
    dbReachable = false;
    if (isProd) {
      throw err;
    }
  }

  // Standard DB-backed flow
  if (tenant && clientUser) {
    await queryFn(
      `INSERT INTO magic_links (client_user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [clientUser.id, tokenHash, expiresAt.toISOString()],
    );

    await sendEmailFn({
      to: normalizedEmail,
      portalTitle: tenant.portal_title || 'Axentra Client Portal',
      magicLinkUrl,
      expiresInMinutes: MAGIC_LINK_TTL_MINUTES,
      locale,
      idempotencyKey: `magic-${tokenHash.slice(0, 24)}`,
    });

    return {
      ok: true,
      message: NEUTRAL_RESPONSE_MESSAGE,
      retryAfterSec: RESEND_COOLDOWN_SECONDS,
    };
  }

  // Dev-only fallback: allows testing real Resend email delivery from the frontend
  // before local Postgres is started or seeded. Disabled in production.
  const allowDevFallback = !isProd && (!dbReachable || !tenant);
  if (allowDevFallback) {
    devMagicLinks.set(tokenHash, {
      tenantSlug: normalizedSlug,
      email: normalizedEmail,
      expiresAtMs: nowMs + MAGIC_LINK_TTL_MS,
      usedAtMs: null,
    });

    await sendEmailFn({
      to: normalizedEmail,
      portalTitle: `Axentra Portal (${normalizedSlug})`,
      magicLinkUrl,
      expiresInMinutes: MAGIC_LINK_TTL_MINUTES,
      locale,
      idempotencyKey: `magic-${tokenHash.slice(0, 24)}`,
    });
  }

  // Anti-enumeration: always return the exact same neutral response
  return {
    ok: true,
    message: NEUTRAL_RESPONSE_MESSAGE,
    retryAfterSec: RESEND_COOLDOWN_SECONDS,
  };
}

/**
 * Verify a single-use magic link token, mark it used, and create a session token.
 */
export async function verifyMagicLink({ tenantSlug, token } = {}, deps = {}) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  const rawToken = String(token ?? '').trim();
  if (!normalizedSlug || !rawToken) {
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const nowMs = deps.nowMs ?? Date.now();
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProd = nodeEnv === 'production';
  const tokenHash = hashToken(rawToken);

  if (!isProd && devMagicLinks.has(tokenHash)) {
    const entry = devMagicLinks.get(tokenHash);
    if (
      entry.tenantSlug !== normalizedSlug ||
      entry.usedAtMs !== null ||
      entry.expiresAtMs <= nowMs
    ) {
      return { ok: false, reason: 'invalid_or_expired' };
    }
    entry.usedAtMs = nowMs;
    const sessionToken = crypto.randomBytes(32).toString('hex');
    return {
      ok: true,
      email: entry.email,
      tenantSlug: normalizedSlug,
      sessionToken,
      mode: 'dev-memory',
    };
  }

  const result = await queryFn(
    `UPDATE magic_links ml
     SET used_at = NOW()
     FROM client_users cu
     JOIN tenants t ON t.id = cu.tenant_id
     WHERE ml.client_user_id = cu.id
       AND t.slug = $1
       AND ml.token_hash = $2
       AND ml.used_at IS NULL
       AND ml.expires_at > NOW()
     RETURNING cu.id AS client_user_id, cu.email, t.slug`,
    [normalizedSlug, tokenHash],
  );

  const row = result.rows?.[0];
  if (!row) {
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const sessionToken = crypto.randomBytes(32).toString('hex');
  const sessionHash = hashToken(sessionToken);
  const sessionExpiresAt = new Date(nowMs + 7 * 24 * 60 * 60 * 1000);

  await queryFn(
    `INSERT INTO sessions (client_user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [row.client_user_id, sessionHash, sessionExpiresAt.toISOString()],
  );

  return {
    ok: true,
    email: row.email,
    tenantSlug: row.slug,
    sessionToken,
    mode: 'database',
  };
}
