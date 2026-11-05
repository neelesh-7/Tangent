/**
 * Class-string helpers shared by the progress + account components. Colours,
 * shadows and press states match the UI kit's Button (src/components/ui);
 * these differ only in allowing long labels to wrap on narrow screens.
 */
import { cx } from '../ui/cx'

export { cx }

export type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline'
export type ButtonSize = 'sm' | 'md'

const base =
  'inline-flex max-w-full select-none items-center justify-center gap-2 text-center font-semibold ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-px ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ' +
  'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50'

const tones: Record<ButtonTone, string> = {
  primary:
    'bg-brand-600 text-on-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(20_22_31/0.18)] hover:bg-brand-700',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50 hover:text-brand-ink',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-danger text-on-brand hover:brightness-95 dark:text-canvas',
  'danger-outline': 'border border-danger/40 bg-surface text-danger hover:border-danger hover:bg-danger-soft',
}

const sizes: Record<ButtonSize, string> = {
  // 44 px on touch screens (WCAG 2.5.5), 36 px for a mouse
  sm: 'min-h-9 pointer-coarse:min-h-11 rounded-lg px-3 text-sm',
  md: 'min-h-11 rounded-xl px-4 text-[0.95rem]',
}

export function buttonClass(tone: ButtonTone = 'primary', size: ButtonSize = 'md', extra?: string): string {
  return cx(base, tones[tone], sizes[size], extra)
}

export const cardClass = 'rounded-card border border-line bg-surface shadow-card'

/**
 * A tinted card. `cx` doesn't merge Tailwind classes, so adding a background
 * to `cardClass` loses to its bg-surface; use this instead.
 */
export function tintedCardClass(tone: 'brand' | 'accent'): string {
  return tone === 'brand'
    ? 'rounded-card border border-brand-200 bg-brand-50 shadow-card dark:border-brand-100'
    : 'rounded-card border border-accent-400/60 bg-accent-soft shadow-card'
}

export const inputClass =
  'block min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-base text-ink placeholder:text-faint ' +
  'transition-colors focus:border-brand-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ' +
  'aria-invalid:border-danger'

export const sectionTitleClass = 'font-display text-xl font-semibold tracking-tight text-ink'
