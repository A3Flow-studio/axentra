import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { RequestsMasterDetailStage } from '../../components/requests/RequestsMasterDetailStage';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { IconAlertCircle, IconCheckCircle, IconInbox, IconPlus } from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockCreateRequest, mockGetUserRequests } from '../../mocks/handlers';
import { apiFetch, USE_MOCK } from '../../services/apiClient';
import type { PortalRequest } from '../../types/portal';

type RequestPriority = 'High' | 'Normal' | 'Low';

export function RequestsPage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTicketParam = Number(searchParams.get('ticket'));
  const initialSelectedId =
    Number.isFinite(initialTicketParam) && initialTicketParam > 0 ? initialTicketParam : null;
  const openFormByDefault =
    searchParams.get('new') === '1' || Boolean(searchParams.get('summary'));

  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [showNewForm, setShowNewForm] = useState(openFormByDefault);
  const [selectedOrgName, setSelectedOrgName] = useState<string>(user.orgs[0]?.name || '');
  const [summary, setSummary] = useState(searchParams.get('summary') || '');
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState<RequestPriority>('Normal');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [focusedRequestId, setFocusedRequestId] = useState<number | null>(initialSelectedId);

  useEffect(() => {
    setSelectedOrgName(user.orgs[0]?.name || '');
  }, [user]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowNewForm(true);
    }
    const presetSummary = searchParams.get('summary');
    if (presetSummary) {
      setSummary(presetSummary);
      setShowNewForm(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);

    const load = USE_MOCK
      ? mockGetUserRequests(user)
      : apiFetch<{ requests: PortalRequest[] }>(
          `/portal/${encodeURIComponent(slug)}/requests`,
          { signal: controller.signal }
        ).then((res) => res.requests);

    load
      .then((res) => {
        if (active) setRequests(res);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [user, slug, reloadKey]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!summary.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    setCreatedKey(null);

    try {
      const created = USE_MOCK
        ? await mockCreateRequest(user, {
            summary,
            description: details,
            orgName: selectedOrgName || user.orgs[0]?.name,
            priority,
          })
        : await apiFetch<PortalRequest | { request: PortalRequest }>(
            `/portal/${encodeURIComponent(slug)}/requests`,
            {
              method: 'POST',
              body: JSON.stringify({
                summary: summary.trim(),
                description: details.trim() || undefined,
                orgName: selectedOrgName || user.orgs[0]?.name,
                priority,
              }),
            }
          ).then((res) => ('request' in res ? res.request : res));

      setRequests((prev) => [created, ...prev]);
      setFocusedRequestId(created.id);
      setCreatedKey(created.jsmRequestKey);
      setSummary('');
      setDetails('');
      setPriority('Normal');
      setShowNewForm(false);
      setSearchParams({ ticket: String(created.id) }, { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : t('portal.requests.errorLoading')
      );
    } finally {
      setSubmitting(false);
    }
  }

  const orgDisplay = user.orgs.map((o) => o.name).join(', ') || user.email;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#101C36]">
            {t('portal.requests.title')}
          </h1>
          <p className="mt-1 text-sm text-[#5B6784]">
            {t('portal.requests.subtitle', { orgs: orgDisplay })}
          </p>
        </div>

        <Button
          variant={showNewForm ? 'secondary' : 'primary'}
          rounded="full"
          onClick={() => setShowNewForm((prev) => !prev)}
        >
          <IconPlus size={15} />
          <span>{showNewForm ? t('portal.filters.reset') : t('portal.createRequest')}</span>
        </Button>
      </div>

      {createdKey && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-2xl border border-[#99F6E4] bg-[#CCFBF1]/70 px-4 py-3 text-sm font-medium text-[#0F766E]"
        >
          <IconCheckCircle size={18} className="shrink-0" />
          <span>{t('portal.requests.createdNotice', { key: createdKey })}</span>
        </div>
      )}

      {showNewForm && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#101C36]">
              {t('portal.requests.newTitle')}
            </h2>
            {user.orgs.length === 1 && (
              <span className="rounded-full bg-[#CCFBF1] px-2.5 py-1 text-xs font-medium text-[#0F766E]">
                {user.orgs[0].name}
              </span>
            )}
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              <IconAlertCircle size={16} className="shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {user.orgs.length > 1 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="req-org"
                  className="block text-sm font-medium text-[#101C36]"
                >
                  {t('portal.requests.orgLabel')}
                </label>
                <select
                  id="req-org"
                  value={selectedOrgName}
                  onChange={(e) => setSelectedOrgName(e.target.value)}
                  disabled={submitting}
                  className="min-h-11 w-full rounded-[12px] border border-[#8592A6] bg-white px-3.5 text-base sm:text-sm text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  {user.orgs.map((org) => (
                    <option key={org.id} value={org.name}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Input
              id="req-summary"
              required
              label={t('portal.requests.summaryLabel')}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t('portal.requests.summaryPlaceholder')}
              disabled={submitting}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="req-details"
                className="block text-sm font-medium text-[#101C36]"
              >
                {t('portal.requests.detailsLabel')}
              </label>
              <textarea
                id="req-details"
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t('portal.requests.detailsPlaceholder')}
                disabled={submitting}
                className="w-full rounded-[12px] border border-[#8592A6] bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#44546F]">
                  {t('portal.requests.priorityLabel')}
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('portal.requests.priorityLabel')}>
                  {(['Normal', 'High', 'Low'] as const).map((level) => (
                    <Chip
                      key={level}
                      active={priority === level}
                      onClick={() => setPriority(level)}
                    >
                      {t(`portal.requests.priority.${level}`)}
                    </Chip>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                rounded="full"
                disabled={submitting || !summary.trim()}
              >
                {submitting ? <Spinner size={15} /> : <IconInbox size={15} />}
                <span>{t('portal.requests.submit')}</span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          <div className="flex items-center gap-2">
            <IconAlertCircle size={18} className="shrink-0" />
            <span>{t('portal.requests.errorLoading')}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            rounded="full"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            {t('portal.requests.retry')}
          </Button>
        </div>
      ) : (
        <RequestsMasterDetailStage
          slug={slug}
          requests={requests}
          loading={loading}
          initialSelectedId={focusedRequestId}
          primaryOrgName={user.orgs[0]?.name}
          mode="full"
          onCreateNewClick={() => setShowNewForm(true)}
        />
      )}
    </div>
  );
}
