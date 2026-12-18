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
    'inline-flex items-center justify-center gap-1.5 rounded-[4px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent focus-visible:ring-offset-1 focus-visible:ring-offset-ax-surface disabled:cursor-not-allowed disabled:bg-ax-disabled-bg disabled:text-ax-disabled-text disabled:border-transparent';

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 px-2.5 text-xs',
    md: 'h-9 px-3 text-sm',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-ax-accent text-ax-on-accent hover:bg-ax-accent-hover active:bg-ax-accent-active',
    secondary:
      'border border-ax-border-control bg-ax-surface text-ax-text hover:bg-ax-subtle active:bg-ax-sunken',
    subtle: 'bg-transparent text-ax-text-subtle hover:bg-ax-hover hover:text-ax-text',
    danger: 'bg-ax-danger text-ax-on-danger hover:bg-ax-danger-hover active:bg-ax-danger-active',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
