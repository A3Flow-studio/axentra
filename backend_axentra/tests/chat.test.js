import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAudienceFilter } from '../src/services/audienceFilter.service.js';
import { createAssistantService } from '../src/services/assistant.service.js';
import { generateCompletion } from '../src/clients/llm.client.js';
import { createChatService } from '../src/services/chat.service.js';
import { createAiQuotaMiddleware } from '../src/middleware/aiQuota.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryChatDb() {
  let convSeq = 0;
  let msgSeq = 0;

  const state = {
    tenants: [
      {
        id: 1,
        slug: 'nusa',
        portal_title: 'Nusa Support',
        default_language: 'id',
        assistant_enabled: true,
        daily_ai_limit: 50,
      },
    ],
    orgs: [
      { id: 10, tenant_id: 1, name: 'PT Alfa', code: 'alfa' },
      { id: 20, tenant_id: 1, name: 'PT Beta', code: 'beta' },
    ],
    articles: [
      {
        id: 1,
        tenant_id: 1,
        title: 'Cara reset password',
        body_text: 'Buka portal lalu klik Send magic link.',
        raw_labels: ['aud-all'],
        source_updated_at: '2026-12-08T10:00:00Z',
        audiences: [{ audience_type: 'all', client_org_id: null }],
      },
      {
        id: 2,
        tenant_id: 1,
        title: 'Konfigurasi VPN kantor Alfa',
        body_text: 'Unduh vpn-alfa.conf dari IT Alfa dan aktifkan MFA.',
        raw_labels: ['aud-org-alfa'],
        source_updated_at: '2026-12-08T11:00:00Z',
        audiences: [{ audience_type: 'org', client_org_id: 10 }],
      },
      {
        id: 3,
        tenant_id: 1,
        title: 'Jadwal maintenance Beta',
        body_text: 'Sinkronisasi ERP PT Beta dijeda Minggu 01.00-03.00 WIB.',
        raw_labels: ['aud-org-beta'],
        source_updated_at: '2026-12-08T12:00:00Z',
        audiences: [{ audience_type: 'org', client_org_id: 20 }],
      },
    ],
    conversations: [],
    messages: [],
    aiUsage: new Map(),
    requests: [],
  };

  function isVisible(article, orgIds) {
    if (article.audiences.some((a) => a.audience_type === 'internal')) return false;
    return article.audiences.some(
      (a) =>
        a.audience_type === 'all' ||
        (a.audience_type === 'org' && orgIds.includes(a.client_org_id))
    );
  }

  function matchesSearch(article, queryText) {
    const tokens = new Set(
      `${article.title} ${article.body_text}`
        .toLowerCase()
        .split(/[^\p{L}\p{N}_-]+/u)
        .filter(Boolean)
    );
    const orGroups = String(queryText)
      .split(/\s+OR\s+/i)
      .map((g) => g.trim())
      .filter(Boolean);
    return orGroups.some((group) =>
      group
        .toLowerCase()
        .split(/\s+/)
        .map((word) => word.replace(/[^\p{L}\p{N}_-]/gu, ''))
        .filter(Boolean)
        .every((word) => tokens.has(word))
    );
  }

  async function queryFn(sql, params = []) {
    if (sql.includes('SELECT assistant_enabled, daily_ai_limit FROM tenants')) {
      const t = state.tenants.find((x) => x.id === params[0]);
      return { rows: t ? [t] : [] };
    }

    if (sql.includes('SELECT question_count FROM ai_usage')) {
      const key = `${params[0]}:${params[1]}`;
      const count = state.aiUsage.get(key) || 0;
      return { rows: count > 0 ? [{ question_count: count }] : [] };
    }

    if (sql.includes('COALESCE(SUM(question_count), 0) AS monthly_questions')) {
      const [startDate, nextMonthStartDate] = params;
      let total = 0;
      for (const [key, count] of state.aiUsage.entries()) {
        const usageDate = key.split(':')[1];
        if (usageDate >= startDate && usageDate < nextMonthStartDate) {
          total += count;
        }
      }
      return { rows: [{ monthly_questions: total }] };
    }

    if (sql.includes('INSERT INTO ai_usage')) {
      const key = `${params[0]}:${params[1]}`;
      const next = (state.aiUsage.get(key) || 0) + 1;
      state.aiUsage.set(key, next);
      return { rows: [{ question_count: next }] };
    }

    if (sql.includes('SELECT code, name FROM client_orgs')) {
      return { rows: state.orgs.filter((o) => o.tenant_id === params[0]) };
    }

    if (sql.includes('websearch_to_tsquery')) {
      const [tenantId, searchQuery, orgIds, limit] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId && isVisible(a, orgIds) && matchesSearch(a, searchQuery))
          .slice(0, limit)
          .map((a) => ({ ...a, rank: 1 })),
      };
    }

    if (sql.includes('FROM articles a') && sql.includes('a.id = $2')) {
      const [tenantId, articleId, orgIds] = params;
      const art = state.articles.find(
        (a) => a.tenant_id === tenantId && a.id === articleId && isVisible(a, orgIds)
      );
      return { rows: art ? [art] : [] };
    }

    if (sql.includes('FROM conversations') && sql.includes('WHERE id = $1')) {
      const [convId, tenantId, clientUserId] = params;
      const conv = state.conversations.find(
        (c) => c.id === convId && c.tenant_id === tenantId && c.client_user_id === clientUserId
      );
      return { rows: conv ? [conv] : [] };
    }

    if (sql.includes('INSERT INTO conversations')) {
      const [tenantId, clientUserId] = params;
      const row = {
        id: ++convSeq,
        tenant_id: tenantId,
        client_user_id: clientUserId,
        created_at: new Date().toISOString(),
      };
      state.conversations.push(row);
      return { rows: [row] };
    }

    if (sql.includes('INSERT INTO messages')) {
      const [conversationId, role, content, sourceArticleIds, answered, language] = params;
      const row = {
        id: ++msgSeq,
        conversation_id: conversationId,
        role,
        content,
        source_article_ids: sourceArticleIds,
        answered,
        language,
        created_at: new Date().toISOString(),
      };
      state.messages.push(row);
      return { rows: [row] };
    }

    if (sql.includes('FROM conversations') && sql.includes('ORDER BY created_at DESC')) {
      const [tenantId, clientUserId, limit] = params;
      return {
        rows: state.conversations
          .filter((c) => c.tenant_id === tenantId && c.client_user_id === clientUserId)
          .sort((a, b) => b.id - a.id)
          .slice(0, limit),
      };
    }

    if (sql.includes('FROM messages') && sql.includes('conversation_id = ANY')) {
      const [convIds] = params;
      return {
        rows: state.messages
          .filter((m) => convIds.includes(m.conversation_id))
          .sort((a, b) => a.id - b.id),
      };
    }

    if (sql.includes('FROM requests') && sql.includes('conversation_id = ANY')) {
      const [tenantId, clientUserId, convIds] = params;
      return {
        rows: state.requests.filter(
          (r) =>
            r.tenant_id === tenantId &&
            r.client_user_id === clientUserId &&
            convIds.includes(r.conversation_id)
        ),
      };
    }

    throw new Error(`Unexpected SQL in chat test DB: ${sql}`);
  }

  return { state, queryFn };
}

