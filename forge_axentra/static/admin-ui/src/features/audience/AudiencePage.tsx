import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PreviewModeBanner } from '../../components/PreviewModeBanner';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlert,
  IconBuilding,
  IconCheck,
  IconChevronRight,
  IconFileText,
  IconLock,
  IconRefresh,
  IconSearch,
  IconShield,
  IconUsers,
} from '../../components/ui/Icons';
import { InlineConfirmBar } from '../../components/ui/InlineConfirmBar';
import { PageHeroBanner } from '../../components/ui/PageHeroBanner';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  fetchAdminArticles,
  fetchAdminOrgs,
  fetchPreviewSearch,
  updateAdminOrgCode,
} from '../../services/forgeRemote';
import type {
  AdminArticle,
  AdminTab,
  ClientOrg,
  PreviewArticleItem,
  PreviewUserOption,
} from '../../types/admin';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';

type AudienceSubTab = 'rules' | 'preview';
type PreviewScopeMode = 'org' | 'user';
type PreviewTestType = 'search' | 'url';

interface AudiencePageProps {
  portalSlug?: string;
  syncing: boolean;
  syncVersion?: number;
  onSyncNow: () => void;
  onNavigate: (tab: AdminTab) => void;
}

const ORG_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QUICK_QUERIES = ['VPN', 'maintenance', 'SLA', 'reset password', 'gudang'];

function isArticleVisibleToOrg(article: AdminArticle, orgCode: string): boolean {
  const labels = article.rawLabels.map((l) => l.toLowerCase());
  if (labels.includes('aud-internal')) return false;
  return labels.includes('aud-all') || labels.includes(`aud-org-${orgCode.toLowerCase()}`);
}

function getBlockedReason(article: AdminArticle): { label: string; tone: 'neutral' | 'warning' | 'info' } {
  const labels = article.rawLabels.map((l) => l.toLowerCase());
  if (labels.includes('aud-internal')) {
    return { label: 'Internal only', tone: 'neutral' };
  }
  if (labels.some((l) => l.startsWith('aud-org-'))) {
    return { label: 'Other org', tone: 'info' };
  }
  return { label: 'Unlabeled', tone: 'warning' };
}

