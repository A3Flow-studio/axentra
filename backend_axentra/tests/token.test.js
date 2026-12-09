import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  createTenantService,
  decryptToken,
  encryptToken,
  SYSTEM_TOKEN_FALLBACK_TTL_MS,
} from '../src/services/tenant.service.js';
import { createEnsureTenant } from '../src/middleware/ensureTenant.js';
import { createVerifyFit, FORGE_FIT_ISSUER } from '../src/middleware/verifyFit.js';
import { createForgeRouter } from '../src/routes/forge.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const TRUSTED_APP_ID = 'ari:cloud:ecosystem::app/39d2f04c-e6bd-4595-a961-0b8ac388d611';
const TEST_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');

function createInMemoryTokenStore() {
  let nextTenantId = 1;
  const tenants = [];
  const tokens = new Map();

  async function queryFn(sql, params = []) {
    if (sql.startsWith('SELECT * FROM tenants WHERE cloud_id = $1')) {
      const found = tenants.find((r) => r.cloud_id === params[0]);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.startsWith('UPDATE tenants SET site_url = $2 WHERE id = $1 RETURNING *')) {
      const found = tenants.find((r) => r.id === params[0]);
      if (!found) return { rows: [] };
      found.site_url = params[1];
      return { rows: [{ ...found }] };
    }

    if (sql.startsWith('INSERT INTO tenants (cloud_id, site_url, slug)')) {
      const [cloudId, siteUrl, slug] = params;
      const newRow = {
        id: nextTenantId++,
        cloud_id: cloudId,
        site_url: siteUrl,
        slug,
        demo_mode: false,
        setup_completed: false,
        last_sync_at: null,
      };
      tenants.push(newRow);
      return { rows: [{ ...newRow }] };
    }

    if (sql.includes('INSERT INTO tenant_tokens')) {
      const [tenantId, apiBaseUrl, tokenEncrypted, expiresAt] = params;
      const record = {
        tenant_id: tenantId,
        api_base_url: apiBaseUrl,
        token_encrypted: tokenEncrypted,
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      };
      tokens.set(tenantId, record);
      return { rows: [{ ...record }] };
    }

    if (sql.includes('FROM tenant_tokens') && sql.includes('WHERE tenant_id = $1')) {
      const record = tokens.get(params[0]);
      return { rows: record ? [{ ...record }] : [] };
    }

    throw new Error(`Unexpected SQL in token test store: ${sql}`);
  }

  return { tenants, tokens, queryFn };
}

