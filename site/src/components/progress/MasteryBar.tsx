// Segmented bar + "X of Y skills Proficient or higher" + % for a unit/course MasterySummary.
import type { CSSProperties } from 'react'
import type { MasterySummary } from '../../lib/progress/selectors'
import { MasteryLegend } from './MasteryLegend'
import { ATTEMPTED_STRIPES, LEVEL_FILL, LEVELS_HIGH_TO_LOW, describeCounts, proficientLine } from './masteryLevels'
import { cx } from './styles'

export interface MasteryBarProps {
  summary: MasterySummary
  /** heading above the bar, e.g. "Course mastery" or "Unit 1: Derivatives" */
  label?: string
  /** show the colour key (with counts) under the bar */
  showLegend?: boolean
  size?: 'sm' | 'md'
  className?: string
}

/**
 * The % is skills at Proficient or Mastered ÷ all skills in ready lessons.
 * The bar keeps one segment per level (attempted is a light hatch, so
 * "started, not there yet" never reads as a solid fill).
 */
export function MasteryBar({ summary, label, showLegend = false, size = 'md', className }: MasteryBarProps) {
  const { pct, counts, totalSkills } = summary
  // Older callers may hand a summary without the count; derive it.
  const count = summary.proficientOrHigher ?? counts.proficient + counts.mastered
  const line = proficientLine({ proficientOrHigher: count, totalSkills })
  const description = `${label ? `${label}: ` : ''}${line} (${pct}%). ${describeCounts(counts)}.`
  const filled = LEVELS_HIGH_TO_LOW.filter((l) => l !== 'not-started' && counts[l] > 0)

  const bar = (
    <div
      role="img"
      aria-label={description}
      className={cx('flex w-full gap-px overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset', size === 'sm' ? 'h-1.5' : 'h-2.5')}
    >
      {totalSkills > 0
        ? filled.map((level) => {
            const style: CSSProperties = { width: `${(counts[level] / totalSkills) * 100}%` }
            if (level === 'attempted') style.backgroundImage = ATTEMPTED_STRIPES
            return <span key={level} className={cx('h-full first:rounded-l-full', LEVEL_FILL[level])} style={style} />
          })
        : null}
    </div>
  )

  const pctText = (
    <span aria-hidden="true" className={cx('shrink-0 font-semibold tabular-nums', count === 0 ? 'text-muted' : 'text-ink')}>
      {pct}%
    </span>
  )

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0">
          {label ? <span className="block truncate font-medium text-ink">{label}</span> : null}
          <span aria-hidden="true" className={cx('block', label ? 'text-xs text-muted' : 'font-medium text-ink')}>
            {line}
          </span>
        </span>
        {pctText}
      </div>
      {bar}
      {showLegend ? <MasteryLegend counts={counts} className="mt-3" /> : null}
    </div>
  )
}
