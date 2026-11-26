import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export type BadgeTone = 'neutral' | 'brand' | 'accent' | 'success' | 'danger' | 'warning' | 'outline'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  size?: 'sm' | 'md'
  /** small icon before the label */
  icon?: ReactNode
  children?: ReactNode
}

/**
 * Tinted pills (the text at 4.5:1 on its own fill, ui/kit.test.ts) and one outline pill (the text
 * colour on whatever page or panel is behind it, with a form-field border at 3:1). The hue badges
 * carry a faint ring in their mark colour so right, wrong and warning read apart in grey too.
 */
const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'border-line-strong bg-surface-2 text-muted',
  brand: 'border-brand-200 bg-brand-50 text-brand-ink dark:border-brand-100',
  accent: 'border-transparent bg-accent-soft text-accent-ink',
  success: 'border-success-mark/50 bg-success-soft text-success',
  danger: 'border-danger-mark/50 bg-danger-soft text-danger',
  warning: 'border-warning-mark/50 bg-warning-soft text-warning',
  outline: 'border-field bg-transparent text-ink',
}

const sizes = {
  sm: 'h-5 px-2 text-[0.72rem] gap-1',
  md: 'h-6 px-2.5 text-[0.8rem] gap-1.5',
} as const

/** Small status label: "Coming soon", "Extension", "Best 90%". */
export function Badge({ tone = 'neutral', size = 'md', icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cx('inline-flex shrink-0 items-center rounded-full border font-medium leading-none whitespace-nowrap', BADGE_TONES[tone], sizes[size], className)}
      {...rest}
    >
      {icon}
      {children}
    </span>
  )
}
