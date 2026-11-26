import { useEffect, useMemo, useRef, useState } from 'react'
import type { Course } from '../../content/types'
import { nextStep } from '../../lib/nextStep'
import { useProgress } from '../../lib/progress/store'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { cx } from '../ui/cx'
import { AlertIcon, ArrowLeftIcon, CheckIcon, ChevronDownIcon, RotateIcon, TargetIcon, XIcon } from '../ui/Icon'
import { MinusIcon } from '../problem/icons'
import { formatClock } from '../problem/format'
import { CategoryMarksTable, CategoryName, LevelBadge, MarksTag } from '../problem/Marks'
import { awardedMarks, itemMarks, marksPercent, ontarioLevel } from '../problem/ontario'
import type { ProblemEntry } from '../problem/problemSet'
import { ProblemCard } from '../problem/ProblemCard'
import { isProblemStarted } from '../problem/responses'
import { ScoreHeader } from '../problem/ScoreHeader'
import { SkillBreakdown } from '../problem/SkillBreakdown'
import { assessmentMarks, type AssessmentLayout, type AssessmentSection } from './layout'
import { missedSkills, reviewHref, skillRowsWithChanges } from './results'
import { GoOverThese, UpNextButton } from './resultsParts'
import type { AssessmentRef, AssessmentResultsState } from './storage'

export interface AssessmentResultsProps {
  state: AssessmentResultsState
  entries: ProblemEntry[]
  layout: AssessmentLayout
  /** "test" or "exam" (copy) */
  noun: 'test' | 'exam'
  /** "Unit 1 test results" */
  eyebrow: string
  course: Course | undefined
  /** where nextStep should look from */
  nextFrom?: { unitId?: string; lessonId?: string }
  onRetake: () => void
  back: { to: string; label: string }
}

type Filter = 'all' | 'wrong'

/**
 * Ontario-style results for a unit test or the exam: overall marks and level,
 * marks by category (and by part on the exam), each skill's level before →
 * after, "Go over these" for every missed skill, the Up next step, and a
 * question-by-question review with full worked solutions.
 */
