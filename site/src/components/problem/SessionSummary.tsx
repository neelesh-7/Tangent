import { useEffect, useRef } from 'react'
import type { ProblemResult } from '../../engine/types'
import type { SessionRecord } from '../../lib/progress/types'
import { getCourse, getLesson, lessonPath } from '../../content/index'
import { nextStep } from '../../lib/nextStep'
import { useProgress } from '../../lib/progress/store'
import { WIDE_COLUMN } from '../assessment/introParts'
import { reviewHref } from '../assessment/results'
import { ResultsSection, UpNextButton } from '../assessment/resultsParts'
import { paths, unitLabel } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowLeftIcon, BoltIcon, RotateIcon, StopwatchIcon, TargetIcon } from '../ui/Icon'
import { GoOverLessons } from './GoOverLessons'
import { lessonOfProblem, missedLessons } from './missedLessons'
import type { ProblemEntry } from './problemSet'
import type { RunnerMode } from './PracticeRunner'
import { ScoreHeader } from './ScoreHeader'

/** How the bonus question went (practice sets that ended with exactly one miss). */
export interface BonusOutcome {
  /** index of the one missed question in the set */
  missedIndex: number
  correct: boolean
}

export interface SessionSummaryProps {
  mode: RunnerMode
  entries: ProblemEntry[]
  /** results of the set's questions (not the bonus) */
  results: (ProblemResult | null)[]
  /** seconds per question, including the bonus question's if there was one */
  times: number[]
  lessonId: string | null
  scope?: SessionRecord['scope']
  variant?: SessionRecord['variant']
  /** omitted = no restart button */
  onRestart?: () => void
  bonus?: BonusOutcome
}

function eyebrowFor(mode: RunnerMode): string {
  if (mode === 'review') return 'Review set complete'
  if (mode === 'unit-test') return 'Untimed unit test complete'
  return 'Practice complete'
}

/** End-of-set screen: score, time, the Up next step, and the lessons to go over for anything missed. */
export function SessionSummary({ mode, entries, results, times, lessonId, scope, variant, onRestart, bonus }: SessionSummaryProps) {
  const progress = useProgress()
  const headingRef = useRef<HTMLDivElement>(null)
  const redeemed = bonus?.correct === true
  // a redeemed bonus counts as a perfect set (Khan rule): the missed question is forgiven
  const checked = entries.map((e, i) => ({
    problem: e.problem,
    correct: Boolean(results[i]?.correct) || (redeemed && i === bonus?.missedIndex),
  }))
  const correct = checked.filter((c) => c.correct).length
  const anyWrong = correct < checked.length
  const totalTime = times.reduce((a, b) => a + (b || 0), 0)
  const missed = missedLessons(checked)
  const hasMoments = missed.some((m) => m.moments.length > 0)
  // a practice set is one lesson, with Practice again above: its section is only the video moments
  const showGoOver = missed.length > 0 && (mode !== 'practice' || hasMoments)

  const loc = lessonId ? getLesson(lessonId) : undefined
  const unitId = scope?.kind === 'unit' ? scope.id : undefined
  const firstLesson = checked.map((c) => getLesson(lessonOfProblem(c.problem))).find(Boolean)
  const course = loc?.course ?? (scope?.kind === 'course' ? getCourse(scope.id) : undefined) ?? firstLesson?.course
  const unit = unitId ? course?.units.find((u) => u.id === unitId) : undefined
  const from = unitId ? { unitId } : lessonId ? { lessonId } : undefined
  const next = course ? nextStep(progress, course, from) : null
  // this very set again is "Practice again" (a link to the page it is already on would do nothing)
  const step = next && !(mode === 'practice' && next.kind === 'practice' && next.lessonId === lessonId) ? next : null
  const untimedTest = mode === 'unit-test' && variant === 'untimed'

  // The runner's finish() scrolls the page to the top (smoothly, unless motion is reduced). The focus
  // must not scroll: a focus scroll jumps at once and cuts that scroll short, so the summary opened
  // 80 px down with the back link under the header (simulations, Dec 6).
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  const restartLabel = mode === 'review' ? 'New review set' : mode === 'unit-test' ? 'Retake with new questions' : 'Practice again'

  let note: string | null
  if (untimedTest) note = 'This was the practice version. Take the timed test when you’re ready.'
  else if (anyWrong)
    note =
      mode === 'review'
        ? 'Anything you missed goes back into your review list, so it will come up again.'
        : 'Every mistake is saved, so you can practice them again with new numbers whenever you like.'
  else note = redeemed ? null : 'Every question right.'

  return (
    <div className="animate-rise pt-[calc(var(--row-pad)*1.25)] motion-reduce:animate-none">
      <section>
        {/* focus lands here when the set ends (no outline-none: a keyboard user sees where it went) */}
        <div ref={headingRef} tabIndex={-1} className="rounded-card focus-visible:outline-offset-[10px]">
          <ScoreHeader eyebrow={eyebrowFor(mode)} correct={correct} total={checked.length} timeSec={totalTime}>
            {bonus ? (
              <p className="flex items-start gap-2 text-body font-medium text-ink">
                <BoltIcon size={18} className="mt-1 shrink-0" />
                {redeemed
                  ? `You missed question ${bonus.missedIndex + 1}, then answered the bonus question correctly, so this counts as a perfect set.`
                  : 'The bonus question didn’t go your way this time, so your score stays as it was.'}
              </p>
            ) : null}
            {note ? <p className="max-w-[62ch] text-body text-muted">{note}</p> : null}
          </ScoreHeader>
        </div>

        <div className={cx('mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center', WIDE_COLUMN)}>
          {untimedTest && unitId ? (
            <Button to={paths.unitTest(unitId)} size="lg" leading={<StopwatchIcon size={18} />}>
              Take the timed test
            </Button>
          ) : (
            <UpNextButton step={step} />
          )}
          {anyWrong && mode !== 'review' ? (
            <Button
              to={reviewHref(missed.map((m) => m.lessonId))}
              size="lg"
              variant={step || untimedTest ? 'secondary' : 'primary'}
              leading={<TargetIcon size={18} />}
            >
              Practice my mistakes
            </Button>
          ) : null}
          {onRestart ? (
            <Button size="lg" variant={mode === 'review' && !step ? 'primary' : 'secondary'} onClick={onRestart} leading={<RotateIcon size={18} />}>
              {restartLabel}
            </Button>
          ) : null}
          {lessonId ? (
            <Button to={lessonPath(lessonId)} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
              Back to lesson
            </Button>
          ) : course && unit ? (
            <Button to={paths.unit(course, unit)} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
              Back to {unitLabel(unit)}
            </Button>
          ) : (
            <Button to="/progress" size="lg" variant="ghost">
              See my progress
            </Button>
          )}
        </div>
      </section>

      {showGoOver ? (
        <ResultsSection
          title="Go over these"
          lead={
            mode === 'practice'
              ? 'Rewatch the moment in the video where each missed question is worked.'
              : hasMoments
                ? 'Rewatch the moment in the video, then practice the lesson with new questions.'
                : 'Practice the lesson with new questions.'
          }
        >
          <GoOverLessons lessons={missed} current={mode === 'practice' ? lessonId : null} className="mt-5" />
        </ResultsSection>
      ) : null}
    </div>
  )
}
