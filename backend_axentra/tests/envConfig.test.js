import test from 'node:test';
import assert from 'node:assert/strict';
import { collectProductionConfigProblems } from '../src/config/env.js';

const goodConfig = {
  FORGE_APP_ID: 'app-id',
  TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  CORS_ORIGIN: 'https://portal.example.com',
  PORTAL_BASE_URL: 'https://portal.example.com',
  DATABASE_URL: 'postgres://u:p@db.example.com:5432/axentra',
  EMAIL_PROVIDER: 'resend',
  EMAIL_API_KEY: 're_real_key',
};

test('production config: a complete config has no problems', () => {
  assert.deepEqual(collectProductionConfigProblems(goodConfig), []);
});

test('production config: reports every missing or insecure setting', () => {
  const problems = collectProductionConfigProblems({
    ...goodConfig,
    FORGE_APP_ID: '',
    TOKEN_ENCRYPTION_KEY: 'short',
    CORS_ORIGIN: 'http://localhost:5173',
    PORTAL_BASE_URL: 'http://127.0.0.1:5173',
    DATABASE_URL: 'postgres://postgres:dev@localhost:5432/axentra',
    EMAIL_API_KEY: 'replace-with-email-api-key',
  });
  assert.equal(problems.length, 6);
});

test('production config: console email provider does not require an API key', () => {
  assert.deepEqual(
    collectProductionConfigProblems({ ...goodConfig, EMAIL_PROVIDER: 'console', EMAIL_API_KEY: '' }),
    []
  );
});
