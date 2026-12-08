import { useEffect, useState, type FormEvent } from 'react';
import { AudienceBadge, resolveOrgTone } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconAlert } from '../../components/ui/Icons';
import { OrgAvatar } from '../../components/ui/OrgAvatar';
import { SkeletonList } from '../../components/ui/Skeleton';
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
    <section aria-labelledby="orgs-heading" className="space-y-6">
      <div>
        <h1
          id="orgs-heading"
          className="text-2xl font-bold tracking-[-0.025em] text-[#101C36]"
        >
          Client Organizations
        </h1>
        <p className="mt-1 text-sm text-[#5B6784]">
          Map each JSM organization to its Confluence audience label code (
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#101C36] ring-1 ring-[#DCE3EF]">
            aud-org-CODE
          </code>
          ).
        </p>
      </div>

      {orphanLabels.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[10px] border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <IconAlert size={18} className="mt-0.5 text-amber-700" />
          <div>
            <p className="font-semibold">Unmatched Confluence labels detected</p>
            <p className="mt-0.5 text-xs">
              These labels exist on synced articles but do not match any organization code below:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {orphanLabels.map((label) => (
                <span
                  key={label}
                  className="inline-flex rounded-[4px] border border-amber-300 bg-white px-2 py-0.5 font-mono text-xs font-medium text-amber-900"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div aria-live="polite" className="rounded-[8px] border border-[#37C9D0] bg-white px-4 py-2.5 text-sm font-medium text-[#101C36]">
          {feedback}
        </div>
      )}

      {loading ? (
        <SkeletonList rows={3} />
      ) : orgs.length === 0 ? (
        <EmptyState
          title="No JSM organizations synced yet"
          description="Run an initial sync from the Setup Wizard to import your client organizations."
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#DCE3EF] bg-white shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#DCE3EF] text-left text-sm">
              <thead className="bg-[#F4F7FB] text-xs font-semibold text-[#5B6784]">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Organization
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Confluence Label
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Members
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Visible Articles
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EF]">
                {orgs.map((org) => {
                  const isEditing = editingId === org.id;
                  return (
                    <tr key={org.id} className="hover:bg-[#F4F7FB]/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <OrgAvatar name={org.name} code={org.code} />
                          <div>
                            <div className="font-semibold text-[#101C36]">{org.name}</div>
                            <div className="font-mono text-[11px] text-[#5B6784]">{org.jsmOrgId}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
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
                                className="w-36 rounded-[6px] border border-[#DCE3EF] px-2.5 py-1.5 font-mono text-base text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-sm"
                              />
                              <Button type="submit" size="sm" disabled={saving}>
                                {saving ? 'Saving…' : 'Save'}
                              </Button>
                              <Button variant="secondary" size="sm" onClick={cancelEdit}>
                                Cancel
                              </Button>
                            </div>
                            {error ? (
                              <p role="alert" className="text-xs font-medium text-red-600">
                                {error}
                              </p>
                            ) : null}
                          </form>
                        ) : (
                          <AudienceBadge
                            label={`aud-org-${org.code}`}
                            tone={resolveOrgTone(org.code)}
                          />
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-medium tabular-nums text-[#101C36]">
                        {org.memberCount}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-[#101C36]">
                        {org.visibleArticleCount}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {!isEditing ? (
                          <Button variant="secondary" size="sm" onClick={() => startEdit(org)}>
                            Edit code
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
