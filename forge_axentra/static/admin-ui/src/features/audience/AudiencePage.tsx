import { useEffect, useState, type FormEvent } from 'react';
import { PreviewModeBanner } from '../../components/PreviewModeBanner';
import { AudienceBadge, resolveLabelTone } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconAlert, IconSearch, IconShield } from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  fetchAdminOrgs,
  fetchPreviewSearch,
  updateAdminOrgCode,
} from '../../services/forgeRemote';
import { MOCK_PREVIEW_USERS } from '../../services/mockAdminApi';
import type { ClientOrg, PreviewArticleItem } from '../../types/admin';

type AudienceSubTab = 'rules' | 'preview';
type PreviewScopeMode = 'org' | 'user';
type PreviewTestType = 'search' | 'url';

const ORG_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QUICK_QUERIES = ['VPN', 'maintenance', 'SLA', 'reset password', 'gudang'];
const SAMPLE_URLS = [
  { path: '/articles/alfa-vpn', label: '/articles/alfa-vpn (Alfa only)', requiredOrg: 'alfa' },
  { path: '/articles/beta-maintenance', label: '/articles/beta-maintenance (Beta only)', requiredOrg: 'beta' },
  { path: '/articles/internal-escalation', label: '/articles/internal-escalation (Internal)', requiredOrg: '__internal__' },
];

