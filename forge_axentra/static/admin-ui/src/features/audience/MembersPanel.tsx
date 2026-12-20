import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { InlineConfirmBar } from '../../components/ui/InlineConfirmBar';
import { SkeletonList } from '../../components/ui/Skeleton';
import { addOrgMember, fetchOrgMembers, removeOrgMember } from '../../services/forgeRemote';
import type { ClientOrg, OrgMember } from '../../types/admin';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';

interface MembersPanelProps {
  org: ClientOrg;
  syncVersion: number;
  onMembersChanged: () => void;
}

const INPUT_CLASS =
  'mt-1 h-8 w-full rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs text-ax-text focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent';

/** Mount with `key={org.id}` so form and list state never carry over between organizations. */
export function MembersPanel({ org, syncVersion, onMembersChanged }: MembersPanelProps) {
  const [members, setMembers] = useState<OrgMember[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<OrgMember | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadError(null);
    fetchOrgMembers(org.id)
      .then(({ data }) => {
        if (active) setMembers(data.members);
      })
      .catch((err) => {
        if (active) setLoadError(getFriendlyErrorMessage(err, 'members'));
      });
    return () => {
      active = false;
    };
  }, [org.id, syncVersion, reloadKey]);

  async function runChange(change: () => Promise<{ data: { members: OrgMember[] } }>, done: string) {
    setBusy(true);
    setActionError(null);
    setFeedback(null);
    try {
      const { data } = await change();
      if (!mountedRef.current) return false;
      setMembers(data.members);
      setFeedback(done);
      onMembersChanged();
      return true;
    } catch (err) {
      if (mountedRef.current) setActionError(getFriendlyErrorMessage(err, 'members'));
      return false;
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback(null);
      setActionError('Please enter a valid email address.');
      return;
    }
    const added = await runChange(
      () => addOrgMember(org.id, cleanEmail, name.trim()),
      `${cleanEmail} can now sign in as a member of ${org.name}.`
    );
    if (added && mountedRef.current) {
      setEmail('');
      setName('');
    }
  }

  async function handleRemove(member: OrgMember) {
    await runChange(
      () => removeOrgMember(org.id, member.userId),
      `${member.email} no longer belongs to ${org.name}.`
    );
    if (mountedRef.current) setPendingRemove(null);
  }

  return (
    <section
      aria-labelledby="members-heading"
      className="space-y-3 rounded-[6px] border border-ax-border bg-ax-surface p-4"
    >
      <div>
        <h2 id="members-heading" className="text-base font-semibold text-ax-text">
          Members of {org.name}
        </h2>
        <p className="mt-0.5 text-xs text-ax-text-subtle">
          Add people that Jira Service Management sync cannot import, for example accounts with a
          hidden email. Members added here are kept on every sync until you remove them.
        </p>
      </div>

      <form onSubmit={(e) => void handleAdd(e)} noValidate className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="member-email" className="block text-xs font-medium text-ax-text-subtle">
            Email
          </label>
          <input
            id="member-email"
            type="email"
            autoComplete="off"
            spellCheck={false}
            maxLength={320}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="min-w-[160px] flex-1">
          <label htmlFor="member-name" className="block text-xs font-medium text-ax-text-subtle">
            Name (optional)
          </label>
          <input
            id="member-name"
            type="text"
            autoComplete="off"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <Button type="submit" size="sm" disabled={busy || !email.trim()}>
          {busy ? 'Saving…' : 'Add member'}
        </Button>
      </form>

      {actionError && (
        <p role="alert" className="text-xs text-ax-danger-text">
          {actionError}
        </p>
      )}
      {feedback && (
        <p role="status" aria-live="polite" className="text-xs text-ax-success-text">
          {feedback}
        </p>
      )}

      {pendingRemove && (
        <InlineConfirmBar
          title={`Remove ${pendingRemove.email}?`}
          message={`This person loses access to pages for ${org.name}. If they belong to no other organization, they can no longer sign in.`}
          confirmLabel="Remove member"
          confirmVariant="danger"
          busy={busy}
          onConfirm={() => void handleRemove(pendingRemove)}
          onCancel={() => setPendingRemove(null)}
        />
      )}

      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-xs text-ax-danger-text">
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </Button>
        </div>
      ) : members === null ? (
        <SkeletonList rows={2} />
      ) : members.length === 0 ? (
        <p className="text-xs text-ax-text-subtlest">No members yet.</p>
      ) : (
        <ul className="max-h-72 divide-y divide-ax-border overflow-y-auto rounded-[6px] border border-ax-border">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-ax-text">{member.email}</p>
                <p className="truncate text-[11px] text-ax-text-subtlest">
                  {member.name ? `${member.name} · ` : ''}
                  {member.source === 'manual' ? 'Added manually' : 'Synced from JSM'}
                </p>
              </div>
              {member.source === 'manual' && (
                <Button
                  variant="subtle"
                  size="sm"
                  disabled={busy}
                  aria-label={`Remove ${member.email}`}
                  onClick={() => {
                    setFeedback(null);
                    setActionError(null);
                    setPendingRemove(member);
                  }}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
