import crypto from 'node:crypto';
import { invokeRemote } from '@forge/api';

function extractHeaderValue(headers, targetName) {
  if (!headers || typeof headers !== 'object') return '';
  const targetLower = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== targetLower) continue;
    if (Array.isArray(value)) {
      return typeof value[0] === 'string' ? value[0].trim() : '';
    }
    return typeof value === 'string' ? value.trim() : '';
  }
  return '';
}

function isAuthorizedWebtrigger(request) {
  const expected = process.env.AXENTRA_WEBTRIGGER_SECRET?.trim();
  if (!expected) {
    return {
      ok: false,
      status: 503,
      message: 'Sync trigger is not configured.',
    };
  }

  const provided = extractHeaderValue(request?.headers, 'x-axentra-sync-secret');
  if (!provided) {
    return {
      ok: false,
      status: 401,
      message: 'Unauthorized sync trigger request.',
    };
  }

  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
    return {
      ok: false,
      status: 401,
      message: 'Unauthorized sync trigger request.',
    };
  }

  return { ok: true };
}

/**
 * Forge function handlers.
 * Primary sync (hourly) and Admin Console calls go directly via Forge Remote endpoints.
 * Webtrigger forwards to /forge/sync via @forge/api invokeRemote and requires
 * AXENTRA_WEBTRIGGER_SECRET + matching x-axentra-sync-secret request header.
 */
export async function syncNow(request) {
  const auth = isAuthorizedWebtrigger(request);
  if (!auth.ok) {
    return {
      statusCode: auth.status,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({
        status: 'error',
        triggerSource: 'webtrigger',
        message: auth.message,
      }),
    };
  }

  try {
    const response = await invokeRemote('kb-backend', {
      path: '/forge/sync',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-axentra-trigger': 'webtrigger',
      },
      body: JSON.stringify({ trigger: 'webtrigger' }),
    });

    const text = typeof response?.text === 'function' ? await response.text() : '';
    return {
      statusCode: response?.status || 200,
      headers: { 'Content-Type': ['application/json'] },
      body: text || JSON.stringify({ status: 'ok', triggerSource: 'webtrigger' }),
    };
  } catch (err) {
    console.error('[Axentra Webtrigger]', err);
    return {
      statusCode: 502,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({
        status: 'error',
        triggerSource: 'webtrigger',
        message: 'Unable to complete the sync request right now.',
      }),
    };
  }
}
