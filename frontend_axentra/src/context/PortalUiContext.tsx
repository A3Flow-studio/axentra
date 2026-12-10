import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface PortalUiContextValue {
  assistantOpen: boolean;
  pendingPrompt: string | null;
  openAssistant: (initialPrompt?: string) => void;
  closeAssistant: () => void;
  toggleAssistant: () => void;
  consumePendingPrompt: () => void;
}

const PortalUiContext = createContext<PortalUiContextValue | null>(null);

export function PortalUiProvider({ children }: { children: ReactNode }) {
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const openAssistant = useCallback((initialPrompt?: string) => {
    const cleaned = initialPrompt?.trim();
    if (cleaned) {
      setPendingPrompt(cleaned);
    }
    setAssistantOpen(true);
  }, []);

  const closeAssistant = useCallback(() => {
    setAssistantOpen(false);
  }, []);

  const toggleAssistant = useCallback(() => {
    setAssistantOpen((prev) => !prev);
  }, []);

  const consumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  const value = useMemo<PortalUiContextValue>(
    () => ({
      assistantOpen,
      pendingPrompt,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      consumePendingPrompt,
    }),
    [assistantOpen, pendingPrompt, openAssistant, closeAssistant, toggleAssistant, consumePendingPrompt]
  );

  return <PortalUiContext.Provider value={value}>{children}</PortalUiContext.Provider>;
}

export function usePortalUi(): PortalUiContextValue {
  const ctx = useContext(PortalUiContext);
  if (!ctx) {
    throw new Error('usePortalUi must be used within PortalUiProvider');
  }
  return ctx;
}
