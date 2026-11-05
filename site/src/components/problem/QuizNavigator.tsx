import { cx } from '../ui/cx'
import { FlagIcon } from '../ui/Icon'
import { marksLabel } from './ontario'

export interface NavigatorSection {
  key: string
  /** e.g. "Knowledge/Understanding" */
  title: string
  /** e.g. "A" */
  letter?: string
  marks?: number
  /** question indices in this section, in order */
  indices: number[]
}

export interface QuizNavigatorProps {
  count: number
  current: number
  answered: boolean[]
  flagged: boolean[]
  onSelect: (index: number) => void
  /** group the buttons under section headings (Ontario test sections) */
  sections?: NavigatorSection[]
  className?: string
}

function QuestionButton({
  i,
  current,
  answered,
  flagged,
  onSelect,
}: {
  i: number
  current: number
  answered: boolean
  flagged: boolean
  onSelect: (index: number) => void
}) {
  const isCurrent = i === current
  const states = [answered ? 'answered' : 'not answered', flagged ? 'flagged for review' : null].filter(Boolean).join(', ')
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(i)}
        aria-current={isCurrent ? 'step' : undefined}
        aria-label={`Question ${i + 1}, ${states}`}
        className={cx(
          'relative grid size-11 place-items-center rounded-xl border-[1.5px] text-[0.95rem] font-bold tabular-nums transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none',
          answered ? 'border-brand-200 bg-brand-50 text-brand-ink' : 'border-line-strong bg-surface text-muted hover:border-faint hover:text-ink',
          isCurrent && 'border-brand-600 ring-2 ring-brand-500/30',
          isCurrent && !answered && 'text-ink',
        )}
      >
        {i + 1}
        {answered ? <span aria-hidden="true" className="absolute bottom-1 size-1.5 rounded-full bg-brand-600" /> : null}
        {flagged ? (
          <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-accent-400 text-ink shadow-card">
            <FlagIcon size={11} strokeWidth={2.6} />
          </span>
        ) : null}
      </button>
    </li>
  )
}

/** Grid of question buttons showing answered / flagged / current, optionally grouped by test section. */
export function QuizNavigator({ count, current, answered, flagged, onSelect, sections, className }: QuizNavigatorProps) {
  const button = (i: number) => <QuestionButton key={i} i={i} current={current} answered={Boolean(answered[i])} flagged={Boolean(flagged[i])} onSelect={onSelect} />
  const grouped = sections && sections.length > 0

  return (
    <nav aria-label="Questions" className={className}>
      {grouped ? (
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {sections.map((sec) => {
            const done = sec.indices.filter((i) => answered[i]).length
            const active = sec.indices.includes(current)
            return (
              <section key={sec.key} aria-label={`${sec.title}${sec.marks ? `, ${marksLabel(sec.marks)}` : ''}`} className="min-w-0">
                <p className={cx('mb-1.5 flex items-baseline gap-1.5 text-xs font-bold uppercase tracking-[0.06em]', active ? 'text-brand-ink' : 'text-muted')}>
                  {sec.letter ? <span aria-hidden="true">{sec.letter}.</span> : null}
                  <span>{sec.title.split('/').flatMap((t, i) => (i === 0 ? [t] : ['/', <wbr key={i} />, t]))}</span>
                  {sec.marks ? <span className="font-semibold normal-case tracking-normal text-faint">[{sec.marks}]</span> : null}
                  <span className="sr-only">
                    , {done} of {sec.indices.length} answered
                  </span>
                </p>
                <ol role="list" className="flex flex-wrap gap-2">
                  {sec.indices.map(button)}
                </ol>
              </section>
            )
          })}
        </div>
      ) : (
        <ol role="list" className="flex flex-wrap gap-2">
          {Array.from({ length: count }, (_, i) => button(i))}
        </ol>
      )}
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
