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

/**
 * How far along a started lesson is, for its ring: half for the video (by how much is watched), half
 * for its practice (a finished set fills it, a started one half of it). Never under 8 %, so a just
 * started lesson still shows an arc.
 */
function lessonRingValue(status: LessonStatus): number {
  const practice = status.practiceBest !== null ? 100 : status.practiceStarted ? 50 : 0
  return Math.max(8, Math.round((status.videoPct + practice) / 2))
}

/**
 * "In progress: 40% watched · practice best 80%": what the ring stands for, in words. A lesson only
 * started through a test or a review says "some questions answered".
 */
function inProgressLabel(status: LessonStatus): string {
  const parts: string[] = []
  if (status.videoPct > 0) parts.push(`${status.videoPct}% watched`)
  if (status.practiceBest !== null) parts.push(`practice best ${Math.round(status.practiceBest)}%`)
  else if (status.practiceStarted) parts.push('practice started')
  return `${labels['in-progress']}: ${parts.length > 0 ? parts.join(' · ') : 'some questions answered'}`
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
    return (
      <ProgressRing value={lessonRingValue(status)} size={size} thickness={3.5} label={inProgressLabel(status)}>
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
