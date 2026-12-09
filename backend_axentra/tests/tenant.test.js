import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  createTenantProvisionLimiter,
  createTenantService,
} from '../src/services/tenant.service.js';
import { createEnsureTenant } from '../src/middleware/ensureTenant.js';
import { createVerifyFit, FORGE_FIT_ISSUER } from '../src/middleware/verifyFit.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const TRUSTED_APP_ID = 'ari:cloud:ecosystem::app/39d2f04c-e6bd-4595-a961-0b8ac388d611';

function createInMemoryTenantStore() {
  let nextId = 1;
  const rows = [];
  const syncRunsByTenant = new Map();

  async function queryFn(sql, params = []) {
    if (sql.startsWith('SELECT * FROM tenants WHERE cloud_id = $1')) {
      const found = rows.find((r) => r.cloud_id === params[0]);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.startsWith('UPDATE tenants SET site_url = $2 WHERE id = $1 RETURNING *')) {
      const row = rows.find((r) => r.id === params[0]);
      if (!row) return { rows: [] };
      row.site_url = params[1];
      return { rows: [{ ...row }] };
    }

    if (sql.startsWith('INSERT INTO tenants (cloud_id, site_url, slug)')) {
      const [cloudId, siteUrl, slug] = params;
      const existing = rows.find((r) => r.cloud_id === cloudId);
      if (existing) {
        existing.site_url = siteUrl ?? existing.site_url;
        existing.slug = existing.slug ?? slug;
        return { rows: [{ ...existing }] };
      }

      if (rows.some((r) => r.slug === slug)) {
        const err = new Error('duplicate key value violates unique constraint "tenants_slug_key"');
        err.code = '23505';
        err.constraint = 'tenants_slug_key';
        throw err;
      }

      const newRow = {
        id: nextId++,
        cloud_id: cloudId,
        site_url: siteUrl,
        slug,
        portal_title: null,
        default_language: 'en',
        assistant_enabled: true,
        daily_ai_limit: 200,
        kb_space_id: null,
        jsm_project_key: null,
        jsm_service_desk_id: null,
        jsm_request_type_id: null,
        demo_mode: false,
        setup_completed: false,
        last_sync_at: null,
        created_at: new Date().toISOString(),
      };
      rows.push(newRow);
      return { rows: [{ ...newRow }] };
    }

    throw new Error(`Unexpected SQL in test store: ${sql}`);
  }

  return { rows, syncRunsByTenant, queryFn };
}

async function createFitSigner() {
  const pair = await generateKeyPair('RS256');
  const publicJwk = await exportJWK(pair.publicKey);
  publicJwk.kid = 'forge/invocation-token/b03-test';
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';
  const jwks = createLocalJWKSet({ keys: [publicJwk] });

  async function signFit({ cloudId, siteUrl = null } = {}) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      app: {
        id: TRUSTED_APP_ID,
        installationId: `install-${cloudId}`,
        apiBaseUrl: `https://api.atlassian.com/ex/confluence/${cloudId}`,
      },
      context: {
        cloudId,
        ...(siteUrl ? { siteUrl } : {}),
      },
      principal: 'admin-1',
    })
      .setProtectedHeader({ alg: 'RS256', kid: publicJwk.kid })
      .setIssuer(FORGE_FIT_ISSUER)
      .setAudience(TRUSTED_APP_ID)
      .setIssuedAt(now)
      .setNotBefore(now - 5)
      .setExpirationTime(now + 300)
      .sign(pair.privateKey);
  }

  return { jwks, signFit };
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

