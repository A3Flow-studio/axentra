import { useState, type FormEvent } from 'react';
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="wizard-heading" className="text-lg font-semibold text-slate-900">
            Initial Setup Wizard
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Configure your Confluence knowledge base, JSM project, and client portal in four quick steps.
          </p>
        </div>
        {config.setupCompleted ? (
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            Setup complete
          </span>
        ) : null}
      </div>

      {/* Stepper navigation */}
      <ol aria-label="Setup steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((item) => {
          const isCurrent = step === item.id;
          const isDone = step > item.id || (item.id === 4 && Boolean(syncSummary));
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setStep(item.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  isCurrent
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : isDone
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{item.short}</span>
                {isDone && !isCurrent ? (
                  <span aria-hidden="true" className="text-xs font-semibold text-emerald-700">
                    Done
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="min-h-5 text-sm text-slate-600">
        {statusMessage}
      </div>

      {/* Step 1: Confluence Space */}
      {step === 1 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900">
              Step 1: Choose your Confluence Knowledge Base space
            </legend>
            <p className="text-sm text-slate-600">
              Axentra syncs pages from this space and enforces audience visibility based on labels.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {overview.spaces.map((space) => {
                const selected = config.kbSpaceId === space.id;
                return (
                  <label
                    key={space.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="kbSpaceId"
                      value={space.id}
                      checked={selected}
                      onChange={() => setConfig({ ...config, kbSpaceId: space.id })}
                      className="mt-1 h-4 w-4 text-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{space.name}</div>
                      <div className="text-xs text-slate-500">
                        Key: {space.key} · {space.pageCount} pages
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={!config.kbSpaceId || saving}
              onClick={() => void persistAndGo(2)}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save & Continue'}
            </button>
          </div>
        </div>
      )}

      {/* Step 2: JSM Project */}
      {step === 2 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900">
              Step 2: Choose your Jira Service Management project
            </legend>
            <p className="text-sm text-slate-600">
              Client organizations are synced from this project, and unanswered portal questions escalate here.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {overview.jsmProjects.map((project) => {
                const selected = config.jsmProjectKey === project.key;
                return (
                  <label
                    key={project.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jsmProjectKey"
                      value={project.key}
                      checked={selected}
                      onChange={() => setConfig({ ...config, jsmProjectKey: project.key })}
                      className="mt-1 h-4 w-4 text-blue-600 focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{project.name}</div>
                      <div className="text-xs text-slate-500">
                        Key: {project.key} · {project.orgCount} client organizations
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!config.jsmProjectKey || saving}
              onClick={() => void persistAndGo(3)}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save & Continue'}
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Portal Name, Slug & Default Language */}
      {step === 3 && (
        <form
          onSubmit={handleStep3Submit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          noValidate
        >
          <h3 className="text-base font-semibold text-slate-900">
            Step 3: Portal name, URL slug, and default language
          </h3>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="portal-title" className="block text-sm font-medium text-slate-700">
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
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="portal-slug" className="block text-sm font-medium text-slate-700">
                Portal URL slug
              </label>
              <div className="mt-1 flex items-center rounded-lg border border-slate-300 focus-within:ring-2 focus-within:ring-blue-600">
                <span className="select-none border-r border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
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
                  className="block w-full min-w-0 rounded-r-lg px-3 py-2 text-base focus:outline-none"
                />
              </div>
              {slugError ? (
                <p role="alert" className="mt-1 text-sm text-red-600">
                  {slugError}
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Clients will sign in at <code className="rounded bg-slate-100 px-1 py-0.5">/portal/{config.slug || 'your-slug'}</code>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="default-lang" className="block text-sm font-medium text-slate-700">
                Default interface language
              </label>
              <select
                id="default-lang"
                name="defaultLanguage"
                value={config.defaultLanguage}
                onChange={(e) =>
                  setConfig({ ...config, defaultLanguage: e.target.value as 'en' | 'id' })
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:max-w-xs"
              >
                <option value="en">English (recommended default)</option>
                <option value="id">Bahasa Indonesia</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save & Continue'}
            </button>
          </div>
        </form>
      )}

      {/* Step 4: Initial Sync */}
      {step === 4 && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Step 4: Run initial sync</h3>
            <p className="mt-1 text-sm text-slate-600">
              Review your selections and sync articles from Confluence and client organizations from JSM.
            </p>
          </div>

          <dl className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Confluence Space</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {selectedSpace ? `${selectedSpace.name} (${selectedSpace.key})` : config.kbSpaceId}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">JSM Project</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {selectedProject ? `${selectedProject.name} (${selectedProject.key})` : config.jsmProjectKey}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Portal URL</dt>
              <dd className="mt-0.5 font-medium text-slate-900">/portal/{config.slug}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleRunSync()}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              {syncing ? 'Syncing…' : syncSummary ? 'Sync again' : 'Run initial sync'}
            </button>
            <button
              type="button"
              onClick={() => setShowLabelGuide((prev) => !prev)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {showLabelGuide ? 'Hide labeling guide' : 'How to label articles'}
            </button>
          </div>

          {showLabelGuide && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Confluence Audience Labels (Default Deny)</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-all</code> — Visible to all signed-in clients.
                </li>
                <li>
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-org-CODE</code> — Visible only to the organization matching <code className="font-mono text-xs">CODE</code> (e.g., <code className="font-mono text-xs">aud-org-alfa</code>).
                </li>
                <li>
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">aud-internal</code> — Never shown in the portal (overrides all other labels).
                </li>
                <li>
                  <strong>No label</strong> — Hidden by default until labeled.
                </li>
              </ul>
            </div>
          )}

          {syncSummary && (
            <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold text-emerald-900">Latest Sync Summary</h4>
                <span className="text-xs text-emerald-800">
                  Run #{syncSummary.runId} · {new Date(syncSummary.syncedAt).toLocaleString()}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                  <div className="text-xs text-slate-500">Articles found</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                    {syncSummary.articlesFound}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                  <div className="text-xs text-slate-500">Client organizations</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                    {syncSummary.orgsFound}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-3 ring-1 ring-amber-200">
                  <div className="text-xs text-amber-700">Unlabeled (hidden)</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums text-amber-800">
                    {syncSummary.unlabeledCount}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('orgs')}
                  className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Configure Organization Codes
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('articles')}
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Review Unlabeled Articles
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
