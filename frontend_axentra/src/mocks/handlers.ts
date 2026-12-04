import { mockArticlesAlfa } from './fixtures';
import type { PortalArticle } from '../types/portal';

export async function mockSearchArticles(q: string): Promise<PortalArticle[]> {
  const term = q.trim().toLowerCase();
  if (!term) return mockArticlesAlfa;
  return mockArticlesAlfa.filter(
    (a) => a.title.toLowerCase().includes(term) || a.bodyText.toLowerCase().includes(term)
  );
}
