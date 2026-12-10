import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { pruneExpiredMap, startMapPruner } from '../src/utils/expiringMap.js';
import { pool } from '../src/db/pool.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { createAudienceFilter } from '../src/services/audienceFilter.service.js';
import { createPortalService } from '../src/services/portal.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

test('Q02: pool config enforces connection bounds and timeouts', () => {
  assert.equal(pool.options.max, 15);
  assert.equal(pool.options.idleTimeoutMillis, 30_000);
  assert.equal(pool.options.connectionTimeoutMillis, 5_000);
});

test('Q02: pruneExpiredMap and startMapPruner evict stale entries and cap map growth', () => {
  const store = new Map([
    ['expired-1', { count: 2, resetAt: 1000 }],
    ['expired-2', { count: 1, resetAt: 2000 }],
    ['active-1', { count: 1, resetAt: 5000 }],
  ]);

  const removed = pruneExpiredMap(store, 2500, 100);
  assert.equal(removed, 2);
  assert.equal(store.size, 1);
  assert.equal(store.has('active-1'), true);

  // Hard cap protection against unbounded distinct keys
  for (let i = 0; i < 15; i += 1) {
    store.set(`flood-${i}`, { count: 1, resetAt: 99_999 });
  }
  pruneExpiredMap(store, 2500, 10);
  assert.ok(store.size < 10);

  const timer = startMapPruner([store], { intervalMs: 5000, now: () => 2500 });
  assert.equal(typeof timer.unref, 'function');
  clearInterval(timer);
});

test('Q02: handles 20 concurrent users hitting /home, /search, and /articles/:id without errors', async () => {
  const articles = [
    {
      id: 1,
      tenant_id: 1,
      title: 'Cara reset password',
      body_text: 'Buka portal dan klik Send magic link.',
      raw_labels: ['aud-all'],
      source_updated_at: '2026-12-08T10:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
    },
    {
      id: 2,
      tenant_id: 1,
      title: 'Panduan VPN Kantor Alfa',
      body_text: 'Unduh vpn-alfa.conf lalu aktifkan MFA.',
      raw_labels: ['aud-org-alfa'],
      source_updated_at: '2026-12-08T11:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
    },
  ];

  const queryFn = async (sql) => {
    if (sql.includes('FROM client_orgs')) return { rows: [{ code: 'alfa', name: 'PT Alfa' }] };
    if (sql.includes('FROM requests')) return { rows: [] };
    if (sql.includes('FROM article_feedback')) return { rows: [] };
    if (sql.includes('INSERT INTO access_log')) return { rows: [] };
    if (sql.includes('FROM articles a') && sql.includes('a.id = $2')) return { rows: [articles[0]] };
    if (sql.includes('FROM articles a')) return { rows: articles };
    return { rows: [] };
  };

  const audienceFilter = createAudienceFilter({ queryFn });
  const portalService = createPortalService({ queryFn, audienceFilter });

  const router = createPortalRouter({
    requireSessionMiddleware: (req, _res, next) => {
      req.tenant = { id: 1, slug: 'nusa', portalTitle: 'Nusa Support', defaultLanguage: 'id' };
      req.clientUser = { id: 101, email: 'bima@alfa.example', name: 'Bima', orgIds: [10] };
      next();
    },
    portalService,
  });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const endpoints = ['/portal/nusa/home', '/portal/nusa/search?q=vpn', '/portal/nusa/articles/1'];
    const requests = Array.from({ length: 60 }, (_, idx) =>
      fetch(`${baseUrl}${endpoints[idx % endpoints.length]}`).then(async (res) => {
        await res.json();
        return res.status;
      })
    );
    const statuses = await Promise.all(requests);
    assert.equal(statuses.length, 60);
    assert.ok(statuses.every((s) => s === 200));
  } finally {
    await new Promise((r) => server.close(r));
  }
});
