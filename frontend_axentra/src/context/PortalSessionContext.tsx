import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import i18n, { applyLanguageWithoutSaving, hasSavedLanguage } from '../i18n';
import { USE_MOCK, USE_REAL_AUTH_EMAIL } from '../services/apiClient';
import { logoutSession } from '../api/authApi';
import { getPortalMe, type PortalMeResponse } from '../api/portalApi';
import type { PortalUser } from '../types/portal';
import { formatPortalTitleFromSlug } from '../utils/portalHelpers';

export type ScopeFilter = 'all' | 'org' | 'public';

interface VerifiedSessionPayload {
  email: string;
  tenantSlug?: string;
}

interface ResolvedPortalInfoPayload {
  slug: string;
  portalTitle: string | null;
}

interface PortalSessionContextValue {
  user: PortalUser;
  authenticated: boolean;
  booting: boolean;
  /** False when the workspace admin turned the AI assistant off: the portal then works as search only. */
  assistantEnabled: boolean;
  availableUsers: PortalUser[];
  portalTitle: string;
  getPortalTitle: (slug?: string) => string;
  setResolvedPortalInfo: (info: ResolvedPortalInfoPayload) => void;
  scopeFilter: ScopeFilter;
  setScopeFilter: (filter: ScopeFilter) => void;
  switchUser: (userId: number) => void;
  setVerifiedSession: (payload: VerifiedSessionPayload) => Promise<void>;
  logout: (slug: string) => Promise<void>;
}

const STORAGE_KEY = 'axentra_portal_mock_user_id';
const VERIFIED_EMAIL_KEY = 'axentra_verified_email';
const VERIFIED_SLUG_KEY = 'axentra_verified_slug';

const GUEST_USER: PortalUser = {
  id: 0,
  name: '',
  email: '',
  initials: '',
  orgs: [],
};

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null);

function extractSlugFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/portal\/([^/]+)/);
  if (!match) return null;
  try {
    const normalized = decodeURIComponent(match[1]).trim().toLowerCase();
    return normalized || null;
  } catch {
    return null;
  }
}

function isPublicPortalRoute(pathname: string): boolean {
  if (!pathname.startsWith('/portal/')) return true;
  return /^\/portal\/[^/]+\/(?:login|verify|invalid-link)\/?$/.test(pathname);
}

