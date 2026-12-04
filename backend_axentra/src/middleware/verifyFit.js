/**
 * Verifies Atlassian Forge Invocation Token (FIT) on /forge/* endpoints (Task B02).
 * Must reject requests without valid Bearer FIT or with mismatched appId.
 */
export async function verifyFit(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Forge Invocation Token' });
  }

  // TODO(B02): Verify JWT signature against Atlassian JWKS and assert appId === env.FORGE_APP_ID
  // Attach verified { cloudId, apiBaseUrl, accountId } to req.forgeContext
  return res.status(501).json({ error: 'FIT verification not implemented yet (Task B02)' });
}
