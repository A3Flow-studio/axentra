import { useEffect, useState, type FormEvent } from 'react';
import { fetchAdminOrgs, updateAdminOrgCode } from '../../services/forgeRemote';
import type { ClientOrg } from '../../types/admin';

const ORG_CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function OrgsSection() {
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [orphanLabels, setOrphanLabels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftCode, setDraftCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminOrgs()
      .then(({ data }) => {
        if (!active) return;
        setOrgs(data.orgs);
        setOrphanLabels(data.orphanOrgLabels);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function startEdit(org: ClientOrg) {
    setEditingId(org.id);
    setDraftCode(org.code);
    setError(null);
    setFeedback(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftCode('');
    setError(null);
  }

  async function handleSave(e: FormEvent, org: ClientOrg) {
    e.preventDefault();
    const cleaned = draftCode.trim().toLowerCase();

    if (!ORG_CODE_PATTERN.test(cleaned)) {
      setError('Use lowercase letters, numbers, and hyphens only (e.g., alfa or pt-alfa).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const { data } = await updateAdminOrgCode(org.id, cleaned);
      setOrgs(data.orgs);
      setOrphanLabels(data.orphanOrgLabels);
      setEditingId(null);
      setFeedback(`Updated code for ${org.name} to "${cleaned}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save organization code.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="orgs-heading" className="space-y-5">
      <div>
        <h2 id="orgs-heading" className="text-lg font-semibold text-slate-900">
          Client Organizations
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Map each JSM client organization to a short code used in Confluence labels (
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">aud-org-CODE</code>
          ).
        </p>
      </div>

      {orphanLabels.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">Unmatched Confluence labels detected</p>
          <p className="mt-1">
            These labels exist on synced articles but do not match any organization code below:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {orphanLabels.map((label) => (
              <span
                key={label}
                className="inline-flex rounded-md bg-white px-2 py-0.5 font-mono text-xs font-medium text-amber-900 ring-1 ring-amber-300"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div aria-live="polite" className="min-h-5 text-sm text-emerald-700">
        {feedback}
      </div>

      {loading ? (
        <div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading organizations…
        </div>
      ) : orgs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No JSM organizations synced yet. Run an initial sync from the Setup Wizard first.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Organization
                </th>
                <th scope="col" className="px-4 py-3">
                  Label Code
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Members
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Visible Articles
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orgs.map((org) => {
                const isEditing = editingId === org.id;
                return (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{org.name}</td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => void handleSave(e, org)}
                          className="space-y-1.5"
                          noValidate
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <label htmlFor={`org-code-${org.id}`} className="sr-only">
                              Label code for {org.name}
                            </label>
                            <input
                              id={`org-code-${org.id}`}
                              type="text"
                              spellCheck={false}
                              autoComplete="off"
                              value={draftCode}
                              onChange={(e) => {
                                setError(null);
                                setDraftCode(e.target.value);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') cancelEdit();
                              }}
                              placeholder="alfa…"
                              aria-invalid={Boolean(error)}
                              className="w-40 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            />
                            <button
                              type="submit"
                              disabled={saving}
                              className="inline-flex min-h-9 items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
                            >
                              {saving ? 'Saving…' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                            >
                              Cancel
                            </button>
                          </div>
                          {error ? (
                            <p role="alert" className="text-xs text-red-600">
                              {error}
                            </p>
                          ) : null}
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
                            {org.code}
                          </code>
                          <span className="text-xs text-slate-500">
                            (label: <code className="font-mono">aud-org-{org.code}</code>)
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {org.memberCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {org.visibleArticleCount}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isEditing ? (
                        <button
                          type="button"
                          onClick={() => startEdit(org)}
                          className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                        >
                          Edit code
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
