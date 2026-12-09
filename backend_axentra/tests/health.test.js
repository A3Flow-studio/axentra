import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createHealthRouter } from '../src/routes/health.routes.js';

async function startServer(router) {
  const app = express();
  app.use('/health', router);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('H06: GET /health and GET /health/db return ok when SELECT 1 succeeds', async () => {
  const seenSql = [];
  const router = createHealthRouter({
    queryFn: async (sql) => {
      seenSql.push(sql);
      return { rows: [{ '?column?': 1 }] };
    },
  });

  const { baseUrl, close } = await startServer(router);
  try {
    const resHealth = await fetch(`${baseUrl}/health`);
    assert.equal(resHealth.status, 200);
    assert.deepEqual(await resHealth.json(), { status: 'ok', service: 'axentra-backend' });

    const resDb = await fetch(`${baseUrl}/health/db`);
    assert.equal(resDb.status, 200);
    assert.deepEqual(await resDb.json(), { status: 'ok', service: 'axentra-backend', db: 'ok' });
    assert.deepEqual(seenSql, ['SELECT 1']);
  } finally {
    await close();
  }
});

test('H06: GET /health/db returns 503 without leaking connection details when DB fails', async () => {
  const router = createHealthRouter({
    queryFn: async () => {
      throw new Error('password authentication failed for postgres://secret');
    },
  });

  const { baseUrl, close } = await startServer(router);
  try {
    const resDb = await fetch(`${baseUrl}/health/db`);
    assert.equal(resDb.status, 503);
    const body = await resDb.json();
    assert.deepEqual(body, { status: 'error', service: 'axentra-backend', db: 'unavailable' });
    assert.equal(JSON.stringify(body).includes('secret'), false);
  } finally {
    await close();
  }
});
