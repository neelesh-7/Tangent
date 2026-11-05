import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

const base =
  'relative inline-flex select-none items-center justify-center gap-2 font-semibold ' +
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

// "sm" is 36 px for a mouse but grows to the 44 px touch target on touch screens (WCAG 2.5.5)
const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 pointer-coarse:h-11 rounded-lg px-3 text-sm',
  md: 'h-11 rounded-xl px-4 text-[0.95rem]',
  lg: 'h-13 rounded-xl px-6 text-base',
  icon: 'size-11 rounded-xl',
  'icon-sm': 'size-9 pointer-coarse:size-11 rounded-lg',
}

/** Same sizes for a label that may wrap onto two lines: a minimum height instead of a fixed one. */
const wrapSizes: Record<ButtonSize, string> = {
  sm: 'min-h-9 pointer-coarse:min-h-11 rounded-lg px-3 py-1.5 text-sm',
  md: 'min-h-11 rounded-xl px-4 py-2 text-[0.95rem]',
  lg: 'min-h-13 rounded-xl px-6 py-2.5 text-base',
  icon: 'size-11 rounded-xl',
  'icon-sm': 'size-9 pointer-coarse:size-11 rounded-lg',
}

/**
 * Class string for a button look, for elements that can't use <Button>.
 * `wrap`: the label is long (e.g. "Up next: Practice · The Derivative from First Principles") and
 * may wrap instead of running out of the button on a phone. (Without it the label stays on one line.)
 */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  block,
  wrap,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; wrap?: boolean; className?: string } = {}): string {
  return cx(
    base,
    wrap ? 'min-w-0 max-w-full whitespace-normal text-left [overflow-wrap:anywhere]' : 'whitespace-nowrap',
    variants[variant],
    wrap ? wrapSizes[size] : sizes[size],
    block && 'w-full',
    className,
  )
}
