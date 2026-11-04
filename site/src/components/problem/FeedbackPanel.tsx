import { useId, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router-dom'
import type { PartResult, Problem, ProblemPart, ProblemResult } from '../../engine/types'
import { lessonPath } from '../../content/index'
import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon, ChevronDownIcon, InfoIcon, PlayIcon, XIcon } from '../ui/Icon'
import { CorrectValue, ResponseValue } from './AnswerValue'
import { formatClock, partLetter } from './format'
import { correctLine, FALLBACK_MISTAKE_COPY, GENERIC_MISTAKE_COPY } from './messages'
import type { Responses } from './responses'
import { SolutionSteps } from './SolutionSteps'

export interface FeedbackPanelProps {
  problem: Problem
  result: ProblemResult
  responses: Responses
  /** quiz results list: tighter headline, no celebration copy */
  variant?: 'practice' | 'results'
  className?: string
}

/** Link into the lesson video at the moment this kind of problem is worked. */
export function RewatchLink({ video, className }: { video: NonNullable<Problem['video']>; className?: string }) {
  const href = `${lessonPath(video.lessonId)}?t=${Math.max(0, Math.floor(video.t))}`
  const time = formatClock(video.t)
  return (
    <Link
      to={href}
      className={cx(
        'inline-flex min-h-11 items-center gap-2 rounded-xl px-1 text-[0.95rem] font-semibold text-brand-ink underline-offset-4 hover:underline',
        className,
      )}
    >
      <span className="grid size-7 place-items-center rounded-full bg-brand-50 text-brand-ink" aria-hidden="true">
        <PlayIcon size={13} />
      </span>
      {video.label ? `Rewatch “${video.label}” (${time})` : `Rewatch how it’s done (${time})`}
    </Link>
  )
}

function Disclosure({ summary, children, defaultOpen }: { summary: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group/solution rounded-xl border border-line bg-surface" open={defaultOpen}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-[0.95rem] font-semibold text-ink hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDownIcon size={18} className="text-muted transition-transform duration-200 group-open/solution:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="border-t border-line px-3.5 py-4 sm:px-4">{children}</div>
    </details>
  )
}

function WhyBox({ result }: { result: PartResult }) {
  const m = result.misconception
  const copy = m ? null : result.generic ? GENERIC_MISTAKE_COPY[result.generic] : FALLBACK_MISTAKE_COPY
  return (
    <div className="flex gap-3 rounded-xl border-l-4 border-accent-500 bg-accent-soft/60 px-4 py-3">
      <InfoIcon size={20} className="mt-0.5 text-accent-ink" />
      <div className="min-w-0 space-y-1 text-[0.98rem] leading-relaxed text-ink">
        {m ? (
          <>
            <p className="font-semibold">
              <MathText source={m.label} />
            </p>
            <MathText block source={m.explanation} className="text-ink/90" />
          </>
        ) : (
          <p>{copy}</p>
        )}
      </div>
    </div>
  )
}

function AnswerComparison({ part, responses }: { part: ProblemPart; responses: Responses }) {
  return (
    <dl className="grid gap-2.5 sm:grid-cols-2">
      <div className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3">
        <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-danger">
          <XIcon size={14} strokeWidth={2.6} />
          Your answer
        </dt>
        <dd className="mt-1.5 overflow-x-auto overflow-y-hidden py-0.5 text-lg text-ink">
          <ResponseValue part={part} response={responses[part.id]} />
        </dd>
      </div>
      <div className="rounded-xl border border-success/25 bg-success-soft px-4 py-3">
        <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-success">
          <CheckIcon size={14} strokeWidth={2.6} />
          Correct answer
        </dt>
        <dd className="mt-1.5 overflow-x-auto overflow-y-hidden py-0.5 text-lg text-ink">
          <CorrectValue part={part} />
        </dd>
      </div>
    </dl>
  )
}

function YourCorrectAnswer({ part, responses }: { part: ProblemPart; responses: Responses }) {
  return (
    <div className="rounded-xl border border-success/25 bg-success-soft px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-success">
        <CheckIcon size={14} strokeWidth={2.6} />
        Your answer
      </p>
      <div className="mt-1.5 overflow-x-auto overflow-y-hidden py-0.5 text-lg text-ink">
        <ResponseValue part={part} response={responses[part.id]} />
      </div>
    </div>
  )
}

