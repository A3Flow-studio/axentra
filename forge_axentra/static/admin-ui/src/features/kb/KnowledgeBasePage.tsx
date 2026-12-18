import { useEffect, useMemo, useState } from 'react';
import {
  AudienceBadge,
  formatAudienceDisplay,
  resolveLabelTone,
} from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlert,
  IconCheck,
  IconExternalLink,
  IconFileText,
  IconGrid,
  IconList,
  IconLock,
  IconMinus,
  IconRefresh,
  IconSearch,
} from '../../components/ui/Icons';
import { PageHeroBanner } from '../../components/ui/PageHeroBanner';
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
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { safeExternalUrl } from '../../utils/urlSafety';

type StatusFilter = 'all' | 'unlabeled' | 'unmatched' | 'visible' | 'internal';
type ViewMode = 'table' | 'matrix';

interface KnowledgeBasePageProps {
  overview: AdminOverview;
  syncing: boolean;
  syncVersion?: number;
  onSyncNow: () => void;
  onNavigate: (tab: AdminTab) => void;
}

function canOrgReadArticle(article: AdminArticle, orgCode: string): boolean {
  const labels = article.rawLabels.map((l) => l.toLowerCase());
  if (labels.includes('aud-internal')) return false;
  return labels.includes('aud-all') || labels.includes(`aud-org-${orgCode.toLowerCase()}`);
}