function buildTestApp({ db, activeUserRef, maxPerUserPerHour = 20 }) {
  const audienceFilter = createAudienceFilter({ queryFn: db.queryFn });
  const assistantService = createAssistantService({
    audienceFilter,
    generateCompletionFn: async ({ userPrompt }) => {
      const q = (userPrompt.match(/<question>([\s\S]*?)<\/question>/) || [])[1] || '';
      if (q.toLowerCase().includes('vpn')) {
        return {
          model: 'mock-llm',
          content: JSON.stringify({
            answered: true,
            answer: 'Unduh vpn-alfa.conf lalu aktifkan MFA.',
            sourceIds: [2],
          }),
        };
      }
      if (q.toLowerCase().includes('maintenance')) {
        return {
          model: 'mock-llm',
          content: JSON.stringify({
            answered: true,
            answer: 'Maintenance ERP PT Beta berlangsung Minggu 01.00-03.00 WIB.',
            sourceIds: [3],
          }),
        };
      }
      return {
        model: 'mock-llm',
        content: JSON.stringify({
          answered: false,
          answer: 'Maaf, informasi tidak ditemukan.',
          sourceIds: [],
        }),
      };
    },
  });

  const chatService = createChatService({
    queryFn: db.queryFn,
    audienceFilter,
    assistantService,
  });

  const aiQuotaMiddleware = createAiQuotaMiddleware({
    queryFn: db.queryFn,
    maxPerUserPerHour,
  });

  const router = createPortalRouter({
    requireSessionMiddleware: (req, _res, next) => {
      const u = activeUserRef.current;
      req.sessionId = 900;
      req.tenant = { id: 1, slug: 'nusa', portalTitle: 'Nusa Support', defaultLanguage: 'id' };
      req.clientUser = u;
      next();
    },
    aiQuotaMiddleware,
    chatService,
  });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);
  return app;
}

