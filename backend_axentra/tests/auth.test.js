import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  getSessionContext,
  hashToken,
  MAGIC_LINK_TTL_MINUTES,
  NEUTRAL_RESPONSE_MESSAGE,
  parseCookies,
  requestMagicLink,
  revokeSession,
  verifyMagicLink,
} from '../src/services/auth.service.js';
import { createRequireSession } from '../src/middleware/requireSession.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryAuthDb() {
  let linkSeq = 0;
  let sessionSeq = 0;

  const state = {
    tenants: [
      {
        id: 1,
        slug: 'nusa',
        portal_title: 'Nusa Support',
        default_language: 'id',
        assistant_enabled: true,
        daily_ai_limit: 200,
        demo_mode: false,
      },
      {
        id: 2,
        slug: 'other',
        portal_title: 'Other Portal',
        default_language: 'en',
        assistant_enabled: true,
        daily_ai_limit: 200,
        demo_mode: false,
      },
    ],
    client_users: [
      {
        id: 101,
        tenant_id: 1,
        email: 'bima@alfa.example',
        name: 'Bima Pratama',
        preferred_language: 'id',
      },
    ],
    client_user_orgs: [
      { client_user_id: 101, client_org_id: 10 },
      { client_user_id: 101, client_org_id: 12 },
    ],
    magic_links: [],
    sessions: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('FROM tenants WHERE slug = $1')) {
      const found = state.tenants.find((t) => t.slug === params[0]);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes('FROM client_users cu') && sql.includes('LOWER(cu.email) = $2')) {
      const [tenantId, email] = params;
      const found = state.client_users.find(
        (u) =>
          u.tenant_id === tenantId &&
          u.email.toLowerCase() === email &&
          (u.is_demo || state.client_user_orgs.some((l) => l.client_user_id === u.id))
      );
      return {
        rows: found ? [{ id: found.id, email: found.email, name: found.name }] : [],
      };
    }

    if (sql.includes('INSERT INTO magic_links')) {
      const [clientUserId, tokenHash, expiresAt] = params;
      const row = {
        id: ++linkSeq,
        client_user_id: clientUserId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        used_at: null,
      };
      state.magic_links.push(row);
      return { rows: [{ id: row.id }] };
    }

    if (sql.includes('UPDATE magic_links ml')) {
      const [slug, tokenHash, nowIso] = params;
      const nowMs = Date.parse(nowIso);
      const match = state.magic_links.find((ml) => {
        if (ml.token_hash !== tokenHash) return false;
        if (ml.used_at !== null) return false;
        if (Date.parse(ml.expires_at) <= nowMs) return false;
        const user = state.client_users.find((u) => u.id === ml.client_user_id);
        const tenant = user && state.tenants.find((t) => t.id === user.tenant_id);
        return tenant?.slug === slug;
      });
      if (!match) return { rows: [] };
      match.used_at = nowIso;
      const user = state.client_users.find((u) => u.id === match.client_user_id);
      const tenant = state.tenants.find((t) => t.id === user.tenant_id);
      return {
        rows: [{ client_user_id: user.id, email: user.email, slug: tenant.slug }],
      };
    }

    if (sql.includes('INSERT INTO sessions')) {
      const [clientUserId, tokenHash, expiresAt] = params;
      const row = {
        id: ++sessionSeq,
        client_user_id: clientUserId,
        token_hash: tokenHash,
        expires_at: expiresAt,
      };
      state.sessions.push(row);
      return { rows: [{ id: row.id }] };
    }

    if (sql.includes('FROM sessions s')) {
      const [sessionHash, slug, nowIso] = params;
      const nowMs = Date.parse(nowIso);
      const session = state.sessions.find(
        (s) => s.token_hash === sessionHash && Date.parse(s.expires_at) > nowMs
      );
      if (!session) return { rows: [] };
      const user = state.client_users.find((u) => u.id === session.client_user_id);
      const tenant = user && state.tenants.find((t) => t.id === user.tenant_id);
      if (!tenant || tenant.slug !== slug) return { rows: [] };

      return {
        rows: [
          {
            session_id: session.id,
            session_expires_at: session.expires_at,
            client_user_id: user.id,
            email: user.email,
            name: user.name,
            preferred_language: user.preferred_language,
            is_demo: Boolean(user.is_demo),
            tenant_id: tenant.id,
            tenant_slug: tenant.slug,
            portal_title: tenant.portal_title,
            default_language: tenant.default_language,
            assistant_enabled: tenant.assistant_enabled,
            daily_ai_limit: tenant.daily_ai_limit,
            demo_mode: tenant.demo_mode,
          },
        ],
      };
    }

    if (sql.includes('FROM client_user_orgs')) {
      const [userId] = params;
      return {
        rows: state.client_user_orgs
          .filter((l) => l.client_user_id === userId)
          .map((l) => ({ client_org_id: l.client_org_id })),
      };
    }

    if (sql.includes('DELETE FROM sessions WHERE token_hash = $1')) {
      const [sessionHash] = params;
      const idx = state.sessions.findIndex((s) => s.token_hash === sessionHash);
      if (idx === -1) return { rows: [] };
      const [removed] = state.sessions.splice(idx, 1);
      return { rows: [{ id: removed.id }] };
    }

    throw new Error(`Unexpected SQL in auth test store: ${sql}`);
  }

  return { state, queryFn };
}

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('Auth (Task I01): magic link stores hash-only, is single-use, and rejects expired or wrong-tenant tokens', async () => {
  const db = createInMemoryAuthDb();
  let currentTimeMs = 1_760_000_000_000;
  const sentEmails = [];

  await requestMagicLink(
    { tenantSlug: 'nusa', email: 'Bima@Alfa.Example' },
    {
      queryFn: db.queryFn,
      nowMs: currentTimeMs,
      nodeEnv: 'production',
      portalBaseUrl: 'https://axentra-rose.vercel.app',
      sendEmailFn: async (payload) => {
        sentEmails.push(payload);
        return { ok: true };
      },
    }
  );

  assert.equal(sentEmails.length, 1);
  assert.equal(db.state.magic_links.length, 1);

  const linkUrl = new URL(sentEmails[0].magicLinkUrl);
  const rawToken = linkUrl.searchParams.get('token');
  assert.match(rawToken, /^[0-9a-f]{64}$/);
  assert.equal(db.state.magic_links[0].token_hash, hashToken(rawToken));
  assert.notEqual(db.state.magic_links[0].token_hash, rawToken);

  // Wrong tenant slug cannot redeem token
  const wrongTenant = await verifyMagicLink(
    { tenantSlug: 'other', token: rawToken },
    { queryFn: db.queryFn, nowMs: currentTimeMs + 1000, nodeEnv: 'production' }
  );
  assert.equal(wrongTenant.ok, false);

  // First valid verification succeeds and persists only hashed session token
  const verified1 = await verifyMagicLink(
    { tenantSlug: 'nusa', token: rawToken },
    { queryFn: db.queryFn, nowMs: currentTimeMs + 60_000, nodeEnv: 'production' }
  );
  assert.equal(verified1.ok, true);
  assert.equal(verified1.email, 'bima@alfa.example');
  assert.equal(verified1.tenantSlug, 'nusa');
  assert.equal(db.state.sessions.length, 1);
  assert.equal(db.state.sessions[0].token_hash, hashToken(verified1.sessionToken));
  assert.notEqual(db.state.sessions[0].token_hash, verified1.sessionToken);

  // Second attempt with the exact same magic link is rejected (single-use)
  const verified2 = await verifyMagicLink(
    { tenantSlug: 'nusa', token: rawToken },
    { queryFn: db.queryFn, nowMs: currentTimeMs + 61_000, nodeEnv: 'production' }
  );
  assert.equal(verified2.ok, false);

  // Expired magic link (> 15m) is rejected
  await requestMagicLink(
    { tenantSlug: 'nusa', email: 'bima@alfa.example' },
    {
      queryFn: db.queryFn,
      nowMs: currentTimeMs,
      nodeEnv: 'production',
      sendEmailFn: async (payload) => {
        sentEmails.push(payload);
        return { ok: true };
      },
    }
  );
  const expiredRawToken = new URL(sentEmails[1].magicLinkUrl).searchParams.get('token');
  const expiredResult = await verifyMagicLink(
    { tenantSlug: 'nusa', token: expiredRawToken },
    {
      queryFn: db.queryFn,
      nowMs: currentTimeMs + MAGIC_LINK_TTL_MINUTES * 60 * 1000 + 1000,
      nodeEnv: 'production',
    }
  );
  assert.equal(expiredResult.ok, false);
});