export function AssessmentResults({ state, entries, layout, noun, eyebrow, course, nextFrom, onRetake, back }: AssessmentResultsProps) {
  const progress = useProgress()
  const [filter, setFilter] = useState<Filter>('all')
  const topRef = useRef<HTMLDivElement>(null)

  const problems = useMemo(() => entries.map((e) => e.problem), [entries])
  const partIds = useMemo(() => entries.map((e) => (e.ref as AssessmentRef).partId), [entries])
  const marks = useMemo(() => assessmentMarks(problems, state.results, partIds), [problems, state.results, partIds])
  const pct = marksPercent(marks.earned, marks.possible)
  const level = ontarioLevel(pct)

  const correct = state.results.filter((r) => r.correct).length
  const total = state.results.length
  const anyWrong = correct < total
  const usedSec = Math.min(state.timeLimitSec, Math.max(0, (state.submittedAt - state.startedAt) / 1000))
  const checked = entries.map((e, i) => ({ skillId: e.problem.skillId, problem: e.problem, correct: Boolean(state.results[i]?.correct) }))
  const rows = skillRowsWithChanges(progress, state.sessionId, checked)
  const missed = missedSkills(checked)
  const step = course ? nextStep(progress, course, nextFrom) : null

  const partRows = layout.parts.map((p) => {
    const m = marks.byPart?.[p.id] ?? { earned: 0, possible: p.marks }
    return { ...p, earned: m.earned, possible: m.possible, pct: marksPercent(m.earned, m.possible) }
  })
  const weakest = partRows.length > 1 ? [...partRows].sort((a, b) => a.pct - b.pct)[0] : undefined

  useEffect(() => {
    topRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [])

  const visible = (i: number) => filter === 'all' || !state.results[i]?.correct
  const Noun = noun === 'exam' ? 'exam' : 'test'

  const sectionBlock = (sec: AssessmentSection) => {
    const shown = sec.indices.filter(visible)
    if (shown.length === 0) return null
    const earned = sec.indices.reduce((n, i) => n + awardedMarks(problems[i] as ProblemEntry['problem'], state.results[i]), 0)
    const headingId = `review-section-${sec.letter}`
    return (
      <section key={sec.key} aria-labelledby={headingId} className="space-y-3">
        <div className="flex items-end justify-between gap-3 border-b-2 border-ink/75 pb-1.5">
          <h3 id={headingId} className="font-display text-lg font-bold leading-tight text-ink">
            <span className="mr-2 text-muted">Section {sec.letter}</span>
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
  }

  return (
    <div className="space-y-6 animate-rise motion-reduce:animate-none">
      {state.timedOut ? (
        <div role="status" className="flex items-center gap-3 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-[0.98rem] text-ink">
          <AlertIcon size={20} className="shrink-0 text-warning" />
          Time’s up. Your {Noun} was handed in automatically, and anything left blank received no marks.
        </div>
      ) : null}

      <Card padding="lg">
        <div ref={topRef} tabIndex={-1} className="outline-none">
          <ScoreHeader
            eyebrow={eyebrow}
            correct={correct}
            total={total}
            marks={marks}
            badge={<LevelBadge level={level} size="lg" />}
            timeSec={usedSec}
            timeNote={<span className="text-faint">of {formatClock(state.timeLimitSec)}</span>}
          >
            <p className="text-[0.98rem] font-medium text-ink">{level.explanation}</p>
            <p className="text-[0.98rem] text-muted">
              {anyWrong ? 'Review the skills you missed below. Each question shows what went wrong and how to solve it.' : 'Full marks. Your skill levels are below.'}
            </p>
          </ScoreHeader>
        </div>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <UpNextButton step={step} />
          {anyWrong ? (
            <Button
              to={reviewHref(missed.map((m) => m.lessonId))}
              size="lg"
              variant={step ? 'secondary' : 'primary'}
              leading={<TargetIcon size={18} />}
            >
              Practice my mistakes ({total - correct})
            </Button>
          ) : null}
          <Button size="lg" variant="secondary" onClick={onRetake} leading={<RotateIcon size={18} />}>
            Retake with new questions
          </Button>
          <Button to={back.to} size="lg" variant="ghost" leading={<ArrowLeftIcon size={18} />}>
            {back.label}
          </Button>
        </div>
      </Card>

      {partRows.length > 0 ? (
        <Card padding="md">
          <h2 className="text-lg font-bold text-ink">By part</h2>
          <p className="mt-0.5 text-sm text-muted">One part per unit.</p>
          <ul role="list" className="mt-2 divide-y divide-line">
            {partRows.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-muted">Part {p.number}</span>
                  <span className="block font-semibold text-ink">{p.title}</span>
                </span>
                <span className="tabular-nums text-ink">
                  {p.earned}/{p.possible}
                </span>
                <span className="w-12 text-right tabular-nums text-ink">{p.pct}%</span>
                <LevelBadge level={ontarioLevel(p.pct)} size="sm" />
              </li>
            ))}
          </ul>
          {weakest && weakest.pct < 100 ? (
            <p className="mt-3 text-[0.98rem] text-ink">
              Your weakest part: <strong className="font-semibold">Part {weakest.number} · {weakest.title}</strong>. The skills to go over are listed below.
            </p>
          ) : null}
        </Card>
      ) : null}

      <Card padding="md">
        <h2 className="text-lg font-bold text-ink">By category</h2>
        <p className="mt-0.5 text-sm text-muted">Marks in each part of the Ontario achievement chart, and the level they show.</p>
        <CategoryMarksTable marks={marks} className="mt-2" />
      </Card>

      <Card padding="md">
        <h2 className="text-lg font-bold text-ink">Skills</h2>
        <p className="mt-0.5 text-sm text-muted">Questions fully correct on each skill, and your level before → after this {Noun}.</p>
        <SkillBreakdown rows={rows} className="mt-2" />
      </Card>

      {missed.length > 0 ? (
        <Card padding="md">
          <h2 className="text-lg font-bold text-ink">Go over these</h2>
          <p className="mt-0.5 text-sm text-muted">Rewatch the moment in the video, then practice the skill with 4 new questions.</p>
          <GoOverThese skills={missed} className="mt-1" />
        </Card>
      ) : null}

      <section aria-labelledby="review-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="review-heading" className="text-xl font-bold text-ink">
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
                  className={cx('min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors', filter === f ? 'bg-brand-600 text-on-brand' : 'text-muted hover:text-ink')}
                >
                  {f === 'all' ? `All (${total})` : `Missed (${total - correct})`}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {layout.parts.length > 0
          ? layout.parts.map((part) => (
              <section key={part.id} aria-label={`Part ${part.number}: ${part.title}`} className="space-y-4">
                <h3 className="font-display text-xl font-extrabold text-ink">
                  Part {part.number} · {part.title}
                </h3>
                {part.sections.map(sectionBlock)}
              </section>
            ))
          : layout.sections.map(sectionBlock)}
      </section>
    </div>
  )
}

function QuestionReview({ index, entry, state }: { index: number; entry: ProblemEntry; state: AssessmentResultsState }) {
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
