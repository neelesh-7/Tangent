// Segmented bar + % for a unit/course MasterySummary.
import type { CSSProperties } from 'react'
import type { MasterySummary } from '../../lib/progress/selectors'
import { plural } from './format'
import { MasteryLegend } from './MasteryLegend'
import { ATTEMPTED_STRIPES, LEVEL_FILL, LEVELS_HIGH_TO_LOW, describeCounts } from './masteryLevels'
import { cx } from './styles'

export interface MasteryBarProps {
  summary: MasterySummary
  label?: string
  /** show the colour key (with counts) under the bar */
  showLegend?: boolean
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Attempted skills earn no mastery points, so their part of the bar is a
 * light hatched tint rather than a solid fill, and a bar at 0 % with skills
 * attempted says so in words (a full-looking bar next to "0%" read as a bug).
 */
export function MasteryBar({ summary, label, showLegend = false, size = 'md', className }: MasteryBarProps) {
  const { pct, counts, totalSkills } = summary
  const attempted = counts.attempted
  const onlyAttempted = pct === 0 && attempted > 0
  const description = `${label ? `${label}: ` : ''}${pct}% mastery. ${describeCounts(counts)}.${attempted > 0 ? ' Attempted skills earn mastery points once they reach Familiar.' : ''}`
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
    <span aria-hidden="true" className={cx('shrink-0 font-semibold tabular-nums', onlyAttempted ? 'text-muted' : 'text-ink')}>
      {pct}%
    </span>
  )

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 truncate font-medium text-ink">{label}</span>
          {pctText}
        </div>
      ) : null}
      {label ? (
        bar
      ) : (
        <div className="flex items-center gap-3 text-sm">
          {bar}
          <span className="w-10 shrink-0 text-right">{pctText}</span>
        </div>
      )}
      {onlyAttempted && size === 'md' ? (
        <p aria-hidden="true" className="mt-1.5 text-xs text-muted">
          {plural(attempted, 'skill')} attempted. Mastery starts at Familiar (70%+ on a practice set).
        </p>
      ) : null}
      {showLegend ? <MasteryLegend counts={counts} className="mt-3" /> : null}
    </div>
  )
}
