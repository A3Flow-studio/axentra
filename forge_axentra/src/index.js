/**
 * Forge function handlers.
 * Primary sync (hourly) and Admin Console calls go directly via Forge Remote endpoints.
 * Webtrigger forwards to the same backend /forge/sync endpoint via @forge/api invokeRemote (Task B12).
 */
export async function syncNow() {
  try {
    // Dynamic specifier keeps `forge deploy` bundling intact until @forge/api is installed locally
    const forgeApiPkg = '@forge/' + 'api';
    const { invokeRemote } = await import(/* webpackIgnore: true */ forgeApiPkg);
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
    return {
      statusCode: 502,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({
        status: 'error',
        triggerSource: 'webtrigger',
        message: err instanceof Error ? err.message : 'Failed to forward sync webtrigger to remote backend.',
      }),
    };
  }
}
