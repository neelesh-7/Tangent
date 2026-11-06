// Ontario achievement level (Growing Success) for a test or exam score: R, 1, 2, 3, 4.
import type { OntarioLevel } from '../../lib/progress/selectors'
import { LEVEL_BAND, levelText } from './ontarioLevels'
import { cx } from './styles'

const TONE: Record<OntarioLevel, string> = {
  R: 'bg-danger-soft text-danger',
  '1': 'bg-warning-soft text-warning',
  '2': 'bg-accent-soft text-accent-ink',
  '3': 'bg-success-soft text-success',
  '4': 'bg-success text-on-brand dark:text-canvas',
}

export function OntarioLevelBadge({ level, size = 'md', className }: { level: OntarioLevel; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      title={`${levelText(level)}: ${LEVEL_BAND[level]}`}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap tabular-nums',
        size === 'sm' ? 'h-5 px-2 text-[0.7rem]' : 'h-6 px-2.5 text-xs',
        TONE[level],
        className,
      )}
    >
      {levelText(level)}
    </span>
  )
}
