import { useEffect, useState, type FormEvent } from 'react';
import { PreviewModeBanner } from '../../components/PreviewModeBanner';
import { fetchAdminOrgs, fetchPreviewSearch } from '../../services/forgeRemote';
import { MOCK_PREVIEW_USERS } from '../../services/mockAdminApi';
import type { ClientOrg, PreviewArticleItem } from '../../types/admin';

type SelectorMode = 'org' | 'user';

const QUICK_QUERIES = ['VPN', 'maintenance', 'SLA', 'reset password', 'gudang'];

export function PreviewSection() {
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [selectorMode, setSelectorMode] = useState<SelectorMode>('org');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('alfa');
  const [selectedUserId, setSelectedUserId] = useState<number>(MOCK_PREVIEW_USERS[0].id);
  const [query, setQuery] = useState('');
  const [articles, setArticles] = useState<PreviewArticleItem[]>([]);
  const [activeArticle, setActiveArticle] = useState<PreviewArticleItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminOrgs().then(({ data }) => {
      if (!active) return;
      setOrgs(data.orgs);
      if (data.orgs.length > 0 && !data.orgs.some((o) => o.code === selectedOrgCode)) {
        setSelectedOrgCode(data.orgs[0].code);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedUser =
    MOCK_PREVIEW_USERS.find((u) => u.id === selectedUserId) || MOCK_PREVIEW_USERS[0];
  const selectedOrg = orgs.find((o) => o.code === selectedOrgCode);

  const activeOrgCodes = selectorMode === 'org' ? [selectedOrgCode] : selectedUser.orgCodes;
  const activeLabel =
    selectorMode === 'org'
      ? selectedOrg
        ? `${selectedOrg.name} (${selectedOrg.code})`
        : selectedOrgCode
      : `${selectedUser.name} — ${selectedUser.email}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPreviewSearch(activeOrgCodes, query)
      .then(({ data }) => {
        if (!active) return;
        setArticles(data.articles);
        setActiveArticle((prev) =>
          prev && data.articles.some((a) => a.id === prev.id) ? prev : null
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectorMode, selectedOrgCode, selectedUserId, query]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
  }

  return (
    <section aria-labelledby="preview-heading" className="space-y-5">
      <div>
        <h2 id="preview-heading" className="text-lg font-semibold text-slate-900">
          View as Client
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Simulate the exact client portal experience using the same audience filter as production.
          Internal and unlabeled pages are never shown.
        </p>
      </div>

      {/* Selector controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="block text-xs font-medium text-slate-600">Preview scope</span>
            <div role="group" aria-label="Preview scope" className="mt-1 inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                aria-pressed={selectorMode === 'org'}
                onClick={() => setSelectorMode('org')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  selectorMode === 'org' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                By Organization
              </button>
              <button
                type="button"
                aria-pressed={selectorMode === 'user'}
                onClick={() => setSelectorMode('user')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  selectorMode === 'user' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                By Client User
              </button>
            </div>
          </div>

          {selectorMode === 'org' ? (
            <div>
              <label htmlFor="preview-org" className="block text-xs font-medium text-slate-600">
                Organization
              </label>
              <select
                id="preview-org"
                value={selectedOrgCode}
                onChange={(e) => setSelectedOrgCode(e.target.value)}
                className="mt-1 min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {(orgs.length > 0
                  ? orgs
                  : [
                      { id: 1, name: 'PT Alfa', code: 'alfa' },
                      { id: 2, name: 'PT Beta', code: 'beta' },
                      { id: 3, name: 'PT Gamma', code: 'gamma' },
                    ]
                ).map((org) => (
                  <option key={org.id} value={org.code}>
                    {org.name} ({org.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="preview-user" className="block text-xs font-medium text-slate-600">
                Client user (supports multi-org)
              </label>
              <select
                id="preview-user"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(Number(e.target.value))}
                className="mt-1 min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {MOCK_PREVIEW_USERS.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-500">
          Active audience codes:{' '}
          {activeOrgCodes.map((c) => (
            <code key={c} className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
              aud-org-{c}
            </code>
          ))}
        </div>
      </div>

      <PreviewModeBanner orgName={activeLabel} />

      {/* Simulated Client Portal Container */}
      <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <label htmlFor="preview-search-input" className="block text-sm font-medium text-slate-800">
            Search client knowledge base as {activeLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="preview-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try searching VPN, maintenance, SLA…"
              className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Clear
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span>Quick test:</span>
            {QUICK_QUERIES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {term}
              </button>
            ))}
          </div>
        </form>

        <div className="mt-5" aria-live="polite">
          {loading ? (
            <p className="text-sm text-slate-600">Searching allowed articles…</p>
          ) : articles.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-6 text-center">
              <p className="font-medium text-slate-900">No articles visible for this query</p>
              <p className="mt-1 text-sm text-slate-600">
                Either no article matches &ldquo;{query}&rdquo; or matching articles belong to another
                organization / internal audience.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {articles.length} visible {articles.length === 1 ? 'article' : 'articles'}
                </p>
                {articles.map((article) => {
                  const selected = activeArticle?.id === article.id;
                  return (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className={`block w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0 truncate font-medium text-slate-900">
                          {article.title}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                            article.audienceBadge === 'org'
                              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          }`}
                        >
                          {article.audienceBadge === 'org'
                            ? `Exclusive: ${article.matchedOrgCodes.join(', ')}`
                            : 'Public'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{article.excerpt}</p>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                {activeArticle ? (
                  <article className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <h3 className="text-base font-semibold text-slate-900">
                        {activeArticle.title}
                      </h3>
                      <span className="text-xs text-slate-500">
                        Updated {new Date(activeArticle.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700">
                      {activeArticle.bodyText}
                    </p>
                  </article>
                ) : (
                  <div className="flex h-full min-h-40 items-center justify-center text-center text-sm text-slate-500">
                    Select an article on the left to inspect its portal view.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
