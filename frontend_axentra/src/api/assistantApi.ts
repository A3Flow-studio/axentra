import { mockAskAssistant, mockSearchArticles } from '../mocks/handlers';
import { ApiError, apiFetch, USE_MOCK } from '../services/apiClient';
import { searchArticles } from './searchApi';
import type { PortalArticle, PortalUser } from '../types/portal';

export interface AssistantAnswer {
  answer: string;
  citations: PortalArticle[];
  answered?: boolean;
  fallbackMode?: 'search_only';
  quotaRetryAfterSec?: number;
}

/**
 * D10 assistant data access behind a stable function.
 * A06 adds the real /chat transport; quota stays a return value so
 * UI components never need I05 error infra.
 */
export async function askAssistant(
  slug: string,
  question: string,
  user: PortalUser
): Promise<AssistantAnswer> {
  if (USE_MOCK) {
    const res = await mockAskAssistant(question, user);
    return {
      answer: res.answer,
      citations: res.citations,
      answered: res.answered,
      fallbackMode: res.fallbackMode,
      quotaRetryAfterSec: res.quotaRetryAfterSec,
    };
  }
  try {
    const res = await apiFetch<{
      answer: string;
      citations?: PortalArticle[];
      answered?: boolean;
      fallbackMode?: string | null;
    }>(`/portal/${encodeURIComponent(slug)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
    return {
      answer: res.answer,
      citations: res.citations || [],
      answered: res.answered,
      fallbackMode: res.fallbackMode === 'search_only' ? 'search_only' : undefined,
    };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 429 || err.status === 403)) {
      return { answer: '', citations: [], quotaRetryAfterSec: err.retryAfterSec };
    }
    throw err;
  }
}

/** Best-effort search fallback when the assistant cannot answer. */
export async function searchAssistantFallback(
  slug: string,
  question: string,
  user: PortalUser
): Promise<PortalArticle[]> {
  if (USE_MOCK) {
    return (await mockSearchArticles(question, user)).slice(0, 3);
  }
  return (await searchArticles(slug, question, user)).slice(0, 3);
}