async function requestJson(baseUrl, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('A02: POST /chat persists conversations/messages, increments ai_usage, enforces user isolation and anti-IDOR', async () => {
  const db = createInMemoryChatDb();
  const userAlfa = { id: 101, email: 'bima@alfa.example', name: 'Bima', orgIds: [10] };
  const userBeta = { id: 102, email: 'cici@beta.example', name: 'Cici', orgIds: [20] };
  const activeUserRef = { current: userAlfa };

  const app = buildTestApp({ db, activeUserRef, maxPerUserPerHour: 2 });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Validation rejects short question BEFORE consuming hourly quota
    const badRes = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'a' },
    });
    assert.equal(badRes.status, 400);

    // 2. Answerable question creates conversation #1, persists 2 messages, increments ai_usage by 1
    const chat1 = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'Bagaimana cara setting VPN kantor Alfa?' },
    });
    assert.equal(chat1.status, 200);
    assert.equal(chat1.body.conversationId, 1);
    assert.equal(chat1.body.answered, true);
    assert.deepEqual(chat1.body.sourceIds, [2]);
    assert.equal(chat1.body.citations.length, 1);
    assert.equal(chat1.body.citations[0].orgName, 'PT Alfa');
    assert.equal(chat1.body.sources[0].id, 2);
    assert.equal(chat1.body.canEscalate, false);
    assert.equal(chat1.body.fallbackMode, null);
    assert.equal(chat1.body.usedLlm, true);
    assert.equal(chat1.headers.get('x-ai-hourly-remaining'), '1');
    assert.equal(db.state.conversations.length, 1);
    assert.equal(db.state.messages.length, 2);

    const todayKey = [...db.state.aiUsage.keys()][0];
    assert.equal(db.state.aiUsage.get(todayKey), 1);

    // 3. Follow-up in same conversation with 0 matching articles saves turns without calling LLM or incrementing ai_usage
    const chat2 = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: {
        question: 'Berapa tarif parkir pesawat ke Mars?',
        conversationId: 1,
      },
    });
    assert.equal(chat2.status, 200);
    assert.equal(chat2.body.conversationId, 1);
    assert.equal(chat2.body.answered, false);
    assert.equal(chat2.body.canEscalate, true);
    assert.equal(chat2.body.usedLlm, false);
    assert.deepEqual(chat2.body.citations, []);
    assert.equal(db.state.conversations.length, 1);
    assert.equal(db.state.messages.length, 4);
    assert.equal(db.state.aiUsage.get(todayKey), 1); // unchanged because LLM was not called

    // 4. Bima hits hourly limit of 2 on next call -> 429 USER_HOURLY_AI_LIMIT_EXCEEDED
    const limitHit = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'Bagaimana cara setting VPN kantor Alfa lagi?' },
    });
    assert.equal(limitHit.status, 429);
    assert.equal(limitHit.body.code, 'USER_HOURLY_AI_LIMIT_EXCEEDED');

    // 5. Switch to Cici (PT Beta): Cici gets her OWN hourly quota bucket (not 'anonymous'!)
    activeUserRef.current = userBeta;

    // Anti-IDOR: Cici cannot append to Bima's conversationId = 1 -> 404
    const idorAttempt = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'Bagaimana jadwal maintenance Beta?', conversationId: 1 },
    });
    assert.equal(idorAttempt.status, 404);
    assert.equal(idorAttempt.body.error, 'Conversation not found');

    // Cici starts her own conversation #2
    const betaChat = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'Bagaimana jadwal maintenance ERP Beta?' },
    });
    assert.equal(betaChat.status, 200);
    assert.equal(betaChat.body.conversationId, 2);
    assert.equal(betaChat.body.answered, true);
    assert.deepEqual(betaChat.body.sourceIds, [3]);

    // Link an escalation request to Bima's conversation #1 and verify GET /conversations scoping
    db.state.requests.push({
      id: 77,
      tenant_id: 1,
      client_user_id: 101,
      conversation_id: 1,
      summary: 'Need rocket parking info',
      jsm_request_key: 'SUP-77',
      status: 'submitted',
      created_at: new Date().toISOString(),
    });

    // Cici sees only conversation #2
    const ciciHistory = await requestJson(baseUrl, '/portal/nusa/conversations');
    assert.equal(ciciHistory.status, 200);
    assert.equal(ciciHistory.body.conversations.length, 1);
    assert.equal(ciciHistory.body.conversations[0].id, 2);

    // Switch back to Bima -> sees only conversation #1 with 4 messages & escalation SUP-77
    activeUserRef.current = userAlfa;
    const bimaHistory = await requestJson(baseUrl, '/portal/nusa/conversations');
    assert.equal(bimaHistory.status, 200);
    assert.equal(bimaHistory.body.conversations.length, 1);
    assert.equal(bimaHistory.body.conversations[0].id, 1);
    assert.equal(bimaHistory.body.conversations[0].messages.length, 4);
    assert.equal(bimaHistory.body.conversations[0].messages[1].citations[0].orgName, 'PT Alfa');
    assert.equal(bimaHistory.body.conversations[0].escalation.jsmRequestKey, 'SUP-77');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('A03: POST /chat returns 200 search_only fallback without crashing or billing ai_usage when LLM_API_KEY is missing', async () => {
  const db = createInMemoryChatDb();
  const userAlfa = { id: 101, email: 'bima@alfa.example', name: 'Bima', orgIds: [10] };
  const audienceFilter = createAudienceFilter({ queryFn: db.queryFn });

  const assistantService = createAssistantService({
    audienceFilter,
    generateCompletionFn: ({ systemPrompt, userPrompt }) =>
      generateCompletion({
        systemPrompt,
        userPrompt,
        apiKey: '', // simulates disabled/missing LLM_API_KEY
      }),
  });

  const chatService = createChatService({
    queryFn: db.queryFn,
    audienceFilter,
    assistantService,
  });

  const router = createPortalRouter({
    requireSessionMiddleware: (req, _res, next) => {
      req.tenant = { id: 1, slug: 'nusa', portalTitle: 'Nusa Support', defaultLanguage: 'id' };
      req.clientUser = userAlfa;
      next();
    },
    aiQuotaMiddleware: createAiQuotaMiddleware({ queryFn: db.queryFn }),
    chatService,
  });

  const app = express();
  app.use(express.json());
  app.use('/portal/:slug', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const res = await requestJson(baseUrl, '/portal/nusa/chat', {
      method: 'POST',
      body: { question: 'Bagaimana cara setting VPN kantor Alfa?' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.answered, false);
    assert.equal(res.body.fallbackMode, 'search_only');
    assert.equal(res.body.fallbackReason, 'LLM_API_KEY_MISSING');
    assert.equal(res.body.canEscalate, true);
    assert.equal(res.body.usedLlm, false);
    assert.deepEqual(res.body.sourceIds, [2]);
    assert.equal(res.body.citations.length, 1);
    assert.equal(res.body.citations[0].orgName, 'PT Alfa');
    assert.equal(db.state.aiUsage.size, 0); // LLM failed -> daily ai_usage not billed

    const historyRes = await requestJson(baseUrl, '/portal/nusa/conversations');
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.conversations.length, 1);
    assert.equal(historyRes.body.conversations[0].messages[1].citations[0].id, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
