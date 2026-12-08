import { useEffect, useMemo, useState } from 'react';
import { fetchAdminArticles, fetchAdminOrgs } from '../../services/forgeRemote';
import type { AdminArticle, ArticleVisibility, ClientOrg } from '../../types/admin';

type StatusFilter = 'all' | 'unlabeled' | 'visible' | 'internal';

function renderVisibilityBadge(visibility: ArticleVisibility) {
  switch (visibility) {
    case 'visible':
      return (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
          Visible
        </span>
      );
    case 'hidden_unlabeled':
      return (
        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-300">
          Hidden · Unlabeled
        </span>
      );
    case 'hidden_internal':
      return (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300">
          Hidden · Internal
        </span>
      );
    case 'hidden_unmatched':
      return (
        <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200">
          Hidden · Unmatched Org
        </span>
      );
  }
}

export function ArticlesSection() {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminArticles(), fetchAdminOrgs()])
      .then(([articlesRes, orgsRes]) => {
        if (!active) return;
        setArticles(articlesRes.data);
        setOrgs(orgsRes.data.orgs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const unlabeledCount = useMemo(
    () => articles.filter((a) => a.visibility === 'hidden_unlabeled').length,
    [articles]
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      if (statusFilter === 'unlabeled' && article.visibility !== 'hidden_unlabeled') return false;
      if (statusFilter === 'visible' && article.visibility !== 'visible') return false;
      if (statusFilter === 'internal' && article.visibility !== 'hidden_internal') return false;

      if (orgFilter !== 'all') {
        const isPublic = article.rawLabels.includes('aud-all');
        const matchesOrg = article.rawLabels.includes(`aud-org-${orgFilter}`);
        const isInternal = article.rawLabels.includes('aud-internal');
        if (isInternal || (!isPublic && !matchesOrg)) return false;
      }

      if (q && !article.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [articles, statusFilter, orgFilter, searchQuery]);

  function resetFilters() {
    setStatusFilter('all');
    setOrgFilter('all');
    setSearchQuery('');
  }

  return (
    <section aria-labelledby="articles-heading" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="articles-heading" className="text-lg font-semibold text-slate-900">
            Articles &amp; Audience Visibility
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Review synced Confluence pages. Unlabeled pages are hidden by default (default deny).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {showGuide ? 'Hide labeling guide' : 'How to label articles'}
        </button>
      </div>

      {showGuide && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm text-slate-700">
          <p className="font-semibold text-slate-900">How to label articles in Confluence</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-all</code> — Visible to every client organization.
            </li>
            <li>
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-org-CODE</code> — Visible only to organizations with matching code (you can attach multiple org labels).
            </li>
            <li>
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-internal</code> — Always hidden from clients, even if combined with other labels.
            </li>
            <li>
              <strong>No label</strong> — Hidden automatically until labeled and re-synced.
            </li>
          </ul>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div role="group" aria-label="Filter by visibility status" className="flex flex-wrap gap-2">
          {(
            [
              { key: 'all', label: `All (${articles.length})` },
              { key: 'unlabeled', label: `Unlabeled (${unlabeledCount})` },
              { key: 'visible', label: 'Visible' },
              { key: 'internal', label: 'Internal' },
            ] as { key: StatusFilter; label: string }[]
          ).map(({ key, label }) => {
            const active = statusFilter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(key)}
                className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  active
                    ? key === 'unlabeled'
                      ? 'bg-amber-600 text-white'
                      : 'bg-blue-600 text-white'
                    : key === 'unlabeled' && unlabeledCount > 0
                      ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="article-org-filter" className="sr-only">
            Filter by organization
          </label>
          <select
            id="article-org-filter"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <option value="all">All organizations</option>
            {orgs.map((org) => (
              <option key={org.id} value={org.code}>
                Visible to {org.name} ({org.code})
              </option>
            ))}
          </select>

          <label htmlFor="article-search" className="sr-only">
            Search articles by title
          </label>
          <input
            id="article-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title…"
            className="min-h-9 w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading synced articles…
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">No articles match the current filters.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Title
                </th>
                <th scope="col" className="px-4 py-3">
                  Audience Labels
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3">
                  Last Synced
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Confluence
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredArticles.map((article) => (
                <tr key={article.id} className="hover:bg-slate-50/70">
                  <td className="max-w-xs px-4 py-3">
                    <div className="truncate font-medium text-slate-900" title={article.title}>
                      {article.title}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {article.audiences.length === 0 ? (
                      <span className="text-xs italic text-amber-700">No audience label</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {article.audiences.map((label) => (
                          <span
                            key={label}
                            className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">{renderVisibilityBadge(article.visibility)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500">
                    {new Date(article.syncedAt).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <a
                      href={article.confluenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      Open in Confluence
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
