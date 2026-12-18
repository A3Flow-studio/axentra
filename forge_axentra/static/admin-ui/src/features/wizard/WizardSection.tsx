import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { IconCheck, IconRefresh } from '../../components/ui/Icons';
import { InlineConfirmBar } from '../../components/ui/InlineConfirmBar';
import type {
  AdminNavigateFn,
  AdminOverview,
  SyncSummary,
  WizardConfig,
} from '../../types/admin';
import { saveWizardSettings, triggerInitialSync } from '../../services/forgeRemote';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';

interface WizardSectionProps {
  overview: AdminOverview;
  onConfigUpdated: (config: WizardConfig) => void;
  onSyncCompleted: (summary: SyncSummary) => void;
  onNavigate: AdminNavigateFn;
}

const STEP_META = [
  { id: 1, shortLabel: '1. Space', title: 'Select Confluence space', description: 'Choose the space containing client-facing documentation.' },
  { id: 2, shortLabel: '2. JSM', title: 'Select JSM project', description: 'Choose the Jira Service Management project for client organizations and escalations.' },
  { id: 3, shortLabel: '3. Portal', title: 'Configure portal identity', description: 'Set the portal display name, URL slug, and default language.' },
  { id: 4, shortLabel: '4. Sync', title: 'Run initial synchronization', description: 'Import Confluence pages and JSM organizations into Axentra.' },
] as const;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NUMERIC_SPACE_ID_PATTERN = /^\d+$/;

