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
import i18n, { hasSavedLanguage } from '../i18n';
import { MOCK_PORTAL_USERS } from '../mocks/fixtures';
import { ApiError, USE_MOCK, USE_REAL_AUTH_EMAIL } from '../services/apiClient';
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
  setVerifiedSession: (payload: VerifiedSessionPayload) => void;
  logout: (slug: string) => Promise<void>;
}

const STORAGE_KEY = 'axentra_portal_mock_user_id';
const VERIFIED_EMAIL_KEY = 'axentra_verified_email';
const VERIFIED_SLUG_KEY = 'axentra_verified_slug';

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null);

function buildUserFromEmail(email: string): PortalUser {
  const cleaned = email.trim().toLowerCase();
  const known = MOCK_PORTAL_USERS.find((u) => u.email.toLowerCase() === cleaned);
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

  const fallbackOrg = MOCK_PORTAL_USERS[0].orgs[0];
  return {
    id: 100,
    name,
    email: cleaned,
    initials,
    orgs: fallbackOrg ? [fallbackOrg] : [],
  };
}

function loadInitialState(): { user: PortalUser; authenticated: boolean; tenantSlug?: string } {
  try {
    const verifiedEmail = window.sessionStorage.getItem(VERIFIED_EMAIL_KEY);
    const verifiedSlug = window.sessionStorage.getItem(VERIFIED_SLUG_KEY) || undefined;
    if (verifiedEmail) {
      return {
        user: buildUserFromEmail(verifiedEmail),
        authenticated: true,
        tenantSlug: verifiedSlug,
      };
    }

    if (USE_MOCK) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const found = MOCK_PORTAL_USERS.find((u) => u.id === Number(raw));
        if (found) {
          return { user: found, authenticated: true };
        }
      }
      return { user: MOCK_PORTAL_USERS[0], authenticated: true };
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }

  return {
    user: MOCK_PORTAL_USERS[0],
    authenticated: USE_MOCK,
  };
}

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const initial = loadInitialState();
  const [user, setUser] = useState<PortalUser>(initial.user);
  const [authenticated, setAuthenticated] = useState<boolean>(initial.authenticated);
  const [booting, setBooting] = useState<boolean>(!USE_MOCK);
  const [tenantSlug, setTenantSlug] = useState<string | undefined>(initial.tenantSlug);
  const [resolvedTitlesBySlug, setResolvedTitlesBySlug] = useState<Record<string, string>>({});
  const [assistantEnabled, setAssistantEnabled] = useState(true);
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  // Latest user for session hydration without re-creating the callback.
  const userRef = useRef(user);
  userRef.current = user;

  const slug = useMemo(() => {
    const match = location.pathname.match(/^\/portal\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }, [location.pathname]);

  const setResolvedPortalInfo = useCallback((info: ResolvedPortalInfoPayload) => {
    const key = info.slug.trim().toLowerCase();
    const title = typeof info.portalTitle === 'string' ? info.portalTitle.trim() : '';
    if (!key) return;
    setTenantSlug(info.slug);
    if (title) {
      setResolvedTitlesBySlug((prev) => (prev[key] === title ? prev : { ...prev, [key]: title }));
    }
  }, []);

  const hydrateFromMe = useCallback(async (targetSlug: string) => {
    try {
      const me: PortalMeResponse = await getPortalMe(targetSlug, userRef.current);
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
      setAuthenticated(true);

      // Apply the tenant/user language only when the user has not picked
      // a language explicitly; an explicit choice is persisted by i18n.
      if (!hasSavedLanguage()) {
        const lang = me.user.preferredLanguage || me.tenant.defaultLanguage;
        if (lang && (lang === 'en' || lang === 'id') && i18n.language !== lang) {
          void i18n.changeLanguage(lang);
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthenticated(false);
      }
    }
  }, [setResolvedPortalInfo]);

  useEffect(() => {
    if (USE_MOCK || !slug) {
      setBooting(false);
      return;
    }
    setBooting(true);
    void hydrateFromMe(slug).finally(() => setBooting(false));
  }, [slug, hydrateFromMe]);

  useEffect(() => {
    if (USE_MOCK) return;
    const handleUnauthorized = () => setAuthenticated(false);
    window.addEventListener('axentra:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('axentra:unauthorized', handleUnauthorized);
  }, []);

  const switchUser = useCallback((userId: number) => {
    const next = MOCK_PORTAL_USERS.find((u) => u.id === userId);
    if (!next) return;
    setUser(next);
    setAuthenticated(true);
    try {
      window.sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
      window.sessionStorage.removeItem(VERIFIED_SLUG_KEY);
      window.localStorage.setItem(STORAGE_KEY, String(userId));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setVerifiedSession = useCallback(
    ({ email, tenantSlug: verifiedSlug }: VerifiedSessionPayload) => {
      const hydrated = buildUserFromEmail(email);
      setUser(hydrated);
      setAuthenticated(true);
      if (verifiedSlug) {
        setTenantSlug(verifiedSlug);
      }
      try {
        window.sessionStorage.setItem(VERIFIED_EMAIL_KEY, hydrated.email);
        if (verifiedSlug) {
          window.sessionStorage.setItem(VERIFIED_SLUG_KEY, verifiedSlug);
        }
      } catch {
        // Ignore storage write errors
      }
      if (!USE_MOCK) {
        const targetSlug = verifiedSlug || slug;
        if (targetSlug) {
          void hydrateFromMe(targetSlug);
        }
      }
    },
    [hydrateFromMe, slug]
  );

  const logout = useCallback(async (slug: string) => {
    if (USE_REAL_AUTH_EMAIL) {
      await logoutSession(slug);
    }
    try {
      window.sessionStorage.removeItem(VERIFIED_EMAIL_KEY);
      window.sessionStorage.removeItem(VERIFIED_SLUG_KEY);
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setScopeFilter('all');
    setAuthenticated(USE_MOCK);
    setBooting(false);
    setUser(MOCK_PORTAL_USERS[0]);
  }, []);

  const getPortalTitle = useCallback(
    (targetSlug?: string) => {
      const resolvedSlug = (targetSlug || tenantSlug || '').trim();
      if (!resolvedSlug) return 'Client Portal';
      const custom = resolvedTitlesBySlug[resolvedSlug.toLowerCase()];
      return custom || formatPortalTitleFromSlug(resolvedSlug);
    },
    [tenantSlug, resolvedTitlesBySlug]
  );

  const portalTitle = useMemo(() => getPortalTitle(tenantSlug), [getPortalTitle, tenantSlug]);

  const value = useMemo<PortalSessionContextValue>(
    () => ({
      user,
      authenticated,
      booting,
      assistantEnabled,
      availableUsers: MOCK_PORTAL_USERS,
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
      assistantEnabled,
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
