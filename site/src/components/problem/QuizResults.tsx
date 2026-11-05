import { useEffect, useMemo, useRef, useState } from 'react'
import { lessonPath } from '../../content/index'
import { useProgress } from '../../lib/progress/store'
import { skillLevel } from '../../lib/progress/selectors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { cx } from '../ui/cx'
import { AlertIcon, ArrowLeftIcon, CheckIcon, ChevronDownIcon, RotateIcon, TargetIcon, XIcon } from '../ui/Icon'
import { MinusIcon } from './icons'
import { formatClock } from './format'
import { CategoryMarksTable, CategoryName, LevelBadge, MarksTag } from './Marks'
import { awardedMarks, computeQuizMarks, groupSections, itemMarks, marksPercent, ontarioLevel } from './ontario'
import type { ProblemEntry } from './problemSet'
import { ProblemCard } from './ProblemCard'
import type { QuizResultsState } from './quizStorage'
import { isProblemStarted } from './responses'
import { ScoreHeader } from './ScoreHeader'
import { SkillBreakdown } from './SkillBreakdown'
import { groupBySkill } from './skillRows'

export interface QuizResultsProps {
  state: QuizResultsState
  entries: ProblemEntry[]
  onRetake: () => void
}

type Filter = 'all' | 'wrong'

/**
 * Ontario-style results: overall marks and level, marks and level per
 * achievement category, per-skill mastery, then a question-by-question review
 * grouped by test section with [earned/possible], why it was wrong and the solution.
 */
