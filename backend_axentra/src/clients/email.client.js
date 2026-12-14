/**
 * Transactional email client (Resend) for portal magic links (Task I02).
 *
 * Uses Node's native fetch against the Resend REST API so there are no extra
 * runtime dependencies, and generates both Outlook/Gmail-safe HTML and
 * plain-text bodies to maximize inbox deliverability.
 */

import { isValidEmailAddress } from '../utils/stringSafety.js';

const RESEND_API_URL = 'https://api.resend.com/emails';
const DEFAULT_PORTAL_TITLE = 'Axentra Client Portal';
const DEFAULT_EXPIRES_MINUTES = 15;

export class EmailDeliveryError extends Error {
  constructor(message, { status = 500, provider = 'resend', code = 'EMAIL_DELIVERY_FAILED', retryable = false, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'EmailDeliveryError';
    this.status = status;
    this.statusCode = status;
    this.provider = provider;
    this.code = code;
    this.retryable = retryable;
  }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validateMagicLinkUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl ?? '').trim());
  } catch {
    throw new EmailDeliveryError('magicLinkUrl must be a valid absolute URL', {
      status: 400,
      code: 'INVALID_MAGIC_LINK_URL',
    });
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new EmailDeliveryError('magicLinkUrl must use http or https protocol', {
      status: 400,
      code: 'INVALID_MAGIC_LINK_PROTOCOL',
    });
  }
  return parsed.toString();
}

function validateEmailAddress(rawEmail, fieldName) {
  const value = String(rawEmail ?? '').trim();
  // Allow "Display Name <user@domain.tld>" for From/Reply-To headers
  const angleMatch = value.match(/<([^<>]+)>$/);
  const addressOnly = angleMatch ? angleMatch[1].trim() : value;
  if (!isValidEmailAddress(addressOnly)) {
    throw new EmailDeliveryError(`${fieldName} must be a valid email address`, {
      status: 400,
      code: 'INVALID_EMAIL_ADDRESS',
    });
  }
  return value;
}

/**
 * Render clean HTML and plain-text magic link email templates.
 * Designed for Gmail and Outlook inbox deliverability (inline styles,
 * table layout for Outlook Word engine, no external images or trackers).
 */
