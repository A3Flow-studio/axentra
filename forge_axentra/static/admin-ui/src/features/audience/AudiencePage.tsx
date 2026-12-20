import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { PreviewModeBanner } from '../../components/PreviewModeBanner';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlert,
  IconBuilding,
  IconFileText,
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
  AdminNavigateOptions,
  ClientOrg,
  PreviewArticleItem,
  PreviewUserOption,
} from '../../types/admin';
import { canOrgReadArticle } from '../../utils/audienceFilter';
import { formatDate } from '../../utils/formatDate';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { MembersPanel } from './MembersPanel';
import { ScopeInspector } from './ScopeInspector';

type AudienceSubTab = 'rules' | 'preview';
type PreviewScopeMode = 'org' | 'user';
type PreviewTestType = 'search' | 'url';

interface AudiencePageProps {
  portalSlug?: string;
  syncing: boolean;
  syncVersion?: number;
  initialNavOptions?: AdminNavigateOptions | null;
  navNonce?: number;
  onSyncNow: () => void;
}

const ORG_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STOP_WORDS = new Set(['for', 'and', 'the', 'with', 'from', 'into', 'guide', 'dan', 'untuk', 'yang', 'dari']);

function extractQuickQueries(articles: AdminArticle[]): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const article of articles) {
    if (article.visibility === 'hidden_internal' || article.visibility === 'hidden_unlabeled') continue;
    const words = article.title.split(/[^a-zA-Z0-9]+/);
    for (const raw of words) {
      const cleaned = raw.trim();
      const lower = cleaned.toLowerCase();
      if (cleaned.length < 3 || STOP_WORDS.has(lower) || seen.has(lower)) continue;
      seen.add(lower);
      terms.push(cleaned);
      if (terms.length >= 4) return terms;
    }
  }
  return terms;
}

