import { useState, type FormEvent } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { IconArrowRight, IconCheck, IconRefresh } from '../../components/ui/Icons';
import type {
  AdminOverview,
  AdminTab,
  SyncSummary,
  WizardConfig,
} from '../../types/admin';
import { saveWizardSettings, triggerInitialSync } from '../../services/forgeRemote';

interface WizardSectionProps {
  overview: AdminOverview;
  onConfigUpdated: (config: WizardConfig) => void;
  onSyncCompleted: (summary: SyncSummary) => void;
  onNavigate: (tab: AdminTab) => void;
}

const STEPS = [
  { id: 1, title: 'Confluence Space', short: '1. Space' },
  { id: 2, title: 'JSM Project', short: '2. JSM' },
  { id: 3, title: 'Portal Identity', short: '3. Portal' },
  { id: 4, title: 'Initial Sync', short: '4. Sync' },
] as const;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function WizardSection({
  overview,
  onConfigUpdated,
  onSyncCompleted,
  onNavigate,
}: WizardSectionProps) {
  const [step, setStep] = useState<number>(overview.setupCompleted ? 4 : 1);
  const [config, setConfig] = useState<WizardConfig>(overview.config);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(overview.lastSyncSummary);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showLabelGuide, setShowLabelGuide] = useState(false);

  async function persistAndGo(nextStep: number) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const { data } = await saveWizardSettings(config);
      setConfig(data);
      onConfigUpdated(data);
      setStatusMessage('Progress saved.');
      setStep(nextStep);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to save progress.');
    } finally {
      setSaving(false);
    }
  }

  function handleStep3Submit(e: FormEvent) {
    e.preventDefault();
    const cleanedSlug = config.slug.trim().toLowerCase();
    if (!config.portalTitle.trim()) {
      setSlugError('Portal title is required.');
      return;
    }
    if (!SLUG_PATTERN.test(cleanedSlug)) {
      setSlugError('Slug must use lowercase letters, numbers, and hyphens only (e.g., nusa-support).');
      return;
    }
    setSlugError(null);
    const updated = { ...config, portalTitle: config.portalTitle.trim(), slug: cleanedSlug };
    setConfig(updated);
    void persistAndGo(4);
  }

  async function handleRunSync() {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const { data } = await triggerInitialSync();
      setSyncSummary(data);
      const completedConfig = { ...config, setupCompleted: true };
      setConfig(completedConfig);
      onConfigUpdated(completedConfig);
      onSyncCompleted(data);
      setStatusMessage('Initial sync completed successfully.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Sync failed. Please try again.');
    } finally {
      setSyncing(false);
    }
  }

  const selectedSpace = overview.spaces.find((s) => s.id === config.kbSpaceId);
  const selectedProject = overview.jsmProjects.find((p) => p.key === config.jsmProjectKey);

  return (
    <section aria-labelledby="wizard-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[65ch]">
          <h2
            id="wizard-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#101C36] sm:text-[32px] sm:leading-[1.2]"
          >
            Set up your client portal.
          </h2>
          <p className="mt-2 text-sm text-[#5B6784]">
            Connect your Confluence knowledge base, JSM project, and portal URL in four steps.
          </p>
        </div>
        {config.setupCompleted ? <AudienceBadge label="Setup complete" tone="alfa" /> : null}
      </div>

      {/* Stepper navigation */}
      <ol aria-label="Setup steps" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STEPS.map((item) => {
          const isCurrent = step === item.id;
          const isDone = step > item.id || (item.id === 4 && Boolean(syncSummary));
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setStep(item.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-[8px] border px-3.5 py-2 text-left text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2 ${
                  isCurrent
                    ? 'border-[#315CEB] bg-white text-[#315CEB] shadow-[0_1px_2px_rgba(49,92,235,0.12)]'
                    : isDone
                      ? 'border-[#37C9D0] bg-white text-[#101C36] hover:bg-[#F4F7FB]'
                      : 'border-[#DCE3EF] bg-white text-[#5B6784] hover:text-[#101C36]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isCurrent
                      ? 'bg-[#315CEB] text-white'
                      : isDone
                        ? 'bg-[#37C9D0] text-[#101C36]'
                        : 'bg-[#F4F7FB] text-[#5B6784]'
                  }`}
                >
                  {isDone && !isCurrent ? <IconCheck size={12} /> : item.id}
                </span>
                <span className="truncate">{item.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="min-h-5 text-sm text-[#5B6784]">
        {statusMessage}
      </div>

      {/* Step 1: Confluence Space */}
      {step === 1 && (
        <div className="rounded-[8px] border border-[#DCE3EF] bg-white p-6">
          <fieldset className="space-y-4">
            <legend className="text-base font-bold text-[#101C36]">
              Choose your Confluence Knowledge Base space
            </legend>
            <p className="max-w-[65ch] text-sm text-[#5B6784]">
              Axentra syncs pages from this space and enforces audience visibility based on labels.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {overview.spaces.map((space) => {
                const selected = config.kbSpaceId === space.id;
                return (
                  <label
                    key={space.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-[6px] border p-4 transition-colors duration-150 ${
                      selected
                        ? 'border-[#315CEB] bg-[#F4F7FB]'
                        : 'border-[#DCE3EF] bg-white hover:border-[#315CEB]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="kbSpaceId"
                      value={space.id}
                      checked={selected}
                      onChange={() => setConfig({ ...config, kbSpaceId: space.id })}
                      className="mt-1 h-4 w-4 accent-[#315CEB]"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#101C36]">{space.name}</div>
                      <div className="mt-0.5 text-xs text-[#5B6784]">
                        Key: {space.key} · {space.pageCount} pages
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 flex justify-end">
            <Button
              disabled={!config.kbSpaceId || saving}
              onClick={() => void persistAndGo(2)}
            >
              {saving ? 'Saving…' : 'Save & Continue →'}
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: JSM Project */}
      {step === 2 && (
        <div className="rounded-[8px] border border-[#DCE3EF] bg-white p-6">
          <fieldset className="space-y-4">
            <legend className="text-base font-bold text-[#101C36]">
              Choose your Jira Service Management project
            </legend>
            <p className="max-w-[65ch] text-sm text-[#5B6784]">
              Client organizations are synced from this project, and unanswered portal questions escalate here.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {overview.jsmProjects.map((project) => {
                const selected = config.jsmProjectKey === project.key;
                return (
                  <label
                    key={project.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-[6px] border p-4 transition-colors duration-150 ${
                      selected
                        ? 'border-[#315CEB] bg-[#F4F7FB]'
                        : 'border-[#DCE3EF] bg-white hover:border-[#315CEB]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jsmProjectKey"
                      value={project.key}
                      checked={selected}
                      onChange={() => setConfig({ ...config, jsmProjectKey: project.key })}
                      className="mt-1 h-4 w-4 accent-[#315CEB]"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#101C36]">{project.name}</div>
                      <div className="mt-0.5 text-xs text-[#5B6784]">
                        Key: {project.key} · {project.orgCount} client organizations
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              disabled={!config.jsmProjectKey || saving}
              onClick={() => void persistAndGo(3)}
            >
              {saving ? 'Saving…' : 'Save & Continue →'}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Portal Name, Slug & Default Language */}
      {step === 3 && (
        <form
          onSubmit={handleStep3Submit}
          className="rounded-[8px] border border-[#DCE3EF] bg-white p-6"
          noValidate
        >
          <h3 className="text-base font-bold text-[#101C36]">
            Portal name, URL slug, and default language
          </h3>
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="portal-title" className="block text-xs font-semibold text-[#101C36]">
                Portal display name
              </label>
              <input
                id="portal-title"
                name="portalTitle"
                type="text"
                required
                value={config.portalTitle}
                onChange={(e) => setConfig({ ...config, portalTitle: e.target.value })}
                placeholder="Nusa Support Portal…"
                className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#DCE3EF] px-3.5 py-2 text-base text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              />
            </div>

            <div>
              <label htmlFor="portal-slug" className="block text-xs font-semibold text-[#101C36]">
                Portal URL slug
              </label>
              <div className="mt-1.5 flex items-center rounded-[6px] border border-[#DCE3EF] focus-within:ring-2 focus-within:ring-[#315CEB]">
                <span className="select-none border-r border-[#DCE3EF] bg-[#F4F7FB] px-3 py-2.5 text-sm text-[#5B6784]">
                  /portal/
                </span>
                <input
                  id="portal-slug"
                  name="slug"
                  type="text"
                  required
                  spellCheck={false}
                  autoComplete="off"
                  value={config.slug}
                  onChange={(e) => {
                    setSlugError(null);
                    setConfig({ ...config, slug: e.target.value });
                  }}
                  placeholder="nusa…"
                  aria-invalid={Boolean(slugError)}
                  className="block min-h-11 w-full min-w-0 rounded-r-[6px] px-3.5 py-2 text-base text-[#101C36] focus:outline-none"
                />
              </div>
              {slugError ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {slugError}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-[#5B6784]">
                  Clients sign in at{' '}
                  <code className="rounded bg-[#F4F7FB] px-1.5 py-0.5 font-mono text-[#101C36]">
                    /portal/{config.slug || 'your-slug'}
                  </code>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="default-lang" className="block text-xs font-semibold text-[#101C36]">
                Default interface language
              </label>
              <select
                id="default-lang"
                name="defaultLanguage"
                value={config.defaultLanguage}
                onChange={(e) =>
                  setConfig({ ...config, defaultLanguage: e.target.value as 'en' | 'id' })
                }
                className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#DCE3EF] bg-white px-3.5 py-2 text-base text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:max-w-xs"
              >
                <option value="en">English (recommended default)</option>
                <option value="id">Bahasa Indonesia</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save & Continue →'}
            </Button>
          </div>
        </form>
      )}

      {/* Step 4: Initial Sync */}
      {step === 4 && (
        <div className="space-y-5 rounded-[8px] border border-[#DCE3EF] bg-white p-6">
          <div>
            <h3 className="text-base font-bold text-[#101C36]">Run initial sync</h3>
            <p className="mt-1 max-w-[65ch] text-sm text-[#5B6784]">
              Sync articles from Confluence and client organizations from JSM.
            </p>
          </div>

          <dl className="grid gap-4 rounded-[6px] border border-[#DCE3EF] bg-[#F4F7FB] p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-[#5B6784]">Confluence Space</dt>
              <dd className="mt-0.5 font-semibold text-[#101C36]">
                {selectedSpace ? `${selectedSpace.name} (${selectedSpace.key})` : config.kbSpaceId}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#5B6784]">JSM Project</dt>
              <dd className="mt-0.5 font-semibold text-[#101C36]">
                {selectedProject ? `${selectedProject.name} (${selectedProject.key})` : config.jsmProjectKey}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#5B6784]">Portal URL</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-[#101C36]">
                /portal/{config.slug}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={syncing} onClick={() => void handleRunSync()}>
              <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing…' : syncSummary ? 'Sync again' : 'Run initial sync'}
            </Button>
            <Button variant="secondary" onClick={() => setShowLabelGuide((prev) => !prev)}>
              {showLabelGuide ? 'Hide labeling guide' : 'How to label articles'}
            </Button>
          </div>

          {showLabelGuide && (
            <div className="rounded-[6px] border border-[#DCE3EF] bg-[#F4F7FB] p-4 text-sm text-[#5B6784]">
              <p className="font-semibold text-[#101C36]">Confluence Audience Labels (Default Deny)</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <code className="font-mono text-xs text-[#101C36]">aud-all</code> — Visible to all signed-in clients.
                </li>
                <li>
                  <code className="font-mono text-xs text-[#101C36]">aud-org-CODE</code> — Visible only to the matching organization.
                </li>
                <li>
                  <code className="font-mono text-xs text-[#101C36]">aud-internal</code> — Never shown in the portal.
                </li>
                <li>
                  <strong>No label</strong> — Hidden by default until labeled.
                </li>
              </ul>
            </div>
          )}

          {syncSummary && (
            <div className="space-y-4 rounded-[6px] border border-[#37C9D0] bg-[#F4F7FB] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-[#101C36]">Latest Sync Summary</h4>
                <span className="text-xs text-[#5B6784]">
                  Run #{syncSummary.runId} · {new Date(syncSummary.syncedAt).toLocaleString()}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-[6px] border border-[#DCE3EF] bg-white p-3.5">
                  <div className="text-xs text-[#5B6784]">Articles found</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-[#101C36]">
                    {syncSummary.articlesFound}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#DCE3EF] bg-white p-3.5">
                  <div className="text-xs text-[#5B6784]">Client organizations</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-[#101C36]">
                    {syncSummary.orgsFound}
                  </div>
                </div>
                <div className="rounded-[6px] border border-amber-300 bg-amber-50 p-3.5">
                  <div className="text-xs text-amber-900">Unlabeled (hidden)</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900">
                    {syncSummary.unlabeledCount}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button variant="primary" size="sm" onClick={() => onNavigate('orgs')}>
                  Configure Organization Codes
                  <IconArrowRight size={13} />
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('articles')}>
                  Review Unlabeled Articles
                </Button>
              </div>
            </div>
          )}

          <div className="flex justify-start">
            <Button variant="secondary" onClick={() => setStep(3)}>
              Back
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
