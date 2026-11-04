import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

const base =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out ' +
  'active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-600 text-on-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(20_22_31/0.18)] hover:bg-brand-700',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50 hover:text-brand-ink',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-danger text-on-brand hover:brightness-95 dark:text-canvas',
  accent: 'bg-accent-400 text-ink hover:bg-accent-500 dark:text-canvas',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-lg px-3 text-sm',
  md: 'h-11 rounded-xl px-4 text-[0.95rem]',
  lg: 'h-13 rounded-xl px-6 text-base',
  icon: 'size-11 rounded-xl',
  'icon-sm': 'size-9 rounded-lg',
}

/** Class string for a button look, for elements that can't use <Button>. */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  block,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string } = {}): string {
  return cx(base, variants[variant], sizes[size], block && 'w-full', className)
}
