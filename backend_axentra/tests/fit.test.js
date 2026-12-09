import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createVerifyFit, FORGE_FIT_ISSUER } from '../src/middleware/verifyFit.js';
import { createApp } from '../src/app.js';

const TRUSTED_APP_ID = 'ari:cloud:ecosystem::app/39d2f04c-e6bd-4595-a961-0b8ac388d611';
const OTHER_APP_ID = 'ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000';

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

async function createTestFixture() {
  const trustedPair = await generateKeyPair('RS256');
  const roguePair = await generateKeyPair('RS256');

  const publicJwk = await exportJWK(trustedPair.publicKey);
  publicJwk.kid = 'forge/invocation-token/test-key';
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';

  const jwks = createLocalJWKSet({ keys: [publicJwk] });

  async function signFit({
    privateKey = trustedPair.privateKey,
    kid = publicJwk.kid,
    issuer = FORGE_FIT_ISSUER,
    audience = TRUSTED_APP_ID,
    appId = TRUSTED_APP_ID,
    cloudId = 'cloud-tenant-123',
    apiBaseUrl = 'https://api.atlassian.com/ex/confluence/cloud-tenant-123',
    installationId = 'install-abc',
    principal = 'account-admin-1',
    expOffsetSeconds = 300,
  } = {}) {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      app: {
        id: appId,
        installationId,
        apiBaseUrl,
      },
      context: {
        cloudId,
      },
      ...(principal ? { principal } : {}),
    };

    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256', kid })
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt(now)
      .setNotBefore(now - 5)
      .setExpirationTime(now + expOffsetSeconds)
      .sign(privateKey);
  }

  return { jwks, roguePair, signFit };
}

test('FIT (Tasks S2/B02): rejects missing, invalid, expired, and wrong-appId tokens and accepts valid FIT', async () => {
  const { jwks, roguePair, signFit } = await createTestFixture();
  const app = express();
  app.post(
    '/forge/test',
    createVerifyFit({ getAppId: () => TRUSTED_APP_ID, jwks }),
    (req, res) => res.json({ ok: true, forgeContext: req.forgeContext })
  );

  const { baseUrl, close } = await startServer(app);
  try {
    // 1. Missing Authorization header -> 401
    const resMissing = await fetch(`${baseUrl}/forge/test`, { method: 'POST' });
    assert.equal(resMissing.status, 401);

    // 2. Non-Bearer / malformed token -> 401
    const resFake = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: 'Bearer not-a-real-jwt' },
    });
    assert.equal(resFake.status, 401);

    // 3. Signed by untrusted private key -> 401
    const rogueToken = await signFit({ privateKey: roguePair.privateKey });
    const resRogue = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rogueToken}` },
    });
    assert.equal(resRogue.status, 401);

    // 4. Wrong audience (other app) -> 401
    const wrongAudToken = await signFit({ audience: OTHER_APP_ID, appId: OTHER_APP_ID });
    const resWrongAud = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${wrongAudToken}` },
    });
    assert.equal(resWrongAud.status, 401);

    // 5. Audience matches, but nested app.id mismatches -> 401
    const mismatchedAppClaim = await signFit({ audience: TRUSTED_APP_ID, appId: OTHER_APP_ID });
    const resMismatch = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mismatchedAppClaim}` },
    });
    assert.equal(resMismatch.status, 401);

    // 6. Wrong issuer -> 401
    const wrongIssuer = await signFit({ issuer: 'evil/issuer' });
    const resWrongIssuer = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${wrongIssuer}` },
    });
    assert.equal(resWrongIssuer.status, 401);

    // 7. Expired token (beyond 5s clock tolerance) -> 401
    const expiredToken = await signFit({ expOffsetSeconds: -30 });
    const resExpired = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(resExpired.status, 401);

    // 8. Missing or blank context.cloudId -> 401
    for (const invalidCloudId of [null, '   ']) {
      const missingCloudToken = await signFit({ cloudId: invalidCloudId });
      const resMissingCloud = await fetch(`${baseUrl}/forge/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${missingCloudToken}` },
      });
      assert.equal(resMissingCloud.status, 401);
    }

    // 9. Valid FIT -> 200 and extracts cloudId + apiBaseUrl + principal
    const validToken = await signFit();
    const resValid = await fetch(`${baseUrl}/forge/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.equal(resValid.status, 200);
    const body = await resValid.json();
    assert.deepEqual(body, {
      ok: true,
      forgeContext: {
        cloudId: 'cloud-tenant-123',
        apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-tenant-123',
        siteUrl: null,
        installationId: 'install-abc',
        accountId: 'account-admin-1',
        appId: TRUSTED_APP_ID,
      },
    });
  } finally {
    await close();
  }
});

test('FIT (Tasks S2/B02): /forge/* and /forge/admin/* routes reject missing and fake tokens with 401', async () => {
  const app = createApp();
  const { baseUrl, close } = await startServer(app);
  try {
    for (const [method, path] of [
      ['GET', '/forge/ping'],
      ['POST', '/forge/ping'],
      ['GET', '/forge/spike/confluence'],
      ['POST', '/forge/spike/confluence'],
      ['GET', '/forge/spike/jsm'],
      ['POST', '/forge/spike/jsm'],
      ['POST', '/forge/spike/jsm-request'],
      ['POST', '/forge/sync'],
      ['POST', '/forge/token-refresh'],
      ['GET', '/forge/admin/overview'],
      ['GET', '/forge/admin/settings'],
      ['PUT', '/forge/admin/settings'],
      ['GET', '/forge/admin/orgs'],
      ['PUT', '/forge/admin/orgs'],
      ['GET', '/forge/admin/articles'],
      ['GET', '/forge/admin/preview/search'],
      ['GET', '/forge/admin/questions'],
      ['GET', '/forge/admin/stats'],
      ['GET', '/forge/admin/sync-runs'],
      ['POST', '/forge/admin/demo/load'],
      ['POST', '/forge/admin/demo/clear'],
    ]) {
      const noHeader = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(noHeader.status, 401);

      const fakeHeader = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: 'Bearer fake.jwt.token' },
      });
      assert.equal(fakeHeader.status, 401);
    }
  } finally {
    await close();
  }
});
