import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  AtlassianApiError,
  createJsmRequest,
  fetchConfluencePageLabels,
  fetchConfluencePages,
  fetchConfluenceSpaces,
  fetchJsmOrganizations,
  fetchJsmOrgUsers,
  fetchJsmRequestTypes,
  fetchJsmServiceDesks,
  resolveNextPageUrl,
  resolveProductBaseUrl,
} from '../src/clients/atlassian.client.js';
import { createVerifyFit, FORGE_FIT_ISSUER } from '../src/middleware/verifyFit.js';
import { htmlToPlainText } from '../src/services/htmlToText.service.js';

async function startServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('resolveProductBaseUrl: normalizes /ex/jira and /ex/confluence gateway URLs', () => {
  assert.equal(
    resolveProductBaseUrl({
      apiBaseUrl: 'https://api.atlassian.com/ex/jira/cloud-123/',
      product: 'confluence',
    }),
    'https://api.atlassian.com/ex/confluence/cloud-123'
  );
  assert.equal(
    resolveProductBaseUrl({
      apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-123',
      product: 'jira',
    }),
    'https://api.atlassian.com/ex/jira/cloud-123'
  );
  assert.equal(
    resolveProductBaseUrl({ cloudId: 'cloud-123', product: 'confluence' }),
    'https://api.atlassian.com/ex/confluence/cloud-123'
  );
});

test('resolveNextPageUrl: preserves /ex/confluence/{cloudId} prefix on cursor links', () => {
  assert.equal(
    resolveNextPageUrl(
      'https://api.atlassian.com/ex/confluence/cloud-123',
      '/wiki/api/v2/spaces/1001/pages?cursor=abc'
    ),
    'https://api.atlassian.com/ex/confluence/cloud-123/wiki/api/v2/spaces/1001/pages?cursor=abc'
  );
  assert.equal(
    resolveNextPageUrl(
      'https://api.atlassian.com/ex/confluence/cloud-123',
      '/ex/confluence/cloud-123/wiki/api/v2/spaces/1001/pages?cursor=abc'
    ),
    'https://api.atlassian.com/ex/confluence/cloud-123/wiki/api/v2/spaces/1001/pages?cursor=abc'
  );
});

