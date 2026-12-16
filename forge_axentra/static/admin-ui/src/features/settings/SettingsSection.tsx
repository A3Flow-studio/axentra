import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { IconAlert, IconRefresh, IconShield } from '../../components/ui/Icons';
import { ActivityPanel } from './ActivityPanel';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  clearDemoDataRemote,
  fetchAdminSettings,
  loadDemoDataRemote,
  triggerInitialSync,
  updateAdminSettings,
} from '../../services/forgeRemote';
import type { AdminSettings, AdminTab, SyncSummary } from '../../types/admin';

interface SettingsSectionProps {
  onSyncCompleted: (summary: SyncSummary) => void;
  onNavigate: (tab: AdminTab) => void;
}

export function SettingsSection({ onSyncCompleted, onNavigate }: SettingsSectionProps) {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminSettings()
      .then(({ data }) => {
        if (!active) return;
        setSettings(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const clampedLimit = Math.max(10, Math.min(5000, Number(settings.dailyAiLimit) || 200));
      const { data } = await updateAdminSettings({
        assistantEnabled: settings.assistantEnabled,
        defaultLanguage: settings.defaultLanguage,
        dailyAiLimit: clampedLimit,
      });
      setSettings(data);
      setStatusMessage('Settings saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const { data } = await triggerInitialSync();
      onSyncCompleted(data);
      setSettings((prev) => (prev ? { ...prev, lastSyncAt: data.syncedAt } : prev));
      setStatusMessage(
        `Synchronized ${data.articlesFound} pages and ${data.orgsFound} organizations.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Synchronization failed.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleLoadDemo() {
    setDemoBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const { data } = await loadDemoDataRemote();
      setSettings((prev) =>
        prev ? { ...prev, demoDataLoaded: true, lastSyncAt: new Date().toISOString() } : prev
      );
      setStatusMessage(data.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load demo data.');
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleConfirmClearDemo() {
    setDemoBusy(true);
    setConfirmClearOpen(false);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const { data } = await clearDemoDataRemote();
      setSettings((prev) => (prev ? { ...prev, demoDataLoaded: false } : prev));
      setStatusMessage(data.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to clear demo data.');
    } finally {
      setDemoBusy(false);
    }
  }

  if (loading || !settings) {
    return <SkeletonList rows={3} />;
  }

  return (
    <section aria-labelledby="settings-heading" className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 id="settings-heading" className="text-xl font-semibold text-[#172B4D]">
            Settings
          </h1>
          <p className="mt-0.5 text-sm text-[#44546F]">
            Configure assistant behavior, portal defaults, synchronization, and demo data.
          </p>
        </div>
        <Button variant="subtle" size="sm" onClick={() => onNavigate('overview')}>
          Back to overview
        </Button>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[3px] border border-[#BAF3DB] bg-[#DCFFF1] px-3.5 py-2.5 text-xs text-[#216E4E]"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[3px] border border-[#FFD5D2] bg-[#FFECEB] px-3.5 py-2.5 text-xs text-[#AE2E24]"
        >
          {errorMessage}
        </div>
      )}

      {/* Assistant & Portal Configuration */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-[3px] border border-[#DFE1E6] bg-white p-5"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#DFE1E6] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#172B4D]">AI assistant</h2>
            <p className="mt-0.5 text-xs text-[#44546F]">
              When turned off, clients can still search pages and submit JSM requests.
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
            className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] focus-visible:ring-offset-1 ${
              settings.assistantEnabled ? 'bg-[#0C66E4]' : 'bg-[#DFE1E6]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white transition-transform ${
                settings.assistantEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-lang" className="block text-xs font-semibold text-[#172B4D]">
              Default portal language
            </label>
            <select
              id="settings-lang"
              value={settings.defaultLanguage}
              onChange={(e) =>
                setSettings({ ...settings, defaultLanguage: e.target.value as 'en' | 'id' })
              }
              className="mt-1 h-9 w-full rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-sm text-[#172B4D] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-limit" className="block text-xs font-semibold text-[#172B4D]">
              Daily AI question limit
            </label>
            <input
              id="settings-limit"
              type="number"
              min={10}
              max={5000}
              value={settings.dailyAiLimit}
              onChange={(e) =>
                setSettings({ ...settings, dailyAiLimit: Number(e.target.value) })
              }
              className="mt-1 h-9 w-full rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-sm tabular-nums text-[#172B4D] focus-visible:border-[#0C66E4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0C66E4]"
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-[3px] border border-[#DFE1E6] bg-[#F7F8F9] p-3 text-xs text-[#44546F]">
          <IconShield size={15} className="mt-0.5 text-[#0C66E4]" />
          <p>
            <strong className="text-[#172B4D]">Privacy notice:</strong> Only article content allowed
            by the database audience filter for the signed-in client is sent to the external LLM
            provider. Internal and unlabeled pages are never sent.
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      {/* Setup, Sync & Demo Data Rows */}
      <div className="divide-y divide-[#DFE1E6] rounded-[3px] border border-[#DFE1E6] bg-white text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div>
            <p className="font-medium text-[#172B4D]">Setup configuration</p>
            <p className="text-xs text-[#44546F]">
              Change the connected Confluence space, JSM project, or portal slug.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
            Open setup wizard
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div>
            <p className="font-medium text-[#172B4D]">Manual synchronization</p>
            <p className="text-xs text-[#44546F]">
              Last synced:{' '}
              {settings.lastSyncAt ? new Date(settings.lastSyncAt).toLocaleString() : 'Never'}
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled={syncing} onClick={() => void handleSyncNow()}>
            <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Synchronizing…' : 'Sync now'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div>
            <p className="font-medium text-[#172B4D]">Demo dataset</p>
            <p className="text-xs text-[#44546F]">
              Load or clear sample organizations and pages marked with{' '}
              <code className="font-mono text-[#172B4D]">is_demo = true</code>.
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
      </div>

      {/* Native-style confirmation dialog */}
      <ActivityPanel />

      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-demo-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091E428A] p-4"
        >
          <div className="w-full max-w-md rounded-[3px] border border-[#DFE1E6] bg-white p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <IconAlert size={18} className="mt-0.5 text-[#CA3521]" />
              <div>
                <h2 id="clear-demo-heading" className="text-base font-semibold text-[#172B4D]">
                  Clear demo data
                </h2>
                <p className="mt-1.5 text-sm text-[#44546F]">
                  This removes only sample organizations and pages flagged with{' '}
                  <code className="font-mono text-xs text-[#172B4D]">is_demo = true</code>. Real
                  Confluence pages and JSM customers are not affected.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="subtle" size="sm" onClick={() => setConfirmClearOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleConfirmClearDemo()}>
                Clear demo data
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
