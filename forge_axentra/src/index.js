import { invokeRemote } from '@forge/api';

/**
 * Forge function handlers.
 * Primary sync (hourly) and Admin Console calls go directly via Forge Remote endpoints.
 * Webtrigger forwards to the same backend /forge/sync endpoint via @forge/api invokeRemote (Task B12).
 */
export async function syncNow() {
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
