import { IconShield } from './ui/Icons';

export function PreviewModeBanner({
  orgName,
  mode = 'search',
}: {
  orgName: string;
  mode?: 'search' | 'url';
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-ax-accent-border bg-ax-accent-subtle px-3.5 py-2.5 text-xs text-ax-text"
    >
      <div className="flex items-center gap-2">
        <IconShield size={15} className="text-ax-accent" />
        <span>
          Previewing client portal visibility as <strong className="font-semibold">{orgName}</strong>.
        </span>
      </div>
      <span className="text-ax-text-subtle">
        {mode === 'url'
          ? 'Simulated locally from last synced audience rules'
          : 'Uses the same audience filter as live portal'}
      </span>
    </div>
  );
}