export function AudiencePage({
  portalSlug,
  syncing,
  syncVersion = 0,
  initialNavOptions,
  navNonce = 0,
  onSyncNow,
}: AudiencePageProps) {
  const effectiveSlug = (portalSlug || 'portal').trim() || 'portal';
  const [subTab, setSubTab] = useState<AudienceSubTab>(
    initialNavOptions?.audienceSubTab ?? 'rules'
  );
  const rulesTabRef = useRef<HTMLButtonElement>(null);
  const previewTabRef = useRef<HTMLButtonElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const editTriggerRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!navNonce || !initialNavOptions) return;
    if (initialNavOptions.audienceSubTab) {
      setSubTab(initialNavOptions.audienceSubTab);
    }
    if (initialNavOptions.audienceOrgCode) {
      setSelectedOrgCode(initialNavOptions.audienceOrgCode);
      setScopeMode('org');
    }
  }, [navNonce, initialNavOptions]);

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
  const [selectedOrgCode, setSelectedOrgCode] = useState(
    initialNavOptions?.audienceOrgCode ?? ''
  );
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
    if (editingId === null) return;
    window.requestAnimationFrame(() => {
      codeInputRef.current?.focus();
    });
  }, [editingId]);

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
        } else {
          setSelectedOrgId(null);
          setSelectedOrgCode('');
        }

        if (loadedUsers.length > 0) {
          setSelectedUserId((prev) =>
            prev && loadedUsers.some((u) => u.id === prev) ? prev : loadedUsers[0].id
          );
        } else {
          setSelectedUserId(null);
        }

        if (loadedArticles.length > 0) {
          setTestUrl((prev) => prev || `/portal/${effectiveSlug}/articles/${loadedArticles[0].id}`);
        } else {
          setTestUrl('');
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
    if (subTab !== 'preview' || loadingOrgs) return;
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
  }, [subTab, loadingOrgs, activeOrgCodes, debouncedQuery, previewReloadKey, syncVersion]);

  function refreshMemberCounts() {
    fetchAdminOrgs()
      .then(({ data }) => {
        if (!mountedRef.current) return;
        setOrgs(data.orgs);
        setPreviewUsers(data.previewUsers ?? []);
      })
      .catch(() => {
        // The member list is already up to date; counts catch up on the next reload.
      });
  }

  function closeEditAndRestoreFocus(orgId: number) {
    setEditingId(null);
    setPendingRenameOrg(null);
    window.requestAnimationFrame(() => {
      editTriggerRefs.current.get(orgId)?.focus();
    });
  }

  async function performSaveCode(org: ClientOrg, cleaned: string) {
    setSavingCode(true);
    setPendingRenameOrg(null);
    setCodeError(null);
    try {
      const { data: orgData } = await updateAdminOrgCode(org.id, cleaned);
      const { data: articleData } = await fetchAdminArticles();
      if (!mountedRef.current) return;
      setOrgs(orgData.orgs);
      setOrphanLabels(orgData.orphanOrgLabels);
      setArticles(articleData);
      closeEditAndRestoreFocus(org.id);
      setCodeFeedback(`Updated organization code for ${org.name} to “${cleaned}”.`);
    } catch (err) {
      if (mountedRef.current) {
        setCodeError(getFriendlyErrorMessage(err, 'orgCode'));
      }
    } finally {
      if (mountedRef.current) {
        setSavingCode(false);
      }
    }
  }

  function handleSaveCode(e: FormEvent, org: ClientOrg) {
    e.preventDefault();
    const raw = draftCode.trim().toLowerCase();
    const cleaned = raw.startsWith('aud-org-') ? raw.slice('aud-org-'.length) : raw;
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
    return articles.filter((a) => canOrgReadArticle(a.rawLabels, inspectedOrg.code));
  }, [articles, inspectedOrg]);

  const blockedForInspected = useMemo(() => {
    if (!inspectedOrg) return [];
    return articles.filter((a) => !canOrgReadArticle(a.rawLabels, inspectedOrg.code));
  }, [articles, inspectedOrg]);

  const articlesWithRulesCount = useMemo(
    () =>
      articles.filter(
        (a) => a.visibility === 'visible' || a.visibility === 'hidden_internal'
      ).length,
    [articles]
  );

  const quickQueries = useMemo(() => extractQuickQueries(articles), [articles]);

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
      ? activeOrgCodes.some((code) => canOrgReadArticle(matchedArticleForUrl.rawLabels, code))
      : matchedArticleForUrl.rawLabels.map((l) => l.toLowerCase()).includes('aud-all') &&
          !matchedArticleForUrl.rawLabels.map((l) => l.toLowerCase()).includes('aud-internal');
  }, [matchedArticleForUrl, hasValidPreviewTarget, activeOrgCodes]);

  function handleSubTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: AudienceSubTab) {
    let next: AudienceSubTab | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      next = current === 'rules' ? 'preview' : 'rules';
    } else if (e.key === 'Home') {
      next = 'rules';
    } else if (e.key === 'End') {
      next = 'preview';
    }
    if (!next) return;
    e.preventDefault();
    setSubTab(next);
    (next === 'rules' ? rulesTabRef : previewTabRef).current?.focus();
  }

  function handleInspectOrg(orgId: number) {
    setSelectedOrgId(orgId);
    setShowLeakSim(false);
    window.requestAnimationFrame(() => {
      inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      inspectorRef.current?.focus({ preventScroll: true });
    });
  }

  const subTabSwitcher = (
    <div
      role="tablist"
      aria-label="Audience views"
      className="inline-flex rounded-[4px] border border-ax-border bg-ax-subtle p-0.5"
    >
      <button
        ref={rulesTabRef}
        id="audience-tab-rules"
        type="button"
        role="tab"
        tabIndex={subTab === 'rules' ? 0 : -1}
        aria-selected={subTab === 'rules'}
        aria-controls="audience-tabpanel"
        onClick={() => setSubTab('rules')}
        onKeyDown={(e) => handleSubTabKeyDown(e, 'rules')}
        className={`h-8 cursor-pointer rounded-[4px] px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
          subTab === 'rules'
            ? 'bg-ax-surface text-ax-accent shadow-[var(--ax-shadow-control)]'
            : 'text-ax-text-subtle hover:text-ax-text'
        }`}
      >
        Organizations &amp; rules
      </button>
      <button
        ref={previewTabRef}
        id="audience-tab-preview"
        type="button"
        role="tab"
        tabIndex={subTab === 'preview' ? 0 : -1}
        aria-selected={subTab === 'preview'}
        aria-controls="audience-tabpanel"
        onClick={() => setSubTab('preview')}
        onKeyDown={(e) => handleSubTabKeyDown(e, 'preview')}
        className={`h-8 cursor-pointer rounded-[4px] px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
          subTab === 'preview'
            ? 'bg-ax-surface text-ax-accent shadow-[var(--ax-shadow-control)]'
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
        icon={<IconUsers size={22} />}
        title="Audience"
        description="Manage who can access your client documentation"
        actions={subTabSwitcher}
      />

      {subTab === 'rules' ? (
        <div
          id="audience-tabpanel"
          role="tabpanel"
          aria-labelledby="audience-tab-rules"
          className="space-y-5"
        >
          {/* 3 Static Audience Summary Cards (consistent with KB summary strip) */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex min-w-0 items-center gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
                <IconBuilding size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-ax-text-subtle">Organizations</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums text-ax-text">
                  {orgs.length}
                </div>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
                <IconFileText size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-ax-text-subtle">Pages with access rules</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums text-ax-text">
                  {articlesWithRulesCount}{' '}
                  <span className="text-xs font-normal text-ax-text-subtlest">of {articles.length}</span>
                </div>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 rounded-[6px] border border-ax-border bg-ax-surface px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
                <IconShield size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-ax-text-subtle">Default visibility</div>
                <div className="mt-0.5 text-lg font-semibold text-ax-text">Restricted</div>
              </div>
            </div>
          </div>

          {orphanLabels.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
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
              className="rounded-[6px] border border-ax-success-border bg-ax-success-bg px-4 py-3 text-xs text-ax-success-text"
            >
              {codeFeedback}
            </div>
          )}

          {/* Table Toolbar */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ax-text">
                Organizations
              </h2>
              <p className="mt-0.5 text-xs text-ax-text-subtle">
                Inspect an organization to verify its visible and blocked pages below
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
                  name="orgSearch"
                  type="search"
                  autoComplete="off"
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Search organizations"
                  className="h-8 w-52 rounded-[4px] border border-ax-border-control bg-ax-surface pl-8 pr-2.5 text-xs text-ax-text placeholder:text-ax-text-subtlest focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
                />
              </div>
              <Button variant="primary" size="sm" disabled={syncing} onClick={onSyncNow}>
                <IconRefresh size={13} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing…' : 'Sync workspace'}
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
              action={
                orgSearch.trim() ? (
                  <Button variant="secondary" size="sm" onClick={() => setOrgSearch('')}>
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-[6px] border border-ax-border bg-ax-surface">
              <table className="min-w-full divide-y divide-ax-border text-left text-sm">
                <thead className="bg-ax-subtle text-xs font-semibold text-ax-text-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Organization
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Access label
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Members
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Visible pages
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ax-border">
                  {filteredOrgs.map((org) => {
                    const isEditing = editingId === org.id;
                    const isSelected = inspectedOrg?.id === org.id;
                    const showInlineConfirm = pendingRenameOrg?.org.id === org.id;
                    return (
                      <Fragment key={org.id}>
                        <tr
                          className={`transition-colors ${
                            isSelected ? 'bg-ax-accent-subtle/45' : 'hover:bg-ax-subtle'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-ax-border bg-ax-subtle text-ax-text-subtle">
                                <IconBuilding size={15} />
                              </span>
                              <div>
                                <button
                                  type="button"
                                  onClick={() => handleInspectOrg(org.id)}
                                  className="inline-flex min-h-6 cursor-pointer items-center rounded-[4px] py-0.5 text-left font-medium text-ax-text hover:text-ax-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                                >
                                  {org.name}
                                </button>
                                <div className="text-[11px] text-ax-text-subtlest">
                                  JSM · <span className="font-mono">{org.jsmOrgId}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <form
                                onSubmit={(e) => handleSaveCode(e, org)}
                                className="space-y-1"
                                noValidate
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <label htmlFor={`code-${org.id}`} className="sr-only">
                                    Organization code for {org.name}
                                  </label>
                                  <div className="flex items-center rounded-[4px] border border-ax-accent focus-within:ring-1 focus-within:ring-ax-accent">
                                    <span className="select-none border-r border-ax-border bg-ax-subtle px-2 py-1.5 font-mono text-[11px] text-ax-text-subtle">
                                      aud-org-
                                    </span>
                                    <input
                                      ref={codeInputRef}
                                      id={`code-${org.id}`}
                                      name="orgCode"
                                      type="text"
                                      autoComplete="off"
                                      spellCheck={false}
                                      aria-invalid={Boolean(codeError)}
                                      aria-describedby={codeError ? `code-error-${org.id}` : undefined}
                                      value={draftCode}
                                      onChange={(e) => {
                                        setCodeError(null);
                                        setPendingRenameOrg(null);
                                        setDraftCode(e.target.value);
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                          closeEditAndRestoreFocus(org.id);
                                        }
                                      }}
                                      className="h-8 w-28 bg-ax-surface px-2 font-mono text-xs text-ax-text focus:outline-none"
                                    />
                                  </div>
                                  <Button type="submit" size="sm" disabled={savingCode}>
                                    {savingCode ? 'Saving…' : 'Save'}
                                  </Button>
                                  <Button
                                    variant="subtle"
                                    size="sm"
                                    onClick={() => closeEditAndRestoreFocus(org.id)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                                {codeError && (
                                  <p id={`code-error-${org.id}`} role="alert" className="text-xs text-ax-danger-text">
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
                          <td className="px-4 py-3 text-right">
                            {!isEditing && (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="subtle"
                                  size="sm"
                                  aria-pressed={isSelected}
                                  onClick={() => handleInspectOrg(org.id)}
                                >
                                  Inspect
                                </Button>
                                <Button
                                  ref={(el) => {
                                    if (el) {
                                      editTriggerRefs.current.set(org.id, el);
                                    } else {
                                      editTriggerRefs.current.delete(org.id);
                                    }
                                  }}
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setEditingId(org.id);
                                    setDraftCode(org.code);
                                    setCodeError(null);
                                    setCodeFeedback(null);
                                    setPendingRenameOrg(null);
                                  }}
                                >
                                  Edit code
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                        {showInlineConfirm && pendingRenameOrg && (
                          <tr className="bg-ax-subtle">
                            <td colSpan={5} className="px-4 py-3">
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
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {inspectedOrg && (
            <MembersPanel
              key={inspectedOrg.id}
              org={inspectedOrg}
              syncVersion={syncVersion}
              onMembersChanged={refreshMemberCounts}
            />
          )}

          {/* Signature Innovation #1 — Interactive Scope Inspector */}
          {inspectedOrg && (
            <ScopeInspector
              inspectorRef={inspectorRef}
              inspectedOrg={inspectedOrg}
              effectiveSlug={effectiveSlug}
              visibleForInspected={visibleForInspected}
              blockedForInspected={blockedForInspected}
              showLeakSim={showLeakSim}
              onToggleLeakSim={() => setShowLeakSim((prev) => !prev)}
              onOpenFullPreview={(url, orgCode) => {
                setSelectedOrgCode(orgCode);
                setScopeMode('org');
                setTestUrl(url);
                setPreviewTestType('url');
                setSubTab('preview');
              }}
            />
          )}

          {/* Compact Default-Deny Rule Summary */}
          <div className="rounded-[6px] border border-ax-border bg-ax-subtle p-4 text-xs text-ax-text-subtle">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="font-semibold text-ax-text">Default-deny rules:</span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-all" tone="success" /> All clients
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-org-CODE" tone="info" /> Matching org only
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="aud-internal" tone="neutral" /> Always hidden (overrides all allow labels)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AudienceBadge label="No label" tone="warning" /> Hidden by default
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          id="audience-tabpanel"
          role="tabpanel"
          aria-labelledby="audience-tab-preview"
          className="space-y-4"
        >
          {/* Compact Preview Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-subtle p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span id="preview-scope-label" className="block text-xs font-medium text-ax-text-subtle">
                  Preview scope
                </span>
                <div
                  role="group"
                  aria-labelledby="preview-scope-label"
                  className="mt-1 inline-flex rounded-[4px] border border-ax-border bg-ax-surface p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={scopeMode === 'org'}
                    onClick={() => setScopeMode('org')}
                    className={`min-h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                      scopeMode === 'org' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle hover:text-ax-text'
                    }`}
                  >
                    Organization
                  </button>
                  <button
                    type="button"
                    aria-pressed={scopeMode === 'user'}
                    onClick={() => setScopeMode('user')}
                    className={`min-h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                      scopeMode === 'user' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle hover:text-ax-text'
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
                      name="previewOrgCode"
                      value={selectedOrg?.code || ''}
                      onChange={(e) => setSelectedOrgCode(e.target.value)}
                      className="mt-1 h-8 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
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
                      name="previewUserId"
                      value={selectedUser?.id ?? ''}
                      onChange={(e) => setSelectedUserId(Number(e.target.value))}
                      className="mt-1 h-8 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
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

            <div
              role="group"
              aria-label="Preview check mode"
              className="inline-flex rounded-[4px] border border-ax-border bg-ax-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={previewTestType === 'search'}
                onClick={() => setPreviewTestType('search')}
                className={`min-h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                  previewTestType === 'search' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle hover:text-ax-text'
                }`}
              >
                Search preview
              </button>
              <button
                type="button"
                aria-pressed={previewTestType === 'url'}
                onClick={() => setPreviewTestType('url')}
                className={`min-h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                  previewTestType === 'url' ? 'bg-ax-accent-subtle text-ax-accent-hover' : 'text-ax-text-subtle hover:text-ax-text'
                }`}
              >
                Direct URL check
              </button>
            </div>
          </div>

          <PreviewModeBanner orgName={activeLabel} mode={previewTestType} />

          {previewTestType === 'url' ? (
            <div className="space-y-4 rounded-[6px] border border-ax-border bg-ax-surface p-4">
              <div>
                <label htmlFor="direct-url-input" className="block text-xs font-semibold text-ax-text">
                  Test direct portal URL
                </label>
                <input
                  id="direct-url-input"
                  name="directUrl"
                  type="text"
                  autoComplete="off"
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
                      title={s.label}
                      onClick={() => setTestUrl(s.path)}
                      className="min-h-6 max-w-[240px] cursor-pointer truncate rounded-[4px] border border-ax-border-control bg-ax-subtle px-2 py-0.5 text-xs text-ax-text-subtle hover:text-ax-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div aria-live="polite">
                {!testUrl.trim() ? (
                  <div className="rounded-[6px] border border-ax-border bg-ax-subtle p-4 text-xs text-ax-text-subtle">
                    Enter a portal article URL or pick a sample above to check access
                  </div>
                ) : !hasValidPreviewTarget ? (
                  <div className="rounded-[6px] border border-ax-border bg-ax-subtle p-4 text-xs text-ax-text-subtle">
                    {scopeMode === 'user'
                      ? 'No synced client user is available to preview. Sync organizations from JSM first.'
                      : 'No organization is selected. Sync organizations from JSM first.'}
                  </div>
                ) : urlAllowed ? (
                  <div className="rounded-[6px] border border-ax-success-border bg-ax-success-bg p-4 text-xs text-ax-success-text">
                    <strong>Visible to client:</strong> This page is accessible to {activeLabel}{' '}
                    (simulated from last sync).
                  </div>
                ) : (
                  <div className="rounded-[6px] border border-ax-border bg-ax-subtle p-4">
                    <p className="text-xs font-semibold text-ax-text-subtle">
                      Hidden from client — appears unavailable
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ax-text">Article not found</p>
                    <p className="mt-1 text-xs text-ax-text-subtle">
                      Simulated from last synced audience rules: out-of-scope, internal, and
                      nonexistent articles show the exact same unavailable screen without leaking
                      title or audience metadata.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-[6px] border border-ax-border bg-ax-surface p-4">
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
                    name="previewSearch"
                    type="search"
                    autoComplete="off"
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

              {quickQueries.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-ax-text-subtlest">
                  <span>Quick test:</span>
                  {quickQueries.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="min-h-6 rounded-[4px] border border-ax-border-control bg-ax-subtle px-2 py-0.5 text-xs text-ax-text hover:border-ax-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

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
                  action={
                    query.trim() ? (
                      <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                        Clear search
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="min-w-0 divide-y divide-ax-border rounded-[6px] border border-ax-border">
                    {previewArticles.map((article) => {
                      const selected = activeArticle?.id === article.id;
                      return (
                        <button
                          key={article.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setActiveArticle(article)}
                          className={`block w-full cursor-pointer px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ax-accent ${
                            selected ? 'bg-ax-accent-subtle/70' : 'bg-ax-surface hover:bg-ax-subtle'
                          }`}
                        >
                          <div className="flex min-w-0 items-start justify-between gap-2">
                            <span className="min-w-0 truncate text-sm font-medium text-ax-accent">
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

                  <div className="min-w-0 rounded-[6px] border border-ax-border bg-ax-subtle p-4">
                    {activeArticle ? (
                      <article className="space-y-2">
                        <h2 className="text-sm font-semibold text-ax-text">
                          {activeArticle.title}
                        </h2>
                        <p className="text-xs tabular-nums text-ax-text-subtlest">
                          Updated {formatDate(activeArticle.updatedAt)}
                        </p>
                        <p className="whitespace-pre-line pt-1 text-sm leading-relaxed text-ax-text">
                          {activeArticle.bodyText}
                        </p>
                      </article>
                    ) : (
                      <p className="text-xs text-ax-text-subtlest">
                        Select a page to inspect its portal content.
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
