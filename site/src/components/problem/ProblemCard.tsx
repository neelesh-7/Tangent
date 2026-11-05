import { useId, useRef, useState, type ReactNode, type Ref } from 'react'
import type { Problem, ProblemResult, StudentResponse } from '../../engine/types'
import { Graph } from '../graph/Graph'
import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon, SparkleIcon, XIcon } from '../ui/Icon'
import { AnswerInput } from './AnswerInput'
import { FeedbackPanel } from './FeedbackPanel'
import { partLetter } from './format'
import type { Responses } from './responses'

export interface ProblemCardProps {
  problem: Problem
  responses: Responses
  onResponseChange?: (partId: string, response: StudentResponse | null) => void
  /** Enter in the last part's input (Enter in an earlier part moves to the next part) */
  onSubmit?: () => void
  /** once checked: inputs lock and feedback shows */
  result?: ProblemResult | null
  /** "Question 3" etc. shown above the stem */
  label?: ReactNode
  /** keep the label for screen readers only (e.g. when a progress strip already says "Question 3 of 10") */
  labelHidden?: boolean
  /** extra element in the header row (e.g. a flag toggle or a status badge) */
  headerAside?: ReactNode
  /** offer the problem's hint (practice only, never in timed tests) */
  allowHint?: boolean
  onHintShown?: () => void
  /** focus the first input on mount (desktop only) */
  autoFocus?: boolean
  /** render the feedback panel under the parts when a result is present (default true) */
  showFeedback?: boolean
  feedbackVariant?: 'practice' | 'results'
  /** practice: 'hint' = first miss before a retry (no answer or solution yet) */
  feedbackTier?: 'hint' | 'full'
  /** practice: the result shown is from the second try */
  feedbackRetry?: boolean
  feedbackRef?: Ref<HTMLDivElement>
  /** inputs read-only without showing right/wrong */
  locked?: boolean
  /** results view: show only the question text (the feedback panel shows the answers) */
  hideInputs?: boolean
  className?: string
}

/**
 * One problem: stem, optional graph, each part's prompt + answer input, an
 * optional hint and (after checking) the feedback panel. Purely presentational:
 * the session runner owns the state and decides when to check.
 */
export function ProblemCard({
  problem,
  responses,
  onResponseChange,
  onSubmit,
  result,
  label,
  labelHidden,
  headerAside,
  allowHint,
  onHintShown,
  autoFocus,
  showFeedback = true,
  feedbackVariant = 'practice',
  feedbackTier,
  feedbackRetry,
  feedbackRef,
  locked: lockedProp,
  hideInputs,
  className,
}: ProblemCardProps) {
  const uid = useId()
  const [hintOpen, setHintOpen] = useState(false)
  const checked = Boolean(result)
  const locked = checked || Boolean(lockedProp)
  const multi = problem.parts.length > 1
  const headingId = `${uid}-heading`
  const sections = useRef<(HTMLElement | null)[]>([])
  /** when Enter last moved focus to the next part: that same keystroke must not also submit from there */
  const advancedAt = useRef(0)

  const submitFromPart = (i: number) => {
    if (performance.now() - advancedAt.current < 400) return
    const nextSection = sections.current[i + 1]
    if (nextSection && !locked) {
      const target =
        nextSection.querySelector<HTMLElement>('math-field, input[type="radio"]:checked, input:not([type="radio"]), textarea') ??
        nextSection.querySelector<HTMLElement>('input[type="radio"]')
      if (target) {
        advancedAt.current = performance.now()
        target.focus()
        return
      }
    }
    onSubmit?.()
  }

  return (
    <article aria-labelledby={label ? headingId : undefined} className={cx('space-y-6', className)}>
      {label && labelHidden && !headerAside ? (
        <h2 id={headingId} className="sr-only">
          {label}
        </h2>
      ) : label || headerAside ? (
        <header className="flex min-h-11 items-center justify-between gap-3">
          {label ? (
            <h2 id={headingId} className={labelHidden ? 'sr-only' : 'font-sans text-sm font-bold uppercase tracking-[0.08em] text-muted'}>
              {label}
            </h2>
          ) : null}
          {labelHidden || !label ? <span /> : null}
          {headerAside}
        </header>
      ) : null}

      {problem.stem ? <MathText block source={problem.stem} className="text-lg leading-relaxed text-ink sm:text-xl sm:leading-relaxed" /> : null}

      {problem.figure ? (
        <figure className="mx-auto w-full max-w-md overflow-hidden rounded-xl border border-line bg-surface p-2">
          <Graph spec={problem.figure} />
        </figure>
      ) : null}

      <div className="space-y-7">
        {problem.parts.map((part, i) => {
          const promptId = `${uid}-prompt-${part.id}`
          const pr = result?.parts.find((r) => r.partId === part.id)
          const status = pr ? (pr.correct ? 'correct' : 'wrong') : undefined
          const context = multi ? `part ${partLetter(i)}` : 'this question'
          return (
            <section
              key={part.id}
              ref={(el) => {
                sections.current[i] = el
              }}
              aria-labelledby={part.prompt || multi ? promptId : undefined} className="space-y-3">
              {part.prompt || multi ? (
                <div id={promptId} className="flex gap-2.5 text-lg leading-relaxed text-ink">
                  {multi ? <span className="shrink-0 font-semibold text-muted">{partLetter(i)}</span> : null}
                  <div className="min-w-0 flex-1">{part.prompt ? <MathText block source={part.prompt} /> : null}</div>
                  {pr ? (
                    <span className={cx('mt-1 shrink-0', pr.correct ? 'text-success' : 'text-danger')}>
                      {pr.correct ? <CheckIcon size={20} strokeWidth={2.6} title="Correct" /> : <XIcon size={20} strokeWidth={2.6} title="Incorrect" />}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {hideInputs ? null : (
                <AnswerInput
                  part={part}
                  response={responses[part.id]}
                  onChange={(r) => onResponseChange?.(part.id, r)}
                  onSubmit={() => submitFromPart(i)}
                  locked={locked}
                  status={status}
                  labelledBy={part.prompt || multi ? promptId : label ? headingId : undefined}
                  context={context}
                  autoFocus={autoFocus && i === 0}
                />
              )}
            </section>
          )
        })}
      </div>

      {allowHint && problem.hint && !checked ? (
        <div>
          {hintOpen ? (
            <div className="flex gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-[0.98rem] leading-relaxed text-ink animate-fade-in motion-reduce:animate-none">
              <SparkleIcon size={20} className="mt-0.5 text-brand-ink" />
              <div className="min-w-0">
                <p className="mb-1 text-sm font-bold text-brand-ink">Hint</p>
                <MathText block source={problem.hint} />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setHintOpen(true)
                onHintShown?.()
              }}
              className="-ml-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-[0.95rem] font-semibold text-brand-ink hover:bg-brand-50"
            >
              <SparkleIcon size={18} />
              Show a hint
            </button>
          )}
        </div>
      ) : null}

      {result && showFeedback ? (
        <FeedbackPanel
          ref={feedbackRef}
          problem={problem}
          result={result}
          responses={responses}
          variant={feedbackVariant}
          tier={feedbackTier}
          retry={feedbackRetry}
        />
      ) : null}
    </article>
  )
}
