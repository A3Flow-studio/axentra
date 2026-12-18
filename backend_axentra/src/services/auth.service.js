import crypto from 'node:crypto';
import { EmailDeliveryError, sendMagicLinkEmail } from '../clients/email.client.js';
import { logger } from '../config/logger.js';
import { isValidEmailAddress, stripTrailingChar } from '../utils/stringSafety.js';

export const SESSION_COOKIE_NAME = 'axentra_session';
export const MAGIC_LINK_TTL_MINUTES = 15;
const MAGIC_LINK_TTL_MS = MAGIC_LINK_TTL_MINUTES * 60 * 1000;
export const SESSION_TTL_DAYS = 7;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_SECONDS = 60;

export const NEUTRAL_RESPONSE_MESSAGE =
  'If your email is registered for this portal, a sign-in link has been sent.';

// Dev-only in-memory stores used only when NODE_ENV !== 'production' and Postgres is unavailable/unseeded.
const devMagicLinks = new Map();
const devSessions = new Map();

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function clearDevMagicLinks() {
  devMagicLinks.clear();
  devSessions.clear();
}

/**
 * Parses a Cookie HTTP header into a plain key-value map.
 */
export function parseCookies(cookieHeader) {
  const result = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) {
    return result;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }

  return result;
}

async function defaultQuery(sql, params) {
  const { pool } = await import('../db/pool.js');
  return pool.query(sql, params);
}

function buildMagicLinkUrl({ portalBaseUrl, tenantSlug, rawToken }) {
  const base = stripTrailingChar(
    String(portalBaseUrl || process.env.PORTAL_BASE_URL || 'http://localhost:5173'),
    '/'
  );
  return `${base}/portal/${encodeURIComponent(tenantSlug)}/verify?token=${encodeURIComponent(rawToken)}`;
}

/**
 * Generate a single-use 15-minute magic link (hash-only persistence) and send it via email.client.js (Tasks I01, I02).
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
  if (!isValidEmailAddress(normalizedEmail)) {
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

  const emailProvider = String(
    deps.emailProvider ?? process.env.EMAIL_PROVIDER ?? 'resend'
  ).toLowerCase();
  if (!isProd && (emailProvider === 'console' || emailProvider === 'noop')) {
    console.info(
      JSON.stringify({
        level: 'info',
        msg: 'dev magic link',
        tenantSlug: normalizedSlug,
        email: normalizedEmail,
        magicLinkUrl,
      })
    );
  }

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
        // Only people who still belong to at least one organization may sign in (demo personas excepted).
        // Offboarded customers are pruned from their organizations by the sync and must lose access.
        `SELECT cu.id, cu.email, cu.name
         FROM client_users cu
         WHERE cu.tenant_id = $1
           AND LOWER(cu.email) = $2
           AND (cu.is_demo = true OR EXISTS (
             SELECT 1 FROM client_user_orgs cuo WHERE cuo.client_user_id = cu.id
           ))
         ORDER BY cu.id
         LIMIT 1`,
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

    try {
      await sendEmailFn({
        to: normalizedEmail,
        portalTitle: tenant.portal_title || 'Axentra Client Portal',
        magicLinkUrl,
        expiresInMinutes: MAGIC_LINK_TTL_MINUTES,
        locale,
        idempotencyKey: `magic-${tokenHash.slice(0, 24)}`,
      });
    } catch (err) {
      // Only registered addresses reach this point, so passing the failure on would reveal who is registered,
      // and the provider's message can name the sender's own account. Production logs it and stays neutral.
      if (!isProd) throw err;
      logger.error(
        {
          event: 'magic_link_delivery_failed',
          tenantId: tenant.id,
          code: err?.code || null,
          providerStatus: err?.status || null,
          errMessage: err?.message || 'Unknown error',
        },
        'Magic link email was not delivered'
      );
    }

    return {
      ok: true,
      message: NEUTRAL_RESPONSE_MESSAGE,
      retryAfterSec: RESEND_COOLDOWN_SECONDS,
    };
  }

  // Dev-only fallback: allows testing real Resend email delivery before Postgres is started or seeded.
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
 * Verify a single-use magic link token, mark it used, and create a hashed session token (Task I01).
 */
