import { useEffect, useRef } from 'react'
import type { ProblemResult } from '../../engine/types'
import type { MasteryLevel } from '../../lib/progress/types'
import { getLesson, lessonPath } from '../../content/index'
import { useProgress } from '../../lib/progress/store'
import { skillLevel } from '../../lib/progress/selectors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { ArrowLeftIcon, BoltIcon, RotateIcon, StopwatchIcon, TargetIcon } from '../ui/Icon'
import type { ProblemEntry } from './problemSet'
import { ScoreHeader } from './ScoreHeader'
import { SkillBreakdown } from './SkillBreakdown'
import { groupBySkill } from './skillRows'

/** How the bonus question went (practice sets that ended with exactly one miss). */
export interface BonusOutcome {
  /** index of the one missed question in the set */
  missedIndex: number
  correct: boolean
}

export interface SessionSummaryProps {
  mode: 'practice' | 'review'
  entries: ProblemEntry[]
  /** results of the set's questions (not the bonus) */
  results: (ProblemResult | null)[]
  /** seconds per question, including the bonus question's if there was one */
  times: number[]
  levelsBefore: Record<string, MasteryLevel>
  lessonId: string | null
  onRestart: () => void
  bonus?: BonusOutcome
}

/** End-of-set screen: score, time, per-skill breakdown with mastery, next steps. */
export function SessionSummary({ mode, entries, results, times, levelsBefore, lessonId, onRestart, bonus }: SessionSummaryProps) {
  const progress = useProgress()
  const headingRef = useRef<HTMLDivElement>(null)
  const redeemed = bonus?.correct === true
  // a redeemed bonus counts as a perfect set (Khan rule): the missed question is forgiven
  const checked = entries.map((e, i) => ({ skillId: e.problem.skillId, correct: Boolean(results[i]?.correct) || (redeemed && i === bonus?.missedIndex) }))
  const correct = checked.filter((c) => c.correct).length
  const anyWrong = correct < checked.length
  const totalTime = times.reduce((a, b) => a + (b || 0), 0)
  const rows = groupBySkill(checked).map((row) => ({
    ...row,
    levelBefore: levelsBefore[row.skillId],
    levelAfter: skillLevel(progress, row.skillId),
  }))
  const lesson = lessonId ? getLesson(lessonId)?.lesson : undefined
  const hasQuiz = Boolean(lesson?.quiz?.items.length)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: false })
  }, [])

  return (
    <div className="space-y-6 animate-rise motion-reduce:animate-none">
      <Card padding="lg">
        <div ref={headingRef} tabIndex={-1} className="outline-none">
          <ScoreHeader
            eyebrow={mode === 'review' ? 'Review set complete' : 'Practice complete'}
            correct={correct}
            total={checked.length}
            timeSec={totalTime}
          >
            {bonus ? (
              <p className="flex items-start gap-2 text-[0.98rem] font-medium text-ink">
                <BoltIcon size={18} className="mt-0.5 shrink-0 text-accent-ink" />
                {redeemed
                  ? `You missed question ${bonus.missedIndex + 1}, then got the bonus question right — so this counts as a perfect set.`
                  : 'The bonus question didn’t go your way this time, so your score stays as it was.'}
              </p>
            ) : null}
            <p className="text-[0.98rem] text-muted">
              {anyWrong
                ? mode === 'review'
                  ? 'Anything you missed goes back into your review list, so it will come up again.'
                  : 'Every mistake is saved — practise them with fresh numbers whenever you like.'
                : redeemed
                  ? 'Your mastery levels below have been updated.'
                  : 'Every question right. Your mastery levels below have been updated.'}
            </p>
          </ScoreHeader>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {anyWrong && mode === 'practice' && lessonId ? (
            <Button to={`/review?lessonId=${encodeURIComponent(lessonId)}`} size="lg" leading={<TargetIcon size={18} />}>
              Practise your mistakes
            </Button>
          ) : null}
          {mode === 'practice' && hasQuiz && lessonId ? (
            <Button
              to={`/quiz/${encodeURIComponent(lessonId)}`}
              size="lg"
              variant={anyWrong ? 'secondary' : 'primary'}
              leading={<StopwatchIcon size={18} />}
            >
              Take the quiz
            </Button>
          ) : null}
          <Button size="lg" variant={mode === 'review' ? 'primary' : 'secondary'} onClick={onRestart} leading={<RotateIcon size={18} />}>
            {mode === 'review' ? 'New review set' : 'Practise again'}
          </Button>
          {lessonId ? (
            <Button to={lessonPath(lessonId)} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
              Back to lesson
            </Button>
          ) : (
            <Button to="/progress" size="lg" variant="ghost">
              See my progress
            </Button>
          )}
        </div>
      </Card>

      <Card padding="md">
        <h2 className="text-lg font-bold text-ink">By skill</h2>
        <p className="mt-0.5 text-sm text-muted">Your score on each skill in this set, and your mastery level now.</p>
        <SkillBreakdown rows={rows} className="mt-2" />
      </Card>
    </div>
  )
}