export function KnowledgeBasePage({
  overview,
  syncing,
  syncVersion = 0,
  onSyncNow,
  onNavigate,
}: KnowledgeBasePageProps) {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [showUnanswered, setShowUnanswered] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([fetchAdminArticles(), fetchAdminOrgs(), fetchUnansweredQuestions()])
      .then(([articlesRes, orgsRes, questionsRes]) => {
        if (!active) return;
        setArticles(articlesRes.data);
        setOrgs(orgsRes.data.orgs);
        setQuestions(questionsRes.data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(getFriendlyErrorMessage(err, 'kb'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, syncVersion]);

  const selectedSpace = overview.spaces.find((s) => s.id === overview.config.kbSpaceId);
  const unlabeledCount = useMemo(
    () => articles.filter((a) => a.visibility === 'hidden_unlabeled').length,
    [articles]
  );
  const internalCount = useMemo(
    () => articles.filter((a) => a.visibility === 'hidden_internal').length,
    [articles]
  );
  const visibleCount = useMemo(
    () => articles.filter((a) => a.visibility === 'visible').length,
    [articles]
  );
  const unmatchedCount = useMemo(
    () => articles.filter((a) => a.visibility === 'hidden_unmatched').length,
    [articles]
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      if (statusFilter === 'unlabeled' && article.visibility !== 'hidden_unlabeled') return false;
      if (statusFilter === 'unmatched' && article.visibility !== 'hidden_unmatched') return false;
      if (statusFilter === 'visible' && article.visibility !== 'visible') return false;
      if (statusFilter === 'internal' && article.visibility !== 'hidden_internal') return false;

      if (orgFilter !== 'all' && !canOrgReadArticle(article, orgFilter)) return false;

      if (q && !article.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [articles, statusFilter, orgFilter, searchQuery]);

  function resetFilters() {
    setStatusFilter('all');
    setOrgFilter('all');
    setSearchQuery('');
  }

  const totalPages = articles.length || selectedSpace?.pageCount || 0;

  return (
    <section aria-labelledby="kb-heading" className="space-y-5">
      <PageHeroBanner
        headingId="kb-heading"
        variant="kb"
        icon={<IconFileText size={22} />}
        title="Knowledge base"
        description="Synchronize Confluence pages and audit audience access across organizations."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
              Configure space
            </Button>
            <Button size="sm" disabled={syncing} onClick={onSyncNow}>
              <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Synchronizing…' : 'Sync now'}
            </Button>
          </>
        }
      />

      {/* 3 Compact Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3">
          <div className="text-xs font-medium text-[#44546F]">Confluence space</div>
          <div className="mt-1 truncate text-sm font-semibold text-[#172B4D]">
            {selectedSpace ? selectedSpace.name : overview.config.kbSpaceId}
          </div>
          <div className="mt-0.5 text-xs text-[#626F86] tabular-nums">
            {selectedSpace ? `${selectedSpace.key} · ${totalPages} pages` : `${totalPages} pages`}
          </div>
        </div>

        <div className="rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3">
          <div className="text-xs font-medium text-[#44546F]">Visible in portal</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-[#172B4D]">
            {visibleCount}{' '}
            <span className="text-xs font-normal text-[#626F86]">of {articles.length} pages</span>
          </div>
          <div className="mt-0.5 text-xs text-[#626F86]">
            {overview.lastSyncAt
              ? `Synced ${new Date(overview.lastSyncAt).toLocaleString()}`
              : 'Not yet synced'}
          </div>
        </div>

        <div className="rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3">
          <div className="text-xs font-medium text-[#44546F]">Hidden (default deny)</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-[#172B4D]">
            {unlabeledCount + internalCount + unmatchedCount}
          </div>
          <div className="mt-0.5 text-xs text-[#626F86] tabular-nums">
            {unlabeledCount} unlabeled · {internalCount} internal · {unmatchedCount} unmatched
          </div>
        </div>
      </div>

      {/* Filter Toolbar + Table | Access Matrix Toggle */}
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
              className="h-8 w-48 rounded-[3px] border border-[#DFE1E6] bg-white pl-8 pr-2.5 text-xs text-[#172B4D] placeholder:text-[#626F86] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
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

          <div role="group" aria-label="Filter pages by status" className="flex flex-wrap gap-1">
            {(
              [
                { key: 'all', label: `All (${articles.length})` },
                { key: 'unlabeled', label: `Unlabeled (${unlabeledCount})` },
                { key: 'unmatched', label: `Unmatched (${unmatchedCount})` },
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

        {/* Signature Innovation #2 — Table | Access Matrix Segmented Toggle */}
        <div
          role="group"
          aria-label="Knowledge base view mode"
          className="inline-flex rounded-[4px] border border-[#DFE1E6] bg-[#F7F8F9] p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-medium transition-colors ${
              viewMode === 'table'
                ? 'bg-white text-[#0C66E4] shadow-2xs'
                : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            <IconList size={13} />
            <span>Table</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'matrix'}
            onClick={() => setViewMode('matrix')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-medium transition-colors ${
              viewMode === 'matrix'
                ? 'bg-white text-[#0C66E4] shadow-2xs'
                : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            <IconGrid size={13} />
            <span>Access matrix</span>
          </button>
        </div>
      </div>

      {/* Synchronized Pages: Table OR Access Matrix */}
      {loading ? (
        <SkeletonList rows={5} />
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FFD5D2] bg-[#FFECEB] px-4 py-3 text-xs text-[#AE2E24]"
        >
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={15} className="shrink-0" />
            {loadError}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            <IconRefresh size={13} />
            <span>Retry</span>
          </Button>
        </div>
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
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-[6px] border border-[#DFE1E6] bg-white">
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
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs tabular-nums text-[#626F86]">
                    {new Date(article.syncedAt).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {(() => {
                      const safeUrl = safeExternalUrl(article.confluenceUrl);
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0C66E4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
                        >
                          <span>Open</span>
                          <IconExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-xs text-[#626F86]">Unavailable</span>
                      );
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-[#DFE1E6] bg-white">
          <table className="min-w-full divide-y divide-[#DFE1E6] text-left text-sm">
            <thead className="bg-[#F7F8F9] text-xs font-semibold text-[#44546F]">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Page &amp; Confluence labels
                </th>
                {orgs.map((org) => (
                  <th key={org.id} scope="col" className="px-4 py-2.5 text-center">
                    <div>{org.name}</div>
                    <div className="font-mono text-[10px] font-normal text-[#626F86]">
                      {org.code}
                    </div>
                  </th>
                ))}
                <th scope="col" className="px-4 py-2.5 text-right">
                  Source
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE1E6]">
              {filteredArticles.map((article) => {
                const isUnlabeled = article.visibility === 'hidden_unlabeled';
                return (
                  <tr
                    key={article.id}
                    className={
                      isUnlabeled
                        ? 'bg-[#FFF7D6]/40 hover:bg-[#FFF7D6]/60'
                        : 'hover:bg-[#F7F8F9]'
                    }
                  >
                    <td className="max-w-sm px-4 py-2.5">
                      <div className="truncate font-medium text-[#172B4D]" title={article.title}>
                        {article.title}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {article.audiences.length === 0 ? (
                          <AudienceBadge label="Unlabeled · Default deny" tone="warning" />
                        ) : (
                          article.audiences.map((raw) => (
                            <AudienceBadge
                              key={raw}
                              label={formatAudienceDisplay(raw)}
                              tone={resolveLabelTone(raw)}
                            />
                          ))
                        )}
                      </div>
                    </td>

                    {orgs.map((org) => {
                      const allowed = canOrgReadArticle(article, org.code);
                      return (
                        <td key={org.id} className="px-4 py-2.5 text-center">
                          {allowed ? (
                            <span
                              title={`Visible to ${org.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DCFFF1] text-[#216E4E]"
                            >
                              <IconCheck size={13} />
                              <span className="sr-only">Visible to {org.name}</span>
                            </span>
                          ) : (
                            <span
                              title={`Blocked (404) for ${org.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center text-[#8993A4]"
                            >
                              <IconMinus size={14} />
                              <span className="sr-only">Blocked (404) for {org.name}</span>
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {(() => {
                        const safeUrl = safeExternalUrl(article.confluenceUrl);
                        return safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0C66E4] hover:underline"
                          >
                            <span>Open</span>
                            <IconExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-xs text-[#626F86]">Unavailable</span>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Unanswered Client Questions (K06 — integrated cleanly into Knowledge Base) */}
      <div className="rounded-[6px] border border-[#DFE1E6] bg-white">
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
                  {(() => {
                    const safeUrl = safeExternalUrl(item.createArticleUrl);
                    return safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0C66E4] hover:underline"
                      >
                        <span>Write page in Confluence</span>
                        <IconExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="text-xs text-[#626F86]">Unavailable</span>
                    );
                  })()}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