test('B03: two different Forge sites auto-register two isolated tenants with random slugs and preserve existing slugs', async () => {
  const store = createInMemoryTenantStore();
  const { upsertTenantFromFit } = createTenantService({ queryFn: store.queryFn });
  const { jwks, signFit } = await createFitSigner();

  const app = express();
  app.use(express.json());
  app.use(
    '/forge/admin',
    createAdminRouter({
      verifyFitMiddleware: createVerifyFit({ getAppId: () => TRUSTED_APP_ID, jwks }),
      ensureTenantMiddleware: createEnsureTenant({ upsertFn: upsertTenantFromFit }),
      getSyncHistoryFn: async ({ tenantId }) => ({
        lastSyncAt: null,
        runs: store.syncRunsByTenant.get(tenantId) || [],
      }),
    })
  );
  app.use(errorHandler);

  const { baseUrl, close } = await startServer(app);
  try {
    const tokenSiteA = await signFit({
      cloudId: 'cloud-site-alpha',
      siteUrl: 'https://alpha.atlassian.net',
    });
    const tokenSiteB = await signFit({
      cloudId: 'cloud-site-beta',
      siteUrl: 'https://beta.atlassian.net',
    });

    // First valid call from Site A auto-registers tenant #1
    const resA1 = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${tokenSiteA}` },
    });
    assert.equal(resA1.status, 200);
    const bodyA1 = await resA1.json();
    assert.equal(bodyA1.cloudId, 'cloud-site-alpha');
    assert.equal(bodyA1.tenantId, 1);
    assert.match(bodyA1.slug, /^site-[0-9a-f]{10}$/);

    // First valid call from Site B auto-registers tenant #2 with a different slug
    const resB1 = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${tokenSiteB}` },
    });
    assert.equal(resB1.status, 200);
    const bodyB1 = await resB1.json();
    assert.equal(bodyB1.cloudId, 'cloud-site-beta');
    assert.equal(bodyB1.tenantId, 2);
    assert.match(bodyB1.slug, /^site-[0-9a-f]{10}$/);
    assert.notEqual(bodyA1.slug, bodyB1.slug);
    assert.equal(store.rows.length, 2);

    // Seed tenant-scoped sync history for Site A only and verify Site B cannot see it
    store.syncRunsByTenant.set(1, [{ id: 99, status: 'success' }]);
    const resSyncA = await fetch(`${baseUrl}/forge/admin/sync-runs`, {
      headers: { Authorization: `Bearer ${tokenSiteA}` },
    });
    const resSyncB = await fetch(`${baseUrl}/forge/admin/sync-runs`, {
      headers: { Authorization: `Bearer ${tokenSiteB}` },
    });
    assert.deepEqual((await resSyncA.json()).runs, [{ id: 99, status: 'success' }]);
    assert.deepEqual((await resSyncB.json()).runs, []);

    // Simulate admin customizing Site A slug; repeated FIT call preserves custom slug and avoids duplicate rows
    store.rows[0].slug = 'alpha-portal';
    const resA2 = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${tokenSiteA}` },
    });
    assert.equal(resA2.status, 200);
    const bodyA2 = await resA2.json();
    assert.equal(bodyA2.tenantId, 1);
    assert.equal(bodyA2.slug, 'alpha-portal');
    assert.equal(store.rows.length, 2);
  } finally {
    await close();
  }
});

test('B03: retries slug generation on unique slug collision and rejects invalid cloudId', async () => {
  const store = createInMemoryTenantStore();
  let slugCalls = 0;
  const { upsertTenantFromFit } = createTenantService({
    queryFn: store.queryFn,
    slugGenerator: () => {
      slugCalls += 1;
      return slugCalls <= 2 ? 'site-same111111' : 'site-uniq222222';
    },
  });

  const t1 = await upsertTenantFromFit({ cloudId: 'cloud-one' });
  assert.equal(t1.slug, 'site-same111111');

  const t2 = await upsertTenantFromFit({ cloudId: 'cloud-two' });
  assert.equal(t2.slug, 'site-uniq222222');
  assert.equal(slugCalls, 3);

  await assert.rejects(
    () => upsertTenantFromFit({ cloudId: '   ' }),
    (err) => err.statusCode === 400
  );
});

test('B03: rate limits excessive new tenant creation while allowing existing tenants through', async () => {
  let currentTime = 1_700_000_000_000;
  const store = createInMemoryTenantStore();
  const limiter = createTenantProvisionLimiter({
    windowMs: 60_000,
    max: 2,
    now: () => currentTime,
  });
  const { upsertTenantFromFit } = createTenantService({
    queryFn: store.queryFn,
    limiter,
  });
  const { jwks, signFit } = await createFitSigner();

  const app = express();
  app.use(
    '/forge/admin',
    createAdminRouter({
      verifyFitMiddleware: createVerifyFit({ getAppId: () => TRUSTED_APP_ID, jwks }),
      ensureTenantMiddleware: createEnsureTenant({ upsertFn: upsertTenantFromFit }),
    })
  );
  app.use(errorHandler);

  const { baseUrl, close } = await startServer(app);
  try {
    const token1 = await signFit({ cloudId: 'cloud-limit-1' });
    const token2 = await signFit({ cloudId: 'cloud-limit-2' });
    const token3 = await signFit({ cloudId: 'cloud-limit-3' });

    assert.equal(
      (await fetch(`${baseUrl}/forge/admin/overview`, { headers: { Authorization: `Bearer ${token1}` } }))
        .status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/forge/admin/overview`, { headers: { Authorization: `Bearer ${token2}` } }))
        .status,
      200
    );

    // 3rd brand-new tenant within window is blocked with 429
    const blocked = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${token3}` },
    });
    assert.equal(blocked.status, 429);

    // Existing tenant remains unaffected even while new-tenant limiter is tripped
    const existingOk = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(existingOk.status, 200);

    // After window expires, new tenant registration succeeds again
    currentTime += 60_001;
    const afterWindow = await fetch(`${baseUrl}/forge/admin/overview`, {
      headers: { Authorization: `Bearer ${token3}` },
    });
    assert.equal(afterWindow.status, 200);
  } finally {
    await close();
  }
});
