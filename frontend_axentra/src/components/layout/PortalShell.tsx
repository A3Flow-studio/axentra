import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AxentraMark,
  IconCheckCircle,
  IconChevronDown,
  IconGlobe,
  IconHome,
  IconInbox,
  IconLogOut,
  IconSearch,
  IconSparkles,
  IconUser,
} from '../ui/Icons';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { USE_MOCK } from '../../services/apiClient';

interface NavRoute {
  key: 'home' | 'search' | 'assistant' | 'requests';
  path: string;
  label: string;
  icon: ReactNode;
}

export function PortalShell() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, authenticated, availableUsers, getPortalTitle, switchUser, logout } =
    usePortalSession();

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

  // Close dropdown automatically when navigating
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const basePath = `/portal/${slug}`;

  if (!USE_MOCK && !authenticated) {
    return <Navigate to={`${basePath}/login`} replace />;
  }

  const portalTitle = getPortalTitle(slug);
  const orgSummary =
    user.orgs.length === 1
      ? user.orgs[0].name
      : user.orgs.length > 1
      ? `${user.orgs.length} orgs`
      : '';

  const navItems: NavRoute[] = [
    {
      key: 'home',
      path: basePath,
      label: t('portal.nav.home'),
      icon: <IconHome size={15} />,
    },
    {
      key: 'search',
      path: `${basePath}/search`,
      label: t('portal.nav.search'),
      icon: <IconSearch size={15} />,
    },
    {
      key: 'assistant',
      path: `${basePath}/assistant`,
      label: t('portal.nav.assistant'),
      icon: <IconSparkles size={15} />,
    },
    {
      key: 'requests',
      path: `${basePath}/requests`,
      label: t('portal.nav.requests'),
      icon: <IconInbox size={15} />,
    },
  ];

  function isRouteActive(path: string): boolean {
    if (path === basePath) {
      return location.pathname === basePath || location.pathname === `${basePath}/`;
    }
    return location.pathname.startsWith(path);
  }

  async function handleSignOut() {
    setMenuOpen(false);
    await logout(slug);
    navigate(`${basePath}/login`);
  }

  function toggleLanguage() {
    const nextLang = i18n.language.startsWith('id') ? 'en' : 'id';
    void i18n.changeLanguage(nextLang);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#101C36] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-[#37C9D0]"
      >
        {t('portal.skipToContent')}
      </a>

      {/* Sticky Light Top Bar with Centered FINNOVA-style Navy Pill Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Org Scope Pill */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to={basePath}
              className="inline-flex min-w-0 items-center gap-2.5 rounded-full py-1 pr-2 text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <AxentraMark size={28} />
              <span className="text-sm font-semibold tracking-tight">Axentra</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#37C9D0] sm:inline-block" aria-hidden="true" />
              <span className="hidden truncate text-xs font-medium text-[#5B6784] lg:inline">
                {portalTitle}
              </span>
            </Link>

            {orgSummary && (
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] whitespace-nowrap">
                {orgSummary}
              </span>
            )}
          </div>

          {/* Center: Dark Navy Floating Pill Nav (4 labeled destinations) */}
          <nav
            aria-label="Portal navigation"
            className="hidden md:flex items-center gap-1 rounded-full bg-[#101C36] p-1 shadow-[0_6px_18px_rgba(16,28,54,0.14)]"
          >
            {navItems.map((item) => {
              const active = isRouteActive(item.path);
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${
                    active
                      ? 'bg-[#315CEB] text-white font-semibold'
                      : 'text-[#CBD5E1] hover:bg-[#1B2B4B] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Language Pill + Account Menu */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('portal.toggleLanguage')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#8592A6] bg-white px-3 text-xs font-semibold text-[#101C36] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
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
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-1 pr-2.5 text-left transition-colors duration-150 hover:border-[#8592A6] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#315CEB] text-xs font-semibold text-white">
                  {user.initials}
                </span>
                <span className="hidden sm:block leading-tight">
                  <span className="block text-xs font-semibold text-[#101C36]">{user.name}</span>
                  <span className="block text-[11px] text-[#5B6784]">{user.email}</span>
                </span>
                <IconChevronDown size={14} className="text-[#5B6784]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label={t('portal.accountMenuLabel', { name: user.name })}
                  className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-2 text-[#101C36] shadow-[0_14px_34px_rgba(16,28,54,0.14)]"
                >
                  <div className="border-b border-[#E2E8F0] px-3 py-2">
                    <div className="text-xs font-semibold text-[#101C36]">{user.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#5B6784]">
                      {user.orgs.map((o) => o.name).join(', ') || user.email}
                    </div>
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
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main id="main-content" tabIndex={-1} className="portal-enter flex-1 pb-20 md:pb-12 focus:outline-none">
        <Outlet />
      </main>

      {/* Mobile Labeled Bottom Tab Bar (placed outside .portal-enter to avoid containing-block shift) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-sm"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {navItems.map((item) => {
            const active = isRouteActive(item.path);
            return (
              <Link
                key={item.key}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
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
        </div>
      </nav>
    </div>
  );
}
