import { useEffect, useRef } from 'react';
import { Button } from './Button';
import { IconAlert } from './Icons';

interface InlineConfirmBarProps {
  title?: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  busy?: boolean;
  autoFocus?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Inline amber confirmation bar safe inside tall Forge iframes where fixed modals can render off-screen.
 */
export function InlineConfirmBar({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  busy = false,
  autoFocus = true,
  onConfirm,
  onCancel,
}: InlineConfirmBarProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    containerRef.current?.focus({ preventScroll: false });
  }, [autoFocus]);

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-warning-border bg-ax-warning-bg px-3.5 py-2.5 text-xs text-ax-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <IconAlert size={16} className="mt-0.5 shrink-0 text-ax-warning-text" />
        <div className="min-w-0">
          {title && <p className="font-semibold text-ax-text">{title}</p>}
          <p className="text-ax-text-subtle">{message}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="subtle" size="sm" disabled={busy} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="button" variant={confirmVariant} size="sm" disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
