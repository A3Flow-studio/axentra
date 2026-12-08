/**
 * Forge function handlers.
 * Primary sync (hourly) and Admin Console calls go directly via Forge Remote endpoints.
 * Webtrigger uses a Forge function because Forge does not allow webtrigger -> remote endpoint directly.
 */
export async function syncNow() {
  // TODO(B12): Forward trigger to backend via @forge/api invokeRemote({ remoteKey: 'kb-backend', path: '/forge/sync' })
  return {
    statusCode: 200,
    headers: { 'Content-Type': ['application/json'] },
    body: JSON.stringify({ status: 'ok', message: 'Sync webtrigger reached Forge function.' }),
  };
}
