import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AssistantSidePanel } from '../assistant/AssistantSidePanel';
import {
  AxentraMark,
  IconBook,
  IconCheckCircle,
  IconChevronDown,
  IconGlobe,
  IconHome,
  IconInbox,
  IconLogOut,
  IconSparkles,
  IconUser,
} from '../ui/Icons';
import { HeaderInlineSearch } from './HeaderInlineSearch';
import { updatePreferredLanguage } from '../../api/portalApi';
import { usePortalSession } from '../../context/PortalSessionContext';
import { PortalUiProvider, usePortalUi } from '../../context/PortalUiContext';
import { Spinner } from '../ui/Spinner';
import { POPOVER_VARIANTS, SPRING_PILL } from '../../utils/motionPresets';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { USE_MOCK } from '../../services/apiClient';

interface NavRoute {
  key: 'home' | 'guides' | 'requests';
  path: string;
  label: string;
  icon: ReactNode;
}

export function PortalShell() {
  return (
    <PortalUiProvider>
      <PortalShellInner />
    </PortalUiProvider>
  );
}

function PortalShellInner() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, authenticated, booting, assistantEnabled, availableUsers, getPortalTitle, switchUser, logout } =
    usePortalSession();
  const { assistantOpen, toggleAssistant, closeAssistant } = usePortalUi();

  useEffect(() => {
    if (!assistantEnabled && assistantOpen) {
      closeAssistant();
    }
  }, [assistantEnabled, assistantOpen, closeAssistant]);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const basePath = `/portal/${encodeURIComponent(slug)}`;

  const navItems: NavRoute[] = [
    {
      key: 'home',
      path: basePath,
      label: t('portal.nav.home'),
      icon: <IconHome size={15} />,
    },
    {
      key: 'guides',
      path: `${basePath}/search`,
      label: t('portal.nav.guides'),
      icon: <IconBook size={15} />,
    },
    {
      key: 'requests',
      path: `${basePath}/requests`,
      label: t('portal.nav.requests'),
      icon: <IconInbox size={15} />,
    },
  ];

  const isRouteActive = useCallback(
    (path: string, key: NavRoute['key']): boolean => {
      if (path === basePath) {
        return location.pathname === basePath || location.pathname === `${basePath}/`;
      }
      if (key === 'guides') {
        return (
          location.pathname.startsWith(`${basePath}/search`) ||
          location.pathname.startsWith(`${basePath}/articles`)
        );
      }
      return location.pathname.startsWith(path);
    },
    [basePath, location.pathname]
  );

  const activeNavKey: NavRoute['key'] | null =
    navItems.find((item) => isRouteActive(item.path, item.key))?.key ?? null;

  if (!USE_MOCK && booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EAEFF7] text-[#315CEB]">
        <Spinner size={28} label={t('portal.loading')} />
      </div>
    );
  }

  if (!USE_MOCK && !authenticated) {
    return <Navigate to={`${basePath}/login`} replace />;
  }

  const portalTitle = getPortalTitle(slug);
  const orgSummary =
    user.orgs.length === 1
      ? user.orgs[0].name
      : user.orgs.length > 1
      ? t('portal.orgsCount', { count: user.orgs.length })
      : '';

  async function handleSignOut() {
    setMenuOpen(false);
    await logout(slug);
    navigate(`${basePath}/login`);
  }

  function toggleLanguage() {
    const nextLang = i18n.language.startsWith('id') ? 'en' : 'id';
    void i18n.changeLanguage(nextLang);
    if (authenticated) {
      void updatePreferredLanguage(slug, nextLang).catch(() => undefined);
    }
  }

  return (
    <div className="min-h-screen bg-[#EAEFF7] p-2 sm:p-4 lg:p-5 text-[#101C36]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-[#101C36] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-[#37C9D0]"
      >
        {t('portal.skipToContent')}
      </a>

      {/* Floating White App Window */}
      <div className="mx-auto flex min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-2.5rem)] w-full max-w-[1440px] flex-col rounded-[28px] border border-[#E2E8F0]/90 bg-white shadow-[0_20px_60px_rgba(16,28,54,0.08)]">
        {/* Integrated Header Inside White Frame */}
        <header className="sticky top-0 z-30 rounded-t-[28px] border-b border-[#F1F5F9] bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            {/* Left: Two-Line Brand Lockup + Org Scope Pill */}
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to={basePath}
                className="ax-pressable inline-flex min-w-0 items-center gap-2.5 rounded-2xl py-1 pr-2 text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <AxentraMark size={30} />
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold tracking-tight text-[#101C36]">
                    AXENTRA
                  </span>
                  <span className="hidden sm:block truncate text-[11px] font-medium text-[#5B6784]">
                    {portalTitle}
                  </span>
                </span>
              </Link>

              {orgSummary && (
                <span className="hidden xl:inline-flex items-center rounded-full border border-[#99F6E4] bg-[#CCFBF1]/70 px-3 py-1 text-[11px] font-semibold text-[#0F766E] whitespace-nowrap">
                  {orgSummary}
                </span>
              )}
            </div>

            {/* Center: Sculpted Dark Navy Pill Navigation with Sliding Active Highlight */}
            <LayoutGroup id="portal-top-nav">
              <nav
                aria-label="Portal navigation"
                className="relative hidden md:flex items-center gap-1 rounded-full bg-[#101C36] p-1.5 shadow-[0_10px_24px_rgba(16,28,54,0.16)]"
              >
                {navItems.map((item) => {
                  const active = activeNavKey === item.key;
                  return (
                    <Link
                      key={item.key}
                      to={item.path}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                        active
                          ? 'text-white font-semibold'
                          : 'text-[#CBD5E1] font-medium hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="portal-top-nav-pill"
                          transition={SPRING_PILL}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full bg-[#315CEB] shadow-[0_4px_12px_rgba(49,92,235,0.42)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {active && (
                          <svg
                            width="6"
                            height="6"
                            viewBox="0 0 8 8"
                            fill="currentColor"
                            aria-hidden="true"
                            className="shrink-0 text-[#37C9D0]"
                          >
                            <path d="M4 0 8 4 4 8 0 4Z" />
                          </svg>
                        )}
                        <span>{item.label}</span>
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </LayoutGroup>

            {/* Right: Expanding Search + Ask AI Toggle + Language + Account Avatar Menu */}
            <div className="flex items-center gap-2">
              <HeaderInlineSearch />

              {assistantEnabled && (
              <button
                type="button"
                onClick={toggleAssistant}
                aria-expanded={assistantOpen}
                aria-label={t('portal.assistant.openLabel')}
                title={t('portal.assistant.openLabel')}
                className={`ax-pressable inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  assistantOpen
                    ? 'border-[#315CEB] bg-[#315CEB] text-white shadow-[0_6px_16px_rgba(49,92,235,0.3)]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#315CEB] hover:border-[#8592A6] hover:bg-[#DCEBFE]/60'
                }`}
              >
                <IconSparkles size={15} />
                <span className="hidden lg:inline">{t('portal.askAssistant')}</span>
              </button>
              )}

              <button
                type="button"
                onClick={toggleLanguage}
                aria-label={t('portal.toggleLanguage')}
                className="ax-pressable inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101C36] hover:border-[#8592A6] hover:bg-[#EEF2F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <IconGlobe size={14} className="text-[#5B6784]" />
                <span>{i18n.language.startsWith('id') ? 'ID' : 'EN'}</span>
              </button>

              <div className="relative" ref={menuContainerRef}>
                <button
                  ref={menuTriggerRef}
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={t('portal.accountMenuLabel', { name: user.name })}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="ax-pressable inline-flex h-10 items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-1 pr-2.5 text-left hover:border-[#8592A6] hover:bg-[#EEF2F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#101C36] text-xs font-semibold text-white">
                    {user.initials}
                  </span>
                  <span className="hidden lg:block leading-tight">
                    <span className="block text-xs font-semibold text-[#101C36]">{user.name}</span>
                  </span>
                  <IconChevronDown
                    size={14}
                    className={`text-[#5B6784] transition-transform duration-150 ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      {...POPOVER_VARIANTS}
                      role="menu"
                      aria-label={t('portal.accountMenuLabel', { name: user.name })}
                      className="origin-top-right absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-2 text-[#101C36] shadow-[0_14px_34px_rgba(16,28,54,0.14)]"
                    >
                    <div className="border-b border-[#E2E8F0] px-3 py-2">
                      <div className="text-xs font-semibold text-[#101C36]">{user.name}</div>
                      <div className="text-[11px] text-[#5B6784]">{user.email}</div>
                      {user.orgs.length > 0 && (
                        <div className="mt-1 inline-flex items-center rounded-full bg-[#CCFBF1] px-2 py-0.5 text-[11px] font-medium text-[#0F766E]">
                          {user.orgs.map((o) => o.name).join(' · ')}
                        </div>
                      )}
                    </div>

                    {USE_MOCK && (
                      <div className="border-b border-[#E2E8F0] py-1.5">
                        <div className="px-3 py-1 text-[11px] font-medium text-[#5B6784]">
                          {t('portal.profile.demoPersonaLabel')}
                        </div>
                        {availableUsers.map((candidate) => {
                          const isCurrent = candidate.id === user.id;
                          return (
                            <button
                              key={candidate.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                switchUser(candidate.id);
                                setMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                                isCurrent
                                  ? 'bg-[#DCEBFE]/70 font-semibold text-[#101C36]'
                                  : 'text-[#44546F] hover:bg-[#F1F5F9] hover:text-[#101C36]'
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block truncate">{candidate.name}</span>
                                <span className="block text-[11px] font-normal text-[#5B6784]">
                                  {candidate.orgs.map((o) => o.name).join(' + ')}
                                </span>
                              </span>
                              {isCurrent && <IconCheckCircle size={14} className="text-[#315CEB]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="pt-1.5 space-y-1">
                      <Link
                        to={`${basePath}/profile`}
                        role="menuitem"
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#44546F] hover:bg-[#F1F5F9] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                      >
                        <IconUser size={14} />
                        <span>{t('portal.nav.profile')}</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleSignOut()}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                      >
                        <IconLogOut size={14} />
                        <span>{t('portal.nav.signOut')}</span>
                      </button>
                    </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* Split-View Workspace + Smoothly Docked Right AI Panel */}
        <div className="flex flex-1 min-w-0">
          <main
            id="main-content"
            tabIndex={-1}
            className="portal-enter flex-1 min-w-0 pb-24 md:pb-8 focus:outline-none"
          >
            <Outlet />
          </main>

          {assistantEnabled && <AssistantSidePanel />}
        </div>
      </div>

      {/* Mobile Labeled Bottom Tab Bar (outside .portal-enter) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-sm"
      >
        <div className={`grid ${assistantEnabled ? 'grid-cols-4' : 'grid-cols-3'} gap-1 px-2 py-1.5`}>
          {navItems.map((item) => {
            const active = activeNavKey === item.key;
            return (
              <Link
                key={item.key}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`ax-pressable flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  active
                    ? 'bg-[#101C36] text-white font-semibold'
                    : 'text-[#5B6784] hover:bg-[#F1F5F9] hover:text-[#101C36]'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}

          {assistantEnabled && (
          <button
            type="button"
            onClick={toggleAssistant}
            aria-expanded={assistantOpen}
            className={`ax-pressable flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
              assistantOpen
                ? 'bg-[#315CEB] text-white font-semibold'
                : 'text-[#315CEB] hover:bg-[#DCEBFE]/60'
            }`}
          >
            <IconSparkles size={15} />
            <span className="truncate max-w-full">{t('portal.nav.assistant')}</span>
          </button>
          )}
        </div>
      </nav>
    </div>
  );
}
