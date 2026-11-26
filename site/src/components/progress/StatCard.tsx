import type { ReactNode } from 'react'
import { cardClass, cx } from './styles'

export interface StatCardProps {
  label: string
  value: ReactNode
  /** small text after the value, e.g. "min" */
  unit?: string
  hint?: ReactNode
  icon?: ReactNode
  /** the column variant only: the accent tone draws its top line 2 px thick (the weekly streak) */
  tone?: 'default' | 'accent'
  /**
   * "card" (the default, the admin dashboard's tiles): a flat panel. "column" (My progress): one of
   * a row of columns in the imdday grammar, a 1 px line above, the label, then the number in the
   * medium size.
   */
  variant?: 'card' | 'column'
  className?: string
}

/** One headline number. Render inside a <dl> (it outputs a dt/dd pair). */
export function StatCard({ label, value, unit, hint, icon, tone = 'default', variant = 'card', className }: StatCardProps) {
  if (variant === 'column') {
    return (
      <div className={cx('flex min-w-0 flex-col gap-2 pt-4', tone === 'accent' ? 'border-t-2 border-brand-600' : 'border-t border-line', className)}>
        <dt className="flex items-center gap-2 text-body text-muted">
          {icon ? <span className="shrink-0 text-ink">{icon}</span> : null}
          {label}
        </dt>
        <dd className="text-medium text-ink tabular-nums [overflow-wrap:anywhere]">
          {value}
          {unit ? <span className="ml-1.5 text-body font-normal tracking-normal text-muted">{unit}</span> : null}
        </dd>
        {hint ? <dd className="text-sm text-muted">{hint}</dd> : null}
      </div>
    )
  }
  return (
    <div className={cx(cardClass, 'flex flex-col gap-1 p-4', className)}>
      <dt className="flex items-center gap-1.5 text-sm font-medium text-muted">
        {icon ? <span className="text-faint">{icon}</span> : null}
        {label}
      </dt>
      <dd className="font-display text-2xl font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">
        {value}
        {unit ? <span className="ml-1 font-sans text-base font-medium text-muted">{unit}</span> : null}
      </dd>
      {hint ? <dd className="text-xs text-muted">{hint}</dd> : null}
    </div>
  )
}
