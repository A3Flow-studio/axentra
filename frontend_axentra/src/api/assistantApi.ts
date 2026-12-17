import { ApiError, apiFetch } from '../services/apiClient';
import { searchArticles } from './searchApi';
import type {
  AssistantMessage,
  PortalArticle,
  PortalConversation,
  PortalUser,
} from '../types/portal';

export type AssistantErrorCode =
  | 'ASSISTANT_DISABLED'
  | 'TENANT_DAILY_AI_LIMIT_EXCEEDED'
  | 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED'
  | 'USER_HOURLY_AI_LIMIT_EXCEEDED'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED';

export interface AssistantAnswer {
  conversationId?: number;
  messageId?: number | null;
  answer: string;
  citations: PortalArticle[];
  answered?: boolean;
  canEscalate?: boolean;
  fallbackMode?: 'search_only';
  quotaRetryAfterSec?: number;
  errorCode?: AssistantErrorCode;
  errorMessage?: string;
}

interface RawConversationMessage {
  id: number | string;
  role: 'user' | 'assistant';
  content: string;
  answered?: boolean | null;
  citations?: PortalArticle[];
  sources?: PortalArticle[];
  createdAt: string;
}

interface RawConversation {
  id: number;
  createdAt: string;
  messages: RawConversationMessage[];
  escalation?: {
    id: number;
    summary: string;
    jsmRequestKey: string | null;
    status: string;
    createdAt: string;
  } | null;
}

/**
 * Fetches persisted AI conversation history for the signed-in portal user (Task FE-02).
 */
export async function getConversations(
  slug: string,
  opts?: { limit?: number; signal?: AbortSignal }
): Promise<PortalConversation[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    return [];
  }
  const params = new URLSearchParams();
  if (opts?.limit && opts.limit > 0) {
    params.set('limit', String(opts.limit));
  }
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await apiFetch<{ conversations?: RawConversation[] }>(
    `/portal/${encodeURIComponent(slug)}/conversations${qs}`,
    { signal: opts?.signal }
  );

  const list = Array.isArray(res?.conversations) ? res.conversations : [];
  return list.map((conv) => ({
    id: Number(conv.id),
    createdAt: conv.createdAt,
    escalation: conv.escalation ?? null,
    messages: (Array.isArray(conv.messages) ? conv.messages : []).map(
      (msg): AssistantMessage => ({
        id: `conv-${conv.id}-msg-${msg.id}`,
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
        citations: msg.citations ?? msg.sources ?? [],
        kind: msg.role === 'assistant' && msg.answered === false ? 'fallback' : 'answer',
        answered: msg.answered ?? undefined,
        conversationId: Number(conv.id),
        createdAt: msg.createdAt,
      })
    ),
  }));
}

/**
 * D10 / FE-02 assistant data access supporting multi-turn conversationId + AbortSignal.
 */
export async function askAssistant(
  slug: string,
  question: string,
  user: PortalUser,
  opts?: { conversationId?: number | null; signal?: AbortSignal }
): Promise<AssistantAnswer> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    const { mockAskAssistant } = await import('../mocks/handlers');
    const res = await mockAskAssistant(question, user);
    return {
      conversationId: opts?.conversationId ?? 1,
      answer: res.answer,
      citations: res.citations,
      answered: res.answered,
      fallbackMode: res.fallbackMode,
      quotaRetryAfterSec: res.quotaRetryAfterSec,
      ...(res.quotaRetryAfterSec !== undefined
        ? { errorCode: 'TENANT_DAILY_AI_LIMIT_EXCEEDED' as const }
        : {}),
    };
  }
  try {
    const payload: { question: string; conversationId?: number } = { question };
    if (opts?.conversationId && opts.conversationId > 0) {
      payload.conversationId = opts.conversationId;
    }

    const res = await apiFetch<{
      conversationId?: number;
      messageId?: number | null;
      answer: string;
      citations?: PortalArticle[];
      sources?: PortalArticle[];
      answered?: boolean;
      canEscalate?: boolean;
      fallbackMode?: string | null;
    }>(`/portal/${encodeURIComponent(slug)}/chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
      signal: opts?.signal,
    });
    return {
      conversationId: typeof res.conversationId === 'number' ? res.conversationId : undefined,
      messageId: res.messageId ?? null,
      answer: res.answer,
      citations: res.citations || res.sources || [],
      answered: res.answered,
      canEscalate: res.canEscalate,
      fallbackMode: res.fallbackMode === 'search_only' ? 'search_only' : undefined,
    };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 403) {
        return {
          answer: '',
          citations: [],
          errorCode: 'ASSISTANT_DISABLED',
          errorMessage: err.message,
        };
      }
      if (err.status === 429) {
        const errorCode: AssistantErrorCode =
          err.code === 'TENANT_DAILY_AI_LIMIT_EXCEEDED' ||
          err.code === 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED' ||
          err.code === 'USER_HOURLY_AI_LIMIT_EXCEEDED'
            ? err.code
            : 'RATE_LIMITED';
        return {
          answer: '',
          citations: [],
          errorCode,
          errorMessage: err.message,
          quotaRetryAfterSec: err.retryAfterSec,
        };
      }
      if (err.status === 400) {
        return {
          answer: '',
          citations: [],
          errorCode: 'VALIDATION_ERROR',
          errorMessage: err.message,
        };
      }
    }
    throw err;
  }
}

/** Best-effort search fallback when the assistant cannot answer. */
export async function searchAssistantFallback(
  slug: string,
  question: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalArticle[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    const { mockSearchArticles } = await import('../mocks/handlers');
    return (await mockSearchArticles(question, user)).slice(0, 3);
  }
  return (await searchArticles(slug, question, user, { signal: opts?.signal })).slice(0, 3);
}