function PartFeedback({
  part,
  index,
  multi,
  result,
  responses,
  showAnswer,
}: {
  part: ProblemPart
  index: number
  multi: boolean
  result: PartResult
  responses: Responses
  /** results view: also show the learner's (correct) answer */
  showAnswer: boolean
}) {
  const headingId = useId()
  if (result.correct) {
    return (
      <section aria-labelledby={multi ? headingId : undefined} className="space-y-3">
        {showAnswer ? <YourCorrectAnswer part={part} responses={responses} /> : null}
        {multi ? (
          <h4 id={headingId} className="flex items-center gap-2 font-sans text-[0.95rem] font-bold text-success">
            <CheckIcon size={18} strokeWidth={2.6} />
            Part {partLetter(index)} correct
            <span className="font-normal text-ink">
              <CorrectValue part={part} />
            </span>
          </h4>
        ) : null}
        {part.steps.length ? (
          <Disclosure summary={multi ? `See the solution for part ${partLetter(index)}` : 'See the solution'}>
            <SolutionSteps steps={part.steps} />
          </Disclosure>
        ) : null}
      </section>
    )
  }

  return (
    <section aria-labelledby={multi ? headingId : undefined} className="space-y-3">
      {multi ? (
        <h4 id={headingId} className="flex items-center gap-2 font-sans text-[0.95rem] font-bold text-danger">
          <XIcon size={18} strokeWidth={2.6} />
          Part {partLetter(index)}
        </h4>
      ) : null}
      <AnswerComparison part={part} responses={responses} />
      <WhyBox result={result} />
      {part.steps.length ? (
        <div className="rounded-xl border border-line bg-surface px-3.5 py-4 sm:px-4">
          <h4 className="mb-3 font-sans text-sm font-bold uppercase tracking-wide text-muted">How to solve it</h4>
          <SolutionSteps steps={part.steps} />
        </div>
      ) : null}
    </section>
  )
}

/**
 * Feedback after checking: a celebration (with the solution collapsed) when
 * right; otherwise "Not quite", your answer vs the correct one, why it's wrong
 * (misconception or generic pattern), the worked steps and a link back to the
 * moment in the video where this is taught.
 */
export function FeedbackPanel({
  problem,
  result,
  responses,
  variant = 'practice',
  className,
  ref,
}: FeedbackPanelProps & { ref?: Ref<HTMLDivElement> }) {
  const multi = problem.parts.length > 1
  const correctParts = result.parts.filter((p) => p.correct).length
  // nothing entered ("Show me how", or a quiz question left blank): no "Not quite" for an answer never given
  const allBlank = !result.correct && result.parts.length > 0 && result.parts.every((p) => p.generic === 'blank')
  const headline = result.correct
    ? variant === 'results'
      ? 'Correct'
      : correctLine(problem.seed)
    : allBlank
      ? variant === 'results'
        ? 'Not answered'
        : 'Here’s how to do it'
      : multi && correctParts > 0
        ? `Not quite — ${correctParts} of ${problem.parts.length} parts right`
        : 'Not quite'

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={cx(
        'space-y-4 rounded-card border p-3.5 outline-none sm:p-5',
        result.correct ? 'border-success/30 bg-success-soft/50' : 'border-danger/25 bg-danger-soft/40',
        'animate-fade-in motion-reduce:animate-none',
        className,
      )}
    >
      <p className={cx('flex items-center gap-2.5 font-display text-xl font-bold', result.correct ? 'text-success' : 'text-danger')}>
        <span
          className={cx(
            'grid size-8 shrink-0 place-items-center rounded-full text-surface',
            result.correct ? 'bg-success' : 'bg-danger',
          )}
          aria-hidden="true"
        >
          {result.correct ? <CheckIcon size={18} strokeWidth={3} /> : <XIcon size={16} strokeWidth={3} />}
        </span>
        {headline}
      </p>

      {problem.parts.map((part, i) => {
        const pr = result.parts.find((r) => r.partId === part.id)
        if (!pr) return null
        return (
          <PartFeedback key={part.id} part={part} index={i} multi={multi} result={pr} responses={responses} showAnswer={variant === 'results'} />
        )
      })}

      {problem.video ? <RewatchLink video={problem.video} /> : null}
    </div>
  )
}