export function WizardSection({
  overview,
  onConfigUpdated,
  onSyncCompleted,
  onNavigate,
}: WizardSectionProps) {
  const [step, setStep] = useState<number>(1);
  const [config, setConfig] = useState<WizardConfig>(overview.config);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(overview.lastSyncSummary);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [spaceError, setSpaceError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [pendingRisk, setPendingRisk] = useState<{
    message: string;
    nextStep: number | null;
    payload: WizardConfig;
  } | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const currentMeta = STEP_META[step - 1];
  const progressPct = (step / STEP_META.length) * 100;

  function goToStep(nextStep: number) {
    setPendingRisk(null);
    setErrorMessage(null);
    setSpaceError(null);
    setTitleError(null);
    setSlugError(null);
    setStep(nextStep);
  }

  async function saveAndAdvance(nextStep: number | null, payload: WizardConfig) {
    setSaving(true);
    setPendingRisk(null);
    setErrorMessage(null);
    try {
      const { data } = await saveWizardSettings(payload);
      if (!mountedRef.current) return;
      setConfig(data);
      onConfigUpdated(data);
      if (nextStep === null) {
        onNavigate('overview');
      } else {
        goToStep(nextStep);
      }
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(getFriendlyErrorMessage(err, 'wizard'));
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function persistAndGo(nextStep: number | null, overrideConfig?: WizardConfig) {
    const payload = overrideConfig ?? config;

    if (overview.setupCompleted) {
      const spaceChanged = payload.kbSpaceId !== overview.config.kbSpaceId;
      const jsmChanged = payload.jsmProjectKey !== overview.config.jsmProjectKey;
      const slugChanged = payload.slug !== overview.config.slug;
      const warnings = [
        spaceChanged
          ? 'Changing the Confluence space removes articles from the previous space on the next sync.'
          : null,
        jsmChanged
          ? 'Changing the JSM project updates synced client organizations on the next sync.'
          : null,
        slugChanged
          ? 'Changing the portal slug stops existing portal links and sign-in links from working.'
          : null,
      ].filter((w): w is string => Boolean(w));

      if (warnings.length > 0) {
        setPendingRisk({
          message: warnings.join(' '),
          nextStep,
          payload,
        });
        return;
      }
    }

    await saveAndAdvance(nextStep, payload);
  }

  function handleStep1Continue() {
    if (overview.spaces.length === 0) {
      const trimmedSpace = config.kbSpaceId.trim();
      if (!NUMERIC_SPACE_ID_PATTERN.test(trimmedSpace)) {
        setSpaceError('Enter the numeric Confluence Space ID (digits only).');
        return;
      }
    }
    setSpaceError(null);
    void persistAndGo(2);
  }

  function validateStep3(): WizardConfig | null {
    const cleanedSlug = config.slug.trim().toLowerCase();
    if (!config.portalTitle.trim()) {
      setTitleError('Enter a portal display name.');
      return null;
    }
    setTitleError(null);
    if (!SLUG_PATTERN.test(cleanedSlug)) {
      setSlugError('Use lowercase letters, numbers, and hyphens only (for example: acme).');
      return null;
    }
    setSlugError(null);
    const updated = { ...config, portalTitle: config.portalTitle.trim(), slug: cleanedSlug };
    setConfig(updated);
    return updated;
  }

  function handleStep3Submit(e: FormEvent) {
    e.preventDefault();
    const updated = validateStep3();
    if (!updated) return;
    void persistAndGo(4, updated);
  }

  function handleStep3SaveAndFinish() {
    const updated = validateStep3();
    if (!updated) return;
    void persistAndGo(null, updated);
  }

  async function handleRunSync() {
    setSyncing(true);
    setErrorMessage(null);
    try {
      const { data } = await triggerInitialSync();
      if (!mountedRef.current) return;
      setSyncSummary(data);
      const completedConfig = { ...config, setupCompleted: true };
      setConfig(completedConfig);
      onConfigUpdated(completedConfig);
      onSyncCompleted(data);
      setCompleted(true);
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(getFriendlyErrorMessage(err, 'sync'));
      }
    } finally {
      if (mountedRef.current) {
        setSyncing(false);
      }
    }
  }

  const selectedSpace = overview.spaces.find((s) => s.id === config.kbSpaceId);
  const selectedProject = overview.jsmProjects.find((p) => p.key === config.jsmProjectKey);

  return (
    <section aria-labelledby="wizard-heading" className="max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium tabular-nums text-ax-text-subtle">
            Step {step} of {STEP_META.length}
          </p>
          <h1 id="wizard-heading" className="mt-0.5 text-lg font-semibold text-ax-text">
            {currentMeta.title}
          </h1>
          <p className="mt-1 text-sm text-ax-text-subtle">{currentMeta.description}</p>
        </div>
        {overview.setupCompleted && (
          <Button variant="subtle" size="sm" onClick={() => onNavigate('overview')}>
            Back to overview
          </Button>
        )}
      </div>

      {/* Clickable 4-step stepper once setup is completed; linear progress bar during first run */}
      {overview.setupCompleted ? (
        <nav aria-label="Setup steps" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {STEP_META.map((item) => {
            const active = step === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => goToStep(item.id)}
                className={`min-h-8 rounded-[4px] border px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                  active
                    ? 'border-ax-accent bg-ax-accent-subtle text-ax-accent-hover'
                    : 'border-ax-border bg-ax-surface text-ax-text-subtle hover:bg-ax-subtle hover:text-ax-text'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </nav>
      ) : (
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={STEP_META.length}
          aria-label={`Setup step ${step} of ${STEP_META.length}`}
          className="h-1 w-full overflow-hidden rounded-full bg-ax-border"
        >
          <div
            className="h-full bg-ax-accent transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-3.5 py-2.5 text-xs text-ax-danger-text"
        >
          {errorMessage}
        </div>
      )}

      {pendingRisk && (
        <InlineConfirmBar
          title="Confirm workspace configuration change"
          message={pendingRisk.message}
          confirmLabel="Confirm & continue"
          busy={saving}
          onConfirm={() => void saveAndAdvance(pendingRisk.nextStep, pendingRisk.payload)}
          onCancel={() => setPendingRisk(null)}
        />
      )}

      {/* Step 1: Compact Confluence Space list */}
      {step === 1 && (
        <div className="space-y-4">
          {overview.spaces.length > 0 ? (
            <fieldset>
              <legend className="sr-only">Confluence space</legend>
              <div className="divide-y divide-ax-border rounded-[6px] border border-ax-border bg-ax-surface">
                {overview.spaces.map((space) => {
                  const selected = config.kbSpaceId === space.id;
                  return (
                    <label
                      key={space.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm transition-colors ${
                        selected ? 'bg-ax-accent-subtle/60' : 'hover:bg-ax-subtle'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="radio"
                          name="kbSpaceId"
                          value={space.id}
                          checked={selected}
                          onChange={() => {
                            setPendingRisk(null);
                            setSpaceError(null);
                            setConfig({ ...config, kbSpaceId: space.id });
                          }}
                          className="h-4 w-4 accent-ax-accent"
                        />
                        <span className="truncate font-medium text-ax-text">{space.name}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-ax-text-subtle">
                        {space.key}{typeof space.pageCount === 'number' ? ` · ${space.pageCount} pages` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <div className="space-y-2 rounded-[6px] border border-ax-border bg-ax-surface p-4">
              <p className="text-xs text-ax-text-subtle">
                No Confluence spaces were returned automatically. Enter the numeric Confluence space ID manually.
              </p>
              <label htmlFor="manual-space-id" className="block text-xs font-semibold text-ax-text">
                Confluence Space ID <span className="text-ax-danger-text" aria-hidden="true">*</span>
              </label>
              <input
                id="manual-space-id"
                name="kbSpaceIdManual"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                required
                aria-invalid={Boolean(spaceError)}
                aria-describedby={spaceError ? 'manual-space-id-error' : 'manual-space-id-help'}
                value={config.kbSpaceId}
                onChange={(e) => {
                  setPendingRisk(null);
                  setSpaceError(null);
                  setConfig({ ...config, kbSpaceId: e.target.value });
                }}
                placeholder="e.g. 65538"
                className="h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm tabular-nums text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
              />
              {spaceError ? (
                <p id="manual-space-id-error" role="alert" className="text-xs text-ax-danger-text">
                  {spaceError}
                </p>
              ) : (
                <p id="manual-space-id-help" className="text-xs text-ax-text-subtlest">
                  Numeric ID shown in Confluence Space Settings → Space details.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-ax-border pt-4">
            <Button disabled={!config.kbSpaceId.trim() || saving} onClick={handleStep1Continue}>
              {saving ? 'Saving…' : 'Continue'}
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Compact JSM Project list */}
      {step === 2 && (
        <div className="space-y-4">
          {overview.jsmProjects.length > 0 ? (
            <fieldset>
              <legend className="sr-only">Jira Service Management project</legend>
              <div className="divide-y divide-ax-border rounded-[6px] border border-ax-border bg-ax-surface">
                {overview.jsmProjects.map((project) => {
                  const selected = config.jsmProjectKey === project.key;
                  return (
                    <label
                      key={project.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm transition-colors ${
                        selected ? 'bg-ax-accent-subtle/60' : 'hover:bg-ax-subtle'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="radio"
                          name="jsmProjectKey"
                          value={project.key}
                          checked={selected}
                          onChange={() => {
                            setPendingRisk(null);
                            setConfig({
                              ...config,
                              jsmProjectKey: project.key,
                              jsmServiceDeskId: project.serviceDeskId,
                            });
                          }}
                          className="h-4 w-4 accent-ax-accent"
                        />
                        <span className="truncate font-medium text-ax-text">{project.name}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-ax-text-subtle">
                        {project.key}{typeof project.orgCount === 'number' ? ` · ${project.orgCount} organizations` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <div className="space-y-3 rounded-[6px] border border-ax-border bg-ax-surface p-4">
              <p className="text-xs text-ax-text-subtle">
                No Jira Service Management service desks were detected on this site. Enter a JSM project key manually or skip JSM setup for now.
              </p>
              <div>
                <label htmlFor="manual-jsm-key" className="block text-xs font-semibold text-ax-text">
                  JSM Project Key (optional)
                </label>
                <input
                  id="manual-jsm-key"
                  name="jsmProjectKeyManual"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={config.jsmProjectKey}
                  onChange={(e) => {
                    setPendingRisk(null);
                    setConfig({ ...config, jsmProjectKey: e.target.value });
                  }}
                  placeholder="e.g. SUP"
                  className="mt-1 h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-ax-border pt-4">
            <Button variant="subtle" onClick={() => goToStep(1)}>
              Back
            </Button>
            <div className="flex items-center gap-2">
              {overview.jsmProjects.length === 0 && (
                <Button
                  variant="secondary"
                  disabled={saving}
                  onClick={() => {
                    const skipped = { ...config, jsmProjectKey: '', jsmServiceDeskId: '' };
                    setConfig(skipped);
                    void persistAndGo(3, skipped);
                  }}
                >
                  Skip JSM for now
                </Button>
              )}
              <Button disabled={!config.jsmProjectKey.trim() || saving} onClick={() => void persistAndGo(3)}>
                {saving ? 'Saving…' : 'Continue'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Compact Portal Identity form */}
      {step === 3 && (
        <form onSubmit={handleStep3Submit} className="space-y-4" noValidate>
          <div className="space-y-4 rounded-[6px] border border-ax-border bg-ax-surface p-4">
            <div>
              <label htmlFor="portal-title" className="block text-xs font-semibold text-ax-text">
                Portal display name <span className="text-ax-danger-text" aria-hidden="true">*</span>
              </label>
              <input
                id="portal-title"
                name="portalTitle"
                type="text"
                autoComplete="off"
                required
                value={config.portalTitle}
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? 'portal-title-error' : undefined}
                onChange={(e) => {
                  setTitleError(null);
                  setConfig({ ...config, portalTitle: e.target.value });
                }}
                placeholder="Acme Support Portal"
                className="mt-1 h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
              />
              {titleError && (
                <p id="portal-title-error" role="alert" className="mt-1 text-xs text-ax-danger-text">
                  {titleError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="portal-slug" className="block text-xs font-semibold text-ax-text">
                Portal URL slug <span className="text-ax-danger-text" aria-hidden="true">*</span>
              </label>
              <div className="mt-1 flex items-center rounded-[4px] border border-ax-border-control focus-within:border-ax-accent focus-within:ring-1 focus-within:ring-ax-accent">
                <span className="select-none border-r border-ax-border-control bg-ax-subtle px-2.5 py-1.5 text-xs text-ax-text-subtle">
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
                    setPendingRisk(null);
                    setConfig({ ...config, slug: e.target.value });
                  }}
                  placeholder="acme"
                  aria-invalid={Boolean(slugError)}
                  aria-describedby={slugError ? 'portal-slug-error' : 'portal-slug-help'}
                  className="h-9 w-full min-w-0 px-2.5 text-sm text-ax-text focus:outline-none"
                />
              </div>
              {slugError ? (
                <p id="portal-slug-error" role="alert" className="mt-1 text-xs text-ax-danger-text">
                  {slugError}
                </p>
              ) : (
                <p id="portal-slug-help" className="mt-1 text-xs text-ax-text-subtlest">
                  Client sign-in URL: <code className="font-mono">/portal/{config.slug || 'slug'}</code>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="default-lang" className="block text-xs font-semibold text-ax-text">
                Default language
              </label>
              <select
                id="default-lang"
                name="defaultLanguage"
                value={config.defaultLanguage}
                onChange={(e) =>
                  setConfig({ ...config, defaultLanguage: e.target.value as 'en' | 'id' })
                }
                className="mt-1 h-9 w-full max-w-xs rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
              >
                <option value="en">English</option>
                <option value="id">Bahasa Indonesia</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ax-border pt-4">
            <Button variant="subtle" onClick={() => goToStep(2)}>
              Back
            </Button>
            <div className="flex items-center gap-2">
              {overview.setupCompleted && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={handleStep3SaveAndFinish}
                >
                  Save &amp; finish
                </Button>
              )}
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Continue'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Step 4: Compact Review & Initial Sync */}
      {step === 4 && (
        <div className="space-y-4">
          <dl className="divide-y divide-ax-border rounded-[6px] border border-ax-border bg-ax-subtle text-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ax-text-subtle">Confluence space</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ax-text">
                {selectedSpace ? `${selectedSpace.name} (${selectedSpace.key})` : config.kbSpaceId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ax-text-subtle">JSM project</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ax-text">
                {selectedProject
                  ? `${selectedProject.name} (${selectedProject.key})`
                  : config.jsmProjectKey || 'Not configured'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ax-text-subtle">Portal display name</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ax-text">
                {config.portalTitle || 'Untitled portal'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ax-text-subtle">Default language</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ax-text">
                {config.defaultLanguage === 'id' ? 'Bahasa Indonesia' : 'English'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ax-text-subtle">Portal URL</dt>
              <dd className="min-w-0 truncate text-right font-mono text-xs text-ax-text">
                /portal/{config.slug}
              </dd>
            </div>
          </dl>

          {completed && syncSummary ? (
            <div
              role="status"
              aria-live="polite"
              className="space-y-3 rounded-[6px] border border-ax-success-border bg-ax-success-bg p-4 text-sm text-ax-text"
            >
              <div className="flex items-center gap-2 font-semibold text-ax-success-text">
                <IconCheck size={16} />
                <span>Setup complete</span>
              </div>
              <p className="text-xs text-ax-text">
                Synchronized <strong>{syncSummary.articlesFound} pages</strong> and{' '}
                <strong>{syncSummary.orgsFound} organizations</strong>.{' '}
                {syncSummary.unlabeledCount > 0 && (
                  <>
                    <AudienceBadge label={`${syncSummary.unlabeledCount} unlabeled`} tone="warning" />{' '}
                    pages are hidden until labeled in Confluence.
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button onClick={() => onNavigate('overview')}>Go to overview</Button>
                {syncSummary.unlabeledCount > 0 ? (
                  <Button
                    variant="secondary"
                    onClick={() => onNavigate('kb', { kbStatusFilter: 'unlabeled' })}
                  >
                    Review unlabeled pages
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => onNavigate('kb', { kbStatusFilter: 'all' })}
                  >
                    Browse Knowledge base
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between border-t border-ax-border pt-4">
              <Button variant="subtle" onClick={() => goToStep(3)}>
                Back
              </Button>
              <Button disabled={syncing} onClick={() => void handleRunSync()}>
                <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Synchronizing…' : 'Run initial sync'}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
