/**
 * Rate limiting middleware for login attempts per IP/email (Task I03)
 * and daily/hourly AI usage guards (Task A04).
 */
export function rateLimit({ windowMs = 60_000, max = 20 } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(key) || { count: 0, resetAt: now + windowMs };

    if (now > record.resetAt) {
      record.count = 0;
      record.resetAt = now + windowMs;
    }

    record.count += 1;
    hits.set(key, record);

    if (record.count > max) {
      return res.status(429).json({ error: 'Too many requests, please try again later.' });
    }

    return next();
  };
}
