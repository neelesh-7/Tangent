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
  feedbackRef?: Ref<HTMLDivElement>
  /** inputs read-only without showing right/wrong */
  locked?: boolean
  /** results view: show only the question text (the feedback panel shows the answers) */
  hideInputs?: boolean
  className?: string
}

/** The stem's type; the typing tip under it uses the same. */
const STEM_TEXT = 'text-[clamp(1.15rem,0.95rem+0.7vw,1.6rem)] leading-[1.45] text-ink'

/** Right or wrong after checking: a tick or a cross on the success or danger mark, named for screen readers. */
function StatusMark({ correct, className }: { correct: boolean; className?: string }) {
  return (
    <span
      className={cx(
        'grid size-7 shrink-0 place-items-center rounded-full text-on-mark',
        correct ? 'bg-success-mark' : 'bg-danger-mark',
        className,
      )}
    >
      {correct ? <CheckIcon size={16} strokeWidth={3} title="Correct" /> : <XIcon size={14} strokeWidth={3} title="Incorrect" />}
    </span>
  )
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
  /** how to type the answer: only where there is a box to type in */
  const tip = hideInputs ? undefined : problem.tip
  const headingId = `${uid}-heading`
  const sections = useRef<(HTMLElement | null)[]>([])
  /** when Enter last moved focus to the next part: that same keystroke must not also submit from there */
  const advancedAt = useRef(0)
  /** "Show a hint" was just pressed: the button is gone, so its hint box takes focus when it appears */
  const hintAsked = useRef(false)
  const focusHint = (el: HTMLDivElement | null) => {
    if (!el || !hintAsked.current) return
    hintAsked.current = false
    el.focus({ preventScroll: true })
  }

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
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {label ? (
            <h2 id={headingId} className={labelHidden ? 'sr-only' : 'text-body font-medium text-muted'}>
              {label}
            </h2>
          ) : null}
          {labelHidden || !label ? <span /> : null}
          {headerAside}
        </header>
      ) : null}

      {tip ? (
        // the typing tip sits right under the stem as its next paragraph, in the same type (screen only:
        // paper prints the stem alone)
        <div className="space-y-3">
          {problem.stem ? <MathText block source={problem.stem} className={STEM_TEXT} /> : null}
          <MathText block source={tip} className={STEM_TEXT} />
        </div>
      ) : problem.stem ? (
        <MathText block source={problem.stem} className={STEM_TEXT} />
      ) : null}

      {problem.figure ? (
        <figure className="w-full max-w-md overflow-hidden rounded-card border border-line bg-surface p-2">
          <Graph spec={problem.figure} />
        </figure>
      ) : null}

      <div className="space-y-8">
        {problem.parts.map((part, i) => {
          const promptId = `${uid}-prompt-${part.id}`
          const pr = result?.parts.find((r) => r.partId === part.id)
          const status = pr ? (pr.correct ? 'correct' : 'wrong') : undefined
          const context = multi ? `part ${partLetter(i)}` : 'this question'
          // how to type this part's answer, under its prompt (screen only, like the stem's tip)
          const partTip = hideInputs ? undefined : part.tip
          const promptLine = Boolean(part.prompt || multi || partTip)
          // a checked answer box says right or wrong with a mark beside it, not with its border colour
          // alone (choices mark their own options)
          const markByInput = Boolean(pr) && !promptLine && !hideInputs && part.answer.kind !== 'choice'
          return (
            <section
              key={part.id}
              ref={(el) => {
                sections.current[i] = el
              }}
              aria-labelledby={promptLine ? promptId : undefined}
              className="space-y-3"
            >
              {promptLine ? (
                <div id={promptId} className="flex gap-3 text-[clamp(1.0625rem,0.95rem+0.45vw,1.35rem)] leading-[1.45] text-ink">
                  {multi ? <span className="shrink-0 font-medium text-muted">{partLetter(i)}</span> : null}
                  <div className={cx('min-w-0 flex-1', partTip && 'space-y-3')}>
                    {part.prompt ? <MathText block source={part.prompt} /> : null}
                    {partTip ? <MathText block source={partTip} /> : null}
                  </div>
                  {pr ? <StatusMark correct={pr.correct} className="mt-0.5" /> : null}
                </div>
              ) : null}
              {hideInputs ? null : (
                <div className={markByInput ? 'flex items-center gap-3' : undefined}>
                  <div className={markByInput ? 'min-w-0 flex-1' : undefined}>
                    <AnswerInput
                      part={part}
                      response={responses[part.id]}
                      onChange={(r) => onResponseChange?.(part.id, r)}
                      onSubmit={() => submitFromPart(i)}
                      locked={locked}
                      status={status}
                      labelledBy={promptLine ? promptId : label ? headingId : undefined}
                      context={context}
                      autoFocus={autoFocus && i === 0}
                    />
                  </div>
                  {markByInput && pr ? <StatusMark correct={pr.correct} /> : null}
                </div>
              )}
            </section>
          )
        })}
      </div>

      {allowHint && problem.hint && !checked ? (
        <div>
          {hintOpen ? (
            // takes focus from the button it replaces (focusHint), so a keyboard user stays here and hears the hint
            <div
              ref={focusHint}
              tabIndex={-1}
              className="flex gap-3 rounded-card border border-field bg-surface px-4 py-3.5 text-body text-ink animate-fade-in motion-reduce:animate-none"
            >
              <SparkleIcon size={20} className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="mb-1 font-medium">Hint</p>
                <MathText block source={problem.hint} />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                hintAsked.current = true
                setHintOpen(true)
                onHintShown?.()
              }}
              className="-ml-1 inline-flex min-h-11 items-center gap-2 rounded-sm px-1 text-body font-medium text-ink underline decoration-1 underline-offset-[0.22em] hover:decoration-2"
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
        />
      ) : null}
    </article>
  )
}