export function AudiencePage({
  portalSlug,
  syncing,
  syncVersion = 0,
  onSyncNow,
  onNavigate,
}: AudiencePageProps) {
  const effectiveSlug = (portalSlug || 'portal').trim() || 'portal';
  const [subTab, setSubTab] = useState<AudienceSubTab>('rules');
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [previewUsers, setPreviewUsers] = useState<PreviewUserOption[]>([]);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [orphanLabels, setOrphanLabels] = useState<string[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [orgSearch, setOrgSearch] = useState('');
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const [showLeakSim, setShowLeakSim] = useState(false);

  // Inline org code edit state (K03)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftCode, setDraftCode] = useState('');
  const [savingCode, setSavingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeFeedback, setCodeFeedback] = useState<string | null>(null);
  const [pendingRenameOrg, setPendingRenameOrg] = useState<{
    org: ClientOrg;
    nextCode: string;
    affectedCount: number;
  } | null>(null);

  // Preview state (K05)
  const [scopeMode, setScopeMode] = useState<PreviewScopeMode>('org');
  const [previewTestType, setPreviewTestType] = useState<PreviewTestType>('search');
  const [selectedOrgCode, setSelectedOrgCode] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [testUrl, setTestUrl] = useState('');
  const [previewArticles, setPreviewArticles] = useState<PreviewArticleItem[]>([]);
  const [activeArticle, setActiveArticle] = useState<PreviewArticleItem | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewReloadKey, setPreviewReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingOrgs(true);
    setLoadError(null);
    Promise.all([fetchAdminOrgs(), fetchAdminArticles()])
      .then(([orgsRes, articlesRes]) => {
        if (!active) return;
        const loadedOrgs = orgsRes.data.orgs;
        const loadedUsers = orgsRes.data.previewUsers ?? [];
        const loadedArticles = articlesRes.data;

        setOrgs(loadedOrgs);
        setPreviewUsers(loadedUsers);
        setOrphanLabels(orgsRes.data.orphanOrgLabels);
        setArticles(loadedArticles);

        if (loadedOrgs.length > 0) {
          setSelectedOrgId((prev) =>
            prev && loadedOrgs.some((o) => o.id === prev) ? prev : loadedOrgs[0].id
          );
          setSelectedOrgCode((prev) =>
            prev && loadedOrgs.some((o) => o.code === prev) ? prev : loadedOrgs[0].code
          );
        }
        if (loadedUsers.length > 0) {
          setSelectedUserId((prev) =>
            prev && loadedUsers.some((u) => u.id === prev) ? prev : loadedUsers[0].id
          );
        }
        if (loadedArticles.length > 0) {
          setTestUrl((prev) => prev || `/portal/${effectiveSlug}/articles/${loadedArticles[0].id}`);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(getFriendlyErrorMessage(err, 'audience'));
        }
      })
      .finally(() => {
        if (active) setLoadingOrgs(false);
      });
    return () => {
      active = false;
    };
  }, [effectiveSlug, reloadKey, syncVersion]);

  const selectedUser = previewUsers.find((u) => u.id === selectedUserId) || previewUsers[0] || null;
  const selectedOrg = orgs.find((o) => o.code === selectedOrgCode) || orgs[0] || null;
  const activeOrgCodes = useMemo(
    () =>
      scopeMode === 'org'
        ? selectedOrg?.code
          ? [selectedOrg.code]
          : []
        : selectedUser?.orgCodes ?? [],
    [scopeMode, selectedOrg?.code, selectedUser?.orgCodes]
  );
  const activeLabel =
    scopeMode === 'org'
      ? selectedOrg
        ? `${selectedOrg.name} (${selectedOrg.code})`
        : 'Selected organization'
      : selectedUser
        ? `${selectedUser.name} (${selectedUser.email})`
        : 'No synced client user';

  useEffect(() => {
    const clean = query;
    if (!clean.trim()) {
      setDebouncedQuery(clean);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(clean);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (subTab !== 'preview') return;
    let active = true;
    setLoadingPreview(true);
    setPreviewError(null);
    fetchPreviewSearch(activeOrgCodes, debouncedQuery)
      .then(({ data }) => {
        if (!active) return;
        setPreviewArticles(data.articles);
        setActiveArticle((prev) =>
          prev && data.articles.some((a) => a.id === prev.id) ? prev : null
        );
      })
      .catch((err) => {
        if (active) {
          setPreviewError(getFriendlyErrorMessage(err, 'preview'));
        }
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [subTab, activeOrgCodes, debouncedQuery, previewReloadKey, syncVersion]);

  async function performSaveCode(org: ClientOrg, cleaned: string) {
    setSavingCode(true);
    setPendingRenameOrg(null);
    setCodeError(null);
    try {
      const { data: orgData } = await updateAdminOrgCode(org.id, cleaned);
      const { data: articleData } = await fetchAdminArticles();
      setOrgs(orgData.orgs);
      setOrphanLabels(orgData.orphanOrgLabels);
      setArticles(articleData);
      setEditingId(null);
      setCodeFeedback(`Updated organization code for ${org.name} to “${cleaned}”.`);
    } catch (err) {
      setCodeError(getFriendlyErrorMessage(err, 'orgCode'));
    } finally {
      setSavingCode(false);
    }
  }

  async function handleSaveCode(e: FormEvent, org: ClientOrg) {
    e.preventDefault();
    const cleaned = draftCode.trim().toLowerCase();
    if (!ORG_CODE_PATTERN.test(cleaned)) {
      setCodeError('Use lowercase letters, numbers, and hyphens only.');
      return;
    }
    if (cleaned === org.code.toLowerCase()) {
      setEditingId(null);
      setPendingRenameOrg(null);
      return;
    }
    const targetLabel = `aud-org-${org.code.toLowerCase()}`;
    const affectedCount = articles.filter((a) =>
      a.rawLabels.some((l) => l.toLowerCase() === targetLabel)
    ).length;
    setCodeError(null);
    setPendingRenameOrg({ org, nextCode: cleaned, affectedCount });
  }

  const filteredOrgs = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    if (!q) return orgs;
    return orgs.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.code.toLowerCase().includes(q) ||
        o.jsmOrgId.toLowerCase().includes(q)
    );
  }, [orgs, orgSearch]);

  const inspectedOrg = useMemo(
    () => orgs.find((o) => o.id === selectedOrgId) || orgs[0] || null,
    [orgs, selectedOrgId]
  );

  const visibleForInspected = useMemo(() => {
    if (!inspectedOrg) return [];
    return articles.filter((a) => isArticleVisibleToOrg(a, inspectedOrg.code));
  }, [articles, inspectedOrg]);

  const blockedForInspected = useMemo(() => {
    if (!inspectedOrg) return [];
    return articles.filter((a) => !isArticleVisibleToOrg(a, inspectedOrg.code));
  }, [articles, inspectedOrg]);

  const visibleArticlesCount = useMemo(
    () => articles.filter((a) => a.visibility === 'visible').length,
    [articles]
  );

  const sampleUrls = useMemo(() => {
    const picked: AdminArticle[] = [];
    const seenIds = new Set<number>();
    const pickFirst = (predicate: (a: AdminArticle) => boolean) => {
      const match = articles.find((a) => !seenIds.has(a.id) && predicate(a));
      if (match) {
        seenIds.add(match.id);
        picked.push(match);
      }
    };
    pickFirst((a) => a.rawLabels.some((l) => l.toLowerCase().startsWith('aud-org-')));
    pickFirst((a) => a.visibility === 'hidden_internal');
    pickFirst((a) => a.visibility === 'hidden_unlabeled');
    pickFirst((a) => a.rawLabels.some((l) => l.toLowerCase() === 'aud-all'));

    return picked.map((article) => ({
      path: `/portal/${effectiveSlug}/articles/${article.id}`,
      label: `${article.title} (${article.audiences[0] || 'unlabeled'})`,
    }));
  }, [articles, effectiveSlug]);

  const matchedArticleForUrl = useMemo(() => {
    const cleanInput = testUrl.trim();
    if (!cleanInput) return null;
    const match = cleanInput.match(/\/articles\/([^/?#]+)$/);
    const segment = match ? match[1] : cleanInput;
    return (
      articles.find(
        (a) => String(a.id) === segment || String(a.confluencePageId) === segment
      ) || null
    );
  }, [articles, testUrl]);

  const hasValidPreviewTarget =
    scopeMode === 'org' ? Boolean(selectedOrg) : Boolean(selectedUser);

  const urlAllowed = useMemo(() => {
    if (!matchedArticleForUrl || !hasValidPreviewTarget) return false;
    return activeOrgCodes.length > 0
      ? activeOrgCodes.some((code) => isArticleVisibleToOrg(matchedArticleForUrl, code))
      : matchedArticleForUrl.rawLabels.map((l) => l.toLowerCase()).includes('aud-all') &&
          !matchedArticleForUrl.rawLabels.map((l) => l.toLowerCase()).includes('aud-internal');
  }, [matchedArticleForUrl, hasValidPreviewTarget, activeOrgCodes]);

  const subTabSwitcher = (
    <div
      role="tablist"
      aria-label="Audience views"
      className="inline-flex rounded-[4px] border border-ax-border bg-ax-subtle p-0.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={subTab === 'rules'}
        onClick={() => setSubTab('rules')}
        className={`h-8 rounded-[4px] px-3 text-xs font-medium transition-colors ${
          subTab === 'rules'
            ? 'bg-ax-surface text-ax-accent shadow-2xs'
            : 'text-ax-text-subtle hover:text-ax-text'
        }`}
      >
        Organizations &amp; rules
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={subTab === 'preview'}
        onClick={() => setSubTab('preview')}
        className={`h-8 rounded-[4px] px-3 text-xs font-medium transition-colors ${
          subTab === 'preview'
            ? 'bg-ax-surface text-ax-accent shadow-2xs'
            : 'text-ax-text-subtle hover:text-ax-text'
        }`}
      >
        Preview as client
      </button>
    </div>
  );

  return (
    <section aria-labelledby="audience-heading" className="space-y-5">
      <PageHeroBanner
        headingId="audience-heading"
        variant="audience"
        icon={<IconUsers size={22} />}
        title="Audience"
        description="Manage who can access your client documentation."
        actions={subTabSwitcher}
      />

      {/* 3 Clickable Atlassian Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setSubTab('rules')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3.5 text-left transition-colors hover:border-ax-accent/60 hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-ax-accent-subtle text-ax-accent">
              <IconBuilding size={18} />
            </div>
            <div>
              <div className="text-xs font-medium text-ax-text-subtle">Organizations</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-ax-text">
                {orgs.length}
              </div>
            </div>
          </div>
          <IconChevronRight size={16} className="text-ax-text-subtlest" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kb')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3.5 text-left transition-colors hover:border-ax-accent/60 hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-ax-accent-subtle text-ax-accent">
              <IconFileText size={18} />
            </div>
            <div>
              <div className="text-xs font-medium text-ax-text-subtle">Pages with access rules</div>
              <div className="mt-0.5 text-lg font-semibold tabular-nums text-ax-text">
                {visibleArticlesCount}{' '}
                <span className="text-xs font-normal text-ax-text-subtlest">of {articles.length}</span>
              </div>
            </div>
          </div>
          <IconChevronRight size={16} className="text-ax-text-subtlest" />
        </button>

        <button
          type="button"
          onClick={() => setSubTab('preview')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3.5 text-left transition-colors hover:border-ax-accent/60 hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-ax-accent-subtle text-ax-accent">
              <IconShield size={18} />
            </div>
            <div>
              <div className="text-xs font-medium text-ax-text-subtle">Default visibility</div>
              <div className="mt-0.5 text-lg font-semibold text-ax-text">Restricted</div>
            </div>
          </div>
          <IconChevronRight size={16} className="text-ax-text-subtlest" />
        </button>
      </div>

      {subTab === 'rules' ? (
        <div className="space-y-5">
          {orphanLabels.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[4px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
            >
              <IconAlert size={15} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Unmatched Confluence labels detected</p>
                <p className="mt-0.5">
                  Articles with labels{' '}
                  <strong className="font-mono">{orphanLabels.join(', ')}</strong> do not match any
                  organization code below and are currently hidden.
                </p>
              </div>
            </div>
          )}

          {codeFeedback && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[4px] border border-ax-success-border bg-ax-success-bg px-3.5 py-2 text-xs text-ax-success-text"
            >
              {codeFeedback}
            </div>
          )}

          {pendingRenameOrg && (
            <InlineConfirmBar
              title={`Rename organization code for ${pendingRenameOrg.org.name}?`}
              message={
                pendingRenameOrg.affectedCount > 0
                  ? `${pendingRenameOrg.affectedCount} synced page(s) tagged aud-org-${pendingRenameOrg.org.code} will be hidden until their Confluence labels are updated to aud-org-${pendingRenameOrg.nextCode}.`
                  : `Changing this code from aud-org-${pendingRenameOrg.org.code} to aud-org-${pendingRenameOrg.nextCode} requires matching Confluence labels for restricted pages.`
              }
              confirmLabel="Save organization code"
              busy={savingCode}
              onConfirm={() =>
                void performSaveCode(pendingRenameOrg.org, pendingRenameOrg.nextCode)
              }
              onCancel={() => setPendingRenameOrg(null)}
            />
          )}

          {/* Table Toolbar */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ax-text">
                Organizations
              </h2>
              <p className="mt-0.5 text-xs text-ax-text-subtle">
                Select an organization row to inspect its exact visible and blocked pages below.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <IconSearch
                  size={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ax-text-subtlest"
                />
                <label htmlFor="org-search" className="sr-only">
                  Search organizations
                </label>
                <input
                  id="org-search"
                  type="search"
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Search organizations"
                  className="h-8 w-52 rounded-[4px] border border-ax-border-control bg-ax-surface pl-8 pr-2.5 text-xs text-ax-text placeholder:text-ax-text-subtlest focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
                />
              </div>
              <Button variant="primary" size="sm" disabled={syncing} onClick={onSyncNow}>
                <IconRefresh size={13} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing…' : 'Sync from JSM'}
              </Button>
            </div>
          </div>

          {loadingOrgs ? (
            <SkeletonList rows={3} />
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
          ) : filteredOrgs.length === 0 ? (
            <EmptyState
              title={orgs.length === 0 ? 'No JSM organizations synced' : 'No matching organizations'}
              description={
                orgs.length === 0
                  ? 'Run Sync from JSM to import client organizations.'
                  : 'Try another organization name or label code.'
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-[6px] border border-ax-border bg-ax-surface">
              <table className="min-w-full divide-y divide-ax-border text-left text-sm">
                <thead className="bg-ax-subtle text-xs font-semibold text-ax-text-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      Organization
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Access label
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Members
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Visible pages
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ax-border">
                  {filteredOrgs.map((org) => {
                    const isEditing = editingId === org.id;
                    const isSelected = inspectedOrg?.id === org.id;
                    return (
                      <tr
                        key={org.id}
                        onClick={() => {
                          if (!isEditing) {
                            setSelectedOrgId(org.id);
                            setShowLeakSim(false);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-ax-accent-subtle/45' : 'hover:bg-ax-subtle'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-ax-border bg-ax-subtle text-ax-text-subtle">
                              <IconBuilding size={15} />
                            </span>
                            <div>
                              <div className="font-medium text-ax-text">{org.name}</div>
                              <div className="text-[11px] text-ax-text-subtlest">
                                JSM · <span className="font-mono">{org.jsmOrgId}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          {isEditing ? (
                            <form
                              onSubmit={(e) => void handleSaveCode(e, org)}
                              className="space-y-1"
                              noValidate
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <label htmlFor={`code-${org.id}`} className="sr-only">
                                  Organization code for {org.name}
                                </label>
                                <input
                                  id={`code-${org.id}`}
                                  type="text"
                                  spellCheck={false}
                                  value={draftCode}
                                  onChange={(e) => {
                                    setCodeError(null);
                                    setPendingRenameOrg(null);
                                    setDraftCode(e.target.value);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      setEditingId(null);
                                      setPendingRenameOrg(null);
                                    }
                                  }}
                                  className="h-8 w-32 rounded-[4px] border border-ax-accent px-2 font-mono text-xs text-ax-text focus:outline-none"
                                />
                                <Button type="submit" size="sm" disabled={savingCode}>
                                  {savingCode ? 'Saving…' : 'Save'}
                                </Button>
                                <Button
                                  variant="subtle"
                                  size="sm"
                                  onClick={() => {
                                    setEditingId(null);
                                    setPendingRenameOrg(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                              {codeError && (
                                <p role="alert" className="text-xs text-ax-danger-text">
                                  {codeError}
                                </p>
                              )}
                            </form>
                          ) : (
                            <AudienceBadge label={`aud-org-${org.code}`} tone="info" />
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-ax-text-subtle">
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <IconUsers size={13} className="text-ax-text-subtlest" />
                            {org.memberCount}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-ax-text">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            <IconFileText size={13} className="text-ax-text-subtlest" />
                            {org.visibleArticleCount}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ax-text">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full bg-ax-success-text"
                            />
                            Active
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!isEditing && (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="subtle"
                                size="sm"
                                onClick={() => {
                                  setSelectedOrgId(org.id);
                                  setShowLeakSim(false);
                                }}
                              >
                                Inspect
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setEditingId(org.id);
                                  setDraftCode(org.code);
                                  setCodeError(null);
                                  setCodeFeedback(null);
                                }}
                              >
                                Edit code
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Signature Innovation #1 — Interactive Scope Inspector */}
          {inspectedOrg && (
            <div className="rounded-[6px] border border-ax-border bg-ax-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-border bg-ax-subtle px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <IconShield size={16} className="text-ax-accent" />
                  <h3 className="text-sm font-semibold text-ax-text">
                    Scope inspector — {inspectedOrg.name}
                  </h3>
                  <AudienceBadge label={`aud-org-${inspectedOrg.code}`} tone="info" />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={blockedForInspected.length === 0}
                    onClick={() => setShowLeakSim((prev) => !prev)}
                  >
                    <IconLock size={13} />
                    {showLeakSim ? 'Hide preview' : 'Preview blocked URL (404)'}
                  </Button>
                </div>
              </div>

              {showLeakSim && blockedForInspected.length > 0 && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-accent-border bg-ax-accent-subtle px-4 py-3 text-xs text-ax-text"
                >
                  <div>
                    <p className="font-semibold text-ax-accent-hover">
                      Expected response: 404 Not Found (simulated from last sync)
                    </p>
                    <p className="mt-0.5 text-ax-text-subtle">
                      Based on locally synced audience rules, if a user from{' '}
                      <strong>{inspectedOrg.name}</strong> opens{' '}
                      <code className="rounded bg-ax-surface px-1.5 py-0.5 font-mono text-ax-text">
                        /portal/{effectiveSlug}/articles/{blockedForInspected[0].id}
                      </code>{' '}
                      (&ldquo;{blockedForInspected[0].title}&rdquo;), Axentra returns the exact
                      same <code className="font-mono font-semibold">404 Article not found</code>{' '}
                      screen as a nonexistent page.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedOrgCode(inspectedOrg.code);
                      setScopeMode('org');
                      setTestUrl(`/portal/${effectiveSlug}/articles/${blockedForInspected[0].id}`);
                      setPreviewTestType('url');
                      setSubTab('preview');
                    }}
                  >
                    Open full preview
                  </Button>
                </div>
              )}

              <div className="grid divide-y divide-ax-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                {/* Allowed Column */}
                <div className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ax-success-text">
                      <IconCheck size={14} />
                      Visible to {inspectedOrg.name} ({visibleForInspected.length})
                    </span>
                    <span className="text-[11px] text-ax-text-subtlest">
                      aud-all + aud-org-{inspectedOrg.code}
                    </span>
                  </div>
                  {visibleForInspected.length === 0 ? (
                    <p className="text-xs text-ax-text-subtlest">No articles currently visible.</p>
                  ) : (
                    <ul className="divide-y divide-ax-border rounded-[4px] border border-ax-border">
                      {visibleForInspected.map((article) => {
                        const lowerLabels = article.rawLabels.map((l) => l.toLowerCase());
                        const orgLabels = lowerLabels.filter((l) => l.startsWith('aud-org-'));
                        const hasAll = lowerLabels.includes('aud-all');
                        const isOrgSpecific = orgLabels.includes(
                          `aud-org-${inspectedOrg.code.toLowerCase()}`
                        );
                        let badgeLabel = 'All clients';
                        let badgeTone: 'success' | 'info' = 'success';
                        if (hasAll) {
                          badgeLabel = 'All clients';
                          badgeTone = 'success';
                        } else if (isOrgSpecific && orgLabels.length > 1) {
                          badgeLabel = `Shared (${orgLabels.length} orgs)`;
                          badgeTone = 'info';
                        } else if (isOrgSpecific) {
                          badgeLabel = 'Exclusive';
                          badgeTone = 'info';
                        }
                        return (
                          <li
                            key={article.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <span className="truncate font-medium text-ax-text" title={article.title}>
                              {article.title}
                            </span>
                            <AudienceBadge label={badgeLabel} tone={badgeTone} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Blocked Column */}
                <div className="bg-ax-subtle/60 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ax-text-subtle">
                      <IconLock size={14} />
                      Blocked · 404 enforced ({blockedForInspected.length})
                    </span>
                    <span className="text-[11px] text-ax-text-subtlest">Never sent to portal or AI</span>
                  </div>
                  {blockedForInspected.length === 0 ? (
                    <p className="text-xs text-ax-text-subtlest">No blocked pages.</p>
                  ) : (
                    <ul className="divide-y divide-ax-border rounded-[4px] border border-ax-border bg-ax-surface">
                      {blockedForInspected.map((article) => {
                        const reason = getBlockedReason(article);
                        return (
                          <li
                            key={article.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <span className="truncate text-ax-text-subtle" title={article.title}>
                              {article.title}
                            </span>
                            <AudienceBadge label={reason.label} tone={reason.tone} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Compact Default-Deny Rule Summary */}
          <div className="rounded-[4px] border border-ax-border bg-ax-subtle p-3.5 text-xs text-ax-text-subtle">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="font-semibold text-ax-text">Default-deny rules:</span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-all" tone="success" /> All clients
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-org-CODE" tone="info" /> Matching org only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-internal" tone="neutral" /> Always hidden
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="No label" tone="warning" /> Hidden by default
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Compact Preview Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-[4px] border border-ax-border bg-ax-subtle p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span className="block text-xs font-medium text-ax-text-subtle">Preview scope</span>
                <div className="mt-1 inline-flex rounded-[4px] border border-ax-border bg-ax-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => setScopeMode('org')}
                    className={`h-7 rounded-[4px] px-2.5 text-xs font-medium ${
                      scopeMode === 'org' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle'
                    }`}
                  >
                    Organization
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeMode('user')}
                    className={`h-7 rounded-[4px] px-2.5 text-xs font-medium ${
                      scopeMode === 'user' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle'
                    }`}
                  >
                    Client user
                  </button>
                </div>
              </div>

              {scopeMode === 'org' ? (
                <div>
                  <label htmlFor="aud-org-select" className="block text-xs font-medium text-ax-text-subtle">
                    Organization
                  </label>
                  {orgs.length > 0 ? (
                    <select
                      id="aud-org-select"
                      value={selectedOrg?.code || ''}
                      onChange={(e) => setSelectedOrgCode(e.target.value)}
                      className="mt-1 h-8 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text"
                    >
                      {orgs.map((org) => (
                        <option key={org.id} value={org.code}>
                          {org.name} ({org.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1.5 text-xs text-ax-text-subtlest">
                      No organizations synced yet.
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="aud-user-select" className="block text-xs font-medium text-ax-text-subtle">
                    Client user (multi-org)
                  </label>
                  {previewUsers.length > 0 ? (
                    <select
                      id="aud-user-select"
                      value={selectedUser?.id ?? ''}
                      onChange={(e) => setSelectedUserId(Number(e.target.value))}
                      className="mt-1 h-8 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text"
                    >
                      {previewUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.orgCodes.join(', ') || 'public only'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1.5 text-xs text-ax-text-subtlest">
                      No client users synced yet. Run Sync now to import JSM organization members.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="inline-flex rounded-[4px] border border-ax-border bg-ax-surface p-0.5">
              <button
                type="button"
                onClick={() => setPreviewTestType('search')}
                className={`h-7 rounded-[4px] px-2.5 text-xs font-medium ${
                  previewTestType === 'search' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle'
                }`}
              >
                Search preview
              </button>
              <button
                type="button"
                onClick={() => setPreviewTestType('url')}
                className={`h-7 rounded-[4px] px-2.5 text-xs font-medium ${
                  previewTestType === 'url' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle'
                }`}
              >
                Direct URL check
              </button>
            </div>
          </div>

          <PreviewModeBanner orgName={activeLabel} mode={previewTestType} />

          {previewTestType === 'url' ? (
            <div className="space-y-4 rounded-[4px] border border-ax-border bg-ax-surface p-4">
              <div>
                <label htmlFor="direct-url-input" className="block text-xs font-semibold text-ax-text">
                  Test direct portal URL
                </label>
                <input
                  id="direct-url-input"
                  type="text"
                  spellCheck={false}
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 font-mono text-xs text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {sampleUrls.map((s) => (
                    <button
                      key={s.path}
                      type="button"
                      onClick={() => setTestUrl(s.path)}
                      className="rounded-[4px] border border-ax-border bg-ax-subtle px-2 py-0.5 text-xs text-ax-text-subtle hover:text-ax-text"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {!testUrl.trim() ? (
                <div className="rounded-[4px] border border-ax-border bg-ax-subtle p-3.5 text-xs text-ax-text-subtle">
                  Enter a portal article URL or pick a sample above to check access.
                </div>
              ) : !hasValidPreviewTarget ? (
                <div className="rounded-[4px] border border-ax-border bg-ax-subtle p-3.5 text-xs text-ax-text-subtle">
                  {scopeMode === 'user'
                    ? 'No synced client user is available to preview. Sync organizations from JSM first.'
                    : 'No organization is selected. Sync organizations from JSM first.'}
                </div>
              ) : urlAllowed ? (
                <div className="rounded-[4px] border border-ax-success-border bg-ax-success-bg p-3.5 text-xs text-ax-success-text">
                  <strong>200 OK — Accessible:</strong> This page is visible to {activeLabel}{' '}
                  (simulated from last sync).
                </div>
              ) : (
                <div className="rounded-[4px] border border-ax-border bg-ax-subtle p-4">
                  <p className="font-mono text-xs font-semibold text-ax-text-subtle">404 Not Found</p>
                  <p className="mt-1 text-sm font-semibold text-ax-text">Article not found</p>
                  <p className="mt-1 text-xs text-ax-text-subtle">
                    Simulated from last synced audience rules: out-of-scope, internal, and
                    nonexistent articles return the exact same 404 response without leaking title
                    or audience metadata.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-[4px] border border-ax-border bg-ax-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <IconSearch
                    size={14}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ax-text-subtlest"
                  />
                  <label htmlFor="preview-search-box" className="sr-only">
                    Search as client
                  </label>
                  <input
                    id="preview-search-box"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search articles as client"
                    className="h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface pl-8 pr-3 text-sm text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
                  />
                </div>
                {query && (
                  <Button variant="subtle" size="sm" onClick={() => setQuery('')}>
                    Clear
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-ax-text-subtlest">
                <span>Quick test:</span>
                {QUICK_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-[4px] border border-ax-border bg-ax-subtle px-2 py-0.5 text-xs text-ax-text hover:border-ax-accent"
                  >
                    {term}
                  </button>
                ))}
              </div>

              {loadingPreview ? (
                <SkeletonList rows={3} />
              ) : previewError ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <IconAlert size={15} className="shrink-0" />
                    {previewError}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewReloadKey((k) => k + 1)}
                  >
                    <IconRefresh size={13} />
                    <span>Retry</span>
                  </Button>
                </div>
              ) : previewArticles.length === 0 ? (
                <EmptyState
                  title={
                    query.trim()
                      ? `No visible articles for “${query.trim()}”`
                      : 'No visible articles for this audience'
                  }
                  description="Either no article matches this search or matching pages belong to another organization or internal audience."
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="divide-y divide-ax-border rounded-[4px] border border-ax-border">
                    {previewArticles.map((article) => {
                      const selected = activeArticle?.id === article.id;
                      return (
                        <button
                          key={article.id}
                          type="button"
                          onClick={() => setActiveArticle(article)}
                          className={`block w-full px-3.5 py-3 text-left transition-colors ${
                            selected ? 'bg-ax-accent-subtle/70' : 'bg-ax-surface hover:bg-ax-subtle'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="truncate text-sm font-medium text-ax-accent">
                              {article.title}
                            </span>
                            {article.audienceBadge === 'org' &&
                            article.matchedOrgCodes.length > 0 ? (
                              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                                {article.matchedOrgCodes.map((code) => (
                                  <AudienceBadge
                                    key={code}
                                    label={`aud-org-${code}`}
                                    tone="info"
                                  />
                                ))}
                              </div>
                            ) : (
                              <AudienceBadge label="All clients" tone="success" />
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-ax-text-subtle">
                            {article.excerpt}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[4px] border border-ax-border bg-ax-subtle p-4">
                    {activeArticle ? (
                      <article className="space-y-2">
                        <h3 className="text-sm font-semibold text-ax-text">
                          {activeArticle.title}
                        </h3>
                        <p className="text-xs text-ax-text-subtlest">
                          Updated {new Date(activeArticle.updatedAt).toLocaleDateString()}
                        </p>
                        <p className="pt-1 text-sm leading-relaxed text-ax-text">
                          {activeArticle.bodyText}
                        </p>
                      </article>
                    ) : (
                      <p className="text-xs text-ax-text-subtlest">
                        Select a page on the left to inspect its portal content.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