test('Auth (Task I01): unknown email and unknown slug return identical neutral response without sending email', async () => {
  const db = createInMemoryAuthDb();
  const sentEmails = [];
  const deps = {
    queryFn: db.queryFn,
    nodeEnv: 'production',
    sendEmailFn: async (payload) => {
      sentEmails.push(payload);
      return { ok: true };
    },
  };

  const knownRes = await requestMagicLink(
    { tenantSlug: 'nusa', email: 'bima@alfa.example' },
    deps
  );
  const unknownEmailRes = await requestMagicLink(
    { tenantSlug: 'nusa', email: 'stranger@unknown.example' },
    deps
  );
  const unknownTenantRes = await requestMagicLink(
    { tenantSlug: 'nonexistent', email: 'bima@alfa.example' },
    deps
  );

  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'bima@alfa.example');
  assert.equal(knownRes.message, NEUTRAL_RESPONSE_MESSAGE);
  assert.deepEqual(unknownEmailRes, knownRes);
  assert.deepEqual(unknownTenantRes, knownRes);
  assert.equal(db.state.magic_links.length, 1);
});

test('Auth (Task I01): HTTP verify -> requireSession (cross-tenant isolated) -> logout revokes DB session', async () => {
  const db = createInMemoryAuthDb();
  const sentEmails = [];
  let nowMs = 1_760_000_000_000;

  const app = express();
  app.use(express.json());
  app.use(
    '/portal/:slug',
    (req, res, next) => {
      // Mount protected test probe route before portalRouter's fallback 501 /me
      next();
    }
  );

  const portal = createPortalRouter({
    requestMagicLinkFn: (args) =>
      requestMagicLink(args, {
        queryFn: db.queryFn,
        nowMs,
        nodeEnv: 'production',
        portalBaseUrl: 'https://axentra-rose.vercel.app',
        sendEmailFn: async (payload) => {
          sentEmails.push(payload);
          return { ok: true };
        },
      }),
    verifyMagicLinkFn: (args) =>
      verifyMagicLink(args, { queryFn: db.queryFn, nowMs, nodeEnv: 'production' }),
    revokeSessionFn: (args) =>
      revokeSession(args, { queryFn: db.queryFn, nodeEnv: 'production' }),
    requireSessionMiddleware: createRequireSession({
      getSessionFn: (args) =>
        getSessionContext(args, { queryFn: db.queryFn, nowMs, nodeEnv: 'production' }),
    }),
    loginRateLimitMiddleware: (_req, _res, next) => next(),
    nodeEnv: 'production',
    portalBaseUrl: 'https://axentra-rose.vercel.app',
  });

  // Add a protected probe endpoint on a small wrapper router to verify req.clientUser & req.tenant
  const requireSess = createRequireSession({
    getSessionFn: (args) =>
      getSessionContext(args, { queryFn: db.queryFn, nowMs, nodeEnv: 'production' }),
  });
  app.get('/portal/:slug/session-probe', requireSess, (req, res) => {
    res.json({ clientUser: req.clientUser, tenant: req.tenant });
  });
  app.use('/portal/:slug', portal);
  app.use(errorHandler);

  const { baseUrl, close } = await startServer(app);
  try {
    // 1. Request magic link
    const reqRes = await fetch(`${baseUrl}/portal/nusa/auth/request-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bima@alfa.example' }),
    });
    assert.equal(reqRes.status, 200);
    const rawToken = new URL(sentEmails[0].magicLinkUrl).searchParams.get('token');

    // 2. Verify link returns JSON + HttpOnly; Secure; SameSite=None cookie for cross-site Vercel <-> Render
    const verifyRes = await fetch(`${baseUrl}/portal/nusa/auth/verify?token=${rawToken}`);
    assert.equal(verifyRes.status, 200);
    const verifyJson = await verifyRes.json();
    assert.deepEqual(verifyJson, {
      ok: true,
      email: 'bima@alfa.example',
      tenantSlug: 'nusa',
    });

    const setCookieHeader = verifyRes.headers.get('set-cookie') || '';
    assert.match(setCookieHeader, /axentra_session=/);
    assert.match(setCookieHeader, /HttpOnly/i);
    assert.match(setCookieHeader, /Secure/i);
    assert.match(setCookieHeader, /SameSite=None/i);

    const cookiePair = setCookieHeader.split(';')[0];
    const parsed = parseCookies(cookiePair);
    assert.ok(parsed.axentra_session);

    // 3. Reusing the same magic link returns 400
    const replayRes = await fetch(`${baseUrl}/portal/nusa/auth/verify?token=${rawToken}`);
    assert.equal(replayRes.status, 400);

    // 4. Protected routes reject missing/invalid cookies and cross-tenant cookies with 401
    assert.equal((await fetch(`${baseUrl}/portal/nusa/session-probe`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/portal/nusa/session-probe`, {
          headers: { Cookie: 'axentra_session=fake-token' },
        })
      ).status,
      401
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/portal/other/session-probe`, {
          headers: { Cookie: cookiePair },
        })
      ).status,
      401
    );

    // 5. Valid session cookie attaches clientUser + orgIds + tenant
    const probeRes = await fetch(`${baseUrl}/portal/nusa/session-probe`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(probeRes.status, 200);
    const probeBody = await probeRes.json();
    assert.equal(probeBody.clientUser.email, 'bima@alfa.example');
    assert.deepEqual(probeBody.clientUser.orgIds, [10, 12]);
    assert.equal(probeBody.tenant.slug, 'nusa');

    // 6. Logout deletes DB session row and immediately invalidates the old cookie
    const logoutRes = await fetch(`${baseUrl}/portal/nusa/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookiePair },
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(db.state.sessions.length, 0);

    const afterLogoutRes = await fetch(`${baseUrl}/portal/nusa/session-probe`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(afterLogoutRes.status, 401);
  } finally {
    await close();
  }
});

