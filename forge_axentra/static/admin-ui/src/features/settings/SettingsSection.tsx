import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { IconAlert, IconRefresh, IconShield } from '../../components/ui/Icons';
import { InlineConfirmBar } from '../../components/ui/InlineConfirmBar';
import { ActivityPanel } from './ActivityPanel';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  clearDemoDataRemote,
  fetchAdminSettings,
  loadDemoDataRemote,
  updateAdminSettings,
} from '../../services/forgeRemote';
import type { AdminNavigateFn, AdminSettings, SyncSummary } from '../../types/admin';
import { formatDateTime } from '../../utils/formatDate';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';

interface SettingsSectionProps {
  syncing: boolean;
  syncVersion?: number;
  backLabel?: string;
  onSyncNow: () => Promise<SyncSummary | null>;
  onNavigate: AdminNavigateFn;
  onBack?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onDemoDataChanged?: () => void;
}

export function SettingsSection({
  syncing,
  syncVersion = 0,
  backLabel = 'Back to overview',
  onSyncNow,
  onNavigate,
  onBack,
  onDirtyChange,
  onDemoDataChanged,
}: SettingsSectionProps) {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dailyAiLimitInput, setDailyAiLimitInput] = useState('200');
  const [limitError, setLimitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const dirtyRef = useRef(false);

  const assistantDirty = Boolean(
    savedSettings && settings && settings.assistantEnabled !== savedSettings.assistantEnabled
  );
  const hasUnsavedChanges = Boolean(
    savedSettings &&
      settings &&
      (assistantDirty ||
        settings.defaultLanguage !== savedSettings.defaultLanguage ||
        dailyAiLimitInput.trim() !== String(savedSettings.dailyAiLimit))
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    dirtyRef.current = hasUnsavedChanges;
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchAdminSettings()
      .then(({ data }) => {
        if (!active) return;
        setSettings(data);
        setSavedSettings(data);
        setDailyAiLimitInput(String(data.dailyAiLimit));
      })
      .catch((err) => {
        if (active) {
          setLoadError(getFriendlyErrorMessage(err, 'settings'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (syncVersion === 0) return;
    let active = true;
    fetchAdminSettings()
      .then(({ data }) => {
        if (!active) return;
        setSavedSettings(data);
        if (!dirtyRef.current) {
          setSettings(data);
          setDailyAiLimitInput(String(data.dailyAiLimit));
        } else {
          setSettings((prev) =>
            prev ? { ...prev, lastSyncAt: data.lastSyncAt, demoDataLoaded: data.demoDataLoaded } : data
          );
        }
      })
      .catch(() => {
        // Keep current form state if background metadata refresh fails
      });
    return () => {
      active = false;
    };
  }, [syncVersion]);

  function handleDiscard() {
    if (!savedSettings) return;
    setSettings(savedSettings);
    setDailyAiLimitInput(String(savedSettings.dailyAiLimit));
    setLimitError(null);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setStatusMessage(null);
    setErrorMessage(null);

    const trimmedLimit = dailyAiLimitInput.trim();
    const parsedLimit = Number(trimmedLimit);
    if (!trimmedLimit || !Number.isInteger(parsedLimit) || parsedLimit < 10 || parsedLimit > 5000) {
      setLimitError('Enter a whole number between 10 and 5,000.');
      return;
    }

    setLimitError(null);
    setSaving(true);
    try {
      const { data } = await updateAdminSettings({
        assistantEnabled: settings.assistantEnabled,
        defaultLanguage: settings.defaultLanguage,
        dailyAiLimit: parsedLimit,
      });
      if (!mountedRef.current) return;
      setSettings(data);
      setSavedSettings(data);
      setDailyAiLimitInput(String(data.dailyAiLimit));
      setStatusMessage('Settings saved.');
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(getFriendlyErrorMessage(err, 'settings'));
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  }

  async function handleSyncNow() {
    if (syncing) return;
    setStatusMessage(null);
    setErrorMessage(null);
    const data = await onSyncNow();
    if (data && mountedRef.current) {
      setSettings((prev) => (prev ? { ...prev, lastSyncAt: data.syncedAt } : prev));
      setSavedSettings((prev) => (prev ? { ...prev, lastSyncAt: data.syncedAt } : prev));
      setStatusMessage(
        `Synchronized ${data.articlesFound} pages and ${data.orgsFound} organizations.`
      );
    }
  }

  async function handleLoadDemo() {
    setDemoBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await loadDemoDataRemote();
      if (!mountedRef.current) return;
      const syncedAt = new Date().toISOString();
      setSettings((prev) =>
        prev ? { ...prev, demoDataLoaded: true, lastSyncAt: syncedAt } : prev
      );
      setSavedSettings((prev) =>
        prev ? { ...prev, demoDataLoaded: true, lastSyncAt: syncedAt } : prev
      );
      setStatusMessage('Sample demo data loaded.');
      onDemoDataChanged?.();
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(getFriendlyErrorMessage(err, 'demo'));
      }
    } finally {
      if (mountedRef.current) {
        setDemoBusy(false);
      }
    }
  }

  async function handleConfirmClearDemo() {
    setDemoBusy(true);
    setConfirmClearOpen(false);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await clearDemoDataRemote();
      if (!mountedRef.current) return;
      setSettings((prev) => (prev ? { ...prev, demoDataLoaded: false } : prev));
      setSavedSettings((prev) => (prev ? { ...prev, demoDataLoaded: false } : prev));
      setStatusMessage('Sample demo data cleared. Real customer data was not affected.');
      onDemoDataChanged?.();
    } catch (err) {
      if (mountedRef.current) {
        setErrorMessage(getFriendlyErrorMessage(err, 'demo'));
      }
    } finally {
      if (mountedRef.current) {
        setDemoBusy(false);
      }
    }
  }

  const handleBackClick = () => {
    if (onBack) {
      onBack();
    } else {
      onNavigate('overview');
    }
  };

  if (loading) {
    return (
      <>
        <h1 className="sr-only">Settings</h1>
        <SkeletonList rows={3} />
      </>
    );
  }

  if (loadError || !settings) {
    return (
      <section aria-labelledby="settings-heading" className="max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="settings-heading" className="text-balance text-lg font-semibold text-ax-text">
            Settings
          </h1>
          <Button variant="subtle" size="sm" onClick={handleBackClick}>
            {backLabel}
          </Button>
        </div>
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
        >
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={15} className="shrink-0" />
            {loadError || 'Unable to load settings right now. Please try again.'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            <IconRefresh size={13} />
            <span>Try again</span>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="settings-heading" className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 id="settings-heading" className="text-balance text-lg font-semibold text-ax-text">
            Settings
          </h1>
          <p className="mt-0.5 text-sm text-ax-text-subtle">
            Configure assistant behavior, portal defaults, synchronization, and demo data
          </p>
        </div>
        <Button variant="subtle" size="sm" onClick={handleBackClick}>
          {backLabel}
        </Button>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[6px] border border-ax-success-border bg-ax-success-bg px-4 py-3 text-xs text-ax-success-text"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
        >
          {errorMessage}
        </div>
      )}

      {/* Assistant & Portal Configuration */}
      <form
        onSubmit={(e) => void handleSave(e)}
        noValidate
        className="space-y-4 rounded-[6px] border border-ax-border bg-ax-surface p-5"
      >
        <div className="flex items-center justify-between gap-4 border-b border-ax-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ax-text">AI assistant</h2>
              {assistantDirty && (
                <span className="rounded-[4px] bg-ax-warning-bg px-1.5 py-0.5 text-[11px] font-medium text-ax-warning-text">
                  Unsaved
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ax-text-subtle">
              When turned off, clients can still search pages and submit JSM requests. Save changes
              to apply.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.assistantEnabled}
            aria-label="Enable AI assistant"
            onClick={() =>
              setSettings({ ...settings, assistantEnabled: !settings.assistantEnabled })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent focus-visible:ring-offset-1 focus-visible:ring-offset-ax-surface ${
              settings.assistantEnabled ? 'bg-ax-accent' : 'bg-ax-border-control'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-ax-on-accent shadow-xs transition-transform ${
                settings.assistantEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-lang" className="block text-xs font-semibold text-ax-text">
              Default portal language
            </label>
            <select
              id="settings-lang"
              name="defaultLanguage"
              value={settings.defaultLanguage}
              onChange={(e) =>
                setSettings({ ...settings, defaultLanguage: e.target.value as 'en' | 'id' })
              }
              className="mt-1 h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-limit" className="block text-xs font-semibold text-ax-text">
              Daily AI question limit
            </label>
            <input
              id="settings-limit"
              name="dailyAiLimit"
              type="number"
              autoComplete="off"
              min={10}
              max={5000}
              value={dailyAiLimitInput}
              aria-invalid={Boolean(limitError)}
              aria-describedby={limitError ? 'settings-limit-error' : 'settings-limit-help'}
              onChange={(e) => {
                setDailyAiLimitInput(e.target.value);
                if (limitError) setLimitError(null);
              }}
              className="mt-1 h-9 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-sm tabular-nums text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
            />
            {limitError ? (
              <p id="settings-limit-error" role="alert" className="mt-1 text-xs text-ax-danger-text">
                {limitError}
              </p>
            ) : (
              <p id="settings-limit-help" className="mt-1 text-xs text-ax-text-subtlest">
                Applies across this workspace (10–5,000 questions per day).
              </p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-[4px] border border-ax-border bg-ax-subtle p-3 text-xs text-ax-text-subtle">
          <IconShield size={15} className="mt-0.5 shrink-0 text-ax-accent" />
          <p>
            <strong className="text-ax-text">Privacy notice:</strong> Only article content allowed
            by the database audience filter for the signed-in client is sent to the configured AI
            service. Internal and unlabeled pages are never sent.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          {!hasUnsavedChanges && statusMessage === 'Settings saved.' && (
            <span className="text-xs font-medium text-ax-success-text">Settings saved.</span>
          )}
          {hasUnsavedChanges && (
            <>
              <span className="text-xs font-medium text-ax-warning-text">Unsaved changes</span>
              <Button type="button" variant="subtle" size="sm" disabled={saving} onClick={handleDiscard}>
                Discard
              </Button>
            </>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      {/* Setup, Sync & Demo Data Rows */}
      <div className="divide-y divide-ax-border rounded-[6px] border border-ax-border bg-ax-surface text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-medium text-ax-text">Setup configuration</p>
            <p className="text-xs text-ax-text-subtle">
              Change the connected Confluence space, JSM project, or portal slug
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
            Open setup wizard
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-medium text-ax-text">Synchronization</p>
            <p className="text-xs tabular-nums text-ax-text-subtle">
              Last synced:{' '}
              {settings.lastSyncAt ? formatDateTime(settings.lastSyncAt, 'Never') : 'Never'} ·
              Auto-syncs hourly
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled={syncing} onClick={() => void handleSyncNow()}>
            <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Synchronizing…' : 'Sync now'}
          </Button>
        </div>

        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-ax-text">Demo dataset</p>
              <p className="text-xs text-ax-text-subtle">
                Adds isolated sample organizations and pages for testing without altering real Confluence or JSM data.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={demoBusy} onClick={() => void handleLoadDemo()}>
                Load demo data
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={demoBusy || !settings.demoDataLoaded}
                onClick={() => setConfirmClearOpen(true)}
              >
                Clear demo data
              </Button>
            </div>
          </div>

          {confirmClearOpen && (
            <InlineConfirmBar
              title="Clear demo data?"
              message="This removes only sample organizations and pages created for testing. Real Confluence pages and JSM customers are not affected."
              confirmLabel="Clear demo data"
              confirmVariant="danger"
              busy={demoBusy}
              onConfirm={() => void handleConfirmClearDemo()}
              onCancel={() => setConfirmClearOpen(false)}
            />
          )}
        </div>
      </div>

      <ActivityPanel syncVersion={syncVersion} />
    </section>
  );
}
