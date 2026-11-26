import { useId, type KeyboardEvent } from 'react'
import type { ChoiceAnswer, StudentResponse } from '../../engine/types'
import { mathTextToSpeech } from '../math/speech'
import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon, XIcon } from '../ui/Icon'

export interface ChoiceInputProps {
  answer: ChoiceAnswer
  response: StudentResponse | null | undefined
  onChange: (response: StudentResponse) => void
  onSubmit?: () => void
  /** after checking: lock and mark the right/wrong options */
  locked?: boolean
  revealed?: boolean
  labelledBy?: string
}

/**
 * Multiple choice as large radio cards. Native radios underneath, so arrow
 * keys move between options; Enter submits.
 */
export function ChoiceInput({ answer, response, onChange, onSubmit, locked, revealed, labelledBy }: ChoiceInputProps) {
  const name = useId()
  const selectedId = response?.kind === 'choice' ? response.choiceId : null

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onSubmit?.()
    }
  }

  return (
    // minmax(0, 1fr): an option with wide maths scrolls inside its card instead of widening the page
    <div role="radiogroup" aria-labelledby={labelledBy} aria-disabled={locked || undefined} className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
      {answer.choices.map((choice, i) => {
        const selected = selectedId === choice.id
        const state = revealed ? (choice.correct ? 'correct' : selected ? 'wrong' : 'dim') : selected ? 'selected' : 'idle'
        return (
          <label
            key={choice.id}
            className={cx(
              'group relative flex min-h-14 min-w-0 items-center gap-3 rounded-card border-[1.5px] px-3.5 py-3 text-[clamp(1.0625rem,0.95rem+0.45vw,1.35rem)] leading-snug transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
              locked ? 'cursor-default' : 'cursor-pointer',
              state === 'idle' && 'border-field bg-surface hover:border-brand-400 hover:bg-brand-50/60',
              // the chosen option: a white border (5:1 on the page) and a ring just inside it
              state === 'selected' && 'border-brand-500 bg-brand-50 shadow-[inset_0_0_0_1px_var(--color-brand-500)]',
              // right and wrong: the mark colours (3:1 on the page and their own tint), with a tick or a cross on the letter
              state === 'correct' && 'border-success-mark bg-success-soft',
              state === 'wrong' && 'border-danger-mark bg-danger-soft',
              // the options not chosen, after checking: quieter text, never a see-through card (4.5:1 still)
              state === 'dim' && 'border-line bg-surface',
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.id}
              checked={selected}
              disabled={locked}
              onChange={() => onChange({ kind: 'choice', choiceId: choice.id })}
              onKeyDown={onKeyDown}
              // the label's KaTeX doesn't yield an accessible name in every browser, so spell it out
              aria-label={`${String.fromCharCode(65 + i)}: ${mathTextToSpeech(choice.label)}${state === 'correct' ? ' (correct answer)' : state === 'wrong' ? ' (your answer, incorrect)' : ''}`}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cx(
                'grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold transition-colors',
                state === 'selected' && 'border-brand-600 bg-brand-600 text-on-brand dark:border-brand-400 dark:bg-brand-400 dark:text-canvas',
                state === 'correct' && 'border-success-mark bg-success-mark text-on-mark',
                state === 'wrong' && 'border-danger-mark bg-danger-mark text-on-mark',
                (state === 'idle' || state === 'dim') && 'border-line-strong bg-surface-2 text-muted',
              )}
            >
              {state === 'correct' ? <CheckIcon size={16} strokeWidth={3} /> : state === 'wrong' ? <XIcon size={14} strokeWidth={3} /> : String.fromCharCode(65 + i)}
            </span>
            <span className={cx('tg-math-scroll flex-1', state === 'dim' ? 'text-muted' : 'text-ink')}>
              <MathText source={choice.label} displayStyle />
            </span>
            {state === 'correct' ? <span className="sr-only">(correct answer)</span> : null}
            {state === 'wrong' ? <span className="sr-only">(your answer, incorrect)</span> : null}
          </label>
        )
      })}
    </div>
  )
}