function clearStoredVerifiedSession(): void {
  try {
    window.sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
    window.sessionStorage.removeItem(VERIFIED_SLUG_KEY);
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

function buildMockUserFromEmail(email: string, knownUsers: PortalUser[]): PortalUser {
  const cleaned = email.trim().toLowerCase();
  const known = knownUsers.find((u) => u.email.toLowerCase() === cleaned);
  if (known) return known;

  const localPart = cleaned.split('@')[0] || 'client';
  const words = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2);
  const name =
    words.length > 0
      ? words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : 'Client User';
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : localPart.slice(0, 2).toUpperCase() || 'CU';

  const fallbackOrg = knownUsers[0]?.orgs[0];
  return {
    id: 100,
    name,
    email: cleaned,
    initials,
    orgs: fallbackOrg ? [fallbackOrg] : [],
  };
}

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [user, setUser] = useState<PortalUser>(GUEST_USER);
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [availableUsers, setAvailableUsers] = useState<PortalUser[]>([]);
  const [booting, setBooting] = useState<boolean>(
    () => !USE_MOCK && Boolean(extractSlugFromPathname(location.pathname)) && !isPublicPortalRoute(location.pathname)
  );
  const [hydratedSlug, setHydratedSlug] = useState<string | null>(null);
  const [tenantSlug, setTenantSlug] = useState<string | undefined>(undefined);
  const [resolvedTitlesBySlug, setResolvedTitlesBySlug] = useState<Record<string, string>>({});
  const [assistantEnabled, setAssistantEnabled] = useState(true);
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  // Latest user, mock users, and active slug for callbacks without re-creating closures.
  const userRef = useRef(user);
  userRef.current = user;
  const availableUsersRef = useRef(availableUsers);
  availableUsersRef.current = availableUsers;
  const verifyAbortRef = useRef<AbortController | null>(null);
  const slugRef = useRef<string | null>(null);

  useEffect(() => () => verifyAbortRef.current?.abort(), []);

  useEffect(() => {
    if (import.meta.env.VITE_USE_MOCK !== 'true') return;
    let active = true;
    void import('../mocks/fixtures').then(({ MOCK_PORTAL_USERS }) => {
      if (!active) return;
      setAvailableUsers(MOCK_PORTAL_USERS);
      try {
        const verifiedEmail = window.sessionStorage.getItem(VERIFIED_EMAIL_KEY);
        const verifiedSlug = window.sessionStorage.getItem(VERIFIED_SLUG_KEY) || undefined;
        if (verifiedEmail) {
          setUser(buildMockUserFromEmail(verifiedEmail, MOCK_PORTAL_USERS));
          setAuthenticated(true);
          if (verifiedSlug) setTenantSlug(verifiedSlug);
          return;
        }
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const found = MOCK_PORTAL_USERS.find((u) => u.id === Number(raw));
          if (found) {
            setUser(found);
            setAuthenticated(true);
            return;
          }
        }
      } catch {
        // Ignore storage errors in private browsing modes
      }
      setUser(MOCK_PORTAL_USERS[0] ?? GUEST_USER);
      setAuthenticated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const slug = useMemo(() => extractSlugFromPathname(location.pathname), [location.pathname]);
  slugRef.current = slug;
  const onPublicRoute = useMemo(() => isPublicPortalRoute(location.pathname), [location.pathname]);
  const isSlugTransition = !USE_MOCK && Boolean(slug) && !onPublicRoute && hydratedSlug !== slug;

  const setResolvedPortalInfo = useCallback((info: ResolvedPortalInfoPayload) => {
    const key = info.slug.trim().toLowerCase();
    const title = typeof info.portalTitle === 'string' ? info.portalTitle.trim() : '';
    if (!key) return;
    setTenantSlug(info.slug);
    if (title) {
      setResolvedTitlesBySlug((prev) => (prev[key] === title ? prev : { ...prev, [key]: title }));
    }
  }, []);

  const hydrateFromMe = useCallback(
    async (targetSlug: string, opts?: { signal?: AbortSignal }): Promise<boolean> => {
      try {
        const me: PortalMeResponse = await getPortalMe(targetSlug, userRef.current, {
          signal: opts?.signal,
        });
        if (opts?.signal?.aborted) return false;

        setUser({
          id: me.user.id,
          name: me.user.name,
          email: me.user.email,
          initials: me.user.initials,
          orgs: me.user.orgs ?? [],
        });
        setResolvedPortalInfo({
          slug: me.tenant.slug,
          portalTitle: me.tenant.portalTitle ?? null,
        });
        setAssistantEnabled(me.tenant.assistantEnabled !== false);
        setHydratedSlug(targetSlug);
        setAuthenticated(true);

        // Apply the tenant/user language only when the user has not picked
        // a language explicitly; an explicit choice is persisted by i18n.
        if (!hasSavedLanguage()) {
          const lang = me.user.preferredLanguage || me.tenant.defaultLanguage;
          if (lang && (lang === 'en' || lang === 'id')) {
            void applyLanguageWithoutSaving(lang);
          }
        }
        return true;
      } catch (err) {
        if (opts?.signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return false;
        }
        // Any failed /me check (401, 403 cross-tenant, 404, 5xx) must lock down the session cleanly
        clearStoredVerifiedSession();
        setAuthenticated(false);
        setUser(GUEST_USER);
        setHydratedSlug(targetSlug);
        setAssistantEnabled(true);
        return false;
      }
    },
    [setResolvedPortalInfo]
  );

  useEffect(() => {
    if (USE_MOCK || !slug || onPublicRoute) {
      setBooting(false);
      return;
    }

    if (hydratedSlug === slug) {
      setBooting(false);
      return;
    }

    const controller = new AbortController();
    setBooting(true);
    setAuthenticated(false);
    setUser(GUEST_USER);

    void hydrateFromMe(slug, { signal: controller.signal }).finally(() => {
      if (!controller.signal.aborted) {
        setBooting(false);
      }
    });

    return () => {
      controller.abort();
    };
  }, [slug, onPublicRoute, hydratedSlug, authenticated, hydrateFromMe]);

  useEffect(() => {
    if (USE_MOCK) return;
    const handleUnauthorized = () => {
      clearStoredVerifiedSession();
      setAuthenticated(false);
      setUser(GUEST_USER);
      setHydratedSlug(slugRef.current);
    };
    window.addEventListener('axentra:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('axentra:unauthorized', handleUnauthorized);
  }, []);

  const switchUser = useCallback((userId: number) => {
    if (import.meta.env.VITE_USE_MOCK !== 'true') return;
    const next = availableUsersRef.current.find((u) => u.id === userId);
    if (!next) return;
    setUser(next);
    setAuthenticated(true);
    try {
      clearStoredVerifiedSession();
      window.localStorage.setItem(STORAGE_KEY, String(userId));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setVerifiedSession = useCallback(
    async ({ email, tenantSlug: verifiedSlug }: VerifiedSessionPayload): Promise<void> => {
      const targetSlug = (verifiedSlug || slug || '').trim();
      if (import.meta.env.VITE_USE_MOCK === 'true') {
        const users =
          availableUsersRef.current.length > 0
            ? availableUsersRef.current
            : (await import('../mocks/fixtures')).MOCK_PORTAL_USERS;
        const hydrated = buildMockUserFromEmail(email, users);
        setUser(hydrated);
        setAuthenticated(true);
        if (targetSlug) {
          setTenantSlug(targetSlug);
        }
        try {
          window.sessionStorage.setItem(VERIFIED_EMAIL_KEY, hydrated.email);
          if (targetSlug) {
            window.sessionStorage.setItem(VERIFIED_SLUG_KEY, targetSlug);
          }
        } catch {
          // Ignore storage write errors
        }
        return;
      }

      if (!targetSlug) return;
      verifyAbortRef.current?.abort();
      const controller = new AbortController();
      verifyAbortRef.current = controller;
      setBooting(true);
      try {
        await hydrateFromMe(targetSlug, { signal: controller.signal });
      } finally {
        if (verifyAbortRef.current === controller) {
          verifyAbortRef.current = null;
        }
        if (!controller.signal.aborted) {
          setBooting(false);
        }
      }
    },
    [hydrateFromMe, slug]
  );

  const logout = useCallback(async (targetSlug: string) => {
    verifyAbortRef.current?.abort();
    verifyAbortRef.current = null;
    if (USE_REAL_AUTH_EMAIL) {
      await logoutSession(targetSlug);
    }
    clearStoredVerifiedSession();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setScopeFilter('all');
    if (import.meta.env.VITE_USE_MOCK === 'true') {
      const users =
        availableUsersRef.current.length > 0
          ? availableUsersRef.current
          : (await import('../mocks/fixtures')).MOCK_PORTAL_USERS;
      setAuthenticated(true);
      setBooting(false);
      setHydratedSlug(null);
      setUser(users[0] ?? GUEST_USER);
      return;
    }
    setAuthenticated(false);
    setBooting(false);
    setHydratedSlug(null);
    setUser(GUEST_USER);
  }, []);

  const getPortalTitle = useCallback(
    (targetSlug?: string) => {
      const resolvedSlug = (targetSlug || tenantSlug || '').trim();
      if (!resolvedSlug) return i18n.t('portal.brandLabel');
      const custom = resolvedTitlesBySlug[resolvedSlug.toLowerCase()];
      return (
        custom ||
        formatPortalTitleFromSlug(resolvedSlug, i18n.t('portal.defaultPortalSuffix'))
      );
    },
    [tenantSlug, resolvedTitlesBySlug]
  );

  const portalTitle = useMemo(() => getPortalTitle(tenantSlug), [getPortalTitle, tenantSlug]);

  const value = useMemo<PortalSessionContextValue>(
    () => ({
      user,
      authenticated,
      booting: booting || isSlugTransition,
      assistantEnabled,
      availableUsers: USE_MOCK ? availableUsers : [],
      portalTitle,
      getPortalTitle,
      setResolvedPortalInfo,
      scopeFilter,
      setScopeFilter,
      switchUser,
      setVerifiedSession,
      logout,
    }),
    [
      user,
      authenticated,
      booting,
      isSlugTransition,
      assistantEnabled,
      availableUsers,
      portalTitle,
      getPortalTitle,
      setResolvedPortalInfo,
      scopeFilter,
      switchUser,
      setVerifiedSession,
      logout,
    ]
  );

  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>;
}

export function usePortalSession(): PortalSessionContextValue {
  const ctx = useContext(PortalSessionContext);
  if (!ctx) {
    throw new Error('usePortalSession must be used within PortalSessionProvider');
  }
  return ctx;
}
