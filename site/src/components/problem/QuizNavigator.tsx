import { useState, type KeyboardEvent } from 'react'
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
  /** some parts answered, others blank (multi-part questions) */
  partial?: boolean[]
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
  partial,
  flagged,
  tabbable,
  onSelect,
  onFocus,
}: {
  i: number
  current: number
  answered: boolean
  partial: boolean
  flagged: boolean
  /** roving tab stop: one button in the grid is in the Tab order, arrow keys move between them */
  tabbable: boolean
  onSelect: (index: number) => void
  onFocus: (index: number) => void
}) {
  const isCurrent = i === current
  const states = [answered ? 'answered' : partial ? 'partly answered' : 'not answered', flagged ? 'flagged for review' : null].filter(Boolean).join(', ')
  return (
    <li>
      <button
        type="button"
        data-question-index={i}
        tabIndex={tabbable ? 0 : -1}
        onClick={() => onSelect(i)}
        onFocus={() => onFocus(i)}
        aria-current={isCurrent ? 'step' : undefined}
        aria-label={`Question ${i + 1}, ${states}`}
        className={cx(
          'relative grid size-11 place-items-center rounded-full border-[1.5px] text-body font-medium tabular-nums transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none',
          // the current question is the filled white one; answered ones carry a dot, partly answered a
          // dashed ring (on the current one, dashes in the page colour cut into the white edge: dashes
          // in the fill colour would not show), so no state rests on a shade of grey alone. Every ring
          // is the field border, 3:1 on the page in both themes (line-strong was 1.8:1).
          isCurrent
            ? cx('bg-brand-600 text-on-brand', partial && !answered ? 'border-dashed border-on-brand' : 'border-brand-600')
            : answered
              ? 'border-field bg-brand-50 text-ink hover:bg-surface-2'
              : partial
                ? 'border-dashed border-field text-ink hover:bg-brand-50'
                : 'border-field text-muted hover:bg-brand-50 hover:text-ink',
        )}
      >
        {i + 1}
        {answered ? <span aria-hidden="true" className="absolute bottom-1 size-1.5 rounded-full bg-current" /> : null}
        {flagged ? (
          <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-canvas bg-accent-400 text-ink">
            <FlagIcon size={11} strokeWidth={2.6} />
          </span>
        ) : null}
      </button>
    </li>
  )
}

/**
 * Grid of question buttons showing answered / flagged / current, optionally
 * grouped by test section. One Tab stop: the arrow keys (and Home / End) move
 * between the questions, Enter or Space opens one.
 */
export function QuizNavigator({ count, current, answered, partial, flagged, onSelect, sections, className }: QuizNavigatorProps) {
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const stop = focusIndex !== null && focusIndex >= 0 && focusIndex < count ? focusIndex : current
  const button = (i: number) => (
    <QuestionButton
      key={i}
      i={i}
      current={current}
      answered={Boolean(answered[i])}
      partial={Boolean(partial?.[i])}
      flagged={Boolean(flagged[i])}
      tabbable={i === stop}
      onSelect={onSelect}
      onFocus={setFocusIndex}
    />
  )
  const grouped = sections && sections.length > 0
  const anyPartial = Boolean(partial?.some(Boolean))

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const from = Number((e.target as HTMLElement).dataset?.questionIndex)
    if (!Number.isInteger(from)) return
    let to: number
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(count - 1, from + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(0, from - 1)
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = count - 1
    else return
    e.preventDefault()
    setFocusIndex(to)
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-question-index="${to}"]`)?.focus()
  }

  return (
    <nav aria-label="Questions" className={className} onKeyDown={onKeyDown} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocusIndex(null)}>
      {grouped ? (
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          {sections.map((sec) => {
            const done = sec.indices.filter((i) => answered[i]).length
            const active = sec.indices.includes(current)
            return (
              <section key={sec.key} aria-label={`${sec.title}${sec.marks ? `, ${marksLabel(sec.marks)}` : ''}`} className="min-w-0">
                <p className={cx('mb-2 flex items-baseline gap-1.5 text-sm', active ? 'font-medium text-ink' : 'text-muted')}>
                  {sec.letter ? <span aria-hidden="true">{sec.letter}.</span> : null}
                  <span>{sec.title.split('/').flatMap((t, i) => (i === 0 ? [t] : ['/', <wbr key={i} />, t]))}</span>
                  {sec.marks ? <span className="font-mono tabular-nums text-faint">[{sec.marks}]</span> : null}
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
      <ul role="list" className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted" aria-hidden="true">
        <li className="flex items-center gap-2">
          <span className="relative grid size-4 place-items-center rounded-full border-[1.5px] border-field bg-brand-50 text-ink">
            <span className="size-1 rounded-full bg-current" />
          </span>{' '}
          Answered
        </li>
        {anyPartial ? (
          <li className="flex items-center gap-2">
            <span className="size-4 rounded-full border-[1.5px] border-dashed border-field" /> Partly answered
          </li>
        ) : null}
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-full border-[1.5px] border-field" /> Not answered
        </li>
        <li className="flex items-center gap-2">
          <span className="grid size-4 place-items-center rounded-full bg-accent-400 text-ink">
            <FlagIcon size={9} strokeWidth={3} />
          </span>{' '}
          Flagged
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-full border-[1.5px] border-brand-600 bg-brand-600" /> Current
        </li>
      </ul>
    </nav>
  )
}
