import type { MasteryLevel } from '../../lib/progress/types'
import { LEVEL_LABEL, LEVEL_SWATCH, LEVELS_HIGH_TO_LOW } from './masteryLevels'
import { cx } from './styles'

export interface MasteryLegendProps {
  /** show a count after each label */
  counts?: Record<MasteryLevel, number>
  className?: string
}

/** Key for the mastery colours, optionally with how many skills sit at each level. */
export function MasteryLegend({ counts, className }: MasteryLegendProps) {
  return (
    <ul className={cx('flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted', className)} aria-label="Mastery levels">
      {LEVELS_HIGH_TO_LOW.map((level) => (
        <li key={level} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cx('inline-block size-3 rounded-[3px]', LEVEL_SWATCH[level])} />
          <span>
            {LEVEL_LABEL[level]}
            {counts ? <span className="ml-1 font-semibold tabular-nums text-ink">{counts[level]}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}
