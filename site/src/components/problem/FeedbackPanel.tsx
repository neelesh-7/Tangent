import { useId, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router-dom'
import type { PartResult, Problem, ProblemPart, ProblemResult } from '../../engine/types'
import { FEATURES } from '../../config'
import { getSkill, lessonPath, videoMoment } from '../../content/index'
import { ReportButton } from '../feedback/ReportButton'
import { MathText } from '../math/MathText'
import { cx } from '../ui/cx'
import { CheckIcon, ChevronDownIcon, InfoIcon, PlayIcon, SparkleIcon, XIcon } from '../ui/Icon'
import { CorrectValue, ResponseValue } from './AnswerValue'
import { HalfIcon, MinusIcon } from './icons'
// the video clock (rounds down, like the player and the lesson page), not the timer's
import { formatClock } from '../ui/format'
import { partLetter } from './format'
import {
  correctLine,
  FALLBACK_MISTAKE_COPY,
  GENERIC_MISTAKE_COPY,
  HINT_FALLBACK_COPY,
  powerReadNote,
  RETRY_CORRECT_LINE,
  SELF_CHECK_COPY,
  TRY_AGAIN_NOTE,
} from './messages'
import type { Responses } from './responses'
import { SolutionSteps } from './SolutionSteps'

export interface FeedbackPanelProps {
  problem: Problem
  result: ProblemResult
  responses: Responses
  /** test results list: tighter headline, no celebration copy */
  variant?: 'practice' | 'results'
  /**
   * practice only: 'hint' is the first "Not quite" before a retry (the
   * misconception, a self-check and the video moment, but not the answer or
   * the worked solution); 'full' (default) shows everything.
   */
  tier?: 'hint' | 'full'
  /** this result is from the learner's second try (practice) */
  retry?: boolean
  className?: string
}

/**
 * Link into the lesson video at the moment this kind of problem is worked. Skills keep the times of
 * the lesson file's own video, so a replaced video gets the matching time in the new one, and no
 * link at all when that moment isn't in it.
 */
export function RewatchLink({ video, className }: { video: NonNullable<Problem['video']>; className?: string }) {
  const t = videoMoment(video.lessonId, video.t)
  if (t === null) return null
  const href = `${lessonPath(video.lessonId)}?t=${Math.max(0, Math.floor(t))}`
  const time = formatClock(t)
  return (
    <Link
      to={href}
      className={cx(
        '-ml-1 inline-flex min-h-11 items-center gap-2.5 rounded-sm px-1 text-body font-medium text-ink underline decoration-1 underline-offset-[0.22em] hover:decoration-2',
        className,
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-on-brand" aria-hidden="true">
        <PlayIcon size={13} />
      </span>
      {video.label ? `Rewatch “${video.label}” (${time})` : `Rewatch how it’s done (${time})`}
    </Link>
  )
}

function Disclosure({ summary, children, defaultOpen }: { summary: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group/solution rounded-card border border-field" open={defaultOpen}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-card px-4 py-2.5 text-body font-medium text-ink hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDownIcon size={18} className="shrink-0 transition-transform duration-200 group-open/solution:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="border-t border-line px-3.5 py-4 sm:px-5">{children}</div>
    </details>
  )
}

function WhyBox({ result, fallback = FALLBACK_MISTAKE_COPY }: { result: PartResult; fallback?: string }) {
  const m = result.misconception
  const copy = m ? null : result.generic ? GENERIC_MISTAKE_COPY[result.generic] : fallback
  return (
    <div className="flex gap-3 rounded-card bg-surface-2 px-4 py-3.5">
      <InfoIcon size={20} className="mt-0.5 shrink-0 text-ink" />
      <div className="min-w-0 space-y-1 text-body text-ink">
        {m ? (
          <>
            <p className="font-medium">
              <MathText source={m.label} />
            </p>
            <MathText block source={m.explanation} className="text-muted" />
          </>
        ) : (
          <p>{copy}</p>
        )}
      </div>
    </div>
  )
}

/** "Your answer" (danger) and "Correct answer" (success): each a tint with a mark-coloured border, a cross or a tick and its words. */
function AnswerBox({ tone, label, children }: { tone: 'danger' | 'success'; label: string; children: ReactNode }) {
  return (
    <div className={cx('min-w-0 rounded-card border px-4 py-3', tone === 'danger' ? 'border-danger-mark bg-danger-soft' : 'border-success-mark bg-success-soft')}>
      <dt className={cx('flex items-center gap-2 text-sm font-medium', tone === 'danger' ? 'text-danger' : 'text-success')}>
        {tone === 'danger' ? <XIcon size={14} strokeWidth={2.6} /> : <CheckIcon size={14} strokeWidth={2.6} />}
        {label}
      </dt>
      <dd className="mt-1.5 overflow-x-auto overflow-y-hidden py-0.5 text-lg text-ink">{children}</dd>
    </div>
  )
}

function AnswerComparison({ part, responses }: { part: ProblemPart; responses: Responses }) {
  return (
    // minmax(0, 1fr): a long answer scrolls inside its box instead of widening the page on a phone
    <dl className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
      <AnswerBox tone="danger" label="Your answer">
        <ResponseValue part={part} response={responses[part.id]} />
      </AnswerBox>
      <AnswerBox tone="success" label="Correct answer">
        <CorrectValue part={part} />
      </AnswerBox>
    </dl>
  )
}

function YourCorrectAnswer({ part, responses }: { part: ProblemPart; responses: Responses }) {
  return (
    <div className="rounded-card border border-success-mark bg-success-soft px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-medium text-success">
        <CheckIcon size={14} strokeWidth={2.6} />
        Your answer
      </p>
      <div className="mt-1.5 overflow-x-auto overflow-y-hidden py-0.5 text-lg text-ink">
        <ResponseValue part={part} response={responses[part.id]} />
      </div>
    </div>
  )
}

/** The checker reread a power the box ended too early or too late (3^2x shows as 3²x): say how it read the answer. */
function PowerNote({ readAs }: { readAs: string }) {
  return (
    <div className="flex gap-2.5 rounded-card bg-surface-2 px-4 py-3 text-body text-ink">
      <InfoIcon size={18} className="mt-0.5 shrink-0" />
      <MathText block source={powerReadNote(readAs)} className="min-w-0 overflow-x-auto overflow-y-hidden" />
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
          <h4 id={headingId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body font-medium text-success">
            <CheckIcon size={18} strokeWidth={2.6} />
            Part {partLetter(index)} correct
            <span className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden font-normal text-ink">
              <CorrectValue part={part} />
            </span>
          </h4>
        ) : null}
        {result.readAs ? <PowerNote readAs={result.readAs} /> : null}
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
        <h4 id={headingId} className="flex items-center gap-2 text-body font-medium text-danger">
          <XIcon size={18} strokeWidth={2.6} />
          Part {partLetter(index)}
        </h4>
      ) : null}
      <AnswerComparison part={part} responses={responses} />
      {result.readAs ? <PowerNote readAs={result.readAs} /> : null}
      <WhyBox result={result} />
      {part.steps.length ? (
        <div className="border-t border-line pt-5">
          <h4 className="mb-4 text-body font-medium text-ink">How to solve it</h4>
          <SolutionSteps steps={part.steps} />
        </div>
      ) : null}
    </section>
  )
}

