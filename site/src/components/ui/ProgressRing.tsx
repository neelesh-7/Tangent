import type { ReactNode } from 'react'
import { cx } from './cx'

export interface ProgressRingProps {
  /** 0..100 */
  value: number
  /** px; default 40 */
  size?: number
  /** stroke width in px; default 4 */
  thickness?: number
  tone?: 'brand' | 'success' | 'accent' | 'warning'
  /** accessible label, e.g. "Video watched" */
  label: string
  /** content in the centre (e.g. a percentage or an icon) */
  children?: ReactNode
  className?: string
}

// marks at 3:1 on the page and both panels; success takes its mark colour (the success text tint is
// a near-white in grey, so a green ring would read as one more white one)
const toneClass = { brand: 'text-brand-500', success: 'text-success-mark', accent: 'text-accent-500', warning: 'text-warning-mark' } as const

/** Circular progress indicator (role="progressbar"). */
export function ProgressRing({ value, size = 40, thickness = 4, tone = 'brand', label, children, className }: ProgressRingProps) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cx('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} className="stroke-line-strong" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cx(toneClass[tone], 'transition-[stroke-dashoffset] duration-500 ease-out', pct === 0 && 'opacity-0')}
        />
      </svg>
      {children ? <span className="absolute inset-0 grid place-items-center text-[0.7rem] font-semibold tabular-nums text-ink">{children}</span> : null}
    </span>
  )
}