export function QuizResults({ state, entries, onRetake }: QuizResultsProps) {
  const progress = useProgress()
  const [filter, setFilter] = useState<Filter>('all')
  const topRef = useRef<HTMLDivElement>(null)

  const problems = useMemo(() => entries.map((e) => e.problem), [entries])
  const marks = useMemo(() => computeQuizMarks(problems, state.results), [problems, state.results])
  const sections = useMemo(() => groupSections(problems), [problems])
  const pct = marksPercent(marks.earned, marks.possible)
  const level = ontarioLevel(pct)

  const correct = state.results.filter((r) => r.correct).length
  const total = state.results.length
  const anyWrong = correct < total
  const usedSec = Math.min(state.timeLimitSec, Math.max(0, (state.submittedAt - state.startedAt) / 1000))
  const rows = groupBySkill(entries.map((e, i) => ({ skillId: e.problem.skillId, correct: Boolean(state.results[i]?.correct) }))).map(
    (row) => ({ ...row, levelAfter: skillLevel(progress, row.skillId) }),
  )

  useEffect(() => {
    topRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [])

  const visible = (i: number) => filter === 'all' || !state.results[i]?.correct

  return (
    <div className="space-y-6 animate-rise motion-reduce:animate-none">
      {state.timedOut ? (
        <div role="status" className="flex items-center gap-3 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-[0.98rem] text-ink">
          <AlertIcon size={20} className="shrink-0 text-warning" />
          Time’s up — your quiz was submitted automatically. Anything left blank got no marks.
        </div>
      ) : null}

      <Card padding="lg">
        <div ref={topRef} tabIndex={-1} className="outline-none">
          <ScoreHeader
            eyebrow="Quiz results"
            correct={correct}
            total={total}
            marks={marks}
            badge={<LevelBadge level={level} size="lg" />}
            timeSec={usedSec}
            timeNote={<span className="text-faint">of {formatClock(state.timeLimitSec)}</span>}
          >
            <p className="text-[0.98rem] font-medium text-ink">
              {level.explanation}
            </p>
            <p className="text-[0.98rem] text-muted">
              {anyWrong
                ? 'Go through the questions you missed below — each one shows why and how to do it.'
                : 'Full marks. Your mastery levels below have gone up.'}
            </p>
          </ScoreHeader>
        </div>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {anyWrong ? (
            <Button to={`/review?lessonId=${encodeURIComponent(state.lessonId)}`} size="lg" leading={<TargetIcon size={18} />}>
              Practise your mistakes
            </Button>
          ) : null}
          <Button size="lg" variant={anyWrong ? 'secondary' : 'primary'} onClick={onRetake} leading={<RotateIcon size={18} />}>
            Retake quiz (new questions)
          </Button>
          <Button to={lessonPath(state.lessonId)} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
            Back to lesson
          </Button>
        </div>
      </Card>

      <Card padding="md">
        <h2 className="text-lg font-bold text-ink">By category</h2>
        <p className="mt-0.5 text-sm text-muted">Marks in each part of the Ontario achievement chart, and the level they show.</p>
        <CategoryMarksTable marks={marks} className="mt-2" />
      </Card>

      <Card padding="md">
        <h2 className="text-lg font-bold text-ink">By skill</h2>
        <p className="mt-0.5 text-sm text-muted">Questions fully correct on each skill, and your mastery level now.</p>
        <SkillBreakdown rows={rows} className="mt-2" />
      </Card>

      <section aria-labelledby="quiz-review-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="quiz-review-heading" className="text-xl font-bold text-ink">
            Question by question
          </h2>
          {anyWrong ? (
            <div role="group" aria-label="Show" className="inline-flex rounded-xl border border-line bg-surface p-1">
              {(['all', 'wrong'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cx(
                    'min-h-9 rounded-lg px-3 text-sm font-semibold transition-colors',
                    filter === f ? 'bg-brand-600 text-on-brand' : 'text-muted hover:text-ink',
                  )}
                >
                  {f === 'all' ? `All (${total})` : `Missed (${total - correct})`}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {sections.map((sec, k) => {
          const shown = sec.indices.filter(visible)
          if (shown.length === 0) return null
          const earned = marks.byCategory[sec.category]?.earned ?? 0
          const headingId = `quiz-review-section-${sec.category}`
          return (
            <section key={sec.category} aria-labelledby={headingId} className="space-y-3">
              <div className="flex items-end justify-between gap-3 border-b-2 border-ink/75 pb-1.5">
                <h3 id={headingId} className="font-display text-lg font-bold leading-tight text-ink">
                  <span className="mr-2 text-muted">Section {String.fromCharCode(65 + k)}</span>
                  <CategoryName category={sec.category} />
                </h3>
                <MarksTag earned={earned} possible={sec.marks} className="text-base" />
              </div>
              <ol role="list" className="space-y-3">
                {shown.map((i) => (
                  <QuestionReview key={i} index={i} entry={entries[i] as ProblemEntry} state={state} />
                ))}
              </ol>
            </section>
          )
        })}
      </section>
    </div>
  )
}

function QuestionReview({ index, entry, state }: { index: number; entry: ProblemEntry; state: QuizResultsState }) {
  const result = state.results[index]
  const responses = state.responses[index] ?? {}
  const answered = isProblemStarted(entry.problem, responses)
  const possible = itemMarks(entry.problem)
  const earned = awardedMarks(entry.problem, result)
  const status = result?.correct ? 'correct' : !answered ? 'blank' : earned > 0 || result?.parts.some((p) => p.correct) ? 'partial' : 'wrong'
  const label = { correct: 'Correct', partial: 'Partly correct', wrong: 'Incorrect', blank: 'Not answered' }[status]

  return (
    <li>
      <details open={status !== 'correct'} className="group/q rounded-card border border-line bg-surface shadow-card">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-4 py-3 hover:bg-surface-2/60 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className={cx(
              'grid size-7 shrink-0 place-items-center rounded-full text-surface',
              status === 'correct' && 'bg-success',
              status === 'partial' && 'bg-accent-500',
              status === 'wrong' && 'bg-danger',
              status === 'blank' && 'bg-faint',
            )}
          >
            {status === 'correct' ? (
              <CheckIcon size={15} strokeWidth={3} />
            ) : status === 'wrong' || status === 'partial' ? (
              <XIcon size={13} strokeWidth={3} />
            ) : (
              <MinusIcon size={14} strokeWidth={3} />
            )}
          </span>
          <span className="flex-1 font-semibold text-ink">
            Question {index + 1} <MarksTag earned={earned} possible={possible} className="ml-1" />
          </span>
          <span
            className={cx(
              'text-sm font-semibold',
              status === 'correct' && 'text-success',
              status === 'partial' && 'text-accent-ink',
              status === 'wrong' && 'text-danger',
              status === 'blank' && 'text-muted',
            )}
          >
            {label}
          </span>
          <ChevronDownIcon size={18} className="text-muted transition-transform duration-200 group-open/q:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="border-t border-line px-3.5 py-5 sm:px-6">
          {result ? <ProblemCard problem={entry.problem} responses={responses} result={result} hideInputs feedbackVariant="results" /> : null}
        </div>
      </details>
    </li>
  )
}