type Outcome = 'correct' | 'partial' | 'wrong' | 'blank'

/**
 * The band at the top of the panel: right, partly right and wrong in their mark colours with
 * near-black text, each with its own icon and words; nothing entered is a plain grey band.
 */
const OUTCOME_BAND: Record<Outcome, string> = {
  correct: 'bg-success-mark text-on-mark',
  partial: 'bg-warning-mark text-on-mark',
  wrong: 'bg-danger-mark text-on-mark',
  blank: 'border-b border-line bg-surface-2 text-ink',
}
const OUTCOME_BORDER: Record<Outcome, string> = {
  correct: 'border-success-mark',
  partial: 'border-warning-mark',
  wrong: 'border-danger-mark',
  blank: 'border-field',
}

function OutcomeIcon({ outcome }: { outcome: Outcome }) {
  if (outcome === 'correct') return <CheckIcon size={20} strokeWidth={3} />
  if (outcome === 'partial') return <HalfIcon size={20} strokeWidth={2.4} />
  if (outcome === 'wrong') return <XIcon size={18} strokeWidth={3} />
  return <MinusIcon size={20} strokeWidth={2.6} />
}

/**
 * Feedback after checking: a celebration (with the solution collapsed) when
 * right; otherwise "Not quite", your answer vs the correct one, why it's wrong
 * (misconception or generic pattern), the worked steps and a link back to the
 * moment in the video where this is taught. In practice the first miss shows
 * the `hint` tier instead (why + self-check + video, no answer) so the learner
 * can try again. Practice feedback ends with "Report a problem".
 */
