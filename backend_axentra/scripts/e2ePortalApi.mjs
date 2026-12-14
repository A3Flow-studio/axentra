/**
 * API-level end-to-end test for I05 + A06 against a real backend + Postgres.
 * Spawns the backend on PORT 3100 with EMAIL_PROVIDER=console, drives the
 * full portal flow with fetch, and asserts per-checklist results.
 *
 * Run: node --env-file-if-exists=.env scripts/e2ePortalApi.mjs
 * Exit code 0 = all PASS, 1 = any FAIL.
 */
import { spawn } from 'node:child_process';
import { query } from '../src/db/pool.js';

const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const SLUG = 'nusa';
const BIMA = 'bima@alfa.example';
const CICI = 'cici@beta.example';

let pass = 0;
let fail = 0;
const failures = [];
function sanitizeLogValue(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ');
}

function check(name, cond, extra = '') {
  if (cond) {
    pass += 1;
    console.log(`PASS  ${sanitizeLogValue(name)}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`FAIL  ${sanitizeLogValue(name)} ${sanitizeLogValue(extra)}`);
  }
}

// ---------- spawn backend ----------
const server = spawn(process.execPath, ['src/index.js'], {
  cwd: new URL('..', import.meta.url),
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'development',
    EMAIL_PROVIDER: 'console',
    PORTAL_BASE_URL: `http://localhost:${PORT}`,
    CORS_ORIGIN: `http://localhost:${PORT}`,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const magicLinks = [];
server.stdout.on('data', (buf) => {
  for (const line of String(buf).split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && obj.msg === 'dev magic link') magicLinks.push(obj);
    } catch {
      /* non-JSON log line */
    }
  }
});
server.stderr.on('data', () => {});
process.on('exit', () => server.kill());
process.on('SIGINT', () => {
  server.kill();
  process.exit(1);
});

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function resolveLocalTestUrl(path) {
  const raw = String(path ?? '');
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('..')) {
    throw new Error(`Invalid local test path: ${sanitizeLogValue(raw)}`);
  }
  const target = new URL(raw, BASE);
  if (target.origin !== BASE) {
    throw new Error(`Refused non-local test URL origin: ${target.origin}`);
  }
  return target;
}

