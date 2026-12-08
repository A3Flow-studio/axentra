import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'danger';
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
    'inline-flex items-center justify-center gap-1.5 rounded-[3px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[#091E4208] disabled:text-[#091E424F] disabled:border-transparent';

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 px-2.5 text-xs',
    md: 'h-9 px-3 text-sm',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-[#0C66E4] text-white hover:bg-[#0055CC] active:bg-[#09326C]',
    secondary: 'border border-[#DFE1E6] bg-white text-[#172B4D] hover:bg-[#F7F8F9] active:bg-[#EBECF0]',
    subtle: 'bg-transparent text-[#44546F] hover:bg-[#091E420F] hover:text-[#172B4D]',
    danger: 'bg-[#CA3521] text-white hover:bg-[#AE2E24] active:bg-[#5D1F1A]',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
