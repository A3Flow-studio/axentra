import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  // Reverse proxies in front of the app: 1 = Render only; 2 = Vercel rewrite -> Render (client IP is one hop further).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).default('postgres://postgres:dev@localhost:5432/axentra'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  PORTAL_BASE_URL: z.string().default('http://localhost:5173'),
  FORGE_APP_ID: z.string().default(''),
  TOKEN_ENCRYPTION_KEY: z.string().default(''),
  SESSION_SECRET: z.string().default('dev-session-secret'),
  LLM_PROVIDER: z.string().default('openai'),
  LLM_API_KEY: z.string().default(''),
  LLM_BASE_URL: z.string().default(''),
  LLM_MODEL: z.string().default(''),
  LLM_MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(25),
  LLM_ESTIMATED_COST_PER_QUESTION_USD: z.coerce.number().positive().default(0.003),
  LLM_GLOBAL_MONTHLY_QUESTION_LIMIT: z.coerce.number().int().min(0).default(0),
  LLM_ALERT_THRESHOLD_PERCENT: z.coerce.number().min(1).max(100).default(80),
  AI_TENANT_DAILY_DEFAULT_LIMIT: z.coerce.number().int().min(0).default(200),
  AI_USER_HOURLY_LIMIT: z.coerce.number().int().min(1).default(20),
  PORTAL_REQUEST_HOURLY_LIMIT: z.coerce.number().int().min(1).default(10),
  SYNC_MAX_ARTICLES_PER_TENANT: z.coerce.number().int().min(1).default(200),
  SYNC_MAX_ARTICLE_CHARS: z.coerce.number().int().min(500).default(20000),
  SYNC_MAX_RAW_HTML_CHARS: z.coerce.number().int().min(1000).default(500000),
  COST_ALERT_EMAIL: z.string().default(''),
  COST_ALERT_WEBHOOK_URL: z.string().default(''),
  EMAIL_PROVIDER: z.string().default('resend'),
  EMAIL_API_KEY: z.string().default(''),
  EMAIL_FROM: z.string().default('no-reply@example.com'),
});

const parsedEnv = envSchema.parse(process.env);

const LOCALHOST_PATTERN = /localhost|127\.0\.0\.1/i;

/**
 * Returns the list of misconfigurations that must stop a production boot.
 * Kept separate from parsing so it can be unit tested without touching process.env.
 */
export function collectProductionConfigProblems(config) {
  const problems = [];
  if (!config.FORGE_APP_ID.trim()) {
    problems.push('FORGE_APP_ID is required (FIT verification rejects every call without it)');
  }
  if (!/^[0-9a-fA-F]{64}$/.test(config.TOKEN_ENCRYPTION_KEY.trim())) {
    problems.push('TOKEN_ENCRYPTION_KEY must be exactly 64 hex characters (no 0x prefix)');
  }
  if (LOCALHOST_PATTERN.test(config.CORS_ORIGIN)) {
    problems.push('CORS_ORIGIN must not point to localhost');
  }
  if (LOCALHOST_PATTERN.test(config.PORTAL_BASE_URL)) {
    problems.push('PORTAL_BASE_URL must not point to localhost (magic links would be unusable)');
  }
  if (LOCALHOST_PATTERN.test(config.DATABASE_URL)) {
    problems.push('DATABASE_URL must not point to localhost');
  }
  const provider = config.EMAIL_PROVIDER.trim().toLowerCase();
  if (provider === 'resend' && (!config.EMAIL_API_KEY.trim() || config.EMAIL_API_KEY.startsWith('replace-with-'))) {
    problems.push('EMAIL_API_KEY is required when EMAIL_PROVIDER=resend');
  }
  return problems;
}

if (parsedEnv.NODE_ENV === 'production') {
  const problems = collectProductionConfigProblems(parsedEnv);
  if (problems.length > 0) {
    throw new Error(`Invalid production configuration:\n- ${problems.join('\n- ')}`);
  }
  if (!parsedEnv.LLM_API_KEY.trim()) {
    // Not fatal: the assistant degrades to search-only mode without an LLM key.
    console.warn(JSON.stringify({ level: 'warn', msg: 'LLM_API_KEY is empty; assistant will run in search_only mode' }));
  }
}

export const env = parsedEnv;
