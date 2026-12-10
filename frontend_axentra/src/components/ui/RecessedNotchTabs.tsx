import { useRef, type KeyboardEvent } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import { SPRING_PILL } from '../../utils/motionPresets';

export interface NotchTabItem<T extends string> {
  key: T;
  label: string;
  count: number;
}

interface RecessedNotchTabsProps<T extends string> {
  tabs: NotchTabItem<T>[];
  activeTab: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  panelId: string;
  idPrefix: string;
}

export function RecessedNotchTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  panelId,
  idPrefix,
}: RecessedNotchTabsProps<T>) {
  const tabRefs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex].key;
      onChange(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  }

  return (
    <div className="flex justify-center">
      {/* Recessed White Notch with concave SVG scoop corners on sm+ */}
      <div className="relative inline-flex max-w-full items-start">
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="hidden sm:block shrink-0 text-white"
        >
          <path d="M0 0 H20 V20 C20 8.954 11.046 0 0 0 Z" fill="currentColor" />
        </svg>

        <LayoutGroup id={idPrefix}>
          <div
            role="tablist"
            aria-label={ariaLabel}
            className="relative inline-flex flex-wrap items-center justify-center gap-1 rounded-b-[22px] bg-white px-2.5 pb-2.5 pt-0.5 sm:px-3.5"
          >
            {tabs.map((tab, idx) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[tab.key] = el;
                  }}
                  id={`${idPrefix}-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={panelId}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onChange(tab.key)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`relative inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                    selected
                      ? 'text-white font-semibold'
                      : 'bg-[#F8FAFC] text-[#44546F] font-medium hover:bg-[#EEF2F7] hover:text-[#101C36]'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${idPrefix}-active-pill`}
                      transition={SPRING_PILL}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-[#315CEB] shadow-[0_6px_16px_rgba(49,92,235,0.34)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={`relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums leading-none transition-colors duration-150 ${
                      selected ? 'bg-white text-[#315CEB]' : 'bg-[#E2E8F0] text-[#44546F]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="hidden sm:block shrink-0 text-white"
        >
          <path d="M20 0 H0 V20 C0 8.954 8.954 0 20 0 Z" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
