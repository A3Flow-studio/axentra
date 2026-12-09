import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EmailDeliveryError,
  escapeHtml,
  renderMagicLinkEmail,
  sendMagicLinkEmail,
} from '../src/clients/email.client.js';

test('renderMagicLinkEmail renders Indonesian template with portal name, CTA button, and 15m TTL', () => {
  const result = renderMagicLinkEmail({
    portalTitle: 'Portal Klien PT Alfa',
    magicLinkUrl: 'https://portal.axentra.app/portal/alfa/verify?token=abc123',
    expiresInMinutes: 15,
    locale: 'id',
  });

  assert.equal(result.subject, 'Link masuk untuk Portal Klien PT Alfa');
  assert.match(result.html, /Portal Klien PT Alfa/);
  assert.match(result.html, />Masuk<\/a>/);
  assert.match(result.html, /15 menit/);
  assert.match(result.html, /https:\/\/portal\.axentra\.app\/portal\/alfa\/verify\?token=abc123/);
  assert.match(result.text, /Masuk: https:\/\/portal\.axentra\.app\/portal\/alfa\/verify\?token=abc123/);
  assert.match(result.text, /15 menit/);
});

test('renderMagicLinkEmail supports English locale and escapes HTML in portalTitle', () => {
  const result = renderMagicLinkEmail({
    portalTitle: '<script>alert("xss")</script> & Co',
    magicLinkUrl: 'https://portal.axentra.app/portal/beta/verify?token=xyz&org=1',
    expiresInMinutes: 15,
    locale: 'en',
  });

  assert.equal(result.subject, 'Sign-in link for <script>alert("xss")</script> & Co');
  assert.ok(!result.html.includes('<script>'));
  assert.ok(result.html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Co'));
  assert.match(result.html, />Sign In<\/a>/);
  assert.match(result.html, /15 minutes/);
  assert.equal(escapeHtml(`"a" & 'b'`), '&quot;a&quot; &amp; &#39;b&#39;');
});

test('renderMagicLinkEmail rejects unsafe javascript: magicLinkUrl', () => {
  assert.throws(
    () =>
      renderMagicLinkEmail({
        portalTitle: 'Axentra',
        magicLinkUrl: 'javascript:alert(1)',
      }),
    (err) => err instanceof EmailDeliveryError && err.code === 'INVALID_MAGIC_LINK_PROTOCOL',
  );
});

test('sendMagicLinkEmail sends expected Resend payload and returns messageId', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      async json() {
        return { id: 're_msg_123456' };
      },
    };
  };

  const result = await sendMagicLinkEmail(
    {
      to: 'client@alfa.example',
      portalTitle: 'Axentra Demo',
      magicLinkUrl: 'https://portal.axentra.app/portal/demo/verify?token=tok_1',
      replyTo: 'support@axentra.app',
      idempotencyKey: 'magic-tok-1',
    },
    {
      provider: 'resend',
      apiKey: 're_test_valid_key',
      from: 'Axentra <onboarding@resend.dev>',
      fetchFn: mockFetch,
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.provider, 'resend');
  assert.equal(result.messageId, 're_msg_123456');
  assert.equal(result.to, 'client@alfa.example');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer re_test_valid_key');
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'magic-tok-1');

  const parsedBody = JSON.parse(calls[0].init.body);
  assert.deepEqual(parsedBody.to, ['client@alfa.example']);
  assert.equal(parsedBody.from, 'Axentra <onboarding@resend.dev>');
  assert.equal(parsedBody.reply_to, 'support@axentra.app');
  assert.match(parsedBody.html, /Masuk/);
  assert.match(parsedBody.text, /15 menit/);
});

test('sendMagicLinkEmail rejects missing or placeholder EMAIL_API_KEY', async () => {
  await assert.rejects(
    () =>
      sendMagicLinkEmail(
        {
          to: 'client@alfa.example',
          magicLinkUrl: 'https://portal.axentra.app/portal/demo/verify?token=tok_1',
        },
        {
          provider: 'resend',
          apiKey: 'replace-with-email-api-key',
          from: 'onboarding@resend.dev',
        },
      ),
    (err) => err instanceof EmailDeliveryError && err.code === 'EMAIL_API_KEY_MISSING',
  );
});

test('sendMagicLinkEmail surfaces Resend API errors with status and retryable flag', async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 429,
    async json() {
      return { name: 'rate_limit_exceeded', message: 'Too many requests' };
    },
  });

  await assert.rejects(
    () =>
      sendMagicLinkEmail(
        {
          to: 'client@alfa.example',
          magicLinkUrl: 'https://portal.axentra.app/portal/demo/verify?token=tok_1',
        },
        {
          provider: 'resend',
          apiKey: 're_test_valid_key',
          from: 'onboarding@resend.dev',
          fetchFn: mockFetch,
        },
      ),
    (err) =>
      err instanceof EmailDeliveryError &&
      err.status === 429 &&
      err.code === 'rate_limit_exceeded' &&
      err.retryable === true,
  );
});

test('sendMagicLinkEmail supports console/noop provider for offline development', async () => {
  const result = await sendMagicLinkEmail(
    {
      to: 'dev@example.com',
      portalTitle: 'Local Dev Portal',
      magicLinkUrl: 'http://localhost:5173/portal/dev/verify?token=local123',
    },
    { provider: 'console' },
  );

  assert.equal(result.ok, true);
  assert.equal(result.provider, 'console');
  assert.match(result.messageId, /^local-/);
});