async function createUnsignedJwtLikeToken(expSeconds) {
  const { privateKey } = await generateKeyPair('RS256');
  return new SignJWT({ scope: 'read:page:confluence' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt(expSeconds - 7200)
    .setExpirationTime(expSeconds)
    .sign(privateKey);
}

async function createFitSigner() {
  const pair = await generateKeyPair('RS256');
  const publicJwk = await exportJWK(pair.publicKey);
  publicJwk.kid = 'forge/invocation-token/b04-test';
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';
  const jwks = createLocalJWKSet({ keys: [publicJwk] });

  async function signFit({ cloudId = 'cloud-b04-site' } = {}) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      app: {
        id: TRUSTED_APP_ID,
        installationId: `install-${cloudId}`,
        apiBaseUrl: `https://api.atlassian.com/ex/confluence/${cloudId}`,
      },
      context: { cloudId },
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

test('B04: AES-256-GCM encryptToken / decryptToken roundtrips, uses unique IVs, and rejects tampering or bad keys', () => {
  const secretToken = 'eyJhbGciOiJSUzI1NiJ9.system-token-payload.sig';
  const enc1 = encryptToken(secretToken, TEST_ENCRYPTION_KEY);
  const enc2 = encryptToken(secretToken, TEST_ENCRYPTION_KEY);

  assert.notEqual(enc1, secretToken);
  assert.notEqual(enc1, enc2);
  assert.match(enc1, /^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
  assert.equal(decryptToken(enc1, TEST_ENCRYPTION_KEY), secretToken);
  assert.equal(decryptToken(enc2, TEST_ENCRYPTION_KEY), secretToken);

  // Tamper ciphertext byte
  const parts = enc1.split(':');
  const flipped = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3].slice(0, -2)}00`;
  assert.throws(() => decryptToken(flipped, TEST_ENCRYPTION_KEY), (err) => err.code === 'SYSTEM_TOKEN_INVALID');

  // Missing or invalid encryption key
  assert.throws(() => encryptToken(secretToken, ''), (err) => err.code === 'TOKEN_ENCRYPTION_KEY_INVALID');
  assert.throws(() => encryptToken(secretToken, 'too-short'), (err) => err.code === 'TOKEN_ENCRYPTION_KEY_INVALID');
});

test('B04: saveSystemToken extracts JWT exp or uses 110m fallback, and getSystemToken guides Admin to Sync now when missing/expired', async () => {
  let currentTimeMs = 1_750_000_000_000;
  const store = createInMemoryTokenStore();
  const svc = createTenantService({
    queryFn: store.queryFn,
    getEncryptionKey: () => TEST_ENCRYPTION_KEY,
    now: () => currentTimeMs,
  });

  // Missing token initially
  await assert.rejects(
    () => svc.getSystemToken(1),
    (err) => err.code === 'SYSTEM_TOKEN_MISSING' && err.message.includes('Sinkron sekarang')
  );

  // JWT token with exp claim (2 hours after currentTimeMs)
  const expSec = Math.floor(currentTimeMs / 1000) + 7200;
  const jwtSystemToken = await createUnsignedJwtLikeToken(expSec);
  const savedJwt = await svc.saveSystemToken({
    tenantId: 1,
    apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-1',
    systemToken: jwtSystemToken,
  });

  assert.equal(new Date(savedJwt.expiresAt).getTime(), expSec * 1000);
  const storedRaw = store.tokens.get(1);
  assert.equal(storedRaw.token_encrypted.includes(jwtSystemToken), false);

  const fetched = await svc.getSystemToken(1);
  assert.equal(fetched.systemToken, jwtSystemToken);

  // Advance past expiry -> rejected with actionable "Sinkron sekarang" message
  currentTimeMs = expSec * 1000 + 1000;
  await assert.rejects(
    () => svc.getSystemToken(1),
    (err) => err.code === 'SYSTEM_TOKEN_EXPIRED' && err.message.includes('Sinkron sekarang')
  );

  // Non-JWT fallback token uses 110-minute TTL
  const savedFallback = await svc.saveSystemToken({
    tenantId: 2,
    apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-2',
    systemToken: 'opaque-test-token',
  });
  assert.equal(
    new Date(savedFallback.expiresAt).getTime(),
    currentTimeMs + SYSTEM_TOKEN_FALLBACK_TTL_MS
  );
  assert.equal((await svc.getSystemToken(2)).systemToken, 'opaque-test-token');
});

test('B04: POST /forge/token-refresh and POST /forge/sync refresh encrypted token in tenant_tokens', async () => {
  const store = createInMemoryTokenStore();
  const svc = createTenantService({
    queryFn: store.queryFn,
    getEncryptionKey: () => TEST_ENCRYPTION_KEY,
  });
  const { jwks, signFit } = await createFitSigner();
  const syncCalls = [];

  const app = express();
  app.use(express.json());
  app.use(
    '/forge',
    createForgeRouter({
      verifyFitMiddleware: createVerifyFit({ getAppId: () => TRUSTED_APP_ID, jwks }),
      ensureTenantMiddleware: createEnsureTenant({ upsertFn: svc.upsertTenantFromFit }),
      saveSystemTokenFn: svc.saveSystemToken,
      runTenantSyncFn: async (args) => {
        syncCalls.push(args);
        return { ok: true, tenantId: args.tenantId, triggerSource: args.triggerSource };
      },
    })
  );
  app.use(errorHandler);

  const { baseUrl, close } = await startServer(app);
  try {
    const fitToken = await signFit({ cloudId: 'cloud-b04-live' });

    // Missing x-forge-oauth-system on /token-refresh -> 401
    const resMissing = await fetch(`${baseUrl}/forge/token-refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fitToken}` },
    });
    assert.equal(resMissing.status, 401);

    // Valid /token-refresh -> 200 and stores encrypted token
    const exp1 = Math.floor(Date.now() / 1000) + 7200;
    const sysToken1 = await createUnsignedJwtLikeToken(exp1);
    const resRefresh = await fetch(`${baseUrl}/forge/token-refresh`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fitToken}`,
        'x-forge-oauth-system': sysToken1,
      },
    });
    assert.equal(resRefresh.status, 200);
    const refreshBody = await resRefresh.json();
    assert.equal(refreshBody.ok, true);
    assert.equal(refreshBody.tenantId, 1);
    assert.equal((await svc.getSystemToken(1)).systemToken, sysToken1);

    // Hourly scheduled /forge/sync refreshes stored system token automatically
    const exp2 = Math.floor(Date.now() / 1000) + 10800;
    const sysToken2 = await createUnsignedJwtLikeToken(exp2);
    const resSync = await fetch(`${baseUrl}/forge/sync`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fitToken}`,
        'x-forge-oauth-system': sysToken2,
        'x-axentra-trigger': 'scheduled',
      },
    });
    assert.equal(resSync.status, 200);
    assert.equal((await svc.getSystemToken(1)).systemToken, sysToken2);
    assert.equal(syncCalls.length, 1);
    assert.equal(syncCalls[0].systemToken, sysToken2);
  } finally {
    await close();
  }
});
