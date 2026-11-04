import { cx } from '../ui/cx'
import { FlagIcon } from '../ui/Icon'

export interface QuizNavigatorProps {
  count: number
  current: number
  answered: boolean[]
  flagged: boolean[]
  onSelect: (index: number) => void
  className?: string
}

/** Grid of question buttons showing answered / flagged / current. */
export function QuizNavigator({ count, current, answered, flagged, onSelect, className }: QuizNavigatorProps) {
  return (
    <nav aria-label="Questions" className={className}>
      <ol role="list" className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, i) => {
          const isCurrent = i === current
          const states = [answered[i] ? 'answered' : 'not answered', flagged[i] ? 'flagged for review' : null].filter(Boolean).join(', ')
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${i + 1}, ${states}`}
                className={cx(
                  'relative grid size-11 place-items-center rounded-xl border-[1.5px] text-[0.95rem] font-bold tabular-nums transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none',
                  answered[i] ? 'border-brand-200 bg-brand-50 text-brand-ink' : 'border-line-strong bg-surface text-muted hover:border-faint hover:text-ink',
                  isCurrent && 'border-brand-600 ring-2 ring-brand-500/30',
                  isCurrent && !answered[i] && 'text-ink',
                )}
              >
                {i + 1}
                {answered[i] ? <span aria-hidden="true" className="absolute bottom-1 size-1.5 rounded-full bg-brand-600" /> : null}
                {flagged[i] ? (
                  <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-accent-400 text-ink shadow-card">
                    <FlagIcon size={11} strokeWidth={2.6} />
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
      <ul role="list" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded border-[1.5px] border-brand-200 bg-brand-50" /> Answered
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded border-[1.5px] border-line-strong bg-surface" /> Not answered
        </li>
        <li className="flex items-center gap-1.5">
          <span className="grid size-3.5 place-items-center rounded-full bg-accent-400 text-ink">
            <FlagIcon size={8} strokeWidth={3} />
          </span>{' '}
          Flagged
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded border-[1.5px] border-brand-600" /> Current
        </li>
      </ul>
    </nav>
  )
}
