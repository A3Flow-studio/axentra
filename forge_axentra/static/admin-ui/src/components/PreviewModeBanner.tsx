import { IconShield } from './ui/Icons';

export function PreviewModeBanner({ orgName }: { orgName: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-[#101C36] px-4 py-3 text-sm text-white shadow-[0_1px_2px_rgba(16,28,54,0.08)]"
    >
      <div className="flex items-center gap-2.5">
        <IconShield size={16} className="text-[#37C9D0]" />
        <span>
          Preview mode active — viewing portal as <strong className="font-semibold text-[#37C9D0]">{orgName}</strong>
        </span>
      </div>
      <span className="text-xs text-[#DCE3EF]">Enforced by single audience filter</span>
    </div>
  );
}
