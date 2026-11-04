import type { LessonStatus } from '../../lib/progress/selectors'
import { cx } from '../ui/cx'
import { CheckIcon, LockIcon, PlayIcon } from '../ui/Icon'
import { ProgressRing } from '../ui/ProgressRing'
import type { LessonState } from './courseHelpers'

const labels: Record<LessonState, string> = {
  'coming-soon': 'Coming soon',
  'not-started': 'Not started',
  'in-progress': 'In progress',
  complete: 'Complete',
}

/** 40 px status disc at the start of a lesson row. */
export function LessonStatusIcon({ state, status, size = 40 }: { state: LessonState; status: LessonStatus | null; size?: number }) {
  const box = { width: size, height: size }
  if (state === 'complete') {
    return (
      <span style={box} className="grid shrink-0 place-items-center rounded-full bg-success text-surface" role="img" aria-label={labels[state]}>
        <CheckIcon size={size * 0.5} strokeWidth={2.6} />
      </span>
    )
  }
  if (state === 'in-progress' && status) {
    const value = Math.max(status.points, status.videoPct * 0.3, 8)
    return (
      <ProgressRing value={value} size={size} thickness={3.5} label={`${labels[state]}: ${Math.round(status.points)}% mastery`}>
        <PlayIcon size={size * 0.34} className="ml-0.5 text-brand-ink" />
      </ProgressRing>
    )
  }
  return (
    <span
      style={box}
      role="img"
      aria-label={labels[state]}
      className={cx(
        'grid shrink-0 place-items-center rounded-full border-2',
        state === 'coming-soon' ? 'border-dashed border-line-strong text-faint' : 'border-brand-200 text-brand-ink dark:border-brand-800',
      )}
    >
      {state === 'coming-soon' ? <LockIcon size={size * 0.4} /> : <PlayIcon size={size * 0.36} className="ml-0.5" />}
    </span>
  )
}
