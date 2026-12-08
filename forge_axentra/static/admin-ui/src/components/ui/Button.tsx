import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-[6px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-[#DCE3EF] disabled:text-[#5B6784]';

  const sizes: Record<ButtonSize, string> = {
    sm: 'min-h-9 px-3 py-1.5 text-xs',
    md: 'min-h-11 px-[18px] py-2.5 text-sm',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-[#315CEB] text-white hover:bg-[#244BD1]',
    secondary: 'border border-[#DCE3EF] bg-white text-[#315CEB] hover:bg-[#F4F7FB]',
    ghost: 'text-[#5B6784] hover:bg-[#F4F7FB] hover:text-[#101C36]',
    danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