test('Confluence client (Task S3): fetches spaces, paginated pages with storage body, and labels', async () => {
  const seenAuth = [];
  const mockConfluence = express();

  mockConfluence.use((req, res, next) => {
    seenAuth.push(req.headers.authorization);
    if (req.headers.authorization !== 'Bearer sys-token-secret') {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    return next();
  });

  mockConfluence.get('/wiki/api/v2/spaces', (_req, res) => {
    res.json({
      results: [
        { id: '1001', key: 'KB', name: 'Panduan Klien', type: 'global', status: 'current' },
      ],
      _links: {},
    });
  });

  mockConfluence.get('/wiki/api/v2/spaces/1001/pages', (req, res) => {
    assert.equal(req.query['body-format'], 'storage');
    assert.equal(req.query.status, 'current');

    if (!req.query.cursor) {
      return res.json({
        results: [
          {
            id: 'p1',
            title: 'Cara reset password',
            status: 'current',
            version: { number: 2, createdAt: '2026-12-05T10:00:00Z' },
            body: { storage: { value: '<p>Buka portal lalu klik <strong>Lupa Password</strong>.</p>' } },
          },
        ],
        _links: { next: '/wiki/api/v2/spaces/1001/pages?body-format=storage&status=current&cursor=page2' },
      });
    }

    assert.equal(req.query.cursor, 'page2');
    return res.json({
      results: [
        {
          id: 'p2',
          title: 'Konfigurasi VPN Alfa',
          status: 'current',
          version: { number: 1, createdAt: '2026-12-06T10:00:00Z' },
          body: { storage: { value: '<p>Gunakan gateway vpn.alfa.example</p>' } },
        },
      ],
      _links: {},
    });
  });

  mockConfluence.get('/wiki/api/v2/pages/p1/labels', (_req, res) => {
    res.json({
      results: [{ id: '1', name: 'aud-all' }, { id: '2', name: 'faq' }],
      _links: {},
    });
  });

  mockConfluence.get('/wiki/api/v2/pages/forbidden/labels', (_req, res) => {
    res.status(403).json({ message: 'Missing scope read:label:confluence' });
  });

  const { baseUrl, close } = await startServer(mockConfluence);
  try {
    const spaces = await fetchConfluenceSpaces({ apiBaseUrl: baseUrl, systemToken: 'sys-token-secret' });
    assert.deepEqual(spaces, [
      { id: '1001', key: 'KB', name: 'Panduan Klien', type: 'global', status: 'current' },
    ]);

    const pages = await fetchConfluencePages({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      spaceId: '1001',
    });
    assert.equal(pages.length, 2);
    assert.equal(pages[0].title, 'Cara reset password');
    assert.equal(pages[1].title, 'Konfigurasi VPN Alfa');

    const labels = await fetchConfluencePageLabels({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      pageId: 'p1',
    });
    assert.deepEqual(labels, ['aud-all', 'faq']);

    await assert.rejects(
      () =>
        fetchConfluencePageLabels({
          apiBaseUrl: baseUrl,
          systemToken: 'sys-token-secret',
          pageId: 'forbidden',
        }),
      (err) => {
        assert.ok(err instanceof AtlassianApiError);
        assert.equal(err.status, 403);
        assert.equal(err.message.includes('sys-token-secret'), false);
        return true;
      }
    );

    assert.ok(seenAuth.every((header) => header === 'Bearer sys-token-secret'));
  } finally {
    await close();
  }
});

test('Confluence spike route pattern (Task S3): verifies FIT + systemToken and returns title, labels, 200-char preview', async () => {
  const longBody = `<p>${'Panduan lengkap '.repeat(30)}</p>`;
  const mockConfluence = express();
  mockConfluence.get('/wiki/api/v2/spaces', (_req, res) => {
    res.json({ results: [{ id: '1001', key: 'KB', name: 'Panduan Klien' }], _links: {} });
  });
  mockConfluence.get('/wiki/api/v2/spaces/1001/pages', (_req, res) => {
    res.json({
      results: [{ id: 'p1', title: 'Panduan Awal', body: { storage: { value: longBody } } }],
      _links: {},
    });
  });
  mockConfluence.get('/wiki/api/v2/pages/p1/labels', (_req, res) => {
    res.json({ results: [{ name: 'aud-all' }], _links: {} });
  });

  const { baseUrl: confluenceUrl, close: closeConfluence } = await startServer(mockConfluence);
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'k1';
  jwk.alg = 'RS256';
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const appId = 'ari:cloud:ecosystem::app/39d2f04c-e6bd-4595-a961-0b8ac388d611';

  const app = express();
  app.post(
    '/forge/spike/confluence',
    createVerifyFit({ getAppId: () => appId, jwks }),
    async (req, res, next) => {
      try {
        const systemToken = req.headers['x-forge-oauth-system'];
        const spaces = await fetchConfluenceSpaces({
          apiBaseUrl: req.forgeContext.apiBaseUrl,
          systemToken,
        });
        const space = spaces.find((s) => s.name === 'Panduan Klien');
        const pages = await fetchConfluencePages({
          apiBaseUrl: req.forgeContext.apiBaseUrl,
          systemToken,
          spaceId: space.id,
        });
        const labels = await fetchConfluencePageLabels({
          apiBaseUrl: req.forgeContext.apiBaseUrl,
          systemToken,
          pageId: pages[0].id,
        });
        res.json({
          ok: true,
          cloudId: req.forgeContext.cloudId,
          samplePage: {
            title: pages[0].title,
            labels,
            bodyPreview200: htmlToPlainText(pages[0].bodyStorage).slice(0, 200),
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  const { baseUrl: apiBase, close: closeApp } = await startServer(app);
  try {
    const now = Math.floor(Date.now() / 1000);
    const fit = await new SignJWT({
      app: { id: appId, apiBaseUrl: confluenceUrl },
      context: { cloudId: 'cloud-xyz' },
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(FORGE_FIT_ISSUER)
      .setAudience(appId)
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);

    const resp = await fetch(`${apiBase}/forge/spike/confluence`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fit}`,
        'x-forge-oauth-system': 'sys-token-secret',
      },
    });
    assert.equal(resp.status, 200);
    const data = await resp.json();
    assert.equal(data.cloudId, 'cloud-xyz');
    assert.equal(data.samplePage.title, 'Panduan Awal');
    assert.deepEqual(data.samplePage.labels, ['aud-all']);
    assert.equal(data.samplePage.bodyPreview200.length, 200);
  } finally {
    await closeApp();
    await closeConfluence();
  }
});

test('JSM client (Task S4): fetches service desks, paginated organizations, and org users with email normalization', async () => {
  const mockJsm = express();

  mockJsm.use((req, res, next) => {
    if (req.headers.authorization !== 'Bearer sys-token-secret') {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    return next();
  });

  mockJsm.get('/rest/servicedeskapi/servicedesk', (_req, res) => {
    res.json({
      isLastPage: true,
      values: [{ id: '10', projectId: '10001', projectName: 'Support', projectKey: 'SUP' }],
    });
  });

  mockJsm.get('/rest/servicedeskapi/servicedesk/10/organization', (req, res) => {
    const start = Number(req.query.start || 0);
    if (start === 0) {
      return res.json({
        start: 0,
        limit: 50,
        isLastPage: false,
        values: [{ id: '1', name: 'Alfa' }],
      });
    }
    assert.equal(start, 1);
    return res.json({
      start: 1,
      limit: 50,
      isLastPage: true,
      values: [{ id: '2', name: 'Beta' }],
    });
  });

  mockJsm.get('/rest/servicedeskapi/organization/1/user', (_req, res) => {
    res.json({
      isLastPage: true,
      values: [
        {
          accountId: 'acc-1',
          emailAddress: 'Bima@Alfa.com ',
          displayName: 'Bima Alfa',
          active: true,
        },
      ],
    });
  });

  mockJsm.get('/rest/servicedeskapi/organization/forbidden/user', (_req, res) => {
    res.status(403).json({ errorMessage: 'User does not have permission' });
  });

  const { baseUrl, close } = await startServer(mockJsm);
  try {
    const desks = await fetchJsmServiceDesks({ apiBaseUrl: baseUrl, systemToken: 'sys-token-secret' });
    assert.deepEqual(desks, [
      { id: '10', projectId: '10001', projectName: 'Support', projectKey: 'SUP' },
    ]);

    const orgs = await fetchJsmOrganizations({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      serviceDeskId: '10',
    });
    assert.deepEqual(orgs, [
      { id: '1', name: 'Alfa' },
      { id: '2', name: 'Beta' },
    ]);

    const users = await fetchJsmOrgUsers({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      organizationId: '1',
    });
    assert.deepEqual(users, [
      {
        accountId: 'acc-1',
        emailAddress: 'bima@alfa.com',
        displayName: 'Bima Alfa',
        active: true,
      },
    ]);

    await assert.rejects(
      () =>
        fetchJsmOrgUsers({
          apiBaseUrl: baseUrl,
          systemToken: 'sys-token-secret',
          organizationId: 'forbidden',
        }),
      (err) => {
        assert.ok(err instanceof AtlassianApiError);
        assert.equal(err.status, 403);
        return true;
      }
    );
  } finally {
    await close();
  }
});

test('JSM spike route pattern (Task S4): fetches organizations and members when FIT + systemToken are valid', async () => {
  const mockJsm = express();
  mockJsm.get('/rest/servicedeskapi/servicedesk', (_req, res) => {
    res.json({ isLastPage: true, values: [{ id: '10', projectKey: 'SUP', projectName: 'Support' }] });
  });
  mockJsm.get('/rest/servicedeskapi/organization', (_req, res) => {
    res.json({ isLastPage: true, values: [{ id: '1', name: 'Alfa' }] });
  });
  mockJsm.get('/rest/servicedeskapi/organization/1/user', (_req, res) => {
    res.json({
      isLastPage: true,
      values: [{ accountId: 'acc-1', emailAddress: 'bima@alfa.com', displayName: 'Bima', active: true }],
    });
  });

  const { baseUrl: jsmUrl, close: closeJsm } = await startServer(mockJsm);
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'k1';
  jwk.alg = 'RS256';
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const appId = 'ari:cloud:ecosystem::app/39d2f04c-e6bd-4595-a961-0b8ac388d611';

  const app = express();
  app.post(
    '/forge/spike/jsm',
    createVerifyFit({ getAppId: () => appId, jwks }),
    async (req, res, next) => {
      try {
        const systemToken = req.headers['x-forge-oauth-system'];
        const organizations = await fetchJsmOrganizations({
          apiBaseUrl: req.forgeContext.apiBaseUrl,
          systemToken,
        });
        const members = await fetchJsmOrgUsers({
          apiBaseUrl: req.forgeContext.apiBaseUrl,
          systemToken,
          organizationId: organizations[0].id,
        });
        res.json({ ok: true, cloudId: req.forgeContext.cloudId, organizations, members });
      } catch (err) {
        next(err);
      }
    }
  );

  const { baseUrl: apiBase, close: closeApp } = await startServer(app);
  try {
    const now = Math.floor(Date.now() / 1000);
    const fit = await new SignJWT({
      app: { id: appId, apiBaseUrl: jsmUrl },
      context: { cloudId: 'cloud-xyz' },
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(FORGE_FIT_ISSUER)
      .setAudience(appId)
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(privateKey);

    const resp = await fetch(`${apiBase}/forge/spike/jsm`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fit}`,
        'x-forge-oauth-system': 'sys-token-secret',
      },
    });
    assert.equal(resp.status, 200);
    const data = await resp.json();
    assert.equal(data.cloudId, 'cloud-xyz');
    assert.deepEqual(data.organizations, [{ id: '1', name: 'Alfa' }]);
    assert.equal(data.members[0].emailAddress, 'bima@alfa.com');
  } finally {
    await closeApp();
    await closeJsm();
  }
});

test('JSM request client (Task S5): fetches request types, creates request with raiseOnBehalfOf, and falls back when portal-only rejects', async () => {
  const capturedRequests = [];
  const mockJsm = express();
  mockJsm.use(express.json());

  mockJsm.get('/rest/servicedeskapi/servicedesk/10/requesttype', (_req, res) => {
    res.json({
      isLastPage: true,
      values: [{ id: '101', name: 'Get IT help', description: 'General IT support', helpText: 'Ask here' }],
    });
  });

  mockJsm.post('/rest/servicedeskapi/request', (req, res) => {
    capturedRequests.push(req.body);
    const { serviceDeskId, requestTypeId, raiseOnBehalfOf } = req.body;
    if (raiseOnBehalfOf === 'portal-only-rejected') {
      return res.status(403).json({ errorMessage: 'Cannot raise request on behalf of portal-only customer' });
    }

    if (raiseOnBehalfOf === 'acc-1') {
      return res.status(201).json({
        issueId: '10051',
        issueKey: 'SUP-101',
        serviceDeskId,
        requestTypeId,
        currentStatus: { status: 'Waiting for support' },
        reporter: { accountId: 'acc-1' },
      });
    }

    return res.status(201).json({
      issueId: '10052',
      issueKey: 'SUP-102',
      serviceDeskId,
      requestTypeId,
      currentStatus: { status: 'Waiting for support' },
      reporter: { accountId: 'app-system-user' },
    });
  });

  const { baseUrl, close } = await startServer(mockJsm);
  try {
    const requestTypes = await fetchJsmRequestTypes({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      serviceDeskId: '10',
    });
    assert.deepEqual(requestTypes, [
      { id: '101', name: 'Get IT help', description: 'General IT support', helpText: 'Ask here' },
    ]);

    const direct = await createJsmRequest({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      serviceDeskId: '10',
      requestTypeId: '101',
      summary: 'VPN issue',
      description: 'Cannot connect to VPN',
      raiseOnBehalfOf: 'acc-1',
      reporterName: 'Bima',
      reporterEmail: 'bima@alfa.com',
    });
    assert.equal(direct.issueKey, 'SUP-101');
    assert.equal(direct.reporterAccountId, 'acc-1');
    assert.equal(direct.usedFallback, false);

    const fallback = await createJsmRequest({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      serviceDeskId: '10',
      requestTypeId: '101',
      summary: 'Portal-only issue',
      description: 'Need password help',
      raiseOnBehalfOf: 'portal-only-rejected',
      reporterName: 'Cici',
      reporterEmail: 'cici@beta.com',
    });
    assert.equal(fallback.issueKey, 'SUP-102');
    assert.equal(fallback.reporterAccountId, 'app-system-user');
    assert.equal(fallback.usedFallback, true);
    assert.equal(fallback.fallbackReason, 'raiseOnBehalfOf rejected with HTTP 403');
    const fallbackSentBody = capturedRequests[capturedRequests.length - 1];
    assert.equal('raiseOnBehalfOf' in fallbackSentBody, false);
    assert.match(fallbackSentBody.requestFieldValues.description, /^Reported on behalf of: Cici \(cici@beta\.com\)/);
  } finally {
    await close();
  }
});

test('B05: Confluence client retries 429 with Retry-After and caps fetched pages at maxPages', async () => {
  let pageAttempts = 0;
  const delays = [];
  const mockConfluence = express();

  mockConfluence.get('/wiki/api/v2/spaces/77/pages', (req, res) => {
    pageAttempts += 1;
    if (pageAttempts === 1) {
      res.setHeader('Retry-After', '1');
      return res.status(429).json({ message: 'Rate limited' });
    }
    if (!req.query.cursor) {
      return res.json({
        results: [
          { id: '1', title: 'Page 1', version: { number: 1 }, body: { storage: { value: '<p>One</p>' } } },
          { id: '2', title: 'Page 2', version: { number: 1 }, body: { storage: { value: '<p>Two</p>' } } },
        ],
        _links: { next: '/wiki/api/v2/spaces/77/pages?cursor=page2' },
      });
    }
    return res.json({
      results: [
        { id: '3', title: 'Page 3', version: { number: 1 }, body: { storage: { value: '<p>Three</p>' } } },
        { id: '4', title: 'Page 4', version: { number: 1 }, body: { storage: { value: '<p>Four</p>' } } },
      ],
      _links: {},
    });
  });

  const { baseUrl, close } = await startServer(mockConfluence);
  try {
    const pages = await fetchConfluencePages({
      apiBaseUrl: baseUrl,
      systemToken: 'sys-token-secret',
      spaceId: '77',
      maxPages: 3,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    });

    assert.equal(pageAttempts, 3);
    assert.deepEqual(delays, [1000]);
    assert.deepEqual(
      pages.map((p) => p.id),
      ['1', '2', '3']
    );
  } finally {
    await close();
  }
});
