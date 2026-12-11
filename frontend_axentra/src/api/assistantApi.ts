import { mockAskAssistant, mockSearchArticles } from '../mocks/handlers';
import type { PortalArticle, PortalUser } from '../types/portal';

export interface AssistantAnswer {
  answer: string;
  citations: PortalArticle[];
  answered?: boolean;
  fallbackMode?: 'search_only';
  quotaRetryAfterSec?: number;
}

/**
 * D10 assistant data access behind a stable function (mock-only for now).
 * UI components must call this instead of branching mock/real inline.
 * Quota is a return value, not an exception, so D10 needs no I05 error infra.
 */
export async function askAssistant(
  _slug: string,
  question: string,
  user: PortalUser
): Promise<AssistantAnswer> {
  return mockAskAssistant(question, user);
}

/** Best-effort search fallback when the assistant cannot answer. */
export async function searchAssistantFallback(
  _slug: string,
  question: string,
  user: PortalUser
): Promise<PortalArticle[]> {
  return (await mockSearchArticles(question, user)).slice(0, 3);
}
