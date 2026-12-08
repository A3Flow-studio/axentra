import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AxentraMark,
  IconBook,
  IconBuilding,
  IconCheckCircle,
  IconChevronDown,
  IconGlobe,
  IconHome,
  IconInbox,
  IconLogOut,
  IconPlus,
  IconSearch,
  IconShield,
  IconSparkles,
  IconUser,
} from '../ui/Icons';
import { usePortalSession, type ScopeFilter } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { USE_MOCK } from '../../services/apiClient';

interface NavRoute {
  key: 'home' | 'search' | 'assistant' | 'requests' | 'profile';
  path: string;
  label: string;
  icon: ReactNode;
  dockBg: string;
  dockText: string;
}

export function PortalShell() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, availableUsers, portalTitle, scopeFilter, setScopeFilter, switchUser } =
    usePortalSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const basePath = `/portal/${slug}`;
  const navItems: NavRoute[] = [
    {
      key: 'home',
      path: basePath,
      label: t('portal.nav.home'),
      icon: <IconHome size={16} />,
      dockBg: 'bg-[#DCEBFE]',
      dockText: 'text-[#1D4ED8]',
    },
    {
      key: 'search',
      path: `${basePath}/search`,
      label: t('portal.nav.search'),
      icon: <IconSearch size={16} />,
      dockBg: 'bg-[#CCFBF1]',
      dockText: 'text-[#0F766E]',
    },
    {
      key: 'assistant',
      path: `${basePath}/assistant`,
      label: t('portal.nav.assistant'),
      icon: <IconSparkles size={16} />,
      dockBg: 'bg-[#E0E7FF]',
      dockText: 'text-[#315CEB]',
    },
    {
      key: 'requests',
      path: `${basePath}/requests`,
      label: t('portal.nav.requests'),
      icon: <IconInbox size={16} />,
      dockBg: 'bg-[#FEF3C7]',
      dockText: 'text-[#B45309]',
    },
    {
      key: 'profile',
      path: `${basePath}/profile`,
      label: t('portal.nav.profile'),
      icon: <IconUser size={16} />,
      dockBg: 'bg-[#F1F5F9]',
      dockText: 'text-[#101C36]',
    },
  ];

  function isRouteActive(path: string): boolean {
    if (path === basePath) {
      return location.pathname === basePath || location.pathname === `${basePath}/`;
    }
    return location.pathname.startsWith(path);
  }

  const railFilters: { key: ScopeFilter; label: string; icon: ReactNode }[] = [
    { key: 'all', label: 'All visible guides', icon: <IconShield size={16} /> },
    { key: 'org', label: 'Organization guides only', icon: <IconBuilding size={16} /> },
    { key: 'public', label: 'General guides only', icon: <IconBook size={16} /> },
  ];

  return (
    <div className="min-h-screen bg-[#101C36] p-2 sm:p-3 lg:p-4 flex flex-col">
      {/* Top Dark Bezel Bar (Dashboard v13 Navigation Header) */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-2 pb-3 pt-1 sm:px-3">
        {/* Brand */}
        <Link
          to={basePath}
          className="inline-flex items-center gap-2.5 rounded-full py-1 pr-2 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
        >
          <AxentraMark size={26} />
          <span className="text-sm font-semibold tracking-tight">Axentra</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#37C9D0]" aria-hidden="true" />
          <span className="hidden text-xs text-[#94A3B8] sm:inline">{portalTitle}</span>
        </Link>

        {/* Center Active Pill + Circular Icon Nav */}
        <nav aria-label="Portal navigation" className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => {
            const active = isRouteActive(item.path);
            if (active) {
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  aria-current="page"
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#1E2E52] px-4 text-xs font-medium text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            }
            return (
              <Link
                key={item.key}
                to={item.path}
                title={item.label}
                aria-label={item.label}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#94A3B8] transition-colors duration-150 hover:bg-[#1B2B4B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
              >
                {item.icon}
              </Link>
            );
          })}
        </nav>

        {/* Right User Persona Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 text-left transition-colors duration-150 hover:bg-[#1B2B4B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#315CEB] text-xs font-semibold text-white">
              {user.initials}
            </span>
            <span className="hidden sm:block leading-tight">
              <span className="block text-xs font-medium text-white">{user.name}</span>
              <span className="block text-[11px] text-[#94A3B8]">{user.email}</span>
            </span>
            <IconChevronDown size={14} className="text-[#94A3B8]" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Client session menu"
              className="absolute right-0 z-30 mt-2 w-72 rounded-[16px] border border-[#E2E8F0] bg-white p-2 text-[#101C36] shadow-xl"
            >
              <div className="px-3 py-2 border-b border-[#E2E8F0]">
                <div className="text-xs font-semibold text-[#101C36]">{user.name}</div>
                <div className="text-[11px] text-[#5B6784]">
                  Scope: {user.orgs.map((o) => o.name).join(', ')}
                </div>
              </div>

              {USE_MOCK && (
                <div className="py-1.5">
                  <div className="px-3 py-1 text-[11px] font-medium text-[#5B6784]">
                    Switch client persona (demo)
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
                        className={`flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'bg-[#DCEBFE]/60 font-semibold text-[#101C36]'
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

              <div className="border-t border-[#E2E8F0] pt-1.5 space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    void i18n.changeLanguage(i18n.language === 'id' ? 'en' : 'id');
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[#44546F] hover:bg-[#F1F5F9] hover:text-[#101C36]"
                >
                  <IconGlobe size={14} />
                  <span>Language: {i18n.language === 'id' ? 'Bahasa Indonesia' : 'English'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(`${basePath}/login`);
                  }}
                  className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <IconLogOut size={14} />
                  <span>{t('portal.nav.signOut')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Curved White Inner Workspace Sheet */}
      <div className="portal-enter relative flex-1 rounded-[24px] lg:rounded-[28px] bg-[#F8FAFC] text-[#101C36] flex flex-col lg:flex-row overflow-hidden">
        {/* Ultra-Slim Left Floating Tool Rail */}
        <aside
          aria-label="Scope quick filters"
          className="hidden lg:flex w-16 shrink-0 flex-col items-center justify-between border-r border-[#E2E8F0]/80 bg-white/60 py-6"
        >
          <div className="flex flex-col items-center gap-2.5">
            {railFilters.map((f) => {
              const active = scopeFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  title={f.label}
                  aria-label={f.label}
                  aria-pressed={active}
                  onClick={() => {
                    setScopeFilter(f.key);
                    if (!isRouteActive(basePath)) navigate(basePath);
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                    active
                      ? 'bg-[#101C36] text-white'
                      : 'border border-[#E2E8F0] bg-white text-[#5B6784] hover:border-[#CBD5E1] hover:text-[#101C36]'
                  }`}
                >
                  {f.icon}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              title="Toggle language"
              aria-label="Toggle language"
              onClick={() => void i18n.changeLanguage(i18n.language === 'id' ? 'en' : 'id')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[11px] font-semibold text-[#5B6784] transition-colors hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              {i18n.language === 'id' ? 'ID' : 'EN'}
            </button>
            <Link
              to={`${basePath}/requests`}
              title={t('portal.createRequest')}
              aria-label={t('portal.createRequest')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#5B6784] transition-colors hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <IconPlus size={16} />
            </Link>
          </div>
        </aside>

        {/* Main View Outlet */}
        <main id="main-content" className="flex-1 min-w-0 pb-20">
          <Outlet />
        </main>

        {/* Floating Bottom Dark Dock (Dashboard v13 signature quick-launcher) */}
        <nav
          aria-label="Quick launcher"
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full bg-[#101C36] px-2.5 py-2 shadow-[0_10px_28px_rgba(16,28,54,0.28)]"
        >
          {navItems.map((item) => {
            const active = isRouteActive(item.path);
            return (
              <Link
                key={item.key}
                to={item.path}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-[transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0] ${item.dockBg} ${item.dockText} ${
                  active ? 'ring-2 ring-white' : 'opacity-90 hover:opacity-100'
                }`}
              >
                {item.icon}
              </Link>
            );
          })}
          <Link
            to={`${basePath}/assistant`}
            title={t('portal.askAssistant')}
            aria-label={t('portal.askAssistant')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#334155] bg-[#1B2B4B] text-white transition-colors duration-150 hover:bg-[#315CEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#37C9D0]"
          >
            <IconPlus size={16} />
          </Link>
        </nav>
      </div>
    </div>
  );
}
