import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconDatabase,
  IconRefresh,
  IconShield,
  IconTrash,
} from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  clearDemoDataRemote,
  fetchAdminSettings,
  loadDemoDataRemote,
  triggerInitialSync,
  updateAdminSettings,
} from '../../services/forgeRemote';
import type { AdminSettings, SyncSummary } from '../../types/admin';

export function SettingsSection({
  onSyncCompleted,
}: {
  onSyncCompleted: (summary: SyncSummary) => void;
}) {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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
    try {
      const clampedLimit = Math.max(10, Math.min(5000, Number(settings.dailyAiLimit) || 200));
      const { data } = await updateAdminSettings({
        assistantEnabled: settings.assistantEnabled,
        defaultLanguage: settings.defaultLanguage,
        dailyAiLimit: clampedLimit,
      });
      setSettings(data);
      setStatusMessage('Settings saved and applied.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const { data } = await triggerInitialSync();
      onSyncCompleted(data);
      setSettings((prev) => (prev ? { ...prev, lastSyncAt: data.syncedAt } : prev));
      setStatusMessage(
        `Sync complete: ${data.articlesFound} articles and ${data.orgsFound} organizations indexed.`
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleLoadDemo() {
    setDemoBusy(true);
    setStatusMessage(null);
    try {
      const { data } = await loadDemoDataRemote();
      setSettings((prev) =>
        prev ? { ...prev, demoDataLoaded: true, lastSyncAt: new Date().toISOString() } : prev
      );
      setStatusMessage(data.message);
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleConfirmClearDemo() {
    setDemoBusy(true);
    setConfirmClearOpen(false);
    setStatusMessage(null);
    try {
      const { data } = await clearDemoDataRemote();
      setSettings((prev) => (prev ? { ...prev, demoDataLoaded: false } : prev));
      setStatusMessage(data.message);
    } finally {
      setDemoBusy(false);
    }
  }

  if (loading || !settings) {
    return <SkeletonList rows={3} />;
  }

  return (
    <section aria-labelledby="settings-heading" className="space-y-6">
      <div>
        <h1
          id="settings-heading"
          className="text-2xl font-bold tracking-[-0.025em] text-[#101C36]"
        >
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#5B6784]">
          Control AI assistant availability, usage caps, sync schedule, and isolated demo data.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[8px] border border-[#37C9D0] bg-white px-4 py-3 text-sm font-medium text-[#101C36] shadow-[0_1px_2px_rgba(16,28,54,0.04)]"
        >
          {statusMessage}
        </div>
      )}

      {/* Assistant & Portal Settings Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-5 rounded-[10px] border border-[#DCE3EF] bg-white p-6 shadow-[0_1px_2px_rgba(16,28,54,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE3EF] pb-5">
          <div className="max-w-[60ch]">
            <h2 className="text-sm font-bold text-[#101C36]">AI Assistant</h2>
            <p className="mt-0.5 text-xs text-[#5B6784]">
              When disabled, clients can still search articles and create JSM requests normally.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.assistantEnabled}
            aria-label="Enable AI Assistant"
            onClick={() =>
              setSettings({ ...settings, assistantEnabled: !settings.assistantEnabled })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2 ${
              settings.assistantEnabled ? 'bg-[#315CEB]' : 'bg-[#DCE3EF]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                settings.assistantEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-lang" className="block text-xs font-semibold text-[#101C36]">
              Default portal language
            </label>
            <select
              id="settings-lang"
              value={settings.defaultLanguage}
              onChange={(e) =>
                setSettings({ ...settings, defaultLanguage: e.target.value as 'en' | 'id' })
              }
              className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#DCE3EF] bg-white px-3.5 py-2 text-base text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-sm"
            >
              <option value="en">English (default)</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-limit" className="block text-xs font-semibold text-[#101C36]">
              Daily AI question limit (per tenant)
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
              className="mt-1.5 min-h-11 w-full rounded-[6px] border border-[#DCE3EF] bg-white px-3.5 py-2 text-base tabular-nums text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-sm"
            />
            <p className="mt-1 text-xs text-[#5B6784]">Protects LLM budget during judging and production.</p>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="flex items-start gap-3 rounded-[8px] border border-[#DCE3EF] bg-[#F4F7FB] p-4 text-xs leading-relaxed text-[#5B6784]">
          <IconShield size={16} className="mt-0.5 text-[#315CEB]" />
          <div>
            <p className="font-semibold text-[#101C36]">AI Privacy Notice</p>
            <p className="mt-0.5 max-w-[68ch]">
              Only articles that pass the database audience filter for the signed-in client are sent
              to the external LLM provider to generate answers. Out-of-scope, internal, and unlabeled
              pages never leave your database.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Settings'}
          </Button>
        </div>
      </form>

      {/* Sync & Demo Data Operations */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#101C36]">
            <IconRefresh size={16} className="text-[#315CEB]" />
            <h2>Knowledge Base Sync</h2>
          </div>
          <p className="mt-1.5 text-xs text-[#5B6784]">
            Scheduled automatically every hour via Forge. Trigger a manual sync right after editing
            Confluence labels.
          </p>
          <p className="mt-3 text-xs text-[#5B6784]">
            Last synced:{' '}
            <strong className="font-semibold text-[#101C36]">
              {settings.lastSyncAt ? new Date(settings.lastSyncAt).toLocaleString() : 'Never'}
            </strong>
          </p>
          <div className="mt-4">
            <Button variant="secondary" size="sm" disabled={syncing} onClick={() => void handleSyncNow()}>
              <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Syncing…' : 'Sync now'}
            </Button>
          </div>
        </div>

        <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-5 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#101C36]">
            <IconDatabase size={16} className="text-[#37C9D0]" />
            <h2>Demo Dataset</h2>
          </div>
          <p className="mt-1.5 text-xs text-[#5B6784]">
            Load 3 sample organizations (Alfa, Beta, Gamma) and 8 mixed-audience articles marked with{' '}
            <code className="font-mono text-[#101C36]">is_demo = true</code>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" disabled={demoBusy} onClick={() => void handleLoadDemo()}>
              <IconDatabase size={14} />
              {demoBusy ? 'Working…' : 'Load demo data'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={demoBusy || !settings.demoDataLoaded}
              onClick={() => setConfirmClearOpen(true)}
            >
              <IconTrash size={14} />
              Clear demo data
            </Button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog for Destructive Clear Demo Data */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-demo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C36]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[10px] border border-[#DCE3EF] bg-white p-6 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <IconAlert size={18} />
              </div>
              <div>
                <h3 id="clear-demo-title" className="text-base font-bold text-[#101C36]">
                  Clear all demo data?
                </h3>
                <p className="mt-1 text-sm text-[#5B6784]">
                  This removes only sample organizations and articles flagged with{' '}
                  <code className="font-mono text-xs text-[#101C36]">is_demo = true</code>. Real
                  Confluence pages and JSM customers will remain untouched.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <Button variant="secondary" size="sm" onClick={() => setConfirmClearOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleConfirmClearDemo()}>
                Yes, clear demo data
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
