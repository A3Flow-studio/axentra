import { useEffect, useMemo, useState } from 'react';
import {
  AudienceBadge,
  formatAudienceDisplay,
  resolveLabelTone,
} from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconExternalLink, IconRefresh, IconSearch } from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  fetchAdminArticles,
  fetchAdminOrgs,
  fetchUnansweredQuestions,
} from '../../services/forgeRemote';
import type {
  AdminArticle,
  AdminOverview,
  AdminTab,
  ClientOrg,
  UnansweredQuestionGroup,
} from '../../types/admin';

type StatusFilter = 'all' | 'unlabeled' | 'visible' | 'internal';

interface KnowledgeBasePageProps {
  overview: AdminOverview;
  syncing: boolean;
  onSyncNow: () => void;
  onNavigate: (tab: AdminTab) => void;
}

export function KnowledgeBasePage({
  overview,
  syncing,
  onSyncNow,
  onNavigate,
}: KnowledgeBasePageProps) {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showUnanswered, setShowUnanswered] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminArticles(), fetchAdminOrgs(), fetchUnansweredQuestions()])
      .then(([articlesRes, orgsRes, questionsRes]) => {
        if (!active) return;
        setArticles(articlesRes.data);
        setOrgs(orgsRes.data.orgs);
        setQuestions(questionsRes.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedSpace = overview.spaces.find((s) => s.id === overview.config.kbSpaceId);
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
    <section aria-labelledby="kb-heading" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="kb-heading" className="text-xl font-semibold text-[#172B4D]">
            Knowledge base
          </h1>
          <p className="mt-0.5 text-sm text-[#44546F]">
            Pages from your connected Confluence space are synced here and filtered by audience
            labels before appearing in the client portal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
            Configure space
          </Button>
          <Button size="sm" disabled={syncing} onClick={onSyncNow}>
            <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Synchronizing…' : 'Sync now'}
          </Button>
        </div>
      </div>

      {/* Compact Connected Space Summary Bar */}
      <div className="grid gap-3 rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-3 text-xs sm:grid-cols-4">
        <div>
          <span className="text-[#626F86]">Confluence space</span>
          <div className="mt-0.5 font-semibold text-[#172B4D]">
            {selectedSpace ? selectedSpace.name : overview.config.kbSpaceId}
          </div>
        </div>
        <div>
          <span className="text-[#626F86]">Space key &amp; pages</span>
          <div className="mt-0.5 font-medium text-[#172B4D] tabular-nums">
            {selectedSpace ? `${selectedSpace.key} · ${articles.length || selectedSpace.pageCount} pages` : `${articles.length} pages`}
          </div>
        </div>
        <div>
          <span className="text-[#626F86]">Sync status</span>
          <div className="mt-0.5">
            <AudienceBadge
              label={overview.lastSyncAt ? 'Synced' : 'Pending'}
              tone={overview.lastSyncAt ? 'success' : 'neutral'}
            />
          </div>
        </div>
        <div>
          <span className="text-[#626F86]">Last synchronized</span>
          <div className="mt-0.5 text-[#172B4D]">
            {overview.lastSyncAt ? new Date(overview.lastSyncAt).toLocaleString() : 'Not yet synced'}
          </div>
        </div>
      </div>

      {/* Compact Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <IconSearch
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#626F86]"
            />
            <label htmlFor="kb-search" className="sr-only">
              Search pages
            </label>
            <input
              id="kb-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pages"
              className="h-8 w-52 rounded-[3px] border border-[#DFE1E6] bg-white pl-8 pr-2.5 text-xs text-[#172B4D] placeholder:text-[#626F86] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
            />
          </div>

          <label htmlFor="kb-org-filter" className="sr-only">
            Filter by organization
          </label>
          <select
            id="kb-org-filter"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="h-8 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-xs text-[#172B4D] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
          >
            <option value="all">All organizations</option>
            {orgs.map((org) => (
              <option key={org.id} value={org.code}>
                Visible to {org.name}
              </option>
            ))}
          </select>
        </div>

        <div role="group" aria-label="Filter pages by status" className="flex flex-wrap gap-1">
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
                className={`h-8 rounded-[3px] px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
                  active
                    ? 'bg-[#E9F2FF] text-[#0055CC]'
                    : 'text-[#44546F] hover:bg-[#091E420F] hover:text-[#172B4D]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Synchronized Pages Table */}
      {loading ? (
        <SkeletonList rows={5} />
      ) : filteredArticles.length === 0 ? (
        <EmptyState
          title="No pages match the current filters"
          description="Clear your search query or change the visibility filter to see all synced pages."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-[3px] border border-[#DFE1E6] bg-white">
          <table className="min-w-full divide-y divide-[#DFE1E6] text-left text-sm">
            <thead className="bg-[#F7F8F9] text-xs font-semibold text-[#44546F]">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Page title
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Confluence labels
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Portal visibility
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Last synced
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  Source
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1E6]">
              {filteredArticles.map((article) => (
                <tr key={article.id} className="hover:bg-[#F7F8F9]">
                  <td className="max-w-xs px-4 py-2.5 font-medium text-[#172B4D]">
                    <div className="truncate" title={article.title}>
                      {article.title}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    {article.audiences.length === 0 ? (
                      <span className="text-xs text-[#626F86]">None</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {article.audiences.map((raw) => (
                          <AudienceBadge
                            key={raw}
                            label={formatAudienceDisplay(raw)}
                            tone={resolveLabelTone(raw)}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {article.visibility === 'visible' ? (
                      <AudienceBadge label="Visible" tone="success" />
                    ) : article.visibility === 'hidden_unlabeled' ? (
                      <AudienceBadge label="Hidden · Unlabeled" tone="warning" />
                    ) : article.visibility === 'hidden_internal' ? (
                      <AudienceBadge label="Hidden · Internal" tone="neutral" />
                    ) : (
                      <AudienceBadge label="Hidden · Unmatched" tone="danger" />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[#626F86] tabular-nums">
                    {new Date(article.syncedAt).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <a
                      href={article.confluenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0C66E4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
                    >
                      <span>Open</span>
                      <IconExternalLink size={12} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Unanswered Client Questions (K06 — integrated cleanly into Knowledge Base) */}
      <div className="rounded-[3px] border border-[#DFE1E6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F7F8F9] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold text-[#172B4D]">
              Unanswered client questions
            </h2>
            <AudienceBadge label={`${questions.length} topics`} tone="neutral" />
          </div>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => setShowUnanswered((prev) => !prev)}
          >
            {showUnanswered ? 'Hide' : 'Show details'}
          </Button>
        </div>

        {showUnanswered && (
          <div className="divide-y divide-[#DFE1E6] border-t border-[#DFE1E6]">
            {questions.length === 0 ? (
              <p className="px-4 py-4 text-xs text-[#626F86]">
                No unanswered questions recorded.
              </p>
            ) : (
              questions.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <AudienceBadge label={`${item.count} asks`} tone="warning" />
                      <span className="font-medium text-[#172B4D]">{item.normalizedQuestion}</span>
                    </div>
                    <p className="text-xs text-[#626F86]">
                      Organizations: {item.orgs.join(', ')} · Last asked{' '}
                      {new Date(item.lastAskedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <a
                    href={item.createArticleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0C66E4] hover:underline"
                  >
                    <span>Write page in Confluence</span>
                    <IconExternalLink size={12} />
                  </a>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
