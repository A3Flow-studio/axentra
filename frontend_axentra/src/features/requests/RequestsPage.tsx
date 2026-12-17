import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RequestsMasterDetailStage } from '../../components/requests/RequestsMasterDetailStage';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { FilterSelect } from '../../components/ui/FilterSelect';
import {
  IconAlertCircle,
  IconBuilding,
  IconInbox,
  IconPlus,
  IconRefresh,
  IconX,
} from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { createRequest, getUserRequests } from '../../api/requestsApi';
import { USE_MOCK } from '../../services/apiClient';
import type { PortalRequest } from '../../types/portal';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';

type RequestPriority = 'High' | 'Normal' | 'Low';
const SUMMARY_MIN = 3;
const SUMMARY_MAX = 200;
const DETAILS_MAX = 4000;

export function RequestsPage({ forceNew = false }: { forceNew?: boolean } = {}) {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user } = usePortalSession();
  const [searchParams] = useSearchParams();

  const rawTicketParam = Number(searchParams.get('ticket'));
  const focusedRequestId =
    Number.isFinite(rawTicketParam) && rawTicketParam > 0 ? rawTicketParam : null;
  const rawConvId = Number(searchParams.get('conversationId'));
  const presetConversationId =
    Number.isInteger(rawConvId) && rawConvId > 0 ? rawConvId : undefined;
  const presetSummary = searchParams.get('summary') || searchParams.get('title') || '';
  const presetDetails = searchParams.get('details') || '';
  const openFormByDefault =
    forceNew || searchParams.get('new') === '1' || Boolean(presetSummary);
  // D13 mock-only hook to preview the empty state without deleting data.
  const forceEmpty = USE_MOCK && searchParams.get('empty') === '1';

  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const manualRefreshRef = useRef(false);

  const [showNewForm, setShowNewForm] = useState(openFormByDefault);
  const [selectedOrgName, setSelectedOrgName] = useState<string>(user.orgs[0]?.name || '');
  const [summary, setSummary] = useState(presetSummary);
  const [details, setDetails] = useState(presetDetails);
  const [priority, setPriority] = useState<RequestPriority>('Normal');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedOrgName(user.orgs[0]?.name || '');
  }, [user]);

  useEffect(() => {
    if (forceNew) {
      setShowNewForm(true);
    }
  }, [forceNew]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowNewForm(true);
    }
    const preset = searchParams.get('summary') || searchParams.get('title');
    if (preset) {
      setSummary(preset);
      setShowNewForm(true);
    }
    const presetBody = searchParams.get('details');
    if (presetBody) {
      setDetails(presetBody);
      setShowNewForm(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const isManualRefresh = manualRefreshRef.current;
    manualRefreshRef.current = false;

    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(false);

    const load = forceEmpty
      ? Promise.resolve([] as PortalRequest[])
      : getUserRequests(slug, user, {
          signal: controller.signal,
          refresh: isManualRefresh,
        });

    load
      .then((res) => {
        if (active) setRequests(res);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setLoadError(true);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [user, slug, reloadKey, forceEmpty]);

  function handleRefresh() {
    if (loading || refreshing) return;
    manualRefreshRef.current = true;
    setReloadKey((k) => k + 1);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmedSummary = summary.trim();
    const trimmedDetails = details.trim();
    if (trimmedSummary.length < SUMMARY_MIN || trimmedSummary.length > SUMMARY_MAX) {
      setSubmitError(
        t('portal.requests.validationSummaryLength', {
          min: SUMMARY_MIN,
          max: SUMMARY_MAX,
        })
      );
      return;
    }
    if (trimmedDetails.length > DETAILS_MAX) {
      setSubmitError(
        t('portal.requests.validationDetailsMax', { max: DETAILS_MAX })
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createRequest(slug, user, {
        summary: trimmedSummary,
        details: trimmedDetails,
        conversationId: presetConversationId,
        orgName: selectedOrgName || user.orgs[0]?.name,
        priority,
      });

      const successParams = new URLSearchParams();
      const cleanKey =
        typeof created.jsmRequestKey === 'string' ? created.jsmRequestKey.trim() : '';
      if (cleanKey) {
        successParams.set('key', cleanKey);
      }
      if (typeof created.id === 'number' && Number.isFinite(created.id) && created.id > 0) {
        successParams.set('id', String(created.id));
      }
      const successQs = successParams.toString();
      navigate(
        `/portal/${encodeURIComponent(slug)}/requests/success${successQs ? `?${successQs}` : ''}`
      );
    } catch (err) {
      setSubmitError(getFriendlyErrorMessage(err, t, { context: 'request' }));
    } finally {
      setSubmitting(false);
    }
  }

  const orgDisplay = user.orgs.map((o) => o.name).join(', ') || user.email;
  const summaryLen = summary.trim().length;
  const detailsLen = details.trim().length;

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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            rounded="full"
            disabled={loading || refreshing}
            onClick={handleRefresh}
          >
            <IconRefresh size={15} className={refreshing ? 'animate-spin' : undefined} />
            <span>
              {refreshing ? t('portal.requests.refreshing') : t('portal.requests.refresh')}
            </span>
          </Button>

          <Button
            variant={showNewForm ? 'secondary' : 'primary'}
            rounded="full"
            onClick={() => setShowNewForm((prev) => !prev)}
          >
            {showNewForm ? <IconX size={15} /> : <IconPlus size={15} />}
            <span>{showNewForm ? t('portal.requests.cancel') : t('portal.createRequest')}</span>
          </Button>
        </div>
      </div>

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
                <FilterSelect
                  id="req-org"
                  ariaLabel={t('portal.requests.orgLabel')}
                  value={selectedOrgName}
                  onChange={setSelectedOrgName}
                  fullWidth
                  activeHighlight={false}
                  leadingIcon={<IconBuilding size={14} />}
                  disabled={submitting}
                  options={user.orgs.map((org) => ({
                    value: org.name,
                    label: org.name,
                  }))}
                />
              </div>
            )}

            <div className="space-y-1">
              <Input
                id="req-summary"
                required
                label={t('portal.requests.summaryLabel')}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder={t('portal.requests.summaryPlaceholder')}
                disabled={submitting}
              />
              {summaryLen > 160 && (
                <p
                  className={`text-right text-[11px] tabular-nums ${
                    summaryLen > SUMMARY_MAX ? 'font-semibold text-[#B91C1C]' : 'text-[#5B6784]'
                  }`}
                >
                  {summaryLen} / {SUMMARY_MAX}
                </p>
              )}
            </div>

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
                onChange={(e) => {
                  setDetails(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder={t('portal.requests.detailsPlaceholder')}
                disabled={submitting}
                className="w-full rounded-[12px] border border-[#8592A6] bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              />
              {detailsLen > 3500 && (
                <p
                  className={`text-right text-[11px] tabular-nums ${
                    detailsLen > DETAILS_MAX ? 'font-semibold text-[#B91C1C]' : 'text-[#5B6784]'
                  }`}
                >
                  {detailsLen} / {DETAILS_MAX}
                </p>
              )}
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
                      disabled={submitting}
                      onClick={() => !submitting && setPriority(level)}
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
          onCreateNewClick={() => setShowNewForm(true)}
        />
      )}
    </div>
  );
}