export async function verifyMagicLink({ tenantSlug, token } = {}, deps = {}) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  const rawToken = String(token ?? '').trim();
  if (!normalizedSlug || !rawToken) {
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const nowMs = deps.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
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
    devSessions.set(hashToken(sessionToken), {
      email: entry.email,
      tenantSlug: normalizedSlug,
      expiresAtMs: nowMs + SESSION_TTL_MS,
    });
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
     SET used_at = $3::timestamptz
     FROM client_users cu
     JOIN tenants t ON t.id = cu.tenant_id
     WHERE ml.client_user_id = cu.id
       AND t.slug = $1
       AND ml.token_hash = $2
       AND ml.used_at IS NULL
       AND ml.expires_at > $3::timestamptz
     RETURNING cu.id AS client_user_id, cu.email, t.slug`,
    [normalizedSlug, tokenHash, nowIso],
  );

  const row = result.rows?.[0];
  if (!row) {
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const sessionToken = crypto.randomBytes(32).toString('hex');
  const sessionHash = hashToken(sessionToken);
  const sessionExpiresAt = new Date(nowMs + SESSION_TTL_MS);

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

/**
 * Resolves an active portal session by hashed cookie token, scoped strictly to `tenantSlug` (Task I01).
 */
export async function getSessionContext({ tenantSlug, sessionToken } = {}, deps = {}) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  const rawToken = String(sessionToken ?? '').trim();
  if (!normalizedSlug || !rawToken) {
    return null;
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const nowMs = deps.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProd = nodeEnv === 'production';
  const sessionHash = hashToken(rawToken);

  if (!isProd && devSessions.has(sessionHash)) {
    const devEntry = devSessions.get(sessionHash);
    if (devEntry.tenantSlug === normalizedSlug && devEntry.expiresAtMs > nowMs) {
      return {
        sessionId: null,
        clientUser: {
          id: null,
          email: devEntry.email,
          name: null,
          preferredLanguage: null,
          orgIds: [],
        },
        tenant: {
          id: null,
          slug: devEntry.tenantSlug,
          portalTitle: `Axentra Portal (${devEntry.tenantSlug})`,
          defaultLanguage: 'en',
          assistantEnabled: true,
          dailyAiLimit: 200,
          demoMode: false,
        },
      };
    }
    return null;
  }

  const sessionRes = await queryFn(
    `SELECT s.id AS session_id,
            s.expires_at AS session_expires_at,
            cu.id AS client_user_id,
            cu.email,
            cu.name,
            cu.preferred_language,
            cu.is_demo,
            t.id AS tenant_id,
            t.slug AS tenant_slug,
            t.portal_title,
            t.default_language,
            t.assistant_enabled,
            t.daily_ai_limit,
            t.demo_mode
     FROM sessions s
     JOIN client_users cu ON cu.id = s.client_user_id
     JOIN tenants t ON t.id = cu.tenant_id
     WHERE s.token_hash = $1
       AND t.slug = $2
       AND s.expires_at > $3::timestamptz
     LIMIT 1`,
    [sessionHash, normalizedSlug, nowIso],
  );

  const row = sessionRes.rows?.[0];
  if (!row) {
    return null;
  }

  const orgRes = await queryFn(
    `SELECT client_org_id
     FROM client_user_orgs
     WHERE client_user_id = $1
     ORDER BY client_org_id`,
    [row.client_user_id],
  );

  // A session outlives the membership it was created with: once the sync removes a person from
  // every organization, the session must stop working immediately (demo personas excepted).
  if (!row.is_demo && (orgRes.rows ?? []).length === 0) {
    return null;
  }

  return {
    sessionId: row.session_id,
    expiresAt: row.session_expires_at,
    clientUser: {
      id: row.client_user_id,
      email: row.email,
      name: row.name ?? null,
      preferredLanguage: row.preferred_language ?? null,
      orgIds: (orgRes.rows ?? []).map((r) => r.client_org_id),
    },
    tenant: {
      id: row.tenant_id,
      slug: row.tenant_slug,
      portalTitle: row.portal_title ?? null,
      defaultLanguage: row.default_language ?? 'en',
      assistantEnabled: row.assistant_enabled !== false,
      dailyAiLimit: row.daily_ai_limit ?? 200,
      demoMode: Boolean(row.demo_mode),
    },
  };
}

/**
 * Deletes an active session from DB (and dev store if present) on logout (Task I01).
 */
export async function revokeSession({ sessionToken } = {}, deps = {}) {
  const rawToken = String(sessionToken ?? '').trim();
  if (!rawToken) {
    return { ok: true, revoked: false };
  }

  const sessionHash = hashToken(rawToken);
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  if (nodeEnv !== 'production') {
    devSessions.delete(sessionHash);
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const res = await queryFn(
    `DELETE FROM sessions WHERE token_hash = $1 RETURNING id`,
    [sessionHash],
  );

  return { ok: true, revoked: Boolean(res?.rows?.length) };
}

/**
 * Lists the demo personas a visitor may sign in as. Only tenants in demo mode expose any,
 * and only users flagged `is_demo` (seeded sample people with unreachable example emails).
 */
export async function listDemoPersonas({ tenantSlug } = {}, deps = {}) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  if (!normalizedSlug) return [];

  const queryFn = deps.queryFn ?? defaultQuery;
  const res = await queryFn(
    `SELECT cu.email,
            cu.name,
            COALESCE(array_agg(co.name ORDER BY co.name) FILTER (WHERE co.name IS NOT NULL), '{}') AS org_names
     FROM tenants t
     JOIN client_users cu ON cu.tenant_id = t.id AND cu.is_demo = true
     LEFT JOIN client_user_orgs cuo ON cuo.client_user_id = cu.id
     LEFT JOIN client_orgs co ON co.id = cuo.client_org_id
     WHERE t.slug = $1 AND t.demo_mode = true
     GROUP BY cu.id
     ORDER BY cu.id`,
    [normalizedSlug],
  );

  return (res.rows ?? []).map((row) => ({
    email: row.email,
    name: row.name ?? row.email,
    orgNames: Array.isArray(row.org_names) ? row.org_names : [],
  }));
}

/**
 * Creates a session for a demo persona without an email round trip.
 * Refuses anything that is not a demo user of a tenant currently in demo mode.
 */
export async function createDemoSession({ tenantSlug, email } = {}, deps = {}) {
  const normalizedSlug = String(tenantSlug ?? '').trim().toLowerCase();
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  if (!normalizedSlug || !normalizedEmail) {
    return { ok: false, reason: 'not_available' };
  }

  const queryFn = deps.queryFn ?? defaultQuery;
  const nowMs = deps.nowMs ?? Date.now();

  const userRes = await queryFn(
    `SELECT cu.id, cu.email
     FROM client_users cu
     JOIN tenants t ON t.id = cu.tenant_id
     WHERE t.slug = $1
       AND t.demo_mode = true
       AND cu.is_demo = true
       AND LOWER(cu.email) = $2
     LIMIT 1`,
    [normalizedSlug, normalizedEmail],
  );
  const user = userRes.rows?.[0];
  if (!user) {
    return { ok: false, reason: 'not_available' };
  }

  const sessionToken = crypto.randomBytes(32).toString('hex');
  await queryFn(
    `INSERT INTO sessions (client_user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, hashToken(sessionToken), new Date(nowMs + SESSION_TTL_MS).toISOString()],
  );

  return { ok: true, email: user.email, tenantSlug: normalizedSlug, sessionToken, mode: 'demo' };
}
