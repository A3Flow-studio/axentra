import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'navy' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'icon';
  rounded?: 'md' | 'full';
};

export function Button({
  variant = 'primary',
  size = 'md',
  rounded = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const radius = rounded === 'full' ? 'rounded-full' : 'rounded-[10px]';

  const base =
    `inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-[#E2E8F0] disabled:text-[#5B6784] ${radius}`;

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-9 px-3.5 py-1.5 text-xs',
    md: 'min-h-11 px-4 py-2.5 text-sm',
    icon: 'h-10 w-10 p-0',
  };

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#315CEB] text-white hover:bg-[#244BD1]',
    navy: 'bg-[#101C36] text-white hover:bg-[#1B2B4B]',
    secondary: 'border border-[#E2E8F0] bg-white text-[#101C36] hover:bg-[#F1F5F9]',
    ghost: 'text-[#5B6784] hover:bg-[#F1F5F9] hover:text-[#101C36]',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
