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
      className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#CCE0FF] bg-[#E9F2FF] px-3.5 py-2.5 text-xs text-[#172B4D]"
    >
      <div className="flex items-center gap-2">
        <IconShield size={15} className="text-[#0C66E4]" />
        <span>
          Previewing client portal visibility as <strong className="font-semibold">{orgName}</strong>.
        </span>
      </div>
      <span className="text-[#44546F]">
        {mode === 'url'
          ? 'Simulated locally from last synced audience rules'
          : 'Uses the same audience filter as live portal'}
      </span>
    </div>
  );
}
