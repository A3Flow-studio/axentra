import { useEffect, useMemo, useRef, useState } from 'react';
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
  IconCopy,
  IconExternalLink,
  IconFileText,
  IconGrid,
  IconList,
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
  AdminNavigateFn,
  AdminNavigateOptions,
  AdminOverview,
  ClientOrg,
  KbStatusFilter,
  UnansweredQuestionGroup,
} from '../../types/admin';
import { canOrgReadArticle } from '../../utils/audienceFilter';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { openExternalUrl, safeExternalUrl } from '../../utils/urlSafety';

type ViewMode = 'table' | 'matrix';

interface KnowledgeBasePageProps {
  overview: AdminOverview;
  syncing: boolean;
  syncVersion?: number;
  initialNavOptions?: AdminNavigateOptions | null;
  navNonce?: number;
  onSyncNow: () => void;
  onNavigate: AdminNavigateFn;
}

export function KnowledgeBasePage({
  overview,
  syncing,
  syncVersion = 0,
  initialNavOptions,
  navNonce = 0,
  onSyncNow,
  onNavigate,
}: KnowledgeBasePageProps) {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<KbStatusFilter>(
    initialNavOptions?.kbStatusFilter ?? 'all'
  );
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [showUnanswered, setShowUnanswered] = useState(
    Boolean(initialNavOptions?.kbExpandUnanswered)
  );
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [copyLabelError, setCopyLabelError] = useState<string | null>(null);
  const [showAllTags, setShowAllTags] = useState(false);
  const unansweredRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!copiedLabel) return;
    const timer = window.setTimeout(() => setCopiedLabel(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedLabel]);

  async function handleCopyLabel(tag: string) {
    setCopyLabelError(null);
    try {
      await navigator.clipboard.writeText(tag);
      setCopiedLabel(tag);
    } catch {
      setCopiedLabel(null);
      setCopyLabelError(`Clipboard unavailable. Type "${tag}" directly in Confluence.`);
    }
  }

  useEffect(() => {
    if (!navNonce || !initialNavOptions) return;
    if (initialNavOptions.kbStatusFilter) {
      setStatusFilter(initialNavOptions.kbStatusFilter);
    }
    if (initialNavOptions.kbExpandUnanswered) {
      setShowUnanswered(true);
      window.requestAnimationFrame(() => {
        unansweredRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, [navNonce, initialNavOptions]);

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

      if (orgFilter !== 'all' && !canOrgReadArticle(article.rawLabels, orgFilter)) return false;

      if (q) {
        const matchesTitle = article.title.toLowerCase().includes(q);
        const matchesLabel = article.rawLabels.some((l) => l.toLowerCase().includes(q));
        if (!matchesTitle && !matchesLabel) return false;
      }
      return true;
    });
  }, [articles, statusFilter, orgFilter, searchQuery]);

  function resetFilters() {
    setStatusFilter('all');
    setOrgFilter('all');
    setSearchQuery('');
  }

  const totalPages = articles.length || selectedSpace?.pageCount || 0;
  const copyableTags = useMemo(
    () => [
      'aud-all',
      ...orgs.map((o) => `aud-org-${o.code}`),
      'aud-internal',
    ],
    [orgs]
  );
  const showRemediationStrip =
    unlabeledCount > 0 ||
    unmatchedCount > 0 ||
    statusFilter === 'unlabeled' ||
    statusFilter === 'unmatched';
  const visibleCopyTags = showAllTags ? copyableTags : copyableTags.slice(0, 6);

  return (
    <section aria-labelledby="kb-heading" className="space-y-5">
      <PageHeroBanner
        headingId="kb-heading"
        icon={<IconFileText size={22} />}
        title="Knowledge base"
        description="Synchronize Confluence pages and audit audience access across organizations"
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
        <div className="min-w-0 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
          <div className="text-xs font-medium text-ax-text-subtle">Confluence space</div>
          <div className="mt-1 truncate text-sm font-semibold text-ax-text">
            {selectedSpace ? selectedSpace.name : overview.config.kbSpaceId}
          </div>
          <div className="mt-0.5 text-xs text-ax-text-subtlest tabular-nums">
            {selectedSpace ? `${selectedSpace.key} · ${totalPages} pages` : `${totalPages} pages`}
          </div>
        </div>

        <div className="min-w-0 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
          <div className="text-xs font-medium text-ax-text-subtle">Visible in portal</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-ax-text">
            {visibleCount}{' '}
            <span className="text-xs font-normal text-ax-text-subtlest">of {articles.length} pages</span>
          </div>
          <div className="mt-0.5 text-xs tabular-nums text-ax-text-subtlest">
            {overview.lastSyncAt
              ? `Synced ${formatDateTime(overview.lastSyncAt)}`
              : 'Not yet synced'}
          </div>
        </div>

        <div className="min-w-0 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
          <div className="text-xs font-medium text-ax-text-subtle">Hidden (default deny)</div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-ax-text">
            {unlabeledCount + internalCount + unmatchedCount}
          </div>
          <div className="mt-0.5 text-xs text-ax-text-subtlest tabular-nums">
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
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ax-text-subtlest"
            />
            <label htmlFor="kb-search" className="sr-only">
              Search pages
            </label>
            <input
              id="kb-search"
              name="kbSearch"
              type="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pages"
              className="h-8 w-48 rounded-[4px] border border-ax-border-control bg-ax-surface pl-8 pr-2.5 text-xs text-ax-text placeholder:text-ax-text-subtlest focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
            />
          </div>

          <label htmlFor="kb-org-filter" className="sr-only">
            Filter by organization
          </label>
          <select
            id="kb-org-filter"
            name="kbOrgFilter"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="h-8 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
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
                { key: 'visible', label: `Visible (${visibleCount})` },
                { key: 'internal', label: `Internal (${internalCount})` },
              ] as { key: KbStatusFilter; label: string }[]
            ).map(({ key, label }) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(key)}
                  className={`h-8 cursor-pointer rounded-[4px] px-2.5 text-xs font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                    active
                      ? 'bg-ax-accent-subtle text-ax-accent-hover'
                      : 'text-ax-text-subtle hover:bg-ax-hover hover:text-ax-text'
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
          className="inline-flex rounded-[4px] border border-ax-border bg-ax-subtle p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
              viewMode === 'table'
                ? 'bg-ax-surface text-ax-accent shadow-[var(--ax-shadow-control)]'
                : 'text-ax-text-subtle hover:text-ax-text'
            }`}
          >
            <IconList size={13} />
            <span>Table</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'matrix'}
            onClick={() => setViewMode('matrix')}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
              viewMode === 'matrix'
                ? 'bg-ax-surface text-ax-accent shadow-[var(--ax-shadow-control)]'
                : 'text-ax-text-subtle hover:text-ax-text'
            }`}
          >
            <IconGrid size={13} />
            <span>Access matrix</span>
          </button>
        </div>
      </div>

      {/* Label Remediation Guide (shown when unlabeled/unmatched pages exist or those filters are active) */}
      {showRemediationStrip && (
        <div className="rounded-[6px] border border-ax-border bg-ax-subtle px-4 py-3 text-xs text-ax-text-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <strong className="font-semibold text-ax-text">How to make pages visible:</strong>{' '}
              Pages stay hidden by default until labeled in Confluence. Click a label to copy, add
              it to the Confluence page, then click <strong className="text-ax-text">Sync now</strong>.
            </p>
            <span className="sr-only" role="status" aria-live="polite">
              {copiedLabel ? `Copied label ${copiedLabel}.` : copyLabelError ?? ''}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {visibleCopyTags.map((tag) => {
              const isCopied = copiedLabel === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => void handleCopyLabel(tag)}
                  aria-label={isCopied ? `Copied ${tag}` : `Copy label ${tag}`}
                  className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border border-ax-border-control bg-ax-surface px-2 py-1 font-mono text-[11px] text-ax-text transition-colors duration-150 hover:border-ax-accent hover:text-ax-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                >
                  {isCopied ? (
                    <IconCheck size={11} className="text-ax-success-text" />
                  ) : (
                    <IconCopy size={11} className="text-ax-text-subtlest" />
                  )}
                  <span>{isCopied ? `${tag} (copied)` : tag}</span>
                </button>
              );
            })}
            {copyableTags.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllTags((prev) => !prev)}
                className="min-h-7 cursor-pointer rounded-[4px] px-2 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
              >
                {showAllTags ? 'Show fewer' : `Show all ${copyableTags.length} labels`}
              </button>
            )}
          </div>
          {copyLabelError && (
            <p role="alert" className="mt-1.5 text-[11px] text-ax-danger-text">
              {copyLabelError}
            </p>
          )}
        </div>
      )}

      {/* Synchronized Pages: Table OR Access Matrix */}
      {loading ? (
        <SkeletonList rows={5} />
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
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
        <div className="overflow-x-auto rounded-[6px] border border-ax-border bg-ax-surface">
          <table className="min-w-full divide-y divide-ax-border text-left text-sm">
            <thead className="bg-ax-subtle text-xs font-semibold text-ax-text-subtle">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Page title
                </th>
                <th scope="col" className="px-4 py-3">
                  Confluence labels
                </th>
                <th scope="col" className="px-4 py-3">
                  Portal visibility
                </th>
                <th scope="col" className="px-4 py-3">
                  Last synced
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Source
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ax-border">
              {filteredArticles.map((article) => (
                <tr key={article.id} className="hover:bg-ax-subtle">
                  <td className="max-w-xs px-4 py-3 font-medium text-ax-text">
                    <div className="truncate" title={article.title}>
                      {article.title}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {article.audiences.length === 0 ? (
                      <span className="text-xs text-ax-text-subtlest">None</span>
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
                  <td className="px-4 py-3">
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
                  <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ax-text-subtlest">
                    {formatDateTime(article.syncedAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {(() => {
                      const safeUrl = safeExternalUrl(article.confluenceUrl);
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${article.title} in Confluence`}
                          onClick={(e) => openExternalUrl(e, safeUrl)}
                          className="inline-flex min-h-6 items-center gap-1 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                        >
                          <span>Open</span>
                          <IconExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-xs text-ax-text-subtlest">Unavailable</span>
                      );
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="max-h-[540px] overflow-auto rounded-[6px] border border-ax-border bg-ax-surface">
            <table className="min-w-full divide-y divide-ax-border text-left text-sm">
              <thead className="bg-ax-subtle text-xs font-semibold text-ax-text-subtle">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 top-0 z-20 border-b border-r border-ax-border bg-ax-subtle px-4 py-3"
                  >
                    Page &amp; Confluence labels
                  </th>
                  {orgs.map((org) => (
                    <th
                      key={org.id}
                      scope="col"
                      className="sticky top-0 z-10 border-b border-ax-border bg-ax-subtle px-4 py-3 text-center"
                    >
                      <div>{org.name}</div>
                      <div className="font-mono text-[11px] font-normal text-ax-text-subtlest">
                        {org.code}
                      </div>
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="sticky top-0 z-10 border-b border-ax-border bg-ax-subtle px-4 py-3 text-right"
                  >
                    Source
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ax-border">
                {filteredArticles.map((article) => {
                  const isUnmatched = article.visibility === 'hidden_unmatched';
                  return (
                    <tr key={article.id} className="group bg-ax-surface hover:bg-ax-subtle">
                      <td className="sticky left-0 z-[5] max-w-[200px] border-r border-ax-border bg-ax-surface px-4 py-3 group-hover:bg-ax-subtle sm:max-w-sm">
                        <div className="truncate font-medium text-ax-text" title={article.title}>
                          {article.title}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {article.audiences.length === 0 ? (
                            <AudienceBadge label="Unlabeled · Default deny" tone="warning" />
                          ) : (
                            <>
                              {article.audiences.map((raw) => (
                                <AudienceBadge
                                  key={raw}
                                  label={formatAudienceDisplay(raw)}
                                  tone={resolveLabelTone(raw)}
                                />
                              ))}
                              {isUnmatched && (
                                <AudienceBadge label="Unmatched org code" tone="danger" />
                              )}
                            </>
                          )}
                        </div>
                      </td>

                      {orgs.map((org) => {
                        const allowed = canOrgReadArticle(article.rawLabels, org.code);
                        return (
                          <td key={org.id} className="px-4 py-3 text-center">
                            {allowed ? (
                              <span
                                title={`Visible to ${org.name}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ax-success-bg text-ax-success-text"
                              >
                                <IconCheck size={13} />
                                <span className="sr-only">Visible to {org.name}</span>
                              </span>
                            ) : (
                              <span
                                title={`Blocked for ${org.name}`}
                                className="inline-flex h-6 w-6 items-center justify-center text-ax-text-subtlest"
                              >
                                <IconMinus size={14} />
                                <span className="sr-only">Blocked for {org.name}</span>
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {(() => {
                          const safeUrl = safeExternalUrl(article.confluenceUrl);
                          return safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${article.title} in Confluence`}
                              onClick={(e) => openExternalUrl(e, safeUrl)}
                              className="inline-flex min-h-6 items-center gap-1 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                            >
                              <span>Open</span>
                              <IconExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="text-xs text-ax-text-subtlest">Unavailable</span>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-ax-text-subtle">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-ax-success-bg text-ax-success-text">
                <IconCheck size={10} />
              </span>
              Visible to organization
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IconMinus size={12} className="text-ax-text-subtlest" />
              Blocked (hidden from portal &amp; AI)
            </span>
          </div>
        </div>
      )}

      {/* Unanswered Client Questions (K06 — integrated cleanly into Knowledge Base) */}
      <div ref={unansweredRef} className="rounded-[6px] border border-ax-border bg-ax-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-ax-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold text-ax-text">
              Unanswered client questions
            </h2>
            <AudienceBadge label={`${questions.length} topics`} tone="neutral" />
          </div>
          <Button
            variant="subtle"
            size="sm"
            aria-expanded={showUnanswered}
            aria-controls={showUnanswered ? 'unanswered-questions-panel' : undefined}
            onClick={() => setShowUnanswered((prev) => !prev)}
          >
            {showUnanswered ? 'Hide' : 'Show details'}
          </Button>
        </div>

        {showUnanswered && (
          <div id="unanswered-questions-panel" className="divide-y divide-ax-border border-t border-ax-border">
            {questions.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ax-text-subtlest">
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
                      <AudienceBadge label={`${item.count}× asked`} tone="info" />
                      <span className="font-medium text-ax-text">{item.normalizedQuestion}</span>
                    </div>
                    <p className="text-xs tabular-nums text-ax-text-subtlest">
                      Organizations: {item.orgs.join(', ')} · Last asked{' '}
                      {formatDate(item.lastAskedAt)}
                    </p>
                  </div>
                  {(() => {
                    const safeUrl = safeExternalUrl(item.createArticleUrl);
                    return safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Write page for ${item.normalizedQuestion} in Confluence`}
                        onClick={(e) => openExternalUrl(e, safeUrl)}
                        className="inline-flex min-h-6 items-center gap-1 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                      >
                        <span>Write page in Confluence</span>
                        <IconExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="text-xs text-ax-text-subtlest">Unavailable</span>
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
