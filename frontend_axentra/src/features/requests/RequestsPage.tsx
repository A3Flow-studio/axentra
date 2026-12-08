import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconClock, IconInbox } from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { mockCreateRequest, mockGetUserRequests } from '../../mocks/handlers';
import type { PortalRequest } from '../../types/portal';

export function RequestsPage() {
  const { user } = usePortalSession();
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    mockGetUserRequests(user)
      .then((res) => {
        if (active) setRequests(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!summary.trim()) return;
    setSubmitting(true);
    try {
      const created = await mockCreateRequest(user, summary);
      setRequests((prev) => [created, ...prev]);
      setSummary('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="p-5 sm:p-7 max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#101C36]">
          My JSM requests
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#5B6784]">
          Requests created by {user.name} under {user.orgs.map((o) => o.name).join(', ')}.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              id="req-summary"
              label="New support request summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the issue for JSM Support"
              disabled={submitting}
            />
          </div>
          <Button type="submit" rounded="full" disabled={submitting || !summary.trim()}>
            {submitting ? <Spinner size={14} /> : <IconInbox size={15} />}
            <span>Submit to JSM</span>
          </Button>
        </form>
      </Card>

      {loading ? (
        <div className="text-xs text-[#5B6784]">Loading requests…</div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {requests.map((req) => (
            <Card key={req.id} tone="sky" className="p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#101C36]">{req.jsmRequestKey}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-medium text-[#44546F]">
                  <IconClock size={12} />
                  {req.status}
                </span>
              </div>
              <p className="text-sm font-medium text-[#101C36]">{req.summary}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
