import type { ReactNode } from 'react'
import { ProgressRing } from '../ui/ProgressRing'
import { cx } from '../ui/cx'
import { ClockIcon } from '../ui/Icon'
import { formatDuration, percent } from './format'

function scoreHeadline(pct: number): string {
  if (pct >= 90) return 'Excellent work'
  // non-breaking spaces keep the dash from starting a line
  if (pct >= 70) return 'Solid work'
  if (pct >= 40) return 'Good effort, keep going'
  return 'A tough set. Let’s review it'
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

/**
 * The results header in the page grammar: the eyebrow in the left column and the score ring under it
 * from 768 px (stacked on phones), the headline in the large size, then the score (questions correct,
 * or marks) and the time used.
 */
export function ScoreHeader({ eyebrow, correct, total, timeSec, timeNote, marks, badge, children, className }: ScoreHeaderProps) {
  const pct = marks ? percent(marks.earned, marks.possible) : percent(correct, total)
  // the arc keeps 3:1 against its line-strong track in every theme, in SkillBreakdown's bar colours:
  // the success mark from 70%, the warning mark from 40%, white below (the accent tone is near-black
  // in grey, 2.1:1 on the track)
  const tone = pct >= 70 ? 'success' : pct >= 40 ? 'warning' : 'brand'
  return (
    <div className={cx('grid grid-cols-1 gap-x-col-gap gap-y-5 md:grid-cols-[var(--left-col)_minmax(0,1fr)]', className)}>
      <div className="flex items-center gap-5 md:flex-col md:items-start">
        <ProgressRing
          value={pct}
          size={112}
          thickness={8}
          tone={tone}
          label={`Score ${pct}%`}
          className="animate-pop-in motion-reduce:animate-none md:order-2"
        >
          <span className="text-[2rem] leading-none font-medium tabular-nums text-ink">
            {pct}
            <span className="text-lg text-muted">%</span>
          </span>
        </ProgressRing>
        <p className="text-body font-medium text-muted md:order-1">{eyebrow}</p>
      </div>
      <div className="min-w-0 space-y-3">
        <h2 className="text-large text-ink">{scoreHeadline(pct)}</h2>
        {marks ? (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-medium tabular-nums text-ink">
              {marks.earned}/{marks.possible} <span className="text-muted">({pct}%)</span>
            </span>
            {badge}
          </p>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted">
          <span>
            <strong className="font-medium text-ink tabular-nums">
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
