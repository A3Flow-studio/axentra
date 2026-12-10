import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { EASE_OUT_EXPO, POPOVER_VARIANTS, SPRING_PANEL } from '../../utils/motionPresets';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockGetUserRequests, mockSearchArticles } from '../../mocks/handlers';
import { apiFetch, USE_MOCK } from '../../services/apiClient';
import type { PortalArticle, PortalRequest } from '../../types/portal';
import { getBadgeTone } from '../../utils/portalHelpers';
import { AudienceBadge } from '../ui/AudienceBadge';
import {
  IconArrowUpRight,
  IconBook,
  IconInbox,
  IconSearch,
  IconSparkles,
  IconX,
} from '../ui/Icons';
import { Spinner } from '../ui/Spinner';

export function HeaderInlineSearch() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user } = usePortalSession();
  const { openAssistant } = usePortalUi();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [guides, setGuides] = useState<PortalArticle[]>([]);
  const [matchingRequests, setMatchingRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
        window.requestAnimationFrame(() => {
          if (window.innerWidth < 640) {
            mobileInputRef.current?.focus();
          } else {
            inputRef.current?.focus();
          }
        });
        return;
      }
      if (event.key === 'Escape' && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    const controller = new AbortController();
    let active = true;

    const timer = window.setTimeout(() => {
      setLoading(true);

      const load = USE_MOCK
        ? Promise.all([mockSearchArticles(trimmed, user), mockGetUserRequests(user)]).then(
            ([foundGuides, allRequests]) => {
              const lower = trimmed.toLowerCase();
              const filteredReqs = !lower
                ? allRequests.slice(0, 2)
                : allRequests
                    .filter(
                      (r) =>
                        r.jsmRequestKey.toLowerCase().includes(lower) ||
                        r.summary.toLowerCase().includes(lower) ||
                        r.status.toLowerCase().includes(lower)
                    )
                    .slice(0, 2);
              return { guides: foundGuides.slice(0, 4), requests: filteredReqs };
            }
          )
        : Promise.all([
            apiFetch<{ articles: PortalArticle[] }>(
              `/portal/${encodeURIComponent(slug)}/search?q=${encodeURIComponent(trimmed)}`,
              { signal: controller.signal }
            ),
            apiFetch<{ requests: PortalRequest[] }>(
              `/portal/${encodeURIComponent(slug)}/requests`,
              { signal: controller.signal }
            ),
          ]).then(([artRes, reqRes]) => {
            const lower = trimmed.toLowerCase();
            const reqs = !lower
              ? reqRes.requests.slice(0, 2)
              : reqRes.requests
                  .filter(
                    (r) =>
                      r.jsmRequestKey.toLowerCase().includes(lower) ||
                      r.summary.toLowerCase().includes(lower)
                  )
                  .slice(0, 2);
            return { guides: artRes.articles.slice(0, 4), requests: reqs };
          });

      load
        .then((res) => {
          if (!active) return;
          setGuides(res.guides);
          setMatchingRequests(res.requests);
        })
        .catch(() => {
          if (!active) return;
          setGuides([]);
          setMatchingRequests([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, user, slug]);

  function openSearch() {
    setOpen(true);
    window.requestAnimationFrame(() => {
      if (window.innerWidth < 640) {
        mobileInputRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    });
  }

  function closeSearch() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = query.trim();
    setOpen(false);
    navigate(cleaned ? `/portal/${slug}/search?q=${encodeURIComponent(cleaned)}` : `/portal/${slug}/search`);
  }

  function handleSelectGuide(articleId: number) {
    setOpen(false);
    navigate(`/portal/${slug}/articles/${articleId}`);
  }

  function handleSelectRequest(requestId: number) {
    setOpen(false);
    navigate(`/portal/${slug}/requests?ticket=${requestId}`);
  }

  function handleAskAi() {
    const cleaned = query.trim();
    setOpen(false);
    openAssistant(cleaned || undefined);
  }

  const resultsPopover = (
    <motion.div
      key="inline-search-popover"
      {...POPOVER_VARIANTS}
      className="origin-top-right mt-2 w-full sm:w-[360px] sm:absolute sm:right-0 z-40 rounded-2xl border border-[#E2E8F0] bg-white p-2.5 text-[#101C36] shadow-[0_18px_42px_rgba(16,28,54,0.18)]"
    >
      {guides.length === 0 && matchingRequests.length === 0 && !loading ? (
        <div className="px-2 py-4 text-center text-xs text-[#5B6784]">
          {t('portal.inlineSearch.noMatches')}
        </div>
      ) : (
        <div className="space-y-2.5 max-h-80 overflow-y-auto">
          {guides.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold text-[#5B6784]">
                {t('portal.inlineSearch.matchingGuides')}
              </div>
              {guides.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => handleSelectGuide(guide.id)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <IconBook size={14} className="shrink-0 text-[#315CEB]" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-[#101C36]">
                        {guide.title}
                      </span>
                      <span className="block truncate text-[11px] text-[#5B6784]">
                        {guide.category}
                      </span>
                    </span>
                  </span>
                  <AudienceBadge
                    label={
                      guide.audienceBadge === 'public'
                        ? t('portal.generalBadge')
                        : guide.orgName || 'Org'
                    }
                    tone={getBadgeTone(guide)}
                  />
                </button>
              ))}
            </div>
          )}

          {matchingRequests.length > 0 && (
            <div className="border-t border-[#E2E8F0] pt-2 space-y-1">
              <div className="px-2 text-[11px] font-semibold text-[#5B6784]">
                {t('portal.inlineSearch.matchingRequests')}
              </div>
              {matchingRequests.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => handleSelectRequest(req.id)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <IconInbox size={14} className="shrink-0 text-[#0F766E]" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-[#101C36]">
                        {req.jsmRequestKey} · {req.summary}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[#EEF2F7] px-2 py-0.5 text-[10px] font-medium text-[#44546F]">
                    {req.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2">
        <button
          type="button"
          onClick={handleAskAi}
          className="ax-pressable inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#DCEBFE]/70 px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DCEBFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
        >
          <IconSparkles size={13} />
          <span className="truncate max-w-[180px]">
            {query.trim()
              ? t('portal.inlineSearch.askAiAbout', { query: query.trim() })
              : t('portal.askAssistant')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            const cleaned = query.trim();
            setOpen(false);
            navigate(
              cleaned ? `/portal/${slug}/search?q=${encodeURIComponent(cleaned)}` : `/portal/${slug}/search`
            );
          }}
          className="ax-pressable inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-[#101C36] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
        >
          <span>{t('portal.inlineSearch.seeAllGuides')}</span>
          <IconArrowUpRight size={13} />
        </button>
      </div>
    </motion.div>
  );

  return (
    <div ref={containerRef} className="relative flex items-center">
      {/* Mobile Trigger (< sm) */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? closeSearch() : openSearch())}
        aria-expanded={open}
        aria-label={t('portal.inlineSearch.openLabel')}
        title={`${t('portal.inlineSearch.openLabel')} (Ctrl+K)`}
        className="ax-pressable sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#44546F] hover:border-[#8592A6] hover:bg-[#EEF2F7] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
      >
        {open ? <IconX size={16} /> : <IconSearch size={16} />}
      </button>

      {/* Desktop Smoothly Expanding Pill Container (sm+) */}
      <motion.div
        initial={false}
        animate={{ width: open ? 276 : 40 }}
        transition={SPRING_PANEL}
        className={`hidden sm:flex h-10 items-center overflow-hidden rounded-full border transition-colors duration-200 ${
          open
            ? 'border-[#315CEB] bg-white pl-3.5 pr-2 shadow-[0_6px_18px_rgba(49,92,235,0.14)] ring-2 ring-[#315CEB]/15'
            : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#8592A6] hover:bg-[#EEF2F7]'
        }`}
      >
        {!open ? (
          <button
            type="button"
            onClick={openSearch}
            aria-expanded={false}
            aria-label={t('portal.inlineSearch.openLabel')}
            title={`${t('portal.inlineSearch.openLabel')} (Ctrl+K)`}
            className="ax-pressable flex h-full w-full items-center justify-center text-[#44546F] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconSearch size={16} />
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="flex w-full items-center gap-2">
            <IconSearch size={15} className="shrink-0 text-[#315CEB]" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('portal.inlineSearch.placeholder')}
              aria-label={t('portal.inlineSearch.placeholder')}
              className="w-full min-w-0 bg-transparent text-xs text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
            />
            {loading && <Spinner size={13} label={t('portal.search.submit')} />}
            <button
              type="button"
              onClick={() => {
                if (query) {
                  setQuery('');
                  inputRef.current?.focus();
                } else {
                  closeSearch();
                }
              }}
              aria-label={t('portal.assistant.closePanel')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5B6784] transition-colors hover:bg-[#EEF2F7] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <IconX size={14} />
            </button>
          </form>
        )}
      </motion.div>

      {/* Desktop Instant Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="desktop-search-results"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="hidden sm:block"
          >
            {resultsPopover}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Compact Expanded Search Strip (< sm) */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-search-sheet"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="sm:hidden fixed inset-x-3 top-20 z-40"
          >
            <form
              onSubmit={handleSubmit}
              className="flex h-11 w-full items-center gap-2 rounded-full border border-[#315CEB] bg-white pl-3.5 pr-2 shadow-[0_8px_22px_rgba(16,28,54,0.14)] ring-2 ring-[#315CEB]/15"
            >
              <IconSearch size={15} className="shrink-0 text-[#315CEB]" />
              <input
                ref={mobileInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('portal.inlineSearch.placeholder')}
                aria-label={t('portal.inlineSearch.placeholder')}
                className="w-full min-w-0 bg-transparent text-base text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
              />
              {loading && <Spinner size={13} label={t('portal.search.submit')} />}
              <button
                type="button"
                onClick={closeSearch}
                aria-label={t('portal.assistant.closePanel')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5B6784] hover:bg-[#EEF2F7] hover:text-[#101C36]"
              >
                <IconX size={14} />
              </button>
            </form>
            {resultsPopover}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
