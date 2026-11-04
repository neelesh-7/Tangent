import { useEffect, useRef, useState } from 'react'
import { cx } from '../ui/cx'
import { ClockIcon } from '../ui/Icon'
import { formatClock, formatDurationSpoken } from './format'

const WARNINGS = [300, 60] as const

export interface QuizTimerProps {
  remainingSec: number
  limitSec: number
  className?: string
}

/**
 * Countdown pill. Turns warning-coloured at 5 minutes and danger at 1 minute,
 * and announces both moments to screen readers (once each).
 */
export function QuizTimer({ remainingSec, limitSec, className }: QuizTimerProps) {
  const [announcement, setAnnouncement] = useState('')
  // thresholds already behind us when the timer first renders (e.g. after a refresh) stay silent
  const announced = useRef<Set<number>>(new Set(WARNINGS.filter((t) => remainingSec < t - 5)))

  useEffect(() => {
    for (const t of WARNINGS) {
      if (remainingSec <= t && remainingSec > 0 && !announced.current.has(t)) {
        announced.current.add(t)
        setAnnouncement(t === 60 ? '1 minute left in the quiz.' : `${t / 60} minutes left in the quiz.`)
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
        className={cx(
          'inline-flex h-10 items-center gap-2 rounded-full border px-3.5 font-mono text-[1.05rem] font-semibold tabular-nums transition-colors duration-300',
          level === 'normal' && 'border-line bg-surface text-ink',
          level === 'warning' && 'border-warning/40 bg-warning-soft text-warning',
          level === 'danger' && 'border-danger/40 bg-danger-soft text-danger',
          className,
        )}
      >
        <ClockIcon size={17} />
        <span aria-hidden="true">{formatClock(shown)}</span>
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </>
  )
}