export function renderMagicLinkEmail({
  portalTitle = DEFAULT_PORTAL_TITLE,
  magicLinkUrl,
  expiresInMinutes = DEFAULT_EXPIRES_MINUTES,
  locale = 'id',
} = {}) {
  const safeUrl = validateMagicLinkUrl(magicLinkUrl);
  const title = String(portalTitle ?? '').trim() || DEFAULT_PORTAL_TITLE;
  const ttl = Number.isFinite(Number(expiresInMinutes)) && Number(expiresInMinutes) > 0
    ? Math.round(Number(expiresInMinutes))
    : DEFAULT_EXPIRES_MINUTES;
  const isEn = String(locale).toLowerCase().startsWith('en');

  const copy = isEn
    ? {
        subject: `Sign-in link for ${title}`,
        preheader: `Use this one-time link to sign in to ${title}. Valid for ${ttl} minutes.`,
        heading: `Sign in to ${title}`,
        intro: `Click the button below to access your ${title} workspace. No password is required.`,
        button: 'Sign In',
        expiryNote: `This link expires in ${ttl} minutes and can only be used once.`,
        fallbackLabel: 'If the button does not work, copy and paste this link into your browser:',
        ignoreNote: 'If you did not request this sign-in link, you can safely ignore this email.',
        footer: `Sent by ${title} via Axentra`,
      }
    : {
        subject: `Link masuk untuk ${title}`,
        preheader: `Gunakan link sekali pakai ini untuk masuk ke ${title}. Berlaku ${ttl} menit.`,
        heading: `Masuk ke ${title}`,
        intro: `Klik tombol di bawah ini untuk mengakses portal dokumentasi ${title}. Anda tidak memerlukan kata sandi.`,
        button: 'Masuk',
        expiryNote: `Link ini berlaku selama ${ttl} menit dan hanya dapat digunakan satu kali.`,
        fallbackLabel: 'Jika tombol tidak berfungsi, salin dan tempel tautan berikut ke browser Anda:',
        ignoreNote: 'Jika Anda tidak meminta link masuk ini, abaikan saja email ini.',
        footer: `Dikirim oleh ${title} melalui Axentra`,
      };

  const escapedTitle = escapeHtml(title);
  const escapedHeading = escapeHtml(copy.heading);
  const escapedIntro = escapeHtml(copy.intro);
  const escapedButton = escapeHtml(copy.button);
  const escapedExpiry = escapeHtml(copy.expiryNote);
  const escapedFallback = escapeHtml(copy.fallbackLabel);
  const escapedIgnore = escapeHtml(copy.ignoreNote);
  const escapedFooter = escapeHtml(copy.footer);
  const escapedPreheader = escapeHtml(copy.preheader);
  const escapedUrl = escapeHtml(safeUrl);

  const html = `<!doctype html>
<html lang="${isEn ? 'en' : 'id'}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(copy.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F8F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#172B4D;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapedPreheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F8F9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DFE1E6;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:#101C36;padding:20px 28px;">
                <span style="font-size:16px;font-weight:700;color:#FFFFFF;letter-spacing:0.2px;">${escapedTitle}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:28px;font-weight:700;color:#172B4D;">${escapedHeading}</h1>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#44546F;">${escapedIntro}</p>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;">
                  <tr>
                    <td align="center" bgcolor="#315CEB" style="border-radius:8px;">
                      <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">${escapedButton}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 20px 0;padding:12px 14px;background-color:#F7F8F9;border-left:3px solid #37C9D0;border-radius:4px;font-size:13px;line-height:20px;color:#172B4D;">
                  ${escapedExpiry}
                </p>
                <p style="margin:0 0 8px 0;font-size:12px;line-height:18px;color:#626F86;">${escapedFallback}</p>
                <p style="margin:0 0 20px 0;font-size:12px;line-height:18px;word-break:break-all;color:#315CEB;">
                  <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" style="color:#315CEB;text-decoration:underline;">${escapedUrl}</a>
                </p>
                <hr style="border:none;border-top:1px solid #DFE1E6;margin:20px 0;" />
                <p style="margin:0;font-size:12px;line-height:18px;color:#626F86;">${escapedIgnore}</p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F7F8F9;padding:14px 28px;border-top:1px solid #DFE1E6;">
                <p style="margin:0;font-size:12px;line-height:18px;color:#626F86;">${escapedFooter}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    `${copy.button}: ${safeUrl}`,
    '',
    copy.expiryNote,
    '',
    copy.ignoreNote,
    '',
    `--`,
    copy.footer,
  ].join('\n');

  return {
    subject: copy.subject,
    html,
    text,
  };
}

function resolveEmailConfig(options = {}) {
  const provider = String(options.provider ?? process.env.EMAIL_PROVIDER ?? 'resend').trim().toLowerCase();
  const apiKey = String(options.apiKey ?? process.env.EMAIL_API_KEY ?? '').trim();
  const from = String(options.from ?? process.env.EMAIL_FROM ?? '').trim();
  const apiUrl = String(options.apiUrl ?? RESEND_API_URL).trim();
  const timeoutMs = Number.isFinite(Number(options.timeoutMs)) ? Number(options.timeoutMs) : 10000;

  return { provider, apiKey, from, apiUrl, timeoutMs };
}

/**
 * Send a magic link sign-in email via configured transactional provider (default: Resend).
 *
 * @param {object} params
 * @param {string} params.to - Recipient email address
 * @param {string} [params.portalTitle] - Tenant portal name shown in subject/body
 * @param {string} params.magicLinkUrl - Absolute https/http URL for one-time sign-in
 * @param {number} [params.expiresInMinutes=15] - Link TTL in minutes
 * @param {'id'|'en'} [params.locale='id'] - Template language
 * @param {string} [params.replyTo] - Optional Reply-To address
 * @param {string} [params.idempotencyKey] - Optional Resend Idempotency-Key
 * @param {object} [options] - Optional config/DI overrides (for testing & CLI)
 */
export async function sendMagicLinkEmail(
  {
    to,
    portalTitle = DEFAULT_PORTAL_TITLE,
    magicLinkUrl,
    expiresInMinutes = DEFAULT_EXPIRES_MINUTES,
    locale = 'id',
    replyTo,
    idempotencyKey,
  } = {},
  options = {},
) {
  const recipient = validateEmailAddress(to, 'to');
  const validatedReplyTo = replyTo ? validateEmailAddress(replyTo, 'replyTo') : undefined;
  const { provider, apiKey, from, apiUrl, timeoutMs } = resolveEmailConfig(options);

  const rendered = renderMagicLinkEmail({
    portalTitle,
    magicLinkUrl,
    expiresInMinutes,
    locale,
  });

  if (provider === 'console' || provider === 'noop') {
    return {
      ok: true,
      provider,
      messageId: `local-${Date.now()}`,
      from: from || 'onboarding@resend.dev',
      to: recipient,
      subject: rendered.subject,
    };
  }

  if (provider !== 'resend') {
    throw new EmailDeliveryError(`Unsupported EMAIL_PROVIDER: ${provider}`, {
      status: 500,
      provider,
      code: 'UNSUPPORTED_EMAIL_PROVIDER',
    });
  }

  if (!apiKey || apiKey.startsWith('replace-with-')) {
    throw new EmailDeliveryError('EMAIL_API_KEY is missing or still a placeholder', {
      status: 500,
      provider,
      code: 'EMAIL_API_KEY_MISSING',
    });
  }

  const sender = validateEmailAddress(from, 'EMAIL_FROM');
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new EmailDeliveryError('Fetch API is unavailable in this runtime', {
      status: 500,
      provider,
      code: 'FETCH_UNAVAILABLE',
    });
  }

  const payload = {
    from: sender,
    to: [recipient],
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
  if (validatedReplyTo) {
    payload.reply_to = validatedReplyTo;
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = String(idempotencyKey).slice(0, 256);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchFn(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    throw new EmailDeliveryError(
      isAbort ? `Resend request timed out after ${timeoutMs}ms` : `Failed to reach Resend API: ${err?.message || 'network error'}`,
      {
        status: isAbort ? 504 : 502,
        provider,
        code: isAbort ? 'EMAIL_TIMEOUT' : 'EMAIL_NETWORK_ERROR',
        retryable: true,
        cause: err,
      },
    );
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const providerMessage = body?.message || body?.error || `HTTP ${response.status}`;
    const retryable = response.status === 429 || response.status >= 500;
    throw new EmailDeliveryError(`Resend delivery failed (${response.status}): ${providerMessage}`, {
      status: response.status,
      provider,
      code: body?.name || 'RESEND_API_ERROR',
      retryable,
    });
  }

  return {
    ok: true,
    provider,
    messageId: body?.id ?? null,
    from: sender,
    to: recipient,
    subject: rendered.subject,
  };
}

/**
 * Renders an operational cost/quota alert email for administrators (Task J05).
 */
export function renderCostAlertEmail({
  title,
  severity = 'warning',
  summary,
  metrics = {},
  actionNote = '',
} = {}) {
  const cleanSeverity = String(severity).toLowerCase() === 'critical' ? 'critical' : 'warning';
  const cleanTitle = String(title || 'Axentra Cost & Quota Alert').trim();
  const cleanSummary = String(summary || '').trim();
  const cleanActionNote = String(actionNote || '').trim();
  const badgeText = cleanSeverity === 'critical' ? 'CRITICAL' : 'WARNING';
  const badgeBg = cleanSeverity === 'critical' ? '#B91C1C' : '#B45309';
  const subjectPrefix = cleanSeverity === 'critical' ? '[Axentra CRITICAL]' : '[Axentra Alert]';
  const subject = `${subjectPrefix} ${cleanTitle}`;

  const entries = Object.entries(metrics || {}).filter(
    ([, val]) => val !== undefined && val !== null && val !== ''
  );

  const metricsRowsHtml = entries
    .map(
      ([k, v]) =>
        `<tr>
          <td style="padding:6px 10px;border-bottom:1px solid #DFE1E6;font-size:13px;color:#44546F;font-weight:600;">${escapeHtml(k)}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #DFE1E6;font-size:13px;color:#172B4D;text-align:right;font-family:monospace;">${escapeHtml(String(v))}</td>
        </tr>`
    )
    .join('');

  const metricsBlockHtml =
    entries.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;border:1px solid #DFE1E6;border-radius:8px;overflow:hidden;">${metricsRowsHtml}</table>`
      : '';

  const actionBlockHtml = cleanActionNote
    ? `<p style="margin:0 0 16px 0;padding:12px 14px;background-color:#F7F8F9;border-left:3px solid ${badgeBg};border-radius:4px;font-size:13px;line-height:20px;color:#172B4D;">${escapeHtml(cleanActionNote)}</p>`
    : '';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F8F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#172B4D;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F8F9;padding:28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #DFE1E6;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:#101C36;padding:18px 24px;">
                <span style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:${badgeBg};color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.4px;vertical-align:middle;margin-right:8px;">${badgeText}</span>
                <span style="font-size:15px;font-weight:700;color:#FFFFFF;vertical-align:middle;">Axentra Cost &amp; Abuse Protection</span>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <h1 style="margin:0 0 10px 0;font-size:19px;line-height:26px;font-weight:700;color:#172B4D;">${escapeHtml(cleanTitle)}</h1>
                <p style="margin:0 0 18px 0;font-size:14px;line-height:21px;color:#44546F;">${escapeHtml(cleanSummary)}</p>
                ${metricsBlockHtml}
                ${actionBlockHtml}
              </td>
            </tr>
            <tr>
              <td style="background-color:#F7F8F9;padding:12px 24px;border-top:1px solid #DFE1E6;">
                <p style="margin:0;font-size:12px;line-height:18px;color:#626F86;">Sent automatically by Axentra backend quota monitor.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const metricsLines = entries.map(([k, v]) => `- ${k}: ${v}`);
  const text = [
    `[${badgeText}] ${cleanTitle}`,
    '',
    cleanSummary,
    ...(metricsLines.length > 0 ? ['', ...metricsLines] : []),
    ...(cleanActionNote ? ['', `Action: ${cleanActionNote}`] : []),
    '',
    '--',
    'Sent automatically by Axentra backend quota monitor.',
  ].join('\n');

  return { subject, html, text };
}

