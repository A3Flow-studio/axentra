import { useTranslation } from 'react-i18next';

export function Spinner({
  size = 16,
  label,
}: {
  size?: number;
  label?: string;
}) {
  const { t } = useTranslation();
  const resolvedLabel = label || t('portal.loading');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label={resolvedLabel}
      className="shrink-0 animate-spin"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2.5"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="h-44 rounded-[22px] border border-[#E2E8F0] bg-white p-5 opacity-70"
    >
      <div className="flex items-center justify-between">
        <div className="h-4 w-36 rounded bg-[#E2E8F0]" />
        <div className="h-8 w-8 rounded-full bg-[#F1F5F9]" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-[#F1F5F9]" />
        <div className="h-3 w-4/5 rounded bg-[#F1F5F9]" />
      </div>
      <div className="mt-8 flex items-center justify-between">
        <div className="h-6 w-24 rounded-full bg-[#F1F5F9]" />
        <div className="h-7 w-16 rounded-full bg-[#E2E8F0]" />
      </div>
    </div>
  );
}
