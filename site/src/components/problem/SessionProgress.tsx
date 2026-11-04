import { cx } from '../ui/cx'
import { CheckIcon, ClockIcon, XIcon } from '../ui/Icon'
import { formatMinutes } from './format'

export type DotStatus = 'pending' | 'correct' | 'wrong'

export interface SessionProgressProps {
  statuses: DotStatus[]
  current: number
  /** estimated minutes left (omit to hide) */
  minutesLeft?: number
  className?: string
}

const STATUS_TEXT: Record<DotStatus, string> = { pending: 'not answered yet', correct: 'correct', wrong: 'incorrect' }

/** "Question 3 of 10" + a strip of dots (pending / correct / wrong) + time estimate. */
export function SessionProgress({ statuses, current, minutesLeft, className }: SessionProgressProps) {
  const total = statuses.length
  const small = total > 12
  return (
    <div className={cx('space-y-2.5', className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="font-semibold text-ink" aria-live="polite">
          Question {Math.min(current + 1, total)} <span className="font-normal text-muted">of {total}</span>
        </p>
        {minutesLeft !== undefined && minutesLeft > 0 ? (
          <p className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-muted">
            <ClockIcon size={15} />
            About {formatMinutes(minutesLeft)} left
          </p>
        ) : null}
      </div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Your progress">
        {statuses.map((s, i) => {
          const isCurrent = i === current
          return (
            <li
              key={i}
              className={cx(
                'grid shrink-0 place-items-center rounded-full transition-colors duration-200 motion-reduce:transition-none',
                small ? 'size-5' : 'size-6',
                s === 'correct' && 'bg-success text-surface',
                s === 'wrong' && 'bg-danger text-surface',
                s === 'pending' && !isCurrent && 'border-[1.5px] border-line-strong bg-surface',
                s === 'pending' && isCurrent && 'border-2 border-brand-500 bg-brand-50',
                isCurrent && s !== 'pending' && 'ring-2 ring-brand-500 ring-offset-2 ring-offset-canvas',
              )}
            >
              <span className="sr-only">
                Question {i + 1}: {STATUS_TEXT[s]}
                {isCurrent ? ' (current)' : ''}
              </span>
              {s === 'correct' ? <CheckIcon size={small ? 11 : 13} strokeWidth={3.2} /> : null}
              {s === 'wrong' ? <XIcon size={small ? 10 : 12} strokeWidth={3.2} /> : null}
              {s === 'pending' && isCurrent ? <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-600" /> : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
