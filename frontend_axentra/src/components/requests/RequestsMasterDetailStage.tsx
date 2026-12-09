import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClassName } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import {
  IconArrowUpRight,
  IconBuilding,
  IconClock,
  IconInbox,
  IconPlus,
  IconSparkles,
} from '../ui/Icons';
import { SkeletonCard } from '../ui/Spinner';
import type { PortalRequest } from '../../types/portal';
import { formatPortalDate, getRequestStatusBadge, isRequestOpen } from '../../utils/portalHelpers';

export type RequestStageTab = 'all' | 'open' | 'resolved';

interface RequestsMasterDetailStageProps {
  slug: string;
  requests: PortalRequest[];
  loading?: boolean;
  initialSelectedId?: number | null;
  primaryOrgName?: string;
  /** 'home' links "View & manage" to /requests?ticket=...; 'full' shows full ticket body & inline create button */
  mode?: 'home' | 'full';
  onCreateNewClick?: () => void;
}

export function RequestsMasterDetailStage({
  slug,
  requests,
  loading = false,
  initialSelectedId = null,
  primaryOrgName,
  mode = 'home',
  onCreateNewClick,
}: RequestsMasterDetailStageProps) {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<RequestStageTab>('all');
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);
  const tabRefs = useRef<Record<RequestStageTab, HTMLButtonElement | null>>({
    all: null,
    open: null,
    resolved: null,
  });

  const openCount = useMemo(() => requests.filter(isRequestOpen).length, [requests]);
  const resolvedCount = useMemo(() => requests.length - openCount, [requests.length, openCount]);

  const filteredRequests = useMemo(() => {
    if (activeTab === 'open') return requests.filter(isRequestOpen);
    if (activeTab === 'resolved') return requests.filter((r) => !isRequestOpen(r));
    return requests;
  }, [requests, activeTab]);

  useEffect(() => {
    if (initialSelectedId && requests.some((r) => r.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, requests]);

  useEffect(() => {
    if (filteredRequests.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filteredRequests.some((r) => r.id === selectedId)) {
      setSelectedId(filteredRequests[0].id);
    }
  }, [filteredRequests, selectedId]);

  const selectedRequest = useMemo(
    () => filteredRequests.find((r) => r.id === selectedId) ?? filteredRequests[0] ?? null,
    [filteredRequests, selectedId]
  );

  const tabs: { key: RequestStageTab; label: string; count: number }[] = [
    { key: 'all', label: t('portal.requests.tabs.all'), count: requests.length },
    { key: 'open', label: t('portal.requests.tabs.open'), count: openCount },
    { key: 'resolved', label: t('portal.requests.tabs.resolved'), count: resolvedCount },
  ];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex].key;
      setActiveTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  }

  const panelId = 'requests-stage-tabpanel';
  const activeTabButtonId = `requests-stage-tab-${activeTab}`;

  return (
    <section aria-labelledby="support-requests-heading" className="space-y-3">
      {/* Header + FINNOVA-style Notched Folder Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="support-requests-heading" className="text-lg font-semibold tracking-tight text-[#101C36]">
            {t('portal.supportRequests')}
          </h2>
          <p className="mt-0.5 text-xs tabular-nums text-[#5B6784]">
            {t('portal.requests.tabs.open')}: {openCount} · {t('portal.requests.tabs.all')}: {requests.length}
          </p>
        </div>

        {/* Notched Pill Tabs seated on top of the Navy stage */}
        <div
          role="tablist"
          aria-label={t('portal.supportRequests')}
          className="inline-flex items-center gap-1 rounded-2xl bg-[#EEF2F7] p-1"
        >
          {tabs.map((tab, idx) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[tab.key] = el;
                }}
                id={`requests-stage-tab-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  selected
                    ? 'bg-[#101C36] text-white font-semibold'
                    : 'text-[#44546F] hover:bg-white hover:text-[#101C36]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
                    selected ? 'bg-[#315CEB] text-white' : 'bg-white text-[#5B6784]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Signature Dark Navy Master–Detail Stage */}
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={activeTabButtonId}
        className="rounded-[24px] bg-[#101C36] p-4 sm:p-6 text-white"
      >
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-2.5">
              <SkeletonCard />
            </div>
            <div className="lg:col-span-7">
              <SkeletonCard />
            </div>
          </div>
        ) : filteredRequests.length === 0 || !selectedRequest ? (
          <EmptyState
            tone="dark"
            headingAs="h3"
            icon={<IconInbox size={20} />}
            title={t('portal.requests.emptyTitle')}
            description={t('portal.requests.emptyDescription')}
            action={
              onCreateNewClick ? (
                <button
                  type="button"
                  onClick={onCreateNewClick}
                  className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
                >
                  <IconPlus size={14} />
                  <span>{t('portal.createRequest')}</span>
                </button>
              ) : (
                <Link
                  to={`/portal/${slug}/requests?new=1`}
                  className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
                >
                  <IconPlus size={14} />
                  <span>{t('portal.createRequest')}</span>
                </Link>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Master List */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredRequests.map((req) => {
                const isSelected = req.id === selectedRequest.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(req.id)}
                    className={`w-full rounded-2xl p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                      isSelected
                        ? 'bg-[#315CEB] text-white'
                        : 'bg-[#162544] text-white hover:bg-[#1B2B4B] border border-[#283C63]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold tracking-tight">{req.jsmRequestKey}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isSelected
                            ? 'bg-white/20 text-white border border-white/25'
                            : getRequestStatusBadge(req.status, 'dark')
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm font-medium text-white">
                      {req.summary}
                    </p>
                    <div
                      className={`mt-1.5 flex items-center justify-between text-[11px] tabular-nums ${
                        isSelected ? 'text-[#DBEAFE]' : 'text-[#CBD5E1]'
                      }`}
                    >
                      <span>{req.orgName || primaryOrgName || ''}</span>
                      <span>{formatPortalDate(req.updatedAt, i18n.language)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Surface */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-5 rounded-2xl border border-[#283C63] bg-[#1B2B4B] p-5 sm:p-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101C36] px-3 py-1 text-xs font-semibold text-[#37C9D0]">
                      <IconInbox size={13} />
                      <span>{selectedRequest.jsmRequestKey}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${getRequestStatusBadge(
                        selectedRequest.status,
                        'dark'
                      )}`}
                    >
                      <IconClock size={12} />
                      <span>{selectedRequest.status}</span>
                    </span>
                    {selectedRequest.priority && (
                      <span className="rounded-full border border-[#283C63] bg-[#162544] px-2.5 py-1 text-xs font-medium text-[#CBD5E1]">
                        {t(`portal.requests.priority.${selectedRequest.priority}`, {
                          defaultValue: selectedRequest.priority,
                        })}
                      </span>
                    )}
                  </div>

                  <span className="text-xs tabular-nums text-[#CBD5E1]">
                    {formatPortalDate(selectedRequest.updatedAt, i18n.language)}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-semibold leading-snug text-white">
                    {selectedRequest.summary}
                  </h3>
                  {(selectedRequest.orgName || primaryOrgName) && (
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                      <IconBuilding size={13} className="text-[#37C9D0]" />
                      <span>{selectedRequest.orgName || primaryOrgName}</span>
                    </div>
                  )}
                </div>

                {selectedRequest.description ? (
                  <p className="rounded-xl border border-[#283C63] bg-[#162544] p-4 text-sm leading-relaxed text-[#E2E8F0]">
                    {selectedRequest.description}
                  </p>
                ) : mode === 'full' ? (
                  <p className="rounded-xl border border-[#283C63] bg-[#162544] p-4 text-xs leading-relaxed text-[#CBD5E1]">
                    {t('portal.requests.selectPrompt')}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#283C63] pt-4">
                <Link
                  to={`/portal/${slug}/assistant?q=${encodeURIComponent(selectedRequest.summary)}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#283C63] bg-[#162544] px-3.5 py-1.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#101C36] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
                >
                  <IconSparkles size={13} className="text-[#37C9D0]" />
                  <span>{t('portal.requests.askAboutThis')}</span>
                </Link>

                {mode === 'home' ? (
                  <Link
                    to={`/portal/${slug}/requests?ticket=${selectedRequest.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
                  >
                    <span>{t('portal.requests.viewManage')}</span>
                    <IconArrowUpRight size={14} />
                  </Link>
                ) : onCreateNewClick ? (
                  <button
                    type="button"
                    onClick={onCreateNewClick}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
                  >
                    <IconPlus size={14} />
                    <span>{t('portal.createRequest')}</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
