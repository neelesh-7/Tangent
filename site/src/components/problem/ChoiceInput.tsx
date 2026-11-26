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
              'group relative flex min-h-14 min-w-0 items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3 text-lg leading-snug transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
              locked ? 'cursor-default' : 'cursor-pointer',
              state === 'idle' && 'border-field bg-surface hover:border-brand-400 hover:bg-brand-50/60',
              state === 'selected' && 'border-brand-500 bg-brand-50 shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent)]',
              state === 'correct' && 'border-success bg-success-soft',
              state === 'wrong' && 'border-danger bg-danger-soft',
              state === 'dim' && 'border-line bg-surface opacity-70',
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
                'grid size-8 shrink-0 place-items-center rounded-lg border text-sm font-bold transition-colors',
                state === 'selected' && 'border-brand-600 bg-brand-600 text-on-brand dark:border-brand-400 dark:bg-brand-400 dark:text-canvas',
                state === 'correct' && 'border-success bg-success text-surface',
                state === 'wrong' && 'border-danger bg-danger text-surface',
                (state === 'idle' || state === 'dim') && 'border-line-strong bg-surface-2 text-muted',
              )}
            >
              {state === 'correct' ? <CheckIcon size={16} strokeWidth={3} /> : state === 'wrong' ? <XIcon size={14} strokeWidth={3} /> : String.fromCharCode(65 + i)}
            </span>
            <span className="tg-math-scroll flex-1 text-ink">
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
