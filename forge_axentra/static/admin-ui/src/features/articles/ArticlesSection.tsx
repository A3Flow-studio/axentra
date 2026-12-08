import { useEffect, useMemo, useState } from 'react';
import {
  AudienceBadge,
  formatAudienceDisplay,
  resolveOrgTone,
} from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconExternalLink,
  IconLock,
  IconSearch,
} from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchAdminArticles, fetchAdminOrgs } from '../../services/forgeRemote';
import type { AdminArticle, ClientOrg } from '../../types/admin';

type StatusFilter = 'all' | 'unlabeled' | 'visible' | 'internal';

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
    <section aria-labelledby="articles-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="articles-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#101C36]"
          >
            Article Audiences
          </h1>
          <p className="mt-1 text-sm text-[#5B6784]">
            Audit synced Confluence pages and label visibility. Unlabeled pages are hidden by default.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={() => setShowGuide((prev) => !prev)}>
          {showGuide ? 'Hide labeling guide' : 'How to label articles'}
        </Button>
      </div>

      {showGuide && (
        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 text-sm text-[#5B6784] shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <p className="font-semibold text-[#101C36]">Confluence Audience Labels (Default Deny)</p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <li className="flex items-center gap-2.5">
              <AudienceBadge label="General" tone="general" />
              <span className="text-xs">
                <code className="font-mono text-[#101C36]">aud-all</code> — Visible to all clients
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <AudienceBadge label="Alfa only" tone="alfa" />
              <span className="text-xs">
                <code className="font-mono text-[#101C36]">aud-org-CODE</code> — Scoped per org
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <AudienceBadge label="Internal only" tone="internal" />
              <span className="text-xs">
                <code className="font-mono text-[#101C36]">aud-internal</code> — Always hidden
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <AudienceBadge label="Unlabeled" tone="unlabeled" />
              <span className="text-xs">No label — Hidden until labeled</span>
            </li>
          </ul>
        </div>
      )}

      {/* Modern Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#DCE3EF] bg-white p-3.5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
        <div role="group" aria-label="Filter by visibility status" className="flex flex-wrap gap-1.5">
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
                className={`min-h-9 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  active
                    ? 'bg-[#101C36] text-white'
                    : key === 'unlabeled' && unlabeledCount > 0
                      ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'text-[#5B6784] hover:bg-[#F4F7FB] hover:text-[#101C36]'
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
            className="min-h-9 rounded-[6px] border border-[#DCE3EF] bg-white px-3 py-1.5 text-xs font-medium text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <option value="all">All audiences</option>
            {orgs.map((org) => (
              <option key={org.id} value={org.code}>
                Visible to {org.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <IconSearch
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6784]"
            />
            <label htmlFor="article-search" className="sr-only">
              Search articles
            </label>
            <input
              id="article-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles…"
              className="min-h-9 w-52 rounded-[6px] border border-[#DCE3EF] bg-[#F4F7FB]/60 py-1.5 pl-8 pr-3 text-base text-[#101C36] placeholder:text-[#5B6784] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-xs"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonList rows={5} />
      ) : filteredArticles.length === 0 ? (
        <EmptyState
          title="No articles match your filter"
          description="Try clearing your search query or switching back to All audiences."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#DCE3EF] bg-white shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <ul className="divide-y divide-[#DCE3EF]">
            {filteredArticles.map((article) => (
              <li
                key={article.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[#F4F7FB]/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {article.visibility === 'visible' ? (
                      <span
                        title="Visible in portal"
                        className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                      />
                    ) : article.visibility === 'hidden_internal' ? (
                      <IconLock size={13} className="text-[#5B6784]" />
                    ) : (
                      <span
                        title="Hidden from portal"
                        className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                      />
                    )}
                    <h2
                      className="truncate text-sm font-semibold text-[#101C36]"
                      title={article.title}
                    >
                      {article.title}
                    </h2>
                  </div>
                  <p className="pl-4 text-xs text-[#5B6784]">
                    Synced {new Date(article.syncedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {article.audiences.length === 0 ? (
                      <AudienceBadge label="Unlabeled" tone="unlabeled" />
                    ) : (
                      article.audiences.map((raw) => (
                        <AudienceBadge
                          key={raw}
                          label={formatAudienceDisplay(raw)}
                          tone={resolveOrgTone(raw)}
                        />
                      ))
                    )}
                  </div>
                  <a
                    href={article.confluenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 rounded-[6px] border border-[#DCE3EF] bg-white px-2.5 py-1 text-xs font-medium text-[#315CEB] transition-colors duration-150 hover:bg-[#F4F7FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                  >
                    <span>Confluence</span>
                    <IconExternalLink size={12} />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
