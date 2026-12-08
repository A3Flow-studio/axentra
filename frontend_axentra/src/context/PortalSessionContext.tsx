import { createContext, useContext, useState, type ReactNode } from 'react';
import { MOCK_PORTAL_USERS } from '../mocks/fixtures';
import type { PortalUser } from '../types/portal';

export type ScopeFilter = 'all' | 'org' | 'public';

interface PortalSessionContextValue {
  user: PortalUser;
  availableUsers: PortalUser[];
  portalTitle: string;
  scopeFilter: ScopeFilter;
  setScopeFilter: (filter: ScopeFilter) => void;
  switchUser: (userId: number) => void;
}

const STORAGE_KEY = 'axentra_portal_mock_user_id';

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null);

function loadInitialUser(): PortalUser {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const found = MOCK_PORTAL_USERS.find((u) => u.id === Number(raw));
      if (found) return found;
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
  return MOCK_PORTAL_USERS[0];
}

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PortalUser>(loadInitialUser);
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  function switchUser(userId: number) {
    const next = MOCK_PORTAL_USERS.find((u) => u.id === userId);
    if (!next) return;
    setUser(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(userId));
    } catch {
      // Ignore storage write errors
    }
  }

  return (
    <PortalSessionContext.Provider
      value={{
        user,
        availableUsers: MOCK_PORTAL_USERS,
        portalTitle: 'Nusa Support Portal',
        scopeFilter,
        setScopeFilter,
        switchUser,
      }}
    >
      {children}
    </PortalSessionContext.Provider>
  );
}

export function usePortalSession(): PortalSessionContextValue {
  const ctx = useContext(PortalSessionContext);
  if (!ctx) {
    throw new Error('usePortalSession must be used within PortalSessionProvider');
  }
  return ctx;
}
