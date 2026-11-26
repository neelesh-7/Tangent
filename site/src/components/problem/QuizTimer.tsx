import { useEffect, useRef, useState } from 'react'
import { cx } from '../ui/cx'
import { AlertIcon, ClockIcon } from '../ui/Icon'
import { formatClock, formatDurationSpoken } from './format'

const WARNINGS = [300, 60] as const

export interface QuizTimerProps {
  remainingSec: number
  limitSec: number
  className?: string
}

/**
 * Countdown pill. At 5 minutes it fills with the warning mark and at 1 minute with the danger mark
 * (near-black text on both), and its clock turns into a warning sign, so the change never rests on
 * colour alone; both moments are announced to screen readers (once each).
 */
export function QuizTimer({ remainingSec, limitSec, className }: QuizTimerProps) {
  const [announcement, setAnnouncement] = useState('')
  // thresholds already behind us when the timer first renders (e.g. after a refresh) stay silent
  const announced = useRef<Set<number>>(new Set(WARNINGS.filter((t) => remainingSec < t - 5)))

  useEffect(() => {
    for (const t of WARNINGS) {
      if (remainingSec <= t && remainingSec > 0 && !announced.current.has(t)) {
        announced.current.add(t)
        setAnnouncement(t === 60 ? '1 minute left.' : `${t / 60} minutes left.`)
      }
    }
  }, [remainingSec])

  const level = remainingSec <= 60 ? 'danger' : remainingSec <= 300 ? 'warning' : 'normal'
  const shown = Math.ceil(remainingSec)

  return (
    <>
      <div
        role="timer"
        aria-label={`Time left: ${formatDurationSpoken(shown)} of ${formatDurationSpoken(limitSec)}`}
        data-level={level}
        className={cx(
          'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 font-mono text-[1.05rem] font-semibold tabular-nums transition-colors duration-300',
          level === 'normal' && 'border-field text-ink',
          level === 'warning' && 'border-warning-mark bg-warning-mark text-on-mark',
          level === 'danger' && 'border-danger-mark bg-danger-mark text-on-mark',
          className,
        )}
      >
        {level === 'normal' ? <ClockIcon size={17} /> : <AlertIcon size={17} />}
        <span aria-hidden="true">{formatClock(shown)}</span>
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </>
  )
}