export function AudiencePage() {
  const [subTab, setSubTab] = useState<AudienceSubTab>('rules');
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [orphanLabels, setOrphanLabels] = useState<string[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);

  // Inline org code edit state (K03)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftCode, setDraftCode] = useState('');
  const [savingCode, setSavingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeFeedback, setCodeFeedback] = useState<string | null>(null);

  // Preview state (K05)
  const [scopeMode, setScopeMode] = useState<PreviewScopeMode>('org');
  const [previewTestType, setPreviewTestType] = useState<PreviewTestType>('search');
  const [selectedOrgCode, setSelectedOrgCode] = useState('alfa');
  const [selectedUserId, setSelectedUserId] = useState(MOCK_PREVIEW_USERS[0].id);
  const [query, setQuery] = useState('');
  const [testUrl, setTestUrl] = useState('/articles/beta-maintenance');
  const [previewArticles, setPreviewArticles] = useState<PreviewArticleItem[]>([]);
  const [activeArticle, setActiveArticle] = useState<PreviewArticleItem | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminOrgs()
      .then(({ data }) => {
        if (!active) return;
        setOrgs(data.orgs);
        setOrphanLabels(data.orphanOrgLabels);
        if (data.orgs.length > 0 && !data.orgs.some((o) => o.code === selectedOrgCode)) {
          setSelectedOrgCode(data.orgs[0].code);
        }
      })
      .finally(() => {
        if (active) setLoadingOrgs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedUser =
    MOCK_PREVIEW_USERS.find((u) => u.id === selectedUserId) || MOCK_PREVIEW_USERS[0];
  const selectedOrg = orgs.find((o) => o.code === selectedOrgCode);
  const activeOrgCodes = scopeMode === 'org' ? [selectedOrgCode] : selectedUser.orgCodes;
  const activeLabel =
    scopeMode === 'org'
      ? selectedOrg
        ? `${selectedOrg.name} (${selectedOrg.code})`
        : selectedOrgCode
      : `${selectedUser.name} (${selectedUser.email})`;

  useEffect(() => {
    if (subTab !== 'preview') return;
    let active = true;
    setLoadingPreview(true);
    fetchPreviewSearch(activeOrgCodes, query)
      .then(({ data }) => {
        if (!active) return;
        setPreviewArticles(data.articles);
        setActiveArticle((prev) =>
          prev && data.articles.some((a) => a.id === prev.id) ? prev : null
        );
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [subTab, scopeMode, selectedOrgCode, selectedUserId, query]);

  async function handleSaveCode(e: FormEvent, org: ClientOrg) {
    e.preventDefault();
    const cleaned = draftCode.trim().toLowerCase();
    if (!ORG_CODE_PATTERN.test(cleaned)) {
      setCodeError('Use lowercase letters, numbers, and hyphens only.');
      return;
    }
    setSavingCode(true);
    setCodeError(null);
    try {
      const { data } = await updateAdminOrgCode(org.id, cleaned);
      setOrgs(data.orgs);
      setOrphanLabels(data.orphanOrgLabels);
      setEditingId(null);
      setCodeFeedback(`Updated organization code for ${org.name} to "${cleaned}".`);
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'Unable to save code.');
    } finally {
      setSavingCode(false);
    }
  }

  const matchedSample = SAMPLE_URLS.find((u) => u.path === testUrl.trim());
  const urlAllowed =
    matchedSample &&
    matchedSample.requiredOrg !== '__internal__' &&
    activeOrgCodes.includes(matchedSample.requiredOrg);

  return (
    <section aria-labelledby="audience-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="audience-heading" className="text-xl font-semibold text-[#172B4D]">
            Audience
          </h1>
          <p className="mt-0.5 text-sm text-[#44546F]">
            Control which JSM client organizations can see each Confluence page using explicit labels.
          </p>
        </div>

        <div role="tablist" aria-label="Audience views" className="inline-flex rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'rules'}
            onClick={() => setSubTab('rules')}
            className={`h-7 rounded-[2px] px-3 text-xs font-medium transition-colors ${
              subTab === 'rules' ? 'bg-white text-[#0C66E4] shadow-2xs' : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            Organizations &amp; rules
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'preview'}
            onClick={() => setSubTab('preview')}
            className={`h-7 rounded-[2px] px-3 text-xs font-medium transition-colors ${
              subTab === 'preview' ? 'bg-white text-[#0C66E4] shadow-2xs' : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            Preview as client
          </button>
        </div>
      </div>

      {subTab === 'rules' ? (
        <div className="space-y-5">
          {/* Clear Default-Deny Rule Summary */}
          <div className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-4 text-xs text-[#44546F]">
            <div className="flex items-center gap-2 font-semibold text-[#172B4D]">
              <IconShield size={15} className="text-[#0C66E4]" />
              <span>How audience visibility works (default deny)</span>
            </div>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <AudienceBadge label="aud-all" tone="success" />
                <span>Visible to all signed-in clients.</span>
              </div>
              <div className="flex items-center gap-2">
                <AudienceBadge label="aud-org-CODE" tone="info" />
                <span>Visible only to matching JSM organizations.</span>
              </div>
              <div className="flex items-center gap-2">
                <AudienceBadge label="aud-internal" tone="neutral" />
                <span>Always hidden, overriding all other labels.</span>
              </div>
              <div className="flex items-center gap-2">
                <AudienceBadge label="No label" tone="warning" />
                <span>Hidden by default to prevent accidental exposure.</span>
              </div>
            </div>
          </div>

          {orphanLabels.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[3px] border border-[#FFD5D2] bg-[#FFECEB] px-4 py-3 text-xs text-[#AE2E24]"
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
              className="rounded-[3px] border border-[#BAF3DB] bg-[#DCFFF1] px-3.5 py-2 text-xs text-[#216E4E]"
            >
              {codeFeedback}
            </div>
          )}

          {loadingOrgs ? (
            <SkeletonList rows={3} />
          ) : orgs.length === 0 ? (
            <EmptyState
              title="No JSM organizations synced"
              description="Run synchronization from Overview or Knowledge base to import JSM client organizations."
            />
          ) : (
            <div className="overflow-x-auto rounded-[3px] border border-[#DFE1E6] bg-white">
              <table className="min-w-full divide-y divide-[#DFE1E6] text-left text-sm">
                <thead className="bg-[#F7F8F9] text-xs font-semibold text-[#44546F]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      JSM organization
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      Confluence label code
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Members
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Visible pages
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE1E6]">
                  {orgs.map((org) => {
                    const isEditing = editingId === org.id;
                    return (
                      <tr key={org.id} className="hover:bg-[#F7F8F9]">
                        <td className="px-4 py-2.5 font-medium text-[#172B4D]">{org.name}</td>
                        <td className="px-4 py-2.5">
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
                                    setDraftCode(e.target.value);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') setEditingId(null);
                                  }}
                                  className="h-8 w-32 rounded-[3px] border border-[#0C66E4] px-2 font-mono text-xs text-[#172B4D] focus:outline-none"
                                />
                                <Button type="submit" size="sm" disabled={savingCode}>
                                  {savingCode ? 'Saving…' : 'Save'}
                                </Button>
                                <Button
                                  variant="subtle"
                                  size="sm"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                              {codeError && (
                                <p role="alert" className="text-xs text-[#AE2E24]">
                                  {codeError}
                                </p>
                              )}
                            </form>
                          ) : (
                            <AudienceBadge label={`aud-org-${org.code}`} tone="info" />
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#44546F]">
                          {org.memberCount}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums text-[#172B4D]">
                          {org.visibleArticleCount}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {!isEditing && (
                            <Button
                              variant="subtle"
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
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Compact Preview Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span className="block text-xs font-medium text-[#44546F]">Preview scope</span>
                <div className="mt-1 inline-flex rounded-[3px] border border-[#DFE1E6] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setScopeMode('org')}
                    className={`h-7 rounded-[2px] px-2.5 text-xs font-medium ${
                      scopeMode === 'org' ? 'bg-[#E9F2FF] text-[#0055CC]' : 'text-[#44546F]'
                    }`}
                  >
                    Organization
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeMode('user')}
                    className={`h-7 rounded-[2px] px-2.5 text-xs font-medium ${
                      scopeMode === 'user' ? 'bg-[#E9F2FF] text-[#0055CC]' : 'text-[#44546F]'
                    }`}
                  >
                    Client user
                  </button>
                </div>
              </div>

              {scopeMode === 'org' ? (
                <div>
                  <label htmlFor="aud-org-select" className="block text-xs font-medium text-[#44546F]">
                    Organization
                  </label>
                  <select
                    id="aud-org-select"
                    value={selectedOrgCode}
                    onChange={(e) => setSelectedOrgCode(e.target.value)}
                    className="mt-1 h-8 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-xs text-[#172B4D]"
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
                  <label htmlFor="aud-user-select" className="block text-xs font-medium text-[#44546F]">
                    Client user (multi-org)
                  </label>
                  <select
                    id="aud-user-select"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(Number(e.target.value))}
                    className="mt-1 h-8 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-xs text-[#172B4D]"
                  >
                    {MOCK_PREVIEW_USERS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="inline-flex rounded-[3px] border border-[#DFE1E6] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPreviewTestType('search')}
                className={`h-7 rounded-[2px] px-2.5 text-xs font-medium ${
                  previewTestType === 'search' ? 'bg-[#E9F2FF] text-[#0055CC]' : 'text-[#44546F]'
                }`}
              >
                Search preview
              </button>
              <button
                type="button"
                onClick={() => setPreviewTestType('url')}
                className={`h-7 rounded-[2px] px-2.5 text-xs font-medium ${
                  previewTestType === 'url' ? 'bg-[#E9F2FF] text-[#0055CC]' : 'text-[#44546F]'
                }`}
              >
                Direct URL check
              </button>
            </div>
          </div>

          <PreviewModeBanner orgName={activeLabel} />

          {previewTestType === 'url' ? (
            <div className="space-y-4 rounded-[3px] border border-[#DFE1E6] bg-white p-4">
              <div>
                <label htmlFor="direct-url-input" className="block text-xs font-semibold text-[#172B4D]">
                  Test direct portal URL
                </label>
                <input
                  id="direct-url-input"
                  type="text"
                  spellCheck={false}
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[3px] border border-[#DFE1E6] px-2.5 font-mono text-xs text-[#172B4D] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SAMPLE_URLS.map((s) => (
                    <button
                      key={s.path}
                      type="button"
                      onClick={() => setTestUrl(s.path)}
                      className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] px-2 py-0.5 text-xs text-[#44546F] hover:text-[#172B4D]"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {urlAllowed ? (
                <div className="rounded-[3px] border border-[#BAF3DB] bg-[#DCFFF1] p-3.5 text-xs text-[#216E4E]">
                  <strong>200 OK — Accessible:</strong> This page is visible to {activeLabel}.
                </div>
              ) : (
                <div className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-4">
                  <p className="font-mono text-xs font-semibold text-[#44546F]">404 Not Found</p>
                  <p className="mt-1 text-sm font-semibold text-[#172B4D]">Article not found</p>
                  <p className="mt-1 text-xs text-[#44546F]">
                    Out-of-scope, internal, and nonexistent articles return the exact same 404
                    response without leaking title or audience metadata.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-[3px] border border-[#DFE1E6] bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <IconSearch
                    size={14}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#626F86]"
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
                    className="h-9 w-full rounded-[3px] border border-[#DFE1E6] pl-8 pr-3 text-sm text-[#172B4D] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
                  />
                </div>
                {query && (
                  <Button variant="subtle" size="sm" onClick={() => setQuery('')}>
                    Clear
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#626F86]">
                <span>Quick test:</span>
                {QUICK_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] px-2 py-0.5 text-xs text-[#172B4D] hover:border-[#0C66E4]"
                  >
                    {term}
                  </button>
                ))}
              </div>

              {loadingPreview ? (
                <SkeletonList rows={3} />
              ) : previewArticles.length === 0 ? (
                <EmptyState
                  title={`No visible articles for "${query}"`}
                  description="Either no article matches this search or matching pages belong to another organization or internal audience."
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="divide-y divide-[#DFE1E6] rounded-[3px] border border-[#DFE1E6]">
                    {previewArticles.map((article) => {
                      const selected = activeArticle?.id === article.id;
                      const badgeLabel =
                        article.audienceBadge === 'org'
                          ? `aud-org-${article.matchedOrgCodes.join(', ')}`
                          : 'All clients';
                      return (
                        <button
                          key={article.id}
                          type="button"
                          onClick={() => setActiveArticle(article)}
                          className={`block w-full px-3.5 py-3 text-left transition-colors ${
                            selected ? 'bg-[#E9F2FF]/70' : 'bg-white hover:bg-[#F7F8F9]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="truncate text-sm font-medium text-[#0C66E4]">
                              {article.title}
                            </span>
                            <AudienceBadge
                              label={badgeLabel}
                              tone={resolveLabelTone(badgeLabel)}
                            />
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-[#44546F]">
                            {article.excerpt}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-4">
                    {activeArticle ? (
                      <article className="space-y-2">
                        <h3 className="text-sm font-semibold text-[#172B4D]">
                          {activeArticle.title}
                        </h3>
                        <p className="text-xs text-[#626F86]">
                          Updated {new Date(activeArticle.updatedAt).toLocaleDateString()}
                        </p>
                        <p className="pt-1 text-sm leading-relaxed text-[#172B4D]">
                          {activeArticle.bodyText}
                        </p>
                      </article>
                    ) : (
                      <p className="text-xs text-[#626F86]">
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
