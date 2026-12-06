import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../../content'
import type { Attempt, AttemptPart } from '../../lib/progress/types'
import { MathText, Tex } from '../math/MathText'
import { XIcon } from '../ui/Icon'
import { RowArrow } from '../ui/Rows'
import { formatDate, formatTime } from './format'
import { ArrowRightIcon, CheckIcon, CloseIcon } from './icons'
import { explainPart, matchesSnapshot, mistakeHeadline, regenerateProblem, solutionSteps } from './mistakeDetails'
import { modeLabel, numberedLessonTitle, reviewHref } from './names'
import { panelIndentClass, rowButtonClass, smallTagClass } from './pageStyles'
import { buttonClass, cx } from './styles'

export interface MistakeCardProps {
  attempt: Attempt
  /** show the lesson name in the header (off when the list is already filtered to one lesson) */
  showLesson?: boolean
  defaultOpen?: boolean
  /** still to fix (mistakesToFix.ts): the row says so with a "To fix" tag */
  toFix?: boolean
}

/** A `$` that isn't escaped (`\$`): markdown with maths in it, not LaTeX. */
const MARKDOWN_MATH = /(?:^|[^\\])\$/

/**
 * Every answer is stored as LaTeX, a choice too: its label made LaTeX (engine/check.ts
 * responseToLatex and specToLatex, a text box around its words). A value that is still a markdown
 * label (maths between `$`s) is rendered as one.
 */
function Answer({ value }: { value: string }) {
  if (value.trim() === '') return <span className="italic text-muted">No answer</span>
  return MARKDOWN_MATH.test(value) ? <MathText source={value} /> : <Tex latex={value} />
}

/**
 * One entry in the mistakes log, as a row: a cross in the danger mark in the label column (the
 * icon says "wrong" as well as the colour), the mistake, its lesson and when. The row is one button
 * that opens the question, your answer next to the correct one, why, and how.
 */
export function MistakeCard({ attempt, showLesson = true, defaultOpen = false, toFix = false }: MistakeCardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  // Regenerating can be costly and may fail; only do it once the card is opened.
  const problem = useMemo(() => (open ? regenerateProblem(attempt) : null), [open, attempt])
  const trusted = problem !== null && matchesSnapshot(problem, attempt)
  const multiPart = attempt.parts.length > 1

  return (
    <article>
      <h3 className="text-body">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)} className={cx(rowButtonClass, 'py-5')}>
          <span className="pt-0.5">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-danger-mark text-on-mark">
              <XIcon size={18} />
            </span>
          </span>
          <span className="min-w-0 self-center">
            {/* the row's name is built from its text, which leaves KaTeX's maths out: say it in words */}
            <MathText
              source={mistakeHeadline(attempt)}
              spoken
              className="block font-sans font-medium tracking-normal text-ink decoration-1 underline-offset-[0.15em] group-hover/row:underline"
            />
            {showLesson ? (
              <span className="mt-1 block font-sans text-sm font-normal tracking-normal text-muted">{numberedLessonTitle(attempt.lessonId)}</span>
            ) : null}
            <span className="mt-0.5 block font-sans text-sm font-normal tracking-normal text-muted">
              {modeLabel(attempt.mode)} · <time dateTime={new Date(attempt.ts).toISOString()}>{formatDate(attempt.ts)}, {formatTime(attempt.ts)}</time>
              {toFix ? <span className={smallTagClass}>To fix</span> : null}
            </span>
          </span>
          <span aria-hidden="true" className="grid min-h-11 place-items-center text-medium text-ink">
            <RowArrow className={open ? 'rotate-90' : undefined} />
          </span>
        </button>
      </h3>

      {/* closed, the panel is an empty hidden element (nothing regenerated), so aria-controls always names one */}
      {open ? (
        <div id={panelId} className={cx('max-w-4xl space-y-6 pb-row-pad', panelIndentClass)}>
          <section aria-label="Question" className="space-y-3">
            {attempt.stemSnapshot ? <MathText source={attempt.stemSnapshot} block className="text-ink" /> : null}
            {attempt.parts.map((part, i) => (
              <div key={part.partId} className="space-y-3">
                {part.promptSnapshot ? (
                  <div className="flex gap-2 text-ink">
                    {multiPart ? <span className="font-medium text-muted">({String.fromCharCode(97 + i)})</span> : null}
                    <MathText source={part.promptSnapshot} block className="min-w-0 flex-1" />
                  </div>
                ) : null}
                <dl className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                  <div className={cx('min-w-0 rounded-card border px-4 py-3', part.correct ? 'border-success-mark/60 bg-success-soft' : 'border-danger-mark/60 bg-danger-soft')}>
                    <dt className={cx('flex items-center gap-1.5 text-sm font-medium', part.correct ? 'text-success' : 'text-danger')}>
                      {part.correct ? <CheckIcon size={16} /> : <CloseIcon size={16} />}
                      Your answer{part.correct ? ' (correct)' : ''}
                    </dt>
                    <dd className="mt-1.5 overflow-x-auto text-ink">
                      <Answer value={part.responseLatex} />
                    </dd>
                  </div>
                  {!part.correct ? (
                    <div className="min-w-0 rounded-card border border-success-mark/60 bg-success-soft px-4 py-3">
                      <dt className="flex items-center gap-1.5 text-sm font-medium text-success">
                        <CheckIcon size={16} />
                        Correct answer
                      </dt>
                      <dd className="mt-1.5 overflow-x-auto text-ink">
                        <Answer value={part.correctLatex} />
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ))}
            {!attempt.stemSnapshot && attempt.parts.every((p) => !p.promptSnapshot) ? (
              <p className="text-body text-muted">The question text for this one wasn’t saved, but your answers are above.</p>
            ) : null}
          </section>

          <WhySection attempt={attempt} problem={problem} />

          {trusted && problem ? <SolutionSection attempt={attempt} problem={problem} /> : null}

          <div className="flex flex-wrap gap-3">
            <Link to={reviewHref(attempt.lessonId)} className={buttonClass('primary', 'md')}>
              Try similar questions
              <ArrowRightIcon size={16} />
            </Link>
            {attempt.lessonId ? (
              <Link to={lessonPath(attempt.lessonId)} className={buttonClass('ghost', 'md')}>
                Go to the lesson
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <div id={panelId} hidden />
      )}
    </article>
  )
}

function WhySection({ attempt, problem }: { attempt: Attempt; problem: ReturnType<typeof regenerateProblem> }) {
  const reasons = attempt.parts
    .map((part, i) => ({ part, i, why: explainPart(part, problem) }))
    .filter((x): x is { part: AttemptPart; i: number; why: NonNullable<ReturnType<typeof explainPart>> } => x.why !== null)
  if (reasons.length === 0) return null
  return (
    <section aria-label="Why it was wrong" className="rounded-card border border-line bg-surface-2 px-4 py-3.5">
      <h4 className="font-sans text-body font-medium tracking-normal text-ink">Why it was wrong</h4>
      <ul className="mt-2 space-y-2.5">
        {reasons.map(({ part, i, why }) => (
          <li key={part.partId} className="text-body text-ink">
            <p className="font-medium">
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
      <h4 className="font-sans text-body font-medium tracking-normal text-ink">Worked solution</h4>
      {blocks.map((b) => (
        <ol key={b.partId} className="mt-3 space-y-3 border-l-2 border-field pl-4">
          {b.steps.map((step, i) => (
            <li key={i} className="text-body text-ink">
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
