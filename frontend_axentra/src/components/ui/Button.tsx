import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'navy' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'icon';
export type ButtonRounded = 'md' | 'full';

export function buttonClassName({
  variant = 'primary',
  size = 'md',
  rounded = 'md',
  className = '',
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  rounded?: ButtonRounded;
  className?: string;
} = {}): string {
  const radius = rounded === 'full' ? 'rounded-full' : 'rounded-[10px]';

  const base =
    `inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-[#E2E8F0] disabled:text-[#5B6784] ${radius}`;

  const sizes: Record<ButtonSize, string> = {
    sm: 'min-h-9 px-3.5 py-1.5 text-xs',
    md: 'min-h-11 px-4 py-2.5 text-sm',
    icon: 'h-10 w-10 p-0',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-[#315CEB] text-white hover:bg-[#244BD1]',
    navy: 'bg-[#101C36] text-white hover:bg-[#1B2B4B]',
    secondary: 'border border-[#8592A6] bg-white text-[#101C36] hover:bg-[#F1F5F9]',
    ghost: 'text-[#5B6784] hover:bg-[#F1F5F9] hover:text-[#101C36]',
  };

  return `${base} ${sizes[size]} ${variants[variant]} ${className}`.trim();
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  rounded?: ButtonRounded;
};

export function Button({
  variant = 'primary',
  size = 'md',
  rounded = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, rounded, className })}
      {...props}
    />
  );
}
