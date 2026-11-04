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

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-2 text-muted border-line',
  brand: 'bg-brand-50 text-brand-ink border-brand-100',
  accent: 'bg-accent-soft text-accent-ink border-transparent',
  success: 'bg-success-soft text-success border-transparent',
  danger: 'bg-danger-soft text-danger border-transparent',
  warning: 'bg-warning-soft text-warning border-transparent',
  outline: 'bg-transparent text-muted border-line-strong',
}

const sizes = {
  sm: 'h-5 px-1.5 text-[0.7rem] gap-1',
  md: 'h-6 px-2 text-xs gap-1.5',
} as const

/** Small status label: "Coming soon", "MCV4U", "Best 90%". */
export function Badge({ tone = 'neutral', size = 'md', icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full border font-semibold leading-none tracking-wide whitespace-nowrap',
        tones[tone],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </span>
  )
}