test('AUD-02: users without any organization cannot request a link, and lose live sessions', async () => {
  const { state, queryFn } = createInMemoryAuthDb();
  const sent = [];
  const deps = { queryFn, sendEmailFn: async (m) => sent.push(m), nodeEnv: 'production' };

  // Signed in while still a member.
  await requestMagicLink({ tenantSlug: 'nusa', email: 'bima@alfa.example' }, deps);
  assert.equal(sent.length, 1);
  const token = new URL(sent[0].magicLinkUrl).searchParams.get('token');
  const verified = await verifyMagicLink({ tenantSlug: 'nusa', token }, deps);
  assert.equal(verified.ok, true);
  assert.ok(await getSessionContext({ tenantSlug: 'nusa', sessionToken: verified.sessionToken }, deps));

  // The sync removes every membership (offboarding).
  state.client_user_orgs.length = 0;

  assert.equal(
    await getSessionContext({ tenantSlug: 'nusa', sessionToken: verified.sessionToken }, deps),
    null,
    'an existing session must stop working'
  );
  const res = await requestMagicLink({ tenantSlug: 'nusa', email: 'bima@alfa.example' }, deps);
  assert.equal(res.ok, true, 'response stays neutral');
  assert.equal(sent.length, 1, 'no second email is sent');
});

test('production request-link stays neutral when the email provider rejects the message', async () => {
  const queryFn = async (sql) => {
    if (sql.includes('FROM tenants')) return { rows: [{ id: 1, slug: 'nusa', portal_title: 'Nusa' }] };
    if (sql.includes('FROM client_users')) return { rows: [{ id: 7, email: 'ana@client.test' }] };
    return { rows: [] };
  };
  const sendEmailFn = async () => {
    throw Object.assign(new Error('You can only send testing emails to owner@example.com'), { status: 403 });
  };
  const input = { tenantSlug: 'nusa', email: 'ana@client.test' };

  const res = await requestMagicLink(input, { queryFn, sendEmailFn, nodeEnv: 'production' });
  assert.equal(res.ok, true);
  assert.equal(res.message, NEUTRAL_RESPONSE_MESSAGE);

  await assert.rejects(requestMagicLink(input, { queryFn, sendEmailFn, nodeEnv: 'development' }), /testing emails/);
});
