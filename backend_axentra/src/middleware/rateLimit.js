import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { pruneExpiredMap, startMapPruner } from '../utils/expiringMap.js';

export const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_RATE_LIMIT_MAX = 5; // per email
// Per IP the ceiling is much higher: a whole client office (or a shared proxy) sits behind one address.
export const LOGIN_RATE_LIMIT_IP_MAX = 60;
export const REQUEST_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const REQUEST_RATE_LIMIT_MAX = env.PORTAL_REQUEST_HOURLY_LIMIT;
export const NEUTRAL_RATE_LIMIT_MESSAGE =
  'Too many sign-in requests. Please wait a few minutes and try again.';

const defaultLogger = {
  warn(meta, msg) {
    console.warn(JSON.stringify({ level: 'warn', msg, ...meta }));
  },
};

function hashForLog(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 12);
}

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function extractClientIp(req) {
  if (req.ip) return String(req.ip);
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function recordHit(store, key, windowMs, currentTime) {
  if (store.size >= 1000) {
    pruneExpiredMap(store, currentTime);
  }
  let entry = store.get(key);
  if (!entry || currentTime >= entry.resetAt) {
    entry = { count: 0, resetAt: currentTime + windowMs };
  }
  entry.count += 1;
  store.set(key, entry);
  return entry;
}

/**
 * Generic sliding/fixed-window rate limiter middleware.
 */
export function rateLimit({
  windowMs = 60_000,
  max = 20,
  keyGenerator = (req) => extractClientIp(req),
  message = 'Too many requests, please try again later.',
  code = undefined,
  now = () => Date.now(),
  log = defaultLogger,
  pruneIntervalMs = windowMs,
} = {}) {
  const hits = new Map();
  startMapPruner([hits], { intervalMs: pruneIntervalMs, now });

  return (req, res, next) => {
    const currentTime = now();
    const key = keyGenerator(req);
    const entry = recordHit(hits, key, windowMs, currentTime);
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(retryAfterSec));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(retryAfterSec));
      log.warn({ key: hashForLog(key), count: entry.count, max, retryAfterSec }, 'Rate limit exceeded');
      return res.status(429).json(
        code ? { error: message, code, retryAfterSec } : { error: message }
      );
    }

    return next();
  };
}

/**
 * Task I03: Login magic-link rate limiter.
 * Enforces max 5 requests per 15 minutes per normalized email and a looser ceiling per client IP.
 * Always returns an identical neutral 429 response without leaking whether an email exists.
 */
export function createLoginRateLimiter({
  windowMs = LOGIN_RATE_LIMIT_WINDOW_MS,
  max = LOGIN_RATE_LIMIT_MAX,
  ipMax = LOGIN_RATE_LIMIT_IP_MAX,
  now = () => Date.now(),
  log = defaultLogger,
  pruneIntervalMs = windowMs,
} = {}) {
  const ipHits = new Map();
  const emailHits = new Map();
  startMapPruner([ipHits, emailHits], { intervalMs: pruneIntervalMs, now });

  return (req, res, next) => {
    const currentTime = now();
    const ip = extractClientIp(req);
    const email = normalizeEmail(req.body?.email);
    const slug = req.params?.slug || 'unknown';

    const ipEntry = recordHit(ipHits, ip, windowMs, currentTime);
    const emailEntry = email ? recordHit(emailHits, email, windowMs, currentTime) : null;

    const ipExceeded = ipEntry.count > ipMax;
    const emailExceeded = Boolean(emailEntry && emailEntry.count > max);

    const effectiveRemaining = Math.max(
      0,
      Math.min(ipMax - ipEntry.count, emailEntry ? max - emailEntry.count : max)
    );
    const effectiveResetAt = Math.max(ipEntry.resetAt, emailEntry ? emailEntry.resetAt : 0);
    const retryAfterSec = Math.max(1, Math.ceil((effectiveResetAt - currentTime) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(effectiveRemaining));
    res.setHeader('RateLimit-Reset', String(retryAfterSec));

    if (ipExceeded || emailExceeded) {
      res.setHeader('Retry-After', String(retryAfterSec));
      log.warn(
        {
          event: 'login_rate_limit_exceeded',
          slug,
          ip,
          emailHash: email ? hashForLog(email) : null,
          ipExceeded,
          emailExceeded,
          ipCount: ipEntry.count,
          emailCount: emailEntry ? emailEntry.count : 0,
          max,
          retryAfterSec,
        },
        'Login magic-link rate limit exceeded'
      );
      return res.status(429).json({ error: NEUTRAL_RATE_LIMIT_MESSAGE });
    }

    return next();
  };
}

/**
 * Task J05: Portal JSM request creation rate limiter.
 * Enforces max support requests per hour per authenticated portal user (or client IP fallback).
 */
export function createRequestRateLimiter({
  windowMs = REQUEST_RATE_LIMIT_WINDOW_MS,
  max = REQUEST_RATE_LIMIT_MAX,
  now = () => Date.now(),
  log = defaultLogger,
} = {}) {
  return rateLimit({
    windowMs,
    max,
    now,
    log,
    keyGenerator: (req) =>
      `req:${req.tenant?.id ?? 'unknown'}:${req.clientUser?.id ?? extractClientIp(req)}`,
    message: 'Hourly support request limit reached. Please wait before submitting another request.',
    code: 'REQUEST_RATE_LIMITED',
  });
}