export function FeedbackPanel({
  problem,
  result,
  responses,
  variant = 'practice',
  tier = 'full',
  retry = false,
  className,
  ref,
}: FeedbackPanelProps & { ref?: Ref<HTMLDivElement> }) {
  const multi = problem.parts.length > 1
  const correctParts = result.parts.filter((p) => p.correct).length
  // nothing entered ("Show me how", or a test question left blank): no "Not quite" for an answer never given
  const allBlank = !result.correct && result.parts.length > 0 && result.parts.every((p) => p.generic === 'blank')
  const hint = tier === 'hint' && !result.correct && !allBlank && variant === 'practice'
  const headline = result.correct
    ? variant === 'results'
      ? 'Correct'
      : retry
        ? 'That’s it.'
        : correctLine(problem.seed)
    : allBlank
      ? variant === 'results'
        ? 'Not answered'
        : 'Here’s how to do it'
      : multi && correctParts > 0
        ? `Not quite: ${correctParts} of ${problem.parts.length} parts correct`
        : 'Not quite'

  const outcome: Outcome = result.correct ? 'correct' : allBlank ? 'blank' : multi && correctParts > 0 ? 'partial' : 'wrong'

  return (
    <div
      ref={ref}
      tabIndex={-1}
      data-outcome={outcome}
      className={cx('overflow-hidden rounded-card border bg-surface', OUTCOME_BORDER[outcome], 'animate-fade-in motion-reduce:animate-none', className)}
    >
      <p className={cx('flex items-center gap-3 px-4 py-3 text-[clamp(1.25rem,1.05rem+0.6vw,1.75rem)] leading-tight font-medium sm:px-6', OUTCOME_BAND[outcome])}>
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center">
          <OutcomeIcon outcome={outcome} />
        </span>
        {headline}
      </p>
      <div className="space-y-5 p-4 sm:p-6">
        {retry && result.correct && variant === 'practice' ? <p className="text-body text-ink">{RETRY_CORRECT_LINE}</p> : null}

        {hint ? (
          <HintTier problem={problem} result={result} />
        ) : (
          problem.parts.map((part, i) => {
            const pr = result.parts.find((r) => r.partId === part.id)
            if (!pr) return null
            return (
              <PartFeedback key={part.id} part={part} index={i} multi={multi} result={pr} responses={responses} showAnswer={variant === 'results'} />
            )
          })
        )}

        {problem.video ? <RewatchLink video={problem.video} /> : null}

        {variant === 'practice' && FEATURES.reports ? (
          <div className="border-t border-line pt-2">
            {/* a link-styled button among the panel's text: underlined, like Report a mistake on the lesson page */}
            <ReportButton
              variant="link"
              className="underline decoration-1 hover:decoration-2"
              context={{
                kind: 'problem',
                lessonId: getSkill(problem.skillId)?.lessonId ?? problem.video?.lessonId,
                skillId: problem.skillId,
                seed: problem.seed,
                difficulty: problem.difficulty,
                path: typeof window === 'undefined' ? undefined : window.location.pathname + window.location.search,
              }}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** First miss in practice: what probably went wrong and how to check it, without the answer or the solution. */
function HintTier({ problem, result }: { problem: Problem; result: ProblemResult }) {
  const multi = problem.parts.length > 1
  const firstWrong = problem.parts.find((p) => !result.parts.find((r) => r.partId === p.id)?.correct)
  const selfCheck = problem.hint ?? (firstWrong ? SELF_CHECK_COPY[firstWrong.answer.kind] : null)
  return (
    <>
      {problem.parts.map((part, i) => {
        const pr = result.parts.find((r) => r.partId === part.id)
        if (!pr) return null
        if (pr.correct) {
          return multi ? (
            <div key={part.id} className="space-y-2">
              <p className="flex items-center gap-2 text-body font-medium text-success">
                <CheckIcon size={18} strokeWidth={2.6} />
                Part {partLetter(i)} is right
              </p>
              {pr.readAs ? <PowerNote readAs={pr.readAs} /> : null}
            </div>
          ) : null
        }
        return (
          <section key={part.id} className="space-y-2">
            {multi ? (
              <h4 className="flex items-center gap-2 text-body font-medium text-danger">
                <XIcon size={18} strokeWidth={2.6} />
                Part {partLetter(i)}
              </h4>
            ) : null}
            {pr.readAs ? <PowerNote readAs={pr.readAs} /> : null}
            <WhyBox result={pr} fallback={HINT_FALLBACK_COPY} />
          </section>
        )
      })}
      {selfCheck ? (
        <div className="flex gap-3 rounded-card border border-field px-4 py-3.5 text-body text-ink">
          <SparkleIcon size={20} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            {problem.hint ? <p className="mb-1 font-medium">Check yourself</p> : null}
            <MathText block source={selfCheck} />
          </div>
        </div>
      ) : null}
      <p className="text-body text-muted">{TRY_AGAIN_NOTE}</p>
    </>
  )
}
