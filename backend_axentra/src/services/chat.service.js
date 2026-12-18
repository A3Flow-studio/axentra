import { query } from '../db/pool.js';
import { createAudienceFilter } from './audienceFilter.service.js';
import {
  createAssistantService,
  detectQuestionLanguage,
} from './assistant.service.js';
import {
  checkGlobalMonthlyAiBudget,
  checkTenantDailyAiQuota,
  recordTenantAiUsage,
} from './aiQuota.service.js';
import { costAlertService } from './costAlert.service.js';
import { fetchOrgNameMap, formatPortalArticle } from './portal.service.js';

const DEFAULT_CONVERSATION_LIMIT = 20;
const MAX_CONVERSATION_LIMIT = 50;

function toIsoString(value) {
  if (value instanceof Date) return value.toISOString();
  return value ? String(value) : new Date().toISOString();
}

function clampConversationLimit(limit) {
  const parsed = Number(limit);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_CONVERSATION_LIMIT;
  return Math.min(MAX_CONVERSATION_LIMIT, Math.floor(parsed));
}

// Keeps only the viewer's own organizations on a source: other orgs sharing the page stay hidden.
function enrichSourcesOrgName(sources = [], orgNameByCode = new Map()) {
  return sources.map((art) => {
    if (!Array.isArray(art.orgCodes) || art.orgCodes.length === 0) {
      return art;
    }
    const ownCodes = art.orgCodes
      .map((code) => String(code).toLowerCase())
      .filter((code) => orgNameByCode.has(code));
    const orgNames = ownCodes.map((code) => orgNameByCode.get(code)).filter(Boolean);
    const { orgName: _ignored, ...rest } = art;
    return { ...rest, orgCodes: ownCodes, ...(orgNames.length > 0 ? { orgName: orgNames.join(', ') } : {}) };
  });
}

/**
 * Portal chat persistence & conversation history service (Task A02).
 * Enforces strict (tenant_id, client_user_id) ownership and delegates all
 * article visibility checks to audienceFilter.service.js.
 */
