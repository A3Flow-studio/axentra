import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function LineSvg({ size = 18, children, className = '', ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...props}
    >
      {children}
    </svg>
  );
}

export function AxentraMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="8" fill="#315CEB" />
      <path d="M10 7.5H7.2V20.5H10" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 7.5H20.8V20.5H18" stroke="#37C9D0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

export const IconHome = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5Z" />
  </LineSvg>
);

export const IconBook = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
  </LineSvg>
);

export const IconSearch = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="11" cy="11" r="7.5" />
    <path d="m20.5 20.5-3.8-3.8" />
  </LineSvg>
);

export const IconSparkles = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
  </LineSvg>
);

export const IconInbox = (p: IconProps) => (
  <LineSvg {...p}>
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
  </LineSvg>
);

export const IconUser = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </LineSvg>
);

export const IconShield = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    <path d="m9 12 2 2 4-4" />
  </LineSvg>
);

export const IconArrowUpRight = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M7 17 17 7M7 7h10v10" />
  </LineSvg>
);

export const IconChevronRight = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="m9 18 6-6-6-6" />
  </LineSvg>
);

export const IconChevronDown = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="m6 9 6 6 6-6" />
  </LineSvg>
);

export const IconPlus = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M12 5v14M5 12h14" />
  </LineSvg>
);

export const IconMail = (p: IconProps) => (
  <LineSvg {...p}>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-10 6L2 7" />
  </LineSvg>
);

export const IconAlertCircle = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </LineSvg>
);

export const IconCheckCircle = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m9 12 2 2 4-4" />
  </LineSvg>
);

export const IconGlobe = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </LineSvg>
);

export const IconSliders = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4" />
  </LineSvg>
);

export const IconLogOut = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </LineSvg>
);

export const IconClock = (p: IconProps) => (
  <LineSvg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </LineSvg>
);

export const IconBuilding = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
    <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4" />
  </LineSvg>
);

export const IconX = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </LineSvg>
);

export const IconSend = (p: IconProps) => (
  <LineSvg {...p}>
    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
  </LineSvg>
);
