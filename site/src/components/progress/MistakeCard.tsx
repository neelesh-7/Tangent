import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../../content'
import type { Attempt, AttemptPart } from '../../lib/progress/types'
import { MathText, Tex } from '../math/MathText'
import { formatDate, formatTime } from './format'
import { ArrowRightIcon, ChevronDownIcon } from './icons'
import { explainPart, matchesSnapshot, mistakeHeadline, regenerateProblem, solutionSteps } from './mistakeDetails'
import { lessonTitle, modeLabel, reviewHref, skillTitle } from './names'
import { buttonClass, cardClass, cx } from './styles'

export interface MistakeCardProps {
  attempt: Attempt
  /** show the lesson name in the header (off when the list is already filtered to one lesson) */
  showLesson?: boolean
  defaultOpen?: boolean
  /** "Try similar questions" as an outlined button, when the page already has its one filled button */
  quietAction?: boolean
  /** heading level of the card's title (default 3) */
  headingLevel?: 3 | 4
}

/** Choice answers are stored as their (markdown) label; everything else as LaTeX. */
function Answer({ part, value }: { part: AttemptPart; value: string }) {
  if (value.trim() === '') return <span className="italic text-muted">No answer</span>
  return part.response?.kind === 'choice' ? <MathText source={value} /> : <Tex latex={value} />
}

/** Expandable entry in the mistakes log: the question, your answer vs the correct one, why, and how. */
export function MistakeCard({ attempt, showLesson = true, defaultOpen = false, quietAction = false, headingLevel = 3 }: MistakeCardProps) {
  const Heading = headingLevel === 4 ? 'h4' : 'h3'
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  // Regenerating can be costly and may fail; only do it once the card is opened.
  const problem = useMemo(() => (open ? regenerateProblem(attempt) : null), [open, attempt])
  const trusted = problem !== null && matchesSnapshot(problem, attempt)
  const multiPart = attempt.parts.length > 1

  return (
    <article className={cx(cardClass, 'overflow-hidden')}>
      <Heading className="text-base">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
        >
          <span aria-hidden="true" className="mt-1.5 inline-block size-2 shrink-0 rounded-full bg-danger" />
          <span className="min-w-0 flex-1">
            <MathText source={mistakeHeadline(attempt)} className="block font-sans font-semibold leading-snug tracking-normal text-ink" />
            <span className="mt-0.5 block font-sans text-sm font-normal tracking-normal text-muted">
              {skillTitle(attempt.skillId)}
              {showLesson ? <> · {lessonTitle(attempt.lessonId)}</> : null}
            </span>
            <span className="mt-0.5 block font-sans text-xs font-normal tracking-normal text-faint">
              {modeLabel(attempt.mode)} · <time dateTime={new Date(attempt.ts).toISOString()}>{formatDate(attempt.ts)}, {formatTime(attempt.ts)}</time>
            </span>
          </span>
          <ChevronDownIcon className={cx('mt-1 text-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
        </button>
      </Heading>

      {open ? (
        <div id={panelId} className="space-y-5 border-t border-line px-4 pt-4 pb-5">
          <section aria-label="Question" className="space-y-3">
            {attempt.stemSnapshot ? <MathText source={attempt.stemSnapshot} block className="text-ink" /> : null}
            {attempt.parts.map((part, i) => (
              <div key={part.partId} className="space-y-2">
                {part.promptSnapshot ? (
                  <div className="flex gap-2 text-ink">
                    {multiPart ? <span className="font-semibold text-muted">({String.fromCharCode(97 + i)})</span> : null}
                    <MathText source={part.promptSnapshot} block className="min-w-0 flex-1" />
                  </div>
                ) : null}
                <dl className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                  <div className={cx('rounded-xl border px-3 py-2', part.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft')}>
                    <dt className={cx('text-xs font-semibold tracking-wide uppercase', part.correct ? 'text-success' : 'text-danger')}>
                      Your answer{part.correct ? ' (correct)' : ''}
                    </dt>
                    <dd className="mt-1 overflow-x-auto text-ink">
                      <Answer part={part} value={part.responseLatex} />
                    </dd>
                  </div>
                  {!part.correct ? (
                    <div className="rounded-xl border border-success/30 bg-success-soft px-3 py-2">
                      <dt className="text-xs font-semibold tracking-wide text-success uppercase">Correct answer</dt>
                      <dd className="mt-1 overflow-x-auto text-ink">
                        <Answer part={part} value={part.correctLatex} />
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ))}
            {!attempt.stemSnapshot && attempt.parts.every((p) => !p.promptSnapshot) ? (
              <p className="text-sm text-muted">The question text for this one wasn’t saved, but your answers are above.</p>
            ) : null}
          </section>

          <WhySection attempt={attempt} problem={problem} />

          {trusted && problem ? <SolutionSection attempt={attempt} problem={problem} /> : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Link to={reviewHref(attempt.lessonId)} className={buttonClass(quietAction ? 'secondary' : 'primary', 'sm')}>
              Try similar questions
              <ArrowRightIcon size={16} />
            </Link>
            {attempt.lessonId ? (
              <Link to={lessonPath(attempt.lessonId)} className={buttonClass('ghost', 'sm')}>
                Go to the lesson
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  )
}

function WhySection({ attempt, problem }: { attempt: Attempt; problem: ReturnType<typeof regenerateProblem> }) {
  const reasons = attempt.parts
    .map((part, i) => ({ part, i, why: explainPart(part, problem) }))
    .filter((x): x is { part: AttemptPart; i: number; why: NonNullable<ReturnType<typeof explainPart>> } => x.why !== null)
  if (reasons.length === 0) return null
  return (
    <section aria-label="Why it was wrong" className="rounded-xl bg-surface-2 px-4 py-3">
      <h4 className="font-sans text-sm font-semibold tracking-normal text-ink">Why it was wrong</h4>
      <ul className="mt-2 space-y-2.5">
        {reasons.map(({ part, i, why }) => (
          <li key={part.partId} className="text-sm text-ink">
            <p className="font-semibold">
              {attempt.parts.length > 1 ? `(${String.fromCharCode(97 + i)}) ` : ''}
              <MathText source={why.title} />
            </p>
            {why.body ? <MathText source={why.body} block className="mt-0.5 text-muted" /> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

function SolutionSection({ attempt, problem }: { attempt: Attempt; problem: NonNullable<ReturnType<typeof regenerateProblem>> }) {
  const wrong = attempt.parts.filter((p) => !p.correct)
  const blocks = wrong.map((p) => ({ partId: p.partId, steps: solutionSteps(problem, p.partId) })).filter((b) => b.steps.length > 0)
  if (blocks.length === 0) return null
  return (
    <section aria-label="Worked solution">
      <h4 className="font-sans text-sm font-semibold tracking-normal text-ink">Worked solution</h4>
      {blocks.map((b) => (
        <ol key={b.partId} className="mt-2 space-y-3 border-l-2 border-brand-200 pl-4">
          {b.steps.map((step, i) => (
            <li key={i} className="text-sm text-ink">
              <MathText source={step.text} block />
              {step.math ? (
                <div className="mt-1 overflow-x-auto">
                  <Tex latex={step.math} display />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ))}
    </section>
  )
}
