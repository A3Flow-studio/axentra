import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { POPOVER_VARIANTS } from '../../utils/motionPresets';
import { IconCheckCircle, IconChevronDown } from './Icons';

export interface FilterSelectOption {
  value: string;
  label: string;
  count?: number;
}

interface FilterSelectProps {
  id?: string;
  ariaLabel: string;
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
  leadingIcon?: ReactNode;
  activeHighlight?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
  align?: 'left' | 'right';
}

export function FilterSelect({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  leadingIcon,
  activeHighlight = true,
  fullWidth = false,
  disabled = false,
  align = 'left',
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedOption = options.find((o) => o.value === value) ?? options[0];
  const isFiltered = activeHighlight && value !== 'all';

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

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function openMenu() {
    if (disabled) return;
    const selectedIdx = Math.max(
      0,
      options.findIndex((o) => o.value === value)
    );
    setHighlightedIndex(selectedIdx);
    setOpen(true);
    window.requestAnimationFrame(() => {
      optionRefs.current[selectedIdx]?.focus();
    });
  }

  function selectOption(optionValue: string) {
    onChange(optionValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) {
        setOpen(false);
      } else {
        openMenu();
      }
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (idx + 1) % options.length;
      setHighlightedIndex(next);
      optionRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (idx - 1 + options.length) % options.length;
      setHighlightedIndex(prev);
      optionRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setHighlightedIndex(0);
      optionRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = options.length - 1;
      setHighlightedIndex(last);
      optionRefs.current[last]?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`ax-pressable inline-flex min-h-10 items-center justify-between gap-2 rounded-full border px-3.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] disabled:cursor-not-allowed disabled:opacity-60 ${
          fullWidth ? 'w-full' : ''
        } ${
          isFiltered
            ? 'border-[#315CEB]/60 bg-[#DCEBFE]/55 text-[#101C36] font-semibold'
            : 'border-[#8592A6] bg-[#F8FAFC] text-[#101C36] font-medium hover:bg-white'
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {leadingIcon && <span className="shrink-0 text-[#5B6784]">{leadingIcon}</span>}
          <span className="truncate">{selectedOption?.label ?? ''}</span>
          {typeof selectedOption?.count === 'number' && isFiltered && (
            <span className="rounded-full bg-[#315CEB] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-white">
              {selectedOption.count}
            </span>
          )}
        </span>
        <IconChevronDown
          size={13}
          className={`shrink-0 text-[#5B6784] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#315CEB]' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            {...POPOVER_VARIANTS}
            role="listbox"
            aria-label={ariaLabel}
            className={`${
              align === 'right' ? 'origin-top-right' : 'origin-top-left'
            } absolute z-40 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_14px_32px_rgba(16,28,54,0.14)] ${
            fullWidth ? 'inset-x-0' : align === 'right' ? 'right-0 min-w-[210px]' : 'left-0 min-w-[210px]'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <button
                key={opt.value}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => selectOption(opt.value)}
                onKeyDown={(e) => handleOptionKeyDown(e, idx)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  isSelected
                    ? 'bg-[#DCEBFE]/65 font-semibold text-[#101C36]'
                    : isHighlighted
                    ? 'bg-[#F8FAFC] text-[#101C36]'
                    : 'text-[#44546F] hover:bg-[#F8FAFC] hover:text-[#101C36]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  {typeof opt.count === 'number' && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                        isSelected
                          ? 'bg-white text-[#315CEB]'
                          : 'bg-[#EEF2F7] text-[#5B6784]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  )}
                  {isSelected && <IconCheckCircle size={13} className="text-[#315CEB]" />}
                </span>
              </button>
            );
          })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
