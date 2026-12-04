/**
 * Minimal local Forge handler entry point.
 * Primary sync and admin APIs run via Forge Remote endpoints in manifest.yml.
 */
export async function handler() {
  return { status: 'ok' };
}
