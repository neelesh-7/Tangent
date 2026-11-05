import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { ProblemResult } from '../../engine/types'
import type { SessionRecord } from '../../lib/progress/types'
import { lessonPath } from '../../content/index'
import { missedSkills, reviewHref } from '../assessment/results'
import { nextAfterLesson } from '../course/lessonOrder'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { ArrowLeftIcon, ArrowRightIcon, BoltIcon } from '../ui/Icon'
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
  bonus?: BonusOutcome
}

function eyebrowFor(mode: RunnerMode, scope: SessionRecord['scope'], variant: SessionRecord['variant']): string {
  if (mode === 'review') return 'Review complete'
  if (mode === 'unit-test') return variant === 'untimed' ? 'Untimed unit test complete' : 'Unit test complete'
  if (mode === 'challenge') return 'Mastery challenge complete'
  return scope?.kind === 'skill' ? 'Skill practice complete' : 'Practice complete'
}

interface Action {
  to: string
  label: string
  back?: boolean
}

/** The ONE next step after a set, plus the quiet links beside it. */
function actionsFor(mode: RunnerMode, lessonId: string | null, mistakesHref: string | null): { primary: Action; links: Action[] } {
  const toLesson: Action | null = lessonId ? { to: lessonPath(lessonId), label: 'Back to the lesson', back: true } : null
  const mistakes: Action[] = mistakesHref ? [{ to: mistakesHref, label: 'Practise my mistakes' }] : []
  if (mode === 'review') return { primary: toLesson ?? { to: '/progress', label: 'Back to my progress', back: true }, links: [] }
  if (mode === 'practice' && lessonId) {
    const next = nextAfterLesson(lessonId)
    const primary: Action =
      next?.kind === 'lesson'
        ? { to: next.href, label: `Next lesson: ${next.lesson.title}` }
        : next?.kind === 'unit-test'
          ? { to: next.href, label: `Take the ${next.label}` }
          : { to: '/', label: 'Back to lessons', back: true }
    return { primary, links: [...(toLesson ? [toLesson] : []), ...mistakes] }
  }
  return { primary: { to: '/', label: 'Back to lessons', back: true }, links: mistakes }
}

/** End-of-set screen: the score, then ONE button for what to do next. */
export function SessionSummary({ mode, entries, results, times, lessonId, scope, variant, bonus }: SessionSummaryProps) {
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
  const mistakesHref = anyWrong && mode !== 'review' ? reviewHref(missedSkills(checked).map((m) => m.lessonId)) : null
  const { primary, links } = actionsFor(mode, lessonId, mistakesHref)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: false })
  }, [])

  return (
    <Card padding="lg" className="animate-rise motion-reduce:animate-none">
      <div ref={headingRef} tabIndex={-1} className="outline-none">
        <ScoreHeader eyebrow={eyebrowFor(mode, scope, variant)} correct={correct} total={checked.length} timeSec={totalTime}>
          {/* only when it explains the score: a redeemed bonus makes it 100% */}
          {redeemed && bonus ? (
            <p className="flex items-start gap-2 text-[0.98rem] font-medium text-ink">
              <BoltIcon size={18} className="mt-0.5 shrink-0 text-accent-ink" />
              Bonus question right, so this counts as a perfect set.
            </p>
          ) : null}
        </ScoreHeader>
      </div>

      <div className="mt-7 flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <Button
          to={primary.to}
          size="lg"
          wrap
          leading={primary.back ? <ArrowLeftIcon size={18} className="shrink-0" /> : undefined}
          trailing={primary.back ? undefined : <ArrowRightIcon size={18} className="shrink-0" />}
          className="justify-center"
        >
          {primary.label}
        </Button>
        {links.map((l) => (
          <Link
            key={l.to + l.label}
            to={l.to}
            className="inline-flex min-h-11 items-center justify-center rounded-lg font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </Card>
  )
}
