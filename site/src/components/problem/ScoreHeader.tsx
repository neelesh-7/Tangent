import type { ReactNode } from 'react'
import { ProgressRing } from '../ui/ProgressRing'
import { cx } from '../ui/cx'
import { ClockIcon } from '../ui/Icon'
import { formatDuration, percent } from './format'

function scoreHeadline(pct: number): string {
  if (pct >= 90) return 'Excellent work'
  // non-breaking spaces keep the dash from starting a line
  if (pct >= 70) return 'Nice — solid work'
  if (pct >= 40) return 'Good effort — keep going'
  return 'A tough set — let’s fix it'
}

export interface ScoreHeaderProps {
  eyebrow: ReactNode
  correct: number
  total: number
  timeSec: number
  /** "of 20:00" for quizzes */
  timeNote?: ReactNode
  /** quizzes: score in marks ("17/20 (85%)") instead of questions correct */
  marks?: { earned: number; possible: number }
  /** shown next to the score line, e.g. the Ontario level badge */
  badge?: ReactNode
  /** extra line under the headline */
  children?: ReactNode
  className?: string
}

/** Big score ring + headline + score (questions correct, or marks) and time used. */
export function ScoreHeader({ eyebrow, correct, total, timeSec, timeNote, marks, badge, children, className }: ScoreHeaderProps) {
  const pct = marks ? percent(marks.earned, marks.possible) : percent(correct, total)
  return (
    <div className={cx('flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:gap-7 sm:text-left', className)}>
      <ProgressRing
        value={pct}
        size={132}
        thickness={10}
        tone={pct >= 70 ? 'success' : pct >= 40 ? 'accent' : 'brand'}
        label={`Score ${pct}%`}
        className="animate-pop-in motion-reduce:animate-none"
      >
        <span className="font-display text-4xl font-extrabold tabular-nums text-ink">
          {pct}
          <span className="text-xl font-bold text-muted">%</span>
        </span>
      </ProgressRing>
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-bold uppercase tracking-[0.08em] text-muted">{eyebrow}</p>
        <h2 className="text-3xl font-extrabold text-ink sm:text-4xl">{scoreHeadline(pct)}</h2>
        {marks ? (
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:justify-start">
            {/* the ring already shows the percentage */}
            <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
              {marks.earned}/{marks.possible} <span className="text-lg font-bold text-muted">marks</span>
            </span>
            {badge}
          </p>
        ) : null}
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-base text-muted sm:justify-start">
          <span>
            <strong className="font-semibold text-ink tabular-nums">
              {correct} of {total}
            </strong>{' '}
            {marks ? `question${total === 1 ? '' : 's'} fully correct` : 'correct'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon size={16} />
            <span className="tabular-nums">{formatDuration(timeSec)}</span>
            {timeNote}
          </span>
        </p>
        {!marks && badge ? <div>{badge}</div> : null}
        {children}
      </div>
    </div>
  )
}