// ---------- tiny cookie-jar client ----------
function makeClient() {
  let cookie = '';
  async function req(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(resolveLocalTestUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie') || '';
    const m = setCookie.match(/axentra_session=([^;]*)/);
    if (m) cookie = m[1] ? `axentra_session=${m[1]}` : '';
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { res, json };
  }
  return {
    get: (p) => req('GET', p),
    post: (p, b) => req('POST', p, b),
    clearCookie: () => {
      cookie = '';
    },
  };
}

async function login(client, email) {
  const before = magicLinks.length;
  const r = await client.post(`/portal/${SLUG}/auth/request-link`, { email });
  if (r.res.status !== 200 || r.json?.ok !== true) return false;
  for (let i = 0; i < 40; i++) {
    const found = magicLinks.slice(before).find((m) => m.email === email);
    if (found) {
      const u = new URL(found.magicLinkUrl);
      const token = u.searchParams.get('token');
      const v = await client.get(
        `/portal/${SLUG}/auth/verify?token=${encodeURIComponent(token)}`
      );
      return v.res.status === 200 && v.json?.ok === true;
    }
    await new Promise((x) => setTimeout(x, 250));
  }
  return false;
}

// ---------- run ----------
if (!(await waitForHealth())) {
  console.log('FAIL  backend did not start');
  server.kill();
  process.exit(1);
}
console.log('backend up on', BASE);

const tenantRes = await query('SELECT id FROM tenants WHERE slug = $1', [SLUG]);
const tenantId = tenantRes.rows[0]?.id;
check('I05 tenant nusa exists', Number.isInteger(tenantId));

const bima = makeClient();
check('I05 login bima (magic link round-trip)', await login(bima, BIMA));

{
  const { res, json } = await bima.get(`/portal/${SLUG}/me`);
  check('I05 /me 200 + bima identity', res.status === 200 && json?.user?.email === BIMA, `status=${res.status}`);
  check('I05 /me tenant nusa', json?.tenant?.slug === SLUG);
}

{
  const { res, json } = await bima.get(`/portal/${SLUG}/home`);
  const titles = [...(json?.orgArticles || []), ...(json?.generalArticles || [])].map((a) => a.title);
  check('I05 /home 200', res.status === 200, `status=${res.status}`);
  check('I05 bima sees Alfa VPN article', titles.some((t) => /vpn/i.test(t)), titles.join(' | '));
  check('I05 bima does NOT see Beta article', !titles.some((t) => /maintenance beta/i.test(t)));
}

{
  const { json } = await bima.get(`/portal/${SLUG}/search?q=vpn`);
  check('I05 bima search vpn finds Alfa article', (json?.articles || []).some((a) => /vpn/i.test(a.title)));
}

const cici = makeClient();
check('I05 login cici (magic link round-trip)', await login(cici, CICI));
let betaArticleId = null;
{
  const { json } = await cici.get(`/portal/${SLUG}/search?q=maintenance`);
  betaArticleId = json?.articles?.[0]?.id ?? null;
  check('I05 cici search maintenance finds Beta article', betaArticleId !== null);
  const empty = await bima.get(`/portal/${SLUG}/search?q=maintenance`);
  check(
    'I05 bima search maintenance is empty (isolation)',
    Array.isArray(empty.json?.articles) && empty.json.articles.length === 0,
    JSON.stringify(empty.json)
  );
}

{
  const pub = await bima.get(`/portal/${SLUG}/search?q=reset`);
  const pubId = pub.json?.articles?.[0]?.id;
  const asBima = pubId ? await bima.get(`/portal/${SLUG}/articles/${pubId}`) : { res: { status: 0 } };
  const asCici = pubId ? await cici.get(`/portal/${SLUG}/articles/${pubId}`) : { res: { status: 0 } };
  check('I05 public article readable by bima + cici', asBima.res.status === 200 && asCici.res.status === 200);
  const cross = betaArticleId ? await bima.get(`/portal/${SLUG}/articles/${betaArticleId}`) : { res: { status: 0 }, json: null };
  const missing = await bima.get(`/portal/${SLUG}/articles/999999`);
  check('I05 cross-org article is 404', cross.res.status === 404, `status=${cross.res.status}`);
  check(
    'I05 cross-org 404 identical to random 404',
    missing.res.status === 404 && JSON.stringify(cross.json) === JSON.stringify(missing.json),
    `cross=${JSON.stringify(cross.json)} missing=${JSON.stringify(missing.json)}`
  );
}

{
  const pub = await bima.get(`/portal/${SLUG}/search?q=reset`);
  const pubId = pub.json?.articles?.[0]?.id;
  const fb = await bima.post(`/portal/${SLUG}/articles/${pubId}/feedback`, { helpful: true });
  check('I05 article feedback 200', fb.res.status === 200, `status=${fb.res.status}`);
}

{
  const anon = makeClient();
  const me = await anon.get(`/portal/${SLUG}/me`);
  check('I05 /me without cookie is 401', me.res.status === 401, `status=${me.res.status}`);
}

{
  // login rate-limit probe with an unknown email (does not burn demo users)
  let saw429 = false;
  for (let i = 0; i < 6; i++) {
    const probe = makeClient();
    const r = await probe.post(`/portal/${SLUG}/auth/request-link`, { email: 'probe-rl@example.com' });
    if (r.res.status === 429) saw429 = true;
  }
  check('I05 login rate limit 429 after abuse', saw429);
}

// ---------- A06 as bima ----------
let chatOk = false;
let chatFallbackOnly = false;
{
  const { res, json } = await bima.post(`/portal/${SLUG}/chat`, { question: 'Bagaimana cara reset password?' });
  check('A06 chat answerable returns 200', res.status === 200 && typeof json?.answer === 'string', `status=${res.status}`);
  if (json?.fallbackMode === 'search_only') {
    chatFallbackOnly = true;
    console.log('NOTE  LLM unavailable: chat returned search_only fallback (A06 success path skipped)');
  } else {
    chatOk = (json?.citations || []).length > 0;
  }
  check('A06 chat answer includes citations', chatOk || chatFallbackOnly);
}

{
  const { res } = await bima.post(`/portal/${SLUG}/chat`, { question: 'Apa nomor telepon kantor pusat di Mars?' });
  check('A06 chat unknown topic returns 200 (honest, no crash)', res.status === 200, `status=${res.status}`);
}

let createdKey = '';
{
  const { res, json } = await bima.post(`/portal/${SLUG}/requests`, {
    summary: 'E2E probe request',
    description: 'created by automated e2e',
    priority: 'Normal',
  });
  createdKey = json?.request?.jsmRequestKey || json?.jsmRequestKey || '';
  check('A06 create request 201 + key', (res.status === 201 || res.status === 200) && !!createdKey, `status=${res.status} key=${createdKey}`);
  const list = await bima.get(`/portal/${SLUG}/requests`);
  check(
    'A06 new request appears in history',
    (list.json?.requests || []).some((r) => r.jsmRequestKey === createdKey),
    `found=${(list.json?.requests || []).length} items`
  );
}

{
  const empty = await cici.get(`/portal/${SLUG}/requests`);
  check('A06 cici request list is empty', Array.isArray(empty.json?.requests) && empty.json.requests.length === 0, JSON.stringify(empty.json?.requests));
}

{
  await query('UPDATE tenants SET daily_ai_limit = 0 WHERE id = $1', [tenantId]);
  const lim = await bima.post(`/portal/${SLUG}/chat`, { question: 'quota probe' });
  check(
    'A06 daily quota exceeded is 429 + retryAfterSec',
    lim.res.status === 429 && typeof lim.json?.retryAfterSec === 'number',
    `status=${lim.res.status} body=${JSON.stringify(lim.json)}`
  );
  await query('UPDATE tenants SET daily_ai_limit = 200 WHERE id = $1', [tenantId]);
}

{
  await query('UPDATE tenants SET assistant_enabled = false WHERE id = $1', [tenantId]);
  const dis = await bima.post(`/portal/${SLUG}/chat`, { question: 'disabled probe' });
  check('A06 assistant disabled is 403', dis.res.status === 403, `status=${dis.res.status}`);
  await query('UPDATE tenants SET assistant_enabled = true WHERE id = $1', [tenantId]);
}

{
  await bima.post(`/portal/${SLUG}/auth/logout`, {});
  const me = await bima.get(`/portal/${SLUG}/me`);
  check('I05 logout revokes session (401 after)', me.res.status === 401, `status=${me.res.status}`);
}

console.log(`\nRESULT pass=${pass} fail=${fail}`);
if (fail > 0) console.log(`FAILED: ${failures.join(' ; ')}`);
server.kill();
process.exit(fail > 0 ? 1 : 0);
