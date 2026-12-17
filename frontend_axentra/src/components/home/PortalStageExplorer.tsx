import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import type { PortalArticle, PortalRequest, PortalUser } from '../../types/portal';
import { EASE_OUT_EXPO } from '../../utils/motionPresets';
import {
  formatPortalDate,
  formatRequestStatus,
  getRequestStatusBadge,
} from '../../utils/portalHelpers';
import { buttonClassName } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import {
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconClock,
  IconInbox,
  IconPlus,
  IconShield,
  IconSparkles,
} from '../ui/Icons';
import { RecessedNotchTabs } from '../ui/RecessedNotchTabs';
import { SkeletonCard } from '../ui/Spinner';

export type StageExplorerTab = 'all' | 'org' | 'requests';

interface PortalStageExplorerProps {
  slug: string;
  user: PortalUser;
  orgArticles: PortalArticle[];
  generalArticles: PortalArticle[];
  requests: PortalRequest[];
  loading: boolean;
}

export function PortalStageExplorer({
  slug,
  user,
  orgArticles,
  generalArticles,
  requests,
  loading,
}: PortalStageExplorerProps) {
  const { t, i18n } = useTranslation();
  const { assistantEnabled } = usePortalSession();
  const { openAssistant } = usePortalUi();
  const [activeTab, setActiveTab] = useState<StageExplorerTab>('all');

  const allGuides = useMemo(
    () => [...orgArticles, ...generalArticles],
    [orgArticles, generalArticles]
  );

  const visibleGuides = useMemo(
    () => (activeTab === 'org' ? orgArticles : allGuides),
    [activeTab, orgArticles, allGuides]
  );

  const [selectedGuideId, setSelectedGuideId] = useState<number | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);

  useEffect(() => {
    if (visibleGuides.length === 0) {
      setSelectedGuideId(null);
      return;
    }
    if (!visibleGuides.some((g) => g.id === selectedGuideId)) {
      setSelectedGuideId(visibleGuides[0].id);
    }
  }, [visibleGuides, selectedGuideId]);

  useEffect(() => {
    if (requests.length === 0) {
      setSelectedRequestId(null);
      return;
    }
    if (!requests.some((r) => r.id === selectedRequestId)) {
      setSelectedRequestId(requests[0].id);
    }
  }, [requests, selectedRequestId]);

  const selectedGuide = useMemo(
    () => visibleGuides.find((g) => g.id === selectedGuideId) ?? visibleGuides[0] ?? null,
    [visibleGuides, selectedGuideId]
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) ?? requests[0] ?? null,
    [requests, selectedRequestId]
  );

  const panelId = 'home-stage-tabpanel';
  const tabs = [
    { key: 'all' as const, label: t('portal.stage.allGuidesTab'), count: allGuides.length },
    { key: 'org' as const, label: t('portal.stage.orgGuidesTab'), count: orgArticles.length },
    { key: 'requests' as const, label: t('portal.stage.requestsTab'), count: requests.length },
  ];

  const primaryOrgName = user.orgs[0]?.name || t('portal.orgFallback');
  const showRequestsMode = activeTab === 'requests';
  const encodedSlug = encodeURIComponent(slug);

  return (
    <section
      aria-label={t('portal.stage.ariaLabel')}
      className="rounded-[28px] bg-[#101C36] px-4 pb-6 pt-0 text-white shadow-[0_18px_46px_rgba(16,28,54,0.2)] sm:px-6"
    >
      {/* Signature FINNOVA True Recessed White Center Notch */}
      <RecessedNotchTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel={t('portal.stage.ariaLabel')}
        panelId={panelId}
        idPrefix="home-stage"
      />

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`home-stage-tab-${activeTab}`}
        className="mt-4"
      >
        {loading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-2.5">
              <SkeletonCard />
            </div>
            <div className="lg:col-span-7">
              <SkeletonCard />
            </div>
          </div>
        ) : showRequestsMode ? (
          requests.length === 0 || !selectedRequest ? (
            <EmptyState
              tone="dark"
              headingAs="h2"
              icon={<IconInbox size={20} />}
              title={t('portal.requests.emptyTitle')}
              description={t('portal.requests.emptyDescription')}
              action={
                <Link
                  to={`/portal/${encodedSlug}/requests?new=1`}
                  className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
                >
                  <IconPlus size={14} />
                  <span>{t('portal.createRequest')}</span>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
              {/* Left Master List — Support Requests */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-white">
                    {t('portal.supportRequests')}
                  </h2>
                  <Link
                    to={`/portal/${encodedSlug}/requests`}
                    className="text-xs font-medium text-[#37C9D0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] rounded"
                  >
                    {t('portal.viewAll')}
                  </Link>
                </div>

                <div className="space-y-2.5 flex-1">
                  {requests.map((req) => {
                    const isSelected = req.id === selectedRequest.id;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedRequestId(req.id)}
                        className={`ax-pressable w-full rounded-[18px] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                          isSelected
                            ? 'bg-[#315CEB] text-white shadow-[0_10px_24px_rgba(49,92,235,0.38)]'
                            : 'border border-[#22365C] bg-[#162544] text-white hover:border-[#315CEB]/60 hover:bg-[#1B2B4B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                isSelected
                                  ? 'bg-white text-[#315CEB]'
                                  : 'bg-[#101C36] text-[#37C9D0]'
                              }`}
                            >
                              <IconInbox size={14} />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white">
                                {req.jsmRequestKey} · {req.summary}
                              </div>
                              <div
                                className={`mt-0.5 text-[11px] tabular-nums ${
                                  isSelected ? 'text-[#DBEAFE]' : 'text-[#CBD5E1]'
                                }`}
                              >
                                {formatPortalDate(req.updatedAt, i18n.language)}
                              </div>
                            </div>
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
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Luminous Royal Blue Hero Detail Card */}
              <div className="lg:col-span-7 rounded-[24px] bg-gradient-to-br from-[#315CEB] via-[#274FD6] to-[#1D3EAB] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(16,28,54,0.35)] flex flex-col">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`req-${selectedRequest.id}`}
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
                      <span>{selectedRequest.orgName || primaryOrgName}</span>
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

                {/* 4 Translucent Frosted Inner Tiles (FINNOVA signature layout) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                      <span>{t('portal.requests.priorityLabel')}</span>
                      <IconArrowUpRight size={13} />
                    </div>
                    <div className="text-base font-semibold text-white">
                      {selectedRequest.priority
                        ? t(`portal.requests.priority.${selectedRequest.priority}`, {
                            defaultValue: selectedRequest.priority,
                          })
                        : 'Normal'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                      <span>{t('portal.stage.statusLabel')}</span>
                      <IconClock size={13} />
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {formatRequestStatus(t, selectedRequest.status)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                      <span>{t('portal.stage.scopeLabel')}</span>
                      <IconShield size={13} />
                    </div>
                    <div className="truncate text-sm font-semibold text-white">
                      {selectedRequest.orgName || primaryOrgName}
                    </div>
                  </div>

                  <Link
                    to={`/portal/${encodedSlug}/requests?new=1`}
                    className="rounded-2xl border border-dashed border-white/40 bg-white/6 p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconPlus size={16} />
                    <span className="text-xs font-semibold text-white">
                      {t('portal.stage.newTicketTile')}
                    </span>
                  </Link>
                </div>

                {/* Bottom Summary + White Pill Primary CTA */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium text-[#DBEAFE]">
                      {t('portal.requests.summaryLabel')}
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-white">
                      {selectedRequest.summary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {assistantEnabled && (
                      <button
                        type="button"
                        onClick={() => openAssistant(selectedRequest.summary)}
                        aria-label={t('portal.requests.askAboutThis')}
                        title={t('portal.requests.askAboutThis')}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/12 text-white transition-colors hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <IconSparkles size={15} />
                      </button>
                    )}

                    <Link
                      to={`/portal/${encodedSlug}/requests?ticket=${selectedRequest.id}`}
                      className="ax-pressable group inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#101C36] shadow-sm hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <span>{t('portal.requests.viewManage')}</span>
                      <IconArrowUpRight
                        size={14}
                        className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </Link>
                  </div>
                </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          )
        ) : visibleGuides.length === 0 || !selectedGuide ? (
          <EmptyState
            tone="dark"
            headingAs="h2"
            icon={<IconBook size={20} />}
            title={t('portal.search.emptyTitle')}
            description={t('portal.search.emptyDescription')}
            action={
              assistantEnabled ? (
                <button
                  type="button"
                  onClick={() => openAssistant()}
                  className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
                >
                  <IconSparkles size={14} />
                  <span>{t('portal.askAssistant')}</span>
                </button>
              ) : (
                <Link
                  to={`/portal/${encodeURIComponent(slug)}/requests?new=1`}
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
            {/* Left Master List — Knowledge Guides */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-white">
                  {activeTab === 'org' ? t('portal.orgArticles') : t('portal.stage.allGuidesTab')}
                </h2>
                <Link
                  to={`/portal/${encodedSlug}/search`}
                  className="text-xs font-medium text-[#37C9D0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] rounded"
                >
                  {t('portal.viewAll')}
                </Link>
              </div>

              <div className="space-y-2.5 flex-1">
                {visibleGuides.slice(0, 5).map((guide) => {
                  const isSelected = guide.id === selectedGuide.id;
                  const scopeLabel =
                    guide.audienceBadge === 'public'
                      ? t('portal.generalBadge')
                      : guide.orgName || t('portal.orgFallback');

                  return (
                    <button
                      key={guide.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedGuideId(guide.id)}
                      className={`ax-pressable w-full rounded-[18px] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                        isSelected
                          ? 'bg-[#315CEB] text-white shadow-[0_10px_24px_rgba(49,92,235,0.38)]'
                          : 'border border-[#22365C] bg-[#162544] text-white hover:border-[#315CEB]/60 hover:bg-[#1B2B4B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              isSelected
                                ? 'bg-white text-[#315CEB]'
                                : 'bg-[#101C36] text-[#37C9D0]'
                            }`}
                          >
                            <IconBook size={14} />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {guide.title}
                            </div>
                            <div
                              className={`mt-0.5 text-[11px] tabular-nums ${
                                isSelected ? 'text-[#DBEAFE]' : 'text-[#CBD5E1]'
                              }`}
                            >
                              {guide.category} · {t('portal.minShort', { count: guide.readingMinutes })}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            isSelected
                              ? 'bg-white text-[#101C36]'
                              : guide.audienceBadge === 'public'
                              ? 'bg-[#1B2B4B] text-[#CBD5E1] border border-[#283C63]'
                              : 'bg-[#0F766E]/40 text-[#99F6E4] border border-[#14B8A6]/40'
                          }`}
                        >
                          {scopeLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {visibleGuides.length > 5 && (
                  <Link
                    to={`/portal/${encodedSlug}/search`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#22365C] bg-[#162544]/70 px-3 py-2 text-xs font-medium text-[#37C9D0] transition-colors hover:border-[#315CEB]/60 hover:bg-[#1B2B4B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] w-full"
                  >
                    <span>{t('portal.stage.moreGuides', { count: visibleGuides.length - 5 })}</span>
                    <IconArrowUpRight size={13} />
                  </Link>
                )}
              </div>
            </div>

            {/* Right Luminous Royal Blue Hero Guide Preview Card */}
            <div className="lg:col-span-7 rounded-[24px] bg-gradient-to-br from-[#315CEB] via-[#274FD6] to-[#1D3EAB] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(16,28,54,0.35)] flex flex-col">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`guide-${selectedGuide.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                  className="flex flex-1 flex-col justify-between gap-5"
                >
              {/* Top 3-Column Metadata Row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <div className="text-[11px] font-medium text-[#DBEAFE]">
                    {t('portal.stage.guideDetailsLabel')}
                  </div>
                  <h3 className="mt-1 text-lg sm:text-xl font-semibold leading-snug text-white">
                    {selectedGuide.title}
                  </h3>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#DBEAFE]">
                    {t('portal.stage.scopeLabel')}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white">
                    <IconShield size={13} className="text-[#99F6E4]" />
                    <span>
                      {selectedGuide.audienceBadge === 'public'
                        ? t('portal.generalBadge')
                        : selectedGuide.orgName || primaryOrgName}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4 Translucent Frosted Inner Highlight Tiles */}
              <div
                className={`grid grid-cols-1 gap-3 ${
                  assistantEnabled ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3'
                }`}
              >
                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.stage.topicLabel')}</span>
                    <IconBook size={13} />
                  </div>
                  <div className="text-sm font-semibold text-white">{selectedGuide.category}</div>
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.stage.readingTimeLabel')}</span>
                    <IconClock size={13} />
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-white">
                    {t('portal.minRead', { count: selectedGuide.readingMinutes })}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between text-xs text-[#DBEAFE]">
                    <span>{t('portal.stage.updatedLabel')}</span>
                    <IconArrowUpRight size={13} />
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-white">
                    {formatPortalDate(selectedGuide.updatedAt, i18n.language)}
                  </div>
                </div>

                {assistantEnabled && (
                  <button
                    type="button"
                    onClick={() => openAssistant(selectedGuide.title)}
                    className="rounded-2xl border border-dashed border-white/40 bg-white/6 p-3.5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconSparkles size={16} />
                    <span className="text-xs font-semibold text-white">
                      {t('portal.stage.askAiTile')}
                    </span>
                  </button>
                )}
              </div>

              {/* Excerpt + Primary White Pill CTA */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-4">
                <p className="min-w-0 flex-1 text-xs sm:text-sm leading-relaxed text-[#E2E8F0]">
                  {selectedGuide.excerpt}
                </p>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/portal/${encodedSlug}/requests?new=1&summary=${encodeURIComponent(
                      selectedGuide.title
                    )}`}
                    aria-label={t('portal.createRequest')}
                    title={t('portal.createRequest')}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/12 text-white transition-colors hover:bg-white/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <IconPlus size={15} />
                  </Link>

                  <Link
                    to={`/portal/${encodedSlug}/articles/${selectedGuide.id}`}
                    className="ax-pressable group inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#101C36] shadow-sm hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>{t('portal.readGuide')}</span>
                    <IconArrowUpRight
                      size={14}
                      className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </Link>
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
