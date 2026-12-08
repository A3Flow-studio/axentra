import type { HTMLAttributes } from 'react';

export type CardTone = 'white' | 'sky' | 'teal' | 'sand' | 'dashed';

type CardProps = HTMLAttributes<HTMLDivElement> & {
  tone?: CardTone;
};

export function Card({ tone = 'white', className = '', ...props }: CardProps) {
  const tones: Record<CardTone, string> = {
    white: 'border border-[#E2E8F0] bg-white',
    sky: 'border border-[#C7DCFE] bg-[#DCEBFE]/65',
    teal: 'border border-[#99F6E4] bg-[#CCFBF1]/65',
    sand: 'border border-[#FDE68A] bg-[#FEF3C7]/75',
    dashed: 'border border-dashed border-[#CBD5E1] bg-white',
  };

  return (
    <div
      className={`rounded-[20px] ${tones[tone]} ${className}`}
      {...props}
    />
  );
}
