/**
 * Validates httpOnly portal session cookie and ensures user belongs to tenant :slug (Task I01).
 */
export async function requireSession(req, res, next) {
  // TODO(I01): Hash session cookie token, look up active session, attach req.clientUser & req.tenant
  return res.status(401).json({ error: 'Authentication required' });
}
