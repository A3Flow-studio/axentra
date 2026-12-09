import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clearDevMagicLinks,
  requestMagicLink,
  verifyMagicLink,
} from '../src/services/auth.service.js';

test('requestMagicLink stores hash-only token and sends email when tenant & user exist in DB', async () => {
  clearDevMagicLinks();
  const inserts = [];
  const sentEmails = [];

  const mockQuery = async (sql, params) => {
    if (sql.includes('FROM tenants')) {
      return { rows: [{ id: 1, slug: 'nusa', portal_title: 'Nusa Client Portal' }] };
    }
    if (sql.includes('FROM client_users')) {
      return { rows: [{ id: 42, email: 'andi@alfa.test', display_name: 'Andi' }] };
    }
    if (sql.includes('INSERT INTO magic_links')) {
      inserts.push(params);
      return { rows: [] };
    }
    return { rows: [] };
  };

  const result = await requestMagicLink(
    { tenantSlug: 'nusa', email: 'Andi@Alfa.test', locale: 'id' },
    {
      queryFn: mockQuery,
      sendEmailFn: async (payload) => {
        sentEmails.push(payload);
        return { ok: true, messageId: 're_1' };
      },
      portalBaseUrl: 'http://localhost:5173',
      nodeEnv: 'production',
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.retryAfterSec, 60);
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0][0], 42);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'andi@alfa.test');
  assert.equal(sentEmails[0].portalTitle, 'Nusa Client Portal');
  assert.match(sentEmails[0].magicLinkUrl, /^http:\/\/localhost:5173\/portal\/nusa\/verify\?token=[a-f0-9]{64}$/);
  // Stored token must be hash, never the raw token in URL
  const rawToken = new URL(sentEmails[0].magicLinkUrl).searchParams.get('token');
  assert.notEqual(inserts[0][1], rawToken);
});

test('requestMagicLink returns identical neutral response for unknown email in production without sending email', async () => {
  clearDevMagicLinks();
  let emailCalled = false;

  const mockQuery = async (sql) => {
    if (sql.includes('FROM tenants')) {
      return { rows: [{ id: 1, slug: 'nusa', portal_title: 'Nusa Client Portal' }] };
    }
    return { rows: [] };
  };

  const result = await requestMagicLink(
    { tenantSlug: 'nusa', email: 'unknown@outsider.test' },
    {
      queryFn: mockQuery,
      sendEmailFn: async () => {
        emailCalled = true;
      },
      nodeEnv: 'production',
    },
  );

  assert.equal(result.ok, true);
  assert.equal(emailCalled, false);
});

test('dev fallback sends email when DB is unavailable and enforces single-use verifyMagicLink', async () => {
  clearDevMagicLinks();
  const sentEmails = [];

  const failingQuery = async () => {
    throw new Error('connect ECONNREFUSED 127.0.0.1:5432');
  };

  await requestMagicLink(
    { tenantSlug: 'nusa', email: 'a3flow.studio@gmail.com', locale: 'en' },
    {
      queryFn: failingQuery,
      sendEmailFn: async (payload) => {
        sentEmails.push(payload);
        return { ok: true, messageId: 're_dev_1' };
      },
      portalBaseUrl: 'http://localhost:5173',
      nodeEnv: 'development',
      nowMs: 1_700_000_000_000,
    },
  );

  assert.equal(sentEmails.length, 1);
  const rawToken = new URL(sentEmails[0].magicLinkUrl).searchParams.get('token');

  // First verify succeeds
  const first = await verifyMagicLink(
    { tenantSlug: 'nusa', token: rawToken },
    { queryFn: failingQuery, nodeEnv: 'development', nowMs: 1_700_000_060_000 },
  );
  assert.equal(first.ok, true);
  assert.equal(first.email, 'a3flow.studio@gmail.com');

  // Second verify (replay) is rejected
  const second = await verifyMagicLink(
    { tenantSlug: 'nusa', token: rawToken },
    { queryFn: failingQuery, nodeEnv: 'development', nowMs: 1_700_000_061_000 },
  );
  assert.equal(second.ok, false);
});
