import type { ReactNode } from 'react';

interface PageHeroBannerProps {
  headingId?: string;
  icon: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  variant?: 'audience' | 'kb' | 'overview';
}

function ScopeGeometryArtwork({ variant }: { variant: 'audience' | 'kb' | 'overview' }) {
  return (
    <svg
      width="240"
      height="88"
      viewBox="0 0 240 88"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none hidden shrink-0 select-none md:block"
    >
      {/* Soft Atlassian blue ambient arc */}
      <circle cx="190" cy="72" r="76" fill="#E9F2FF" fillOpacity="0.85" />
      <circle cx="212" cy="30" r="40" fill="#CCE0FF" fillOpacity="0.45" />

      {/* Layered document cards */}
      <rect x="86" y="16" width="66" height="44" rx="5" fill="#FFFFFF" stroke="#CCE0FF" strokeWidth="1.25" />
      <rect x="95" y="26" width="32" height="4" rx="2" fill="#0C66E4" fillOpacity="0.25" />
      <rect x="95" y="34" width="46" height="3.5" rx="1.75" fill="#DFE1E6" />
      <rect x="95" y="42" width="38" height="3.5" rx="1.75" fill="#DFE1E6" />
      <rect x="95" y="50" width="22" height="4" rx="2" fill="#37C9D0" fillOpacity="0.7" />

      {/* Scope Window bracket frame */}
      <path d="M78 24V12H90" stroke="#0C66E4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M160 52V64H148" stroke="#0C66E4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Shield / Check Accent Node */}
      {variant === 'kb' ? (
        <g transform="translate(158, 22)">
          <rect width="34" height="34" rx="8" fill="#0C66E4" />
          <path d="M11 12h12M11 17h12M11 22h8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : (
        <g transform="translate(158, 20)">
          <path
            d="M17 2L31 7.5V17.5C31 25.5 25 31.8 17 34.5C9 31.8 3 25.5 3 17.5V7.5L17 2Z"
            fill="#0C66E4"
          />
          <path
            d="M11.5 18L15.2 21.7L22.8 14"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

export function PageHeroBanner({
  headingId,
  icon,
  title,
  description,
  actions,
  variant = 'overview',
}: PageHeroBannerProps) {
  return (
    <div className="relative overflow-hidden rounded-[6px] border border-[#DFE1E6] bg-gradient-to-r from-white via-white to-[#F7FAFF] px-5 py-4">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-[#E9F2FF] text-[#0C66E4]">
            {icon}
          </div>
          <div>
            <h1 id={headingId} className="text-xl font-semibold tracking-[-0.015em] text-[#172B4D]">
              {title}
            </h1>
            <p className="mt-0.5 text-sm text-[#44546F]">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {actions && <div className="flex items-center gap-2">{actions}</div>}
          <ScopeGeometryArtwork variant={variant} />
        </div>
      </div>
    </div>
  );
}
