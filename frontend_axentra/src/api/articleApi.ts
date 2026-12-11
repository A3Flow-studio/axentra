import {
  mockGetArticleById,
  mockSearchArticles,
  mockSubmitArticleFeedback,
} from '../mocks/handlers';
import { apiFetch, USE_MOCK } from '../services/apiClient';
import type { PortalArticle, PortalUser } from '../types/portal';

/**
 * D09 article data access behind stable functions.
 * UI components must call these instead of branching mock/real inline.
 */
export async function getArticleById(
  slug: string,
  articleId: number,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalArticle | null> {
  if (USE_MOCK) {
    return mockGetArticleById(articleId, user);
  }
  const res = await apiFetch<{ article: PortalArticle } | PortalArticle>(
    `/portal/${encodeURIComponent(slug)}/articles/${encodeURIComponent(String(articleId))}`,
    { signal: opts?.signal }
  );
  return 'article' in res ? res.article : res;
}

export async function getRelatedArticles(
  slug: string,
  category: string,
  excludeId: number,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalArticle[]> {
  const rows = USE_MOCK
    ? await mockSearchArticles(category, user)
    : (
        await apiFetch<{ articles: PortalArticle[] }>(
          `/portal/${encodeURIComponent(slug)}/search?q=${encodeURIComponent(category)}`,
          { signal: opts?.signal }
        )
      ).articles;
  return rows.filter((row) => row.id !== excludeId).slice(0, 3);
}

export async function submitArticleFeedback(
  slug: string,
  articleId: number,
  helpful: boolean
): Promise<{ ok: boolean }> {
  if (USE_MOCK) {
    return mockSubmitArticleFeedback(articleId, helpful);
  }
  await apiFetch(`/portal/${encodeURIComponent(slug)}/articles/${articleId}/feedback`, {
    method: 'POST',
    body: JSON.stringify({ helpful }),
  });
  return { ok: true };
}
