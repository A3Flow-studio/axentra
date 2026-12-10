import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

function shouldUseSsl(connectionString, nodeEnv) {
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

export async function query(text, params = []) {
  return pool.query(text, params);
}
