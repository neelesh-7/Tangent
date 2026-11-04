// Segmented bar + % for a unit/course MasterySummary.
import type { MasterySummary } from '../../lib/progress/selectors'
import { MasteryLegend } from './MasteryLegend'
import { LEVEL_FILL, LEVELS_HIGH_TO_LOW, describeCounts } from './masteryLevels'
import { cx } from './styles'

export interface MasteryBarProps {
  summary: MasterySummary
  label?: string
  /** show the colour key (with counts) under the bar */
  showLegend?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function MasteryBar({ summary, label, showLegend = false, size = 'md', className }: MasteryBarProps) {
  const { pct, counts, totalSkills } = summary
  const description = `${label ? `${label}: ` : ''}${pct}% mastery. ${describeCounts(counts)}.`
  const filled = LEVELS_HIGH_TO_LOW.filter((l) => l !== 'not-started' && counts[l] > 0)

  const bar = (
    <div
      role="img"
      aria-label={description}
      className={cx('flex w-full gap-px overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset', size === 'sm' ? 'h-1.5' : 'h-2.5')}
    >
      {totalSkills > 0
        ? filled.map((level) => (
            <span key={level} className={cx('h-full first:rounded-l-full', LEVEL_FILL[level])} style={{ width: `${(counts[level] / totalSkills) * 100}%` }} />
          ))
        : null}
    </div>
  )

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 truncate font-medium text-ink">{label}</span>
          <span aria-hidden="true" className="shrink-0 font-semibold tabular-nums text-ink">
            {pct}%
          </span>
        </div>
      ) : null}
      {label ? (
        bar
      ) : (
        <div className="flex items-center gap-3">
          {bar}
          <span aria-hidden="true" className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
            {pct}%
          </span>
        </div>
      )}
      {showLegend ? <MasteryLegend counts={counts} className="mt-3" /> : null}
    </div>
  )
}
