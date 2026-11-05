import type { ReactNode } from 'react'
import { cardClass, cx, tintedCardClass } from './styles'

export interface StatCardProps {
  label: string
  value: ReactNode
  /** small text after the value, e.g. "min" */
  unit?: string
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'default' | 'accent'
  className?: string
}

/** One headline number. Render inside a <dl> (it outputs a dt/dd pair). */
export function StatCard({ label, value, unit, hint, icon, tone = 'default', className }: StatCardProps) {
  return (
    <div className={cx(tone === 'accent' ? tintedCardClass('accent') : cardClass, 'flex flex-col gap-1 p-4', className)}>
      <dt className="flex items-center gap-1.5 text-sm font-medium text-muted">
        {icon ? <span className={tone === 'accent' ? 'text-accent-ink' : 'text-faint'}>{icon}</span> : null}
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
