import {
  mockSearchArticles,
} from '../mocks/handlers';
import { apiFetch, USE_MOCK } from '../services/apiClient';
import type { PortalArticle, PortalUser } from '../types/portal';

/**
 * D09 search data access behind a stable function.
 * UI components must call this instead of branching mock/real inline.
 */
export async function searchArticles(
  slug: string,
  query: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalArticle[]> {
  if (USE_MOCK) {
    return mockSearchArticles(query, user);
  }
  const res = await apiFetch<{ articles: PortalArticle[] }>(
    `/portal/${encodeURIComponent(slug)}/search?q=${encodeURIComponent(query)}`,
    { signal: opts?.signal }
  );
  return res.articles;
}
