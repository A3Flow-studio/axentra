import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { createPortalService } from '../src/services/portal.service.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryPublicInfoDb() {
  const tenants = [
    {
      id: 1,
      cloud_id: 'secret-cloud-id',
      slug: 'nusa',
      portal_title: 'Nusa Support Portal',
      default_language: 'id',
      demo_mode: true,
    },
    {
      id: 2,
      cloud_id: 'secret-cloud-id-2',
      slug: 'site-e34dce86d6',
      portal_title: null,
      default_language: 'en',
      demo_mode: false,
    },
  ];

  return {
    async queryFn(sql, params = []) {
      if (sql.includes('FROM tenants') && sql.includes('LOWER(slug) = $1')) {
        const [cleanSlug] = params;
        const found = tenants.find((t) => t.slug.toLowerCase() === String(cleanSlug).toLowerCase());
        return {
          rows: found
            ? [
                {
                  slug: found.slug,
                  portal_title: found.portal_title,
                  default_language: found.default_language,
                  demo_mode: found.demo_mode,
                },
              ]
            : [],
        };
      }
      throw new Error(`Unexpected SQL in portalPublicInfo test: ${sql}`);
    },
  };
}

test('GET /portal/:slug/public-info returns public metadata for registered tenant and 404 for unknown slug', async () => {
  const db = createInMemoryPublicInfoDb();
  const portalService = createPortalService({ queryFn: db.queryFn });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', createPortalRouter({ portalService }));
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const resNusa = await fetch(`${baseUrl}/portal/nusa/public-info`);
    assert.equal(resNusa.status, 200);
    const bodyNusa = await resNusa.json();
    assert.deepEqual(bodyNusa, {
      slug: 'nusa',
      portalTitle: 'Nusa Support Portal',
      defaultLanguage: 'id',
      demoMode: true,
    });
    assert.equal('cloud_id' in bodyNusa, false);
    assert.equal('id' in bodyNusa, false);

    const resSite = await fetch(`${baseUrl}/portal/SITE-E34DCE86D6/public-info`);
    assert.equal(resSite.status, 200);
    const bodySite = await resSite.json();
    assert.deepEqual(bodySite, {
      slug: 'site-e34dce86d6',
      portalTitle: null,
      defaultLanguage: 'en',
      demoMode: false,
    });

    const resUnknown = await fetch(`${baseUrl}/portal/manusia/public-info`);
    assert.equal(resUnknown.status, 404);
    const bodyUnknown = await resUnknown.json();
    assert.deepEqual(bodyUnknown, { error: 'Portal not found' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