export function createChatService({
  queryFn = query,
  audienceFilter = createAudienceFilter({ queryFn }),
  assistantService = createAssistantService({ audienceFilter }),
  recordUsageFn = recordTenantAiUsage,
  alertService = costAlertService,
  globalBudgetConfig,
} = {}) {
  async function resolveOrCreateConversation({ tenantId, clientUserId, conversationId = null }) {
    if (conversationId != null) {
      const existing = await queryFn(
        `SELECT id, created_at
         FROM conversations
         WHERE id = $1 AND tenant_id = $2 AND client_user_id = $3
         LIMIT 1`,
        [Number(conversationId), tenantId, clientUserId]
      );
      return existing?.rows?.[0] || null;
    }

    const created = await queryFn(
      `INSERT INTO conversations (tenant_id, client_user_id)
       VALUES ($1, $2)
       RETURNING id, created_at`,
      [tenantId, clientUserId]
    );
    return created?.rows?.[0] || null;
  }

  async function saveMessage({
    conversationId,
    role,
    content,
    sourceArticleIds = [],
    answered = null,
    language = null,
  }) {
    const cleanIds = Array.isArray(sourceArticleIds)
      ? sourceArticleIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : [];

    const res = await queryFn(
      `INSERT INTO messages (conversation_id, role, content, source_article_ids, answered, language)
       VALUES ($1, $2, $3, $4::int[], $5, $6)
       RETURNING id, created_at`,
      [conversationId, role, String(content || ''), cleanIds, answered, language]
    );
    return res?.rows?.[0] || null;
  }

  async function resolveVisibleArticlesByIds({ tenantId, orgIds = [], ids = [], orgNameByCode }) {
    const uniqueIds = [...new Set(ids.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    if (uniqueIds.length === 0) return new Map();

    const fetched = await Promise.all(
      uniqueIds.map((articleId) =>
        audienceFilter.getVisibleArticleById({ tenantId, orgIds, articleId })
      )
    );

    const articleMap = new Map();
    for (const row of fetched) {
      if (row) {
        articleMap.set(Number(row.id), formatPortalArticle(row, orgNameByCode));
      }
    }
    return articleMap;
  }

  async function handleChatTurn({
    tenantId,
    clientUserId,
    orgIds = [],
    question,
    conversationId = null,
  }) {
    const cleanQuestion = typeof question === 'string' ? question.trim() : '';
    const conversation = await resolveOrCreateConversation({
      tenantId,
      clientUserId,
      conversationId,
    });
    if (!conversation) {
      return null;
    }

    const detectedLang = detectQuestionLanguage(cleanQuestion);
    await saveMessage({
      conversationId: conversation.id,
      role: 'user',
      content: cleanQuestion,
      sourceArticleIds: [],
      answered: null,
      language: detectedLang,
    });

    const [aiResult, orgNameByCode] = await Promise.all([
      assistantService.answerClientQuestion({
        tenantId,
        clientUserId,
        orgIds,
        question: cleanQuestion,
      }),
      fetchOrgNameMap(queryFn, tenantId, orgIds),
    ]);

    if (aiResult.usedLlm) {
      await recordUsageFn({ tenantId, queryFn });
      try {
        const [tenantQuota, globalBudget] = await Promise.all([
          checkTenantDailyAiQuota({ tenantId, queryFn }),
          checkGlobalMonthlyAiBudget({ queryFn, ...(globalBudgetConfig || {}) }),
        ]);
        if (tenantQuota && typeof tenantQuota.limit === 'number' && tenantQuota.limit > 0) {
          await alertService?.evaluateAndNotifyUsage?.({
            scope: 'tenant-daily',
            tenantId,
            periodKey: tenantQuota.usageDate,
            used: tenantQuota.used,
            limit: tenantQuota.limit,
          });
        }
        if (globalBudget && typeof globalBudget.limit === 'number' && globalBudget.limit > 0) {
          await alertService?.evaluateAndNotifyUsage?.({
            scope: 'global-monthly',
            tenantId: null,
            periodKey: globalBudget.month,
            used: globalBudget.used,
            limit: globalBudget.limit,
            estimatedCostUsd: globalBudget.estimatedCostUsd,
            budgetUsd: globalBudget.monthlyBudgetUsd,
            thresholdPercent: globalBudget.alertThresholdPercent,
          });
        }
      } catch {
        // Alert notifications must never break portal chat responses
      }
    }

    const formattedSources = enrichSourcesOrgName(aiResult.sources || [], orgNameByCode);
    const savedAssistantMsg = await saveMessage({
      conversationId: conversation.id,
      role: 'assistant',
      content: aiResult.answer,
      sourceArticleIds: aiResult.sourceIds || [],
      // Stored as neither answered nor unanswered, so greetings stay out of the admin's question statistics.
      answered: aiResult.clarification ? null : Boolean(aiResult.answered),
      language: aiResult.language || detectedLang,
    });

    return {
      conversationId: conversation.id,
      messageId: savedAssistantMsg?.id ?? null,
      answer: aiResult.answer,
      answered: Boolean(aiResult.answered),
      language: aiResult.language || detectedLang,
      sourceIds: aiResult.sourceIds || [],
      citations: formattedSources,
      sources: formattedSources,
      canEscalate: !aiResult.answered,
      fallbackMode: aiResult.fallbackMode ?? null,
      ...(aiResult.fallbackReason ? { fallbackReason: aiResult.fallbackReason } : {}),
      usedLlm: Boolean(aiResult.usedLlm),
    };
  }

  async function listConversations({
    tenantId,
    clientUserId,
    orgIds = [],
    limit = DEFAULT_CONVERSATION_LIMIT,
  } = {}) {
    const cappedLimit = clampConversationLimit(limit);
    const convRes = await queryFn(
      `SELECT id, created_at
       FROM conversations
       WHERE tenant_id = $1 AND client_user_id = $2
       ORDER BY created_at DESC, id DESC
       LIMIT $3`,
      [tenantId, clientUserId, cappedLimit]
    );

    const conversations = convRes?.rows ?? [];
    if (conversations.length === 0) {
      return { conversations: [] };
    }

    const conversationIds = conversations.map((c) => Number(c.id));
    const [msgRes, reqRes, orgNameByCode] = await Promise.all([
      queryFn(
        `SELECT id, conversation_id, role, content, source_article_ids, answered, language, created_at
         FROM messages
         WHERE conversation_id = ANY($1::int[])
         ORDER BY created_at ASC, id ASC`,
        [conversationIds]
      ),
      queryFn(
        `SELECT id, conversation_id, summary, jsm_request_key, status, created_at
         FROM requests
         WHERE tenant_id = $1 AND client_user_id = $2 AND conversation_id = ANY($3::int[])
         ORDER BY created_at DESC, id DESC`,
        [tenantId, clientUserId, conversationIds]
      ),
      fetchOrgNameMap(queryFn, tenantId, orgIds),
    ]);

    const messageRows = msgRes?.rows ?? [];
    const referencedArticleIds = [];
    for (const m of messageRows) {
      if (Array.isArray(m.source_article_ids)) {
        referencedArticleIds.push(...m.source_article_ids);
      }
    }

    const visibleArticleMap = await resolveVisibleArticlesByIds({
      tenantId,
      orgIds,
      ids: referencedArticleIds,
      orgNameByCode,
    });

    const messagesByConv = new Map();
    for (const m of messageRows) {
      const cid = Number(m.conversation_id);
      if (!messagesByConv.has(cid)) messagesByConv.set(cid, []);
      const rawIds = Array.isArray(m.source_article_ids) ? m.source_article_ids.map(Number) : [];
      const visibleIds = rawIds.filter((id) => visibleArticleMap.has(id));
      const sources = visibleIds.map((id) => visibleArticleMap.get(id));

      messagesByConv.get(cid).push({
        id: m.id,
        role: m.role,
        content: m.content,
        answered: m.answered,
        language: m.language,
        sourceIds: visibleIds,
        citations: sources,
        sources,
        createdAt: toIsoString(m.created_at),
      });
    }

    const escalationByConv = new Map();
    for (const r of reqRes?.rows ?? []) {
      const cid = Number(r.conversation_id);
      if (!escalationByConv.has(cid)) {
        escalationByConv.set(cid, {
          id: r.id,
          summary: r.summary,
          jsmRequestKey: r.jsm_request_key || null,
          status: r.status,
          createdAt: toIsoString(r.created_at),
        });
      }
    }

    return {
      conversations: conversations.map((c) => {
        const cid = Number(c.id);
        return {
          id: c.id,
          createdAt: toIsoString(c.created_at),
          messages: messagesByConv.get(cid) || [],
          escalation: escalationByConv.get(cid) || null,
        };
      }),
    };
  }

  return {
    handleChatTurn,
    listConversations,
  };
}

const defaultChatService = createChatService();

export const { handleChatTurn, listConversations } = defaultChatService;
