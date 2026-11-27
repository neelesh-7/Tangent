import { useEffect, useRef } from 'react'
import type { ProblemResult } from '../../engine/types'
import type { SessionRecord } from '../../lib/progress/types'
import { getCourse, getLesson, lessonPath } from '../../content/index'
import { nextStep } from '../../lib/nextStep'
import { useProgress } from '../../lib/progress/store'
import { WIDE_COLUMN } from '../assessment/introParts'
import { courseOfSkills, missedSkills, reviewHref, skillRowsWithChanges } from '../assessment/results'
import { GoOverThese, ResultsSection, UpNextButton } from '../assessment/resultsParts'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowLeftIcon, BoltIcon, RotateIcon, StopwatchIcon, TargetIcon } from '../ui/Icon'
import type { ProblemEntry } from './problemSet'
import type { RunnerMode } from './PracticeRunner'
import { ScoreHeader } from './ScoreHeader'
import { SkillBreakdown } from './SkillBreakdown'

/** How the bonus question went (practice sets that ended with exactly one miss). */
export interface BonusOutcome {
  /** index of the one missed question in the set */
  missedIndex: number
  correct: boolean
}

export interface SessionSummaryProps {
  mode: RunnerMode
  /** the finished progress session (for level changes) */
  sessionId: string
  entries: ProblemEntry[]
  /** results of the set's questions (not the bonus) */
  results: (ProblemResult | null)[]
  /** seconds per question, including the bonus question's if there was one */
  times: number[]
  lessonId: string | null
  scope?: SessionRecord['scope']
  variant?: SessionRecord['variant']
  /** omitted = no restart button (e.g. a mastery challenge, once per 12 hours) */
  onRestart?: () => void
  bonus?: BonusOutcome
}

function eyebrowFor(mode: RunnerMode, scope: SessionRecord['scope']): string {
  if (mode === 'review') return 'Review set complete'
  if (mode === 'unit-test') return 'Untimed unit test complete'
  if (mode === 'challenge') return 'Mastery challenge complete'
  return scope?.kind === 'skill' ? 'Skill practice complete' : 'Practice complete'
}

/** End-of-set screen: score, time, each skill's level before → after, what to go over, and the Up next step. */
export function SessionSummary({ mode, sessionId, entries, results, times, lessonId, scope, variant, onRestart, bonus }: SessionSummaryProps) {
  const progress = useProgress()
  const headingRef = useRef<HTMLDivElement>(null)
  const redeemed = bonus?.correct === true
  // a redeemed bonus counts as a perfect set (Khan rule): the missed question is forgiven
  const checked = entries.map((e, i) => ({
    skillId: e.problem.skillId,
    problem: e.problem,
    correct: Boolean(results[i]?.correct) || (redeemed && i === bonus?.missedIndex),
  }))
  const correct = checked.filter((c) => c.correct).length
  const anyWrong = correct < checked.length
  const totalTime = times.reduce((a, b) => a + (b || 0), 0)
  const rows = skillRowsWithChanges(progress, sessionId, checked)
  const missed = missedSkills(checked)

  const loc = lessonId ? getLesson(lessonId) : undefined
  const unitId = scope?.kind === 'unit' ? scope.id : undefined
  const course = loc?.course ?? (scope?.kind === 'course' ? getCourse(scope.id) : undefined) ?? courseOfSkills(checked.map((c) => c.skillId))
  const from = unitId ? { unitId } : lessonId ? { lessonId } : undefined
  const step = course ? nextStep(progress, course, from) : null
  const untimedTest = mode === 'unit-test' && variant === 'untimed'

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: false })
  }, [])

  const restartLabel = mode === 'review' ? 'New review set' : mode === 'unit-test' ? 'Retake with new questions' : 'Practice again'

  return (
    <div className="animate-rise pt-[calc(var(--row-pad)*1.25)] motion-reduce:animate-none">
      <section>
        {/* focus lands here when the set ends (no outline-none: a keyboard user sees where it went) */}
        <div ref={headingRef} tabIndex={-1} className="rounded-card focus-visible:outline-offset-[10px]">
          <ScoreHeader eyebrow={eyebrowFor(mode, scope)} correct={correct} total={checked.length} timeSec={totalTime}>
            {bonus ? (
              <p className="flex items-start gap-2 text-body font-medium text-ink">
                <BoltIcon size={18} className="mt-1 shrink-0" />
                {redeemed
                  ? `You missed question ${bonus.missedIndex + 1}, then answered the bonus question correctly, so this counts as a perfect set.`
                  : 'The bonus question didn’t go your way this time, so your score stays as it was.'}
              </p>
            ) : null}
            <p className="max-w-[62ch] text-body text-muted">
              {untimedTest
                ? 'This was the practice version, so your levels stay as they were. Take the timed test when you’re ready.'
                : mode === 'challenge'
                  ? 'Both right on a skill moves it up a level; both wrong moves it down. Your next challenge opens in 12 hours.'
                  : anyWrong
                    ? mode === 'review'
                      ? 'Anything you missed goes back into your review list, so it will come up again.'
                      : 'Every mistake is saved, so you can practice them again with new numbers whenever you like.'
                    : redeemed
                      ? 'Your skill levels below have been updated.'
                      : 'Every question right. Your skill levels below have been updated.'}
            </p>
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
          ) : course && (mode === 'challenge' || mode === 'unit-test') ? (
            <Button to={paths.course(course)} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
              Back to {course.code || course.title}
            </Button>
          ) : (
            <Button to="/progress" size="lg" variant="ghost">
              See my progress
            </Button>
          )}
        </div>
      </section>

      <ResultsSection title="By skill" lead="Your score on each skill in this set, and your level before → after.">
        <SkillBreakdown rows={rows} className="mt-5" />
      </ResultsSection>

      {missed.length > 0 && (mode === 'unit-test' || mode === 'challenge') ? (
        <ResultsSection title="Go over these" lead="Rewatch the moment in the video, then practice the skill with 4 new questions.">
          <GoOverThese skills={missed} className="mt-5" />
        </ResultsSection>
      ) : null}
    </div>
  )
}
