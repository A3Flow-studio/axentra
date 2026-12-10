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
  EMAIL_PROVIDER: z.string().default('resend'),
  EMAIL_API_KEY: z.string().default(''),
  EMAIL_FROM: z.string().default('no-reply@example.com'),
});

export const env = envSchema.parse(process.env);
