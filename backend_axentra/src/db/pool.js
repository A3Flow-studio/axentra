import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const { Pool } = pg;

export function shouldUseSsl(connectionString, nodeEnv, override = process.env.DATABASE_SSL) {
  // Explicit switch wins (e.g. DATABASE_SSL=false for a local production-mode run or an internal DB without TLS).
  if (override === 'false' || override === '0') return false;
  if (override === 'true' || override === '1') return true;
  if (nodeEnv === 'production') return true;
  if (typeof connectionString !== 'string') return false;
  return (
    connectionString.includes('.render.com') ||
    connectionString.includes('sslmode=require')
  );
}

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: shouldUseSsl(env.DATABASE_URL, env.NODE_ENV)
    ? { rejectUnauthorized: false }
    : false,
});

// An idle client dropped by the server (restart, failover) emits 'error' on the pool; without a
// listener that is an uncaught exception and the whole process dies.
pool.on('error', (err) => {
  logger.error({ message: err?.message, code: err?.code }, 'Idle PostgreSQL client error');
});

export async function query(text, params = []) {
  return pool.query(text, params);
}
