import type { ComponentPropsWithoutRef, Ref } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'danger';
export type ButtonSize = 'sm' | 'md';

type ButtonProps = ComponentPropsWithoutRef<'button'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ref,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium transition-[background-color,color,border-color,transform] duration-150 ease-[var(--ax-ease)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent focus-visible:ring-offset-1 focus-visible:ring-offset-ax-surface disabled:cursor-not-allowed disabled:active:scale-100 disabled:bg-ax-disabled-bg disabled:text-ax-disabled-text disabled:border-transparent';

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-4 text-sm',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-ax-accent text-ax-on-accent hover:bg-ax-accent-hover active:bg-ax-accent-active',
    secondary:
      'border border-ax-border bg-ax-surface text-ax-text shadow-[var(--ax-shadow-control)] hover:bg-ax-subtle active:bg-ax-sunken',
    subtle: 'bg-transparent text-ax-text-subtle hover:bg-ax-hover hover:text-ax-text',
    danger: 'bg-ax-danger text-ax-on-danger hover:bg-ax-danger-hover active:bg-ax-danger-active',
  };

  return (
    <button
      ref={ref}
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