function normalizeRecipientList(to) {
  const rawItems = Array.isArray(to) ? to : String(to ?? '').split(/[,;]/);
  const unique = [];
  const seen = new Set();
  for (const raw of rawItems) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) continue;
    const validated = validateEmailAddress(trimmed, 'to');
    const lower = validated.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      unique.push(validated);
    }
  }
  if (unique.length === 0) {
    throw new EmailDeliveryError('At least one recipient email is required', {
      status: 400,
      code: 'INVALID_EMAIL_ADDRESS',
    });
  }
  return unique;
}

/**
 * Sends a cost/quota threshold alert email via Resend (or console/noop in dev/test) (Task J05).
 */
export async function sendCostAlertEmail(
  { to, title, severity = 'warning', summary, metrics = {}, actionNote = '', idempotencyKey } = {},
  options = {},
) {
  const recipients = normalizeRecipientList(to);
  const { provider, apiKey, from, apiUrl, timeoutMs } = resolveEmailConfig(options);
  const rendered = renderCostAlertEmail({ title, severity, summary, metrics, actionNote });

  if (provider === 'console' || provider === 'noop') {
    return {
      ok: true,
      provider,
      messageId: `local-alert-${Date.now()}`,
      from: from || 'onboarding@resend.dev',
      to: recipients,
      subject: rendered.subject,
    };
  }

  if (provider !== 'resend') {
    throw new EmailDeliveryError(`Unsupported EMAIL_PROVIDER: ${provider}`, {
      status: 500,
      provider,
      code: 'UNSUPPORTED_EMAIL_PROVIDER',
    });
  }

  if (!apiKey || apiKey.startsWith('replace-with-')) {
    throw new EmailDeliveryError('EMAIL_API_KEY is missing or still a placeholder', {
      status: 500,
      provider,
      code: 'EMAIL_API_KEY_MISSING',
    });
  }

  const sender = validateEmailAddress(from, 'EMAIL_FROM');
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new EmailDeliveryError('Fetch API is unavailable in this runtime', {
      status: 500,
      provider,
      code: 'FETCH_UNAVAILABLE',
    });
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = String(idempotencyKey).slice(0, 256);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchFn(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        from: sender,
        to: recipients,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    throw new EmailDeliveryError(
      isAbort ? `Resend alert request timed out after ${timeoutMs}ms` : `Failed to reach Resend API: ${err?.message || 'network error'}`,
      {
        status: isAbort ? 504 : 502,
        provider,
        code: isAbort ? 'EMAIL_TIMEOUT' : 'EMAIL_NETWORK_ERROR',
        retryable: true,
        cause: err,
      },
    );
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const providerMessage = body?.message || body?.error || `HTTP ${response.status}`;
    const retryable = response.status === 429 || response.status >= 500;
    throw new EmailDeliveryError(`Resend alert delivery failed (${response.status}): ${providerMessage}`, {
      status: response.status,
      provider,
      code: body?.name || 'RESEND_API_ERROR',
      retryable,
    });
  }

  return {
    ok: true,
    provider,
    messageId: body?.id ?? null,
    from: sender,
    to: recipients,
    subject: rendered.subject,
  };
}
