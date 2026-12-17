import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import type { PortalRequest } from '../../types/portal';
import { EASE_OUT_EXPO } from '../../utils/motionPresets';
import {
  formatPortalDate,
  formatRequestStatus,
  getRequestStatusBadge,
  isRequestOpen,
} from '../../utils/portalHelpers';
import { buttonClassName } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import {
  IconArrowUpRight,
  IconBuilding,
  IconClock,
  IconInbox,
  IconPlus,
  IconShield,
  IconSparkles,
} from '../ui/Icons';
import { RecessedNotchTabs } from '../ui/RecessedNotchTabs';
import { SkeletonCard } from '../ui/Spinner';

export type RequestStageTab = 'all' | 'open' | 'resolved';

interface RequestsMasterDetailStageProps {
  slug: string;
  requests: PortalRequest[];
  loading?: boolean;
  initialSelectedId?: number | null;
  primaryOrgName?: string;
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
  const { assistantEnabled } = usePortalSession();
  const { openAssistant } = usePortalUi();
  const [activeTab, setActiveTab] = useState<RequestStageTab>('all');
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);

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

  const tabs = [
    { key: 'all' as const, label: t('portal.requests.tabs.all'), count: requests.length },
    { key: 'open' as const, label: t('portal.requests.tabs.open'), count: openCount },
    { key: 'resolved' as const, label: t('portal.requests.tabs.resolved'), count: resolvedCount },
  ];

  const panelId = 'requests-stage-tabpanel';

  return (
    <section
      aria-labelledby="support-requests-heading"
      className="rounded-[28px] bg-[#101C36] px-4 pb-6 pt-0 text-white shadow-[0_18px_46px_rgba(16,28,54,0.2)] sm:px-6"
    >
      <RecessedNotchTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel={t('portal.supportRequests')}
        panelId={panelId}
        idPrefix="requests-stage"
      />

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`requests-stage-tab-${activeTab}`}
        className="mt-4"
      >
        {loading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SkeletonCard />
            </div>
            <div className="lg:col-span-7">
              <SkeletonCard />
            </div>
          </div>
        ) : filteredRequests.length === 0 || !selectedRequest ? (
          <EmptyState
            tone="dark"
            headingAs="h2"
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            {/* Left Master List */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 id="support-requests-heading" className="text-sm font-semibold text-white">
                  {t('portal.supportRequests')}
                </h2>
                <span className="text-xs tabular-nums text-[#CBD5E1]">
                  {openCount} {t('portal.overview.openUnit')}
                </span>
              </div>

              <div className="space-y-2.5">
                {filteredRequests.map((req) => {
                  const isSelected = req.id === selectedRequest.id;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(req.id)}
                      className={`ax-pressable w-full rounded-[18px] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                        isSelected
                          ? 'bg-[#315CEB] text-white shadow-[0_10px_24px_rgba(49,92,235,0.38)]'
                          : 'border border-[#22365C] bg-[#162544] text-white hover:border-[#315CEB]/60 hover:bg-[#1B2B4B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">
                            {req.jsmRequestKey}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-sm font-medium text-white">
                            {req.summary}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            isSelected
                              ? 'bg-white text-[#101C36]'
                              : getRequestStatusBadge(req.status, 'dark')
                          }`}
                        >
                          {formatRequestStatus(t, req.status)}
                        </span>
                      </div>

                      <div
                        className={`mt-2 flex items-center justify-between text-[11px] tabular-nums ${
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
            </div>

            {/* Right Luminous Royal Blue Hero Ticket Card */}
            <div className="lg:col-span-7 rounded-[24px] bg-gradient-to-br from-[#315CEB] via-[#274FD6] to-[#1D3EAB] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(16,28,54,0.35)] flex flex-col">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`ticket-${selectedRequest.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                  className="flex flex-1 flex-col justify-between gap-5"
                >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] font-medium text-[#DBEAFE]">
                    {t('portal.stage.requestKeyLabel')}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="text-xl font-semibold tracking-tight text-white">
                      {selectedRequest.jsmRequestKey}
                    </span>
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {formatRequestStatus(t, selectedRequest.status)}
                      </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#DBEAFE]">
                    {t('portal.requests.orgLabel')}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-white">
                    <IconBuilding size={15} className="text-[#99F6E4]" />
                    <span>{selectedRequest.orgName || primaryOrgName || t('portal.orgFallback')}</span>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#DBEAFE]">
                    {t('portal.stage.updatedLabel')}
                  </div>
                  <div className="mt-1 text-sm font-semibold tabular-nums text-white">
                    {formatPortalDate(selectedRequest.updatedAt, i18n.language)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-semibold leading-snug text-white">
                  {selectedRequest.summary}
                </h3>
                {selectedRequest.description && (
                  <p className="rounded-2xl border border-white/20 bg-white/10 p-4 text-sm leading-relaxed text-[#E2E8F0]">
                    {selectedRequest.description}
                  </p>
                )}
              </div>

              {/* 4 Frosted Inner Tiles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.requests.priorityLabel')}</span>
                    <IconArrowUpRight size={13} />
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {selectedRequest.priority
                      ? t(`portal.requests.priority.${selectedRequest.priority}`, {
                          defaultValue: selectedRequest.priority,
                        })
                      : 'Normal'}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.stage.statusLabel')}</span>
                    <IconClock size={13} />
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {formatRequestStatus(t, selectedRequest.status)}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.stage.scopeLabel')}</span>
                    <IconShield size={13} />
                  </div>
                    <div className="truncate text-sm font-semibold text-white">
                      {selectedRequest.orgName || primaryOrgName || t('portal.orgFallback')}
                    </div>
                </div>

                {onCreateNewClick ? (
                  <button
                    type="button"
                    onClick={onCreateNewClick}
                    className="rounded-2xl border border-dashed border-white/40 bg-white/6 p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconPlus size={16} />
                    <span className="text-xs font-semibold text-white">
                      {t('portal.stage.newTicketTile')}
                    </span>
                  </button>
                ) : (
                  <Link
                    to={`/portal/${slug}/requests?new=1`}
                    className="rounded-2xl border border-dashed border-white/40 bg-white/6 p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconPlus size={16} />
                    <span className="text-xs font-semibold text-white">
                      {t('portal.stage.newTicketTile')}
                    </span>
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4">
                {assistantEnabled && (
                  <button
                    type="button"
                    onClick={() => openAssistant(selectedRequest.summary)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/30 bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconSparkles size={14} className="text-[#99F6E4]" />
                    <span>{t('portal.requests.askAboutThis')}</span>
                  </button>
                )}

                <div className={!assistantEnabled ? 'ml-auto' : undefined}>
                {mode === 'home' ? (
                  <Link
                    to={`/portal/${slug}/requests?ticket=${selectedRequest.id}`}
                    className="ax-pressable group inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#101C36] shadow-sm hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>{t('portal.requests.viewManage')}</span>
                    <IconArrowUpRight
                      size={14}
                      className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </Link>
                ) : onCreateNewClick ? (
                  <button
                    type="button"
                    onClick={onCreateNewClick}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#101C36] shadow-sm transition-colors hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconPlus size={14} />
                    <span>{t('portal.createRequest')}</span>
                  </button>
                ) : null}
                </div>
              </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
