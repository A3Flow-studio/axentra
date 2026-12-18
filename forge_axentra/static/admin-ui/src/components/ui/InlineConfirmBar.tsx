import { Button } from './Button';
import { IconAlert } from './Icons';

interface InlineConfirmBarProps {
  title?: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  busy?: boolean;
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
  onConfirm,
  onCancel,
}: InlineConfirmBarProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#F5CD47] bg-[#FFF7D6] px-3.5 py-2.5 text-xs text-[#172B4D]"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <IconAlert size={16} className="mt-0.5 shrink-0 text-[#974F0C]" />
        <div className="min-w-0">
          {title && <p className="font-semibold text-[#172B4D]">{title}</p>}
          <p className="text-[#44546F]">{message}</p>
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
