// One small square per skill, coloured by mastery level (Khan-style).
import type { MasteryLevel } from '../../lib/progress/types'
import { LEVEL_LABEL, LEVEL_SWATCH, countLevels, describeCounts } from './masteryLevels'
import { cx } from './styles'

export interface MasterySquaresProps {
  levels: MasteryLevel[]
  size?: 'sm' | 'md'
  /** per-square names (e.g. skill titles) for the hover tooltip */
  labels?: string[]
  className?: string
}

const SIZE = { sm: 'size-3 rounded-[3px]', md: 'size-[18px] rounded-[4px]' } as const

export function MasterySquares({ levels, size = 'sm', labels, className }: MasterySquaresProps) {
  if (levels.length === 0) return null
  return (
    <span role="img" aria-label={describeCounts(countLevels(levels))} className={cx('inline-flex flex-wrap items-center gap-1', className)}>
      {levels.map((level, i) => (
        <span
          key={i}
          title={labels?.[i] ? `${labels[i]}: ${LEVEL_LABEL[level]}` : LEVEL_LABEL[level]}
          className={cx('inline-block shrink-0', SIZE[size], LEVEL_SWATCH[level])}
        />
      ))}
    </span>
  )
}
