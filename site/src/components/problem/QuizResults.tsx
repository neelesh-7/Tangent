import { useEffect, useRef, useState } from 'react'
import { lessonPath } from '../../content/index'
import { useProgress } from '../../lib/progress/store'
import { skillLevel } from '../../lib/progress/selectors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { cx } from '../ui/cx'
import { AlertIcon, ArrowLeftIcon, CheckIcon, ChevronDownIcon, RotateIcon, TargetIcon, XIcon } from '../ui/Icon'
import { MinusIcon } from './icons'
import { formatClock } from './format'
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

/** Score, per-skill breakdown, next steps and a question-by-question review. */
export function QuizResults({ state, entries, onRetake }: QuizResultsProps) {
  const progress = useProgress()
  const [filter, setFilter] = useState<Filter>('all')
  const topRef = useRef<HTMLDivElement>(null)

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

  const shown = entries.map((e, i) => ({ entry: e, i })).filter(({ i }) => filter === 'all' || !state.results[i]?.correct)

  return (
    <div className="space-y-6 animate-rise motion-reduce:animate-none">
      {state.timedOut ? (
        <div role="status" className="flex items-center gap-3 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-[0.98rem] text-ink">
          <AlertIcon size={20} className="shrink-0 text-warning" />
          Time’s up — your quiz was submitted automatically. Anything left blank was marked as not answered.
        </div>
      ) : null}

      <Card padding="lg">
        <div ref={topRef} tabIndex={-1} className="outline-none">
          <ScoreHeader
            eyebrow="Quiz results"
            correct={correct}
            total={total}
            timeSec={usedSec}
            timeNote={<span className="text-faint">of {formatClock(state.timeLimitSec)}</span>}
          >
            <p className="text-[0.98rem] text-muted">
              {anyWrong
                ? 'Go through the questions you missed below — each one shows why and how to do it.'
                : 'A perfect quiz. Your mastery levels below have gone up.'}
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
        <h2 className="text-lg font-bold text-ink">By skill</h2>
        <p className="mt-0.5 text-sm text-muted">Your quiz score on each skill, and your mastery level now.</p>
        <SkillBreakdown rows={rows} className="mt-2" />
      </Card>

      <section aria-labelledby="quiz-review-heading" className="space-y-3">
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
        <ol role="list" className="space-y-3">
          {shown.map(({ entry, i }) => (
            <QuestionReview key={i} index={i} entry={entry} state={state} />
          ))}
        </ol>
      </section>
    </div>
  )
}

function QuestionReview({ index, entry, state }: { index: number; entry: ProblemEntry; state: QuizResultsState }) {
  const result = state.results[index]
  const responses = state.responses[index] ?? {}
  const answered = isProblemStarted(entry.problem, responses)
  const status = result?.correct ? 'correct' : answered ? 'wrong' : 'blank'
  const label = status === 'correct' ? 'Correct' : status === 'wrong' ? 'Incorrect' : 'Not answered'

  return (
    <li>
      <details open={status !== 'correct'} className="group/q rounded-card border border-line bg-surface shadow-card">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-4 py-3 hover:bg-surface-2/60 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className={cx(
              'grid size-7 shrink-0 place-items-center rounded-full text-surface',
              status === 'correct' && 'bg-success',
              status === 'wrong' && 'bg-danger',
              status === 'blank' && 'bg-faint',
            )}
          >
            {status === 'correct' ? <CheckIcon size={15} strokeWidth={3} /> : status === 'wrong' ? <XIcon size={13} strokeWidth={3} /> : <MinusIcon size={14} strokeWidth={3} />}
          </span>
          <span className="flex-1 font-semibold text-ink">Question {index + 1}</span>
          <span
            className={cx(
              'text-sm font-semibold',
              status === 'correct' && 'text-success',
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
