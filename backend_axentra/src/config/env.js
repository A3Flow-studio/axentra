import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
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

export const env = envSchema.parse(process.env);
