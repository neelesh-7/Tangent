import { memo, startTransition, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Course } from '../../content/types'
import { nextStep } from '../../lib/nextStep'
import { useProgress } from '../../lib/progress/store'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { AlertIcon, ArrowLeftIcon, CheckIcon, ChevronDownIcon, RotateIcon, TargetIcon, XIcon } from '../ui/Icon'
import { HalfIcon, MinusIcon } from '../problem/icons'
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
import { reviewBodyEstimate, useBuildWhenNear } from './reviewBody'
import { WIDE_COLUMN } from './introParts'
import { GoOverThese, ResultsSection, UpNextButton } from './resultsParts'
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
  // Only the score and its buttons come with the hand-in click itself; the sections under them follow
  // straight after, built in short slices (a transition), so a slow phone shows the result at once
  // instead of freezing on the whole page. The question bodies wait until they are near (reviewBody.ts).
  const [rest, setRest] = useState(false)
  useEffect(() => {
    startTransition(() => setRest(true))
  }, [])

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
  const rows = rest ? skillRowsWithChanges(progress, state.sessionId, checked) : []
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
        <div className="flex items-end justify-between gap-3 border-b border-line pb-2.5">
          <h3 id={headingId} className="text-body font-medium text-ink">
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
    <div className="animate-rise pt-[calc(var(--row-pad)*1.25)] motion-reduce:animate-none">
      {state.timedOut ? (
        <div role="status" className="mb-8 flex items-start gap-3 rounded-card border border-warning-mark bg-warning-soft px-4 py-3 text-body text-ink">
          <AlertIcon size={20} className="mt-0.5 shrink-0 text-warning" />
          <span className="min-w-0">Time’s up. Your {Noun} was handed in automatically, and anything left blank received no marks.</span>
        </div>
      ) : null}

      <section>
        {/* focus lands here when the results open (no outline-none: a keyboard user sees where it went) */}
        <div ref={topRef} tabIndex={-1} className="rounded-card focus-visible:outline-offset-[10px]">
          <ScoreHeader
            eyebrow={eyebrow}
            correct={correct}
            total={total}
            marks={marks}
            badge={<LevelBadge level={level} size="lg" />}
            timeSec={usedSec}
            timeNote={<span className="text-faint">of {formatClock(state.timeLimitSec)}</span>}
          >
            <p className="max-w-[62ch] text-body font-medium text-ink">{level.explanation}</p>
            <p className="max-w-[62ch] text-body text-muted">
              {anyWrong ? 'Review the skills you missed below. Each question shows what went wrong and how to solve it.' : 'Full marks. Your skill levels are below.'}
            </p>
          </ScoreHeader>
        </div>
        <div className={cx('mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center', WIDE_COLUMN)}>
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
      </section>

      {rest ? (
        <>
          {partRows.length > 0 ? (
            <ResultsSection title="By part" lead="One part per unit.">
              <ul role="list" className="mt-5 divide-y divide-line border-y border-line">
                {partRows.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block text-body text-muted">Part {p.number}</span>
                      <span className="block text-body font-medium text-ink">{p.title}</span>
                    </span>
                    <span className="flex items-center gap-4">
                      <span className="text-body tabular-nums text-ink">
                        {p.earned}/{p.possible}
                      </span>
                      <span className="w-12 text-right text-body tabular-nums text-ink">{p.pct}%</span>
                      <LevelBadge level={ontarioLevel(p.pct)} size="sm" />
                    </span>
                  </li>
                ))}
              </ul>
              {weakest && weakest.pct < 100 ? (
                <p className="mt-4 max-w-[62ch] text-body text-ink">
                  Your weakest part: <strong className="font-medium">Part {weakest.number} · {weakest.title}</strong>. The skills to go over are listed below.
                </p>
              ) : null}
            </ResultsSection>
          ) : null}

          <ResultsSection title="By category" lead="Marks in each part of the Ontario achievement chart, and the level they show.">
            <CategoryMarksTable marks={marks} className="mt-5" />
          </ResultsSection>

          <ResultsSection title="Skills" lead={`Questions fully correct on each skill, and your level before → after this ${Noun}.`}>
            <SkillBreakdown rows={rows} className="mt-5" />
          </ResultsSection>

          {missed.length > 0 ? (
            <ResultsSection title="Go over these" lead="Rewatch the moment in the video, then practice the skill with 4 new questions.">
              <GoOverThese skills={missed} className="mt-5" />
            </ResultsSection>
          ) : null}

          <ResultsSection
            title="Question by question"
            headingId="review-heading"
            aside={
              anyWrong ? (
                // the chosen filter is the white pill (5:1 on the page) with the page grey on it
                <div role="group" aria-label="Show" className="inline-flex rounded-full border border-field p-1">
                  {(['all', 'wrong'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                      className={cx(
                        'min-h-11 rounded-full px-4 text-body font-medium transition-colors',
                        filter === f ? 'bg-brand-600 text-on-brand' : 'text-ink hover:bg-brand-50',
                      )}
                    >
                      {f === 'all' ? `All (${total})` : `Missed (${total - correct})`}
                    </button>
                  ))}
                </div>
              ) : null
            }
          >
            <div className="mt-6 space-y-8">
              {layout.parts.length > 0
                ? layout.parts.map((part) => (
                    <section key={part.id} aria-label={`Part ${part.number}: ${part.title}`} className="space-y-5">
                      <h3 className="text-medium text-ink">
                        Part {part.number} · {part.title}
                      </h3>
                      {part.sections.map(sectionBlock)}
                    </section>
                  ))
                : layout.sections.map(sectionBlock)}
            </div>
          </ResultsSection>
        </>
      ) : (
        // holds the footer below the screen until the sections arrive
        <div aria-hidden="true" className="min-h-svh" />
      )}
    </div>
  )
}

type QuestionStatus = 'correct' | 'partial' | 'wrong' | 'blank'

/** The status dot: right, partly right and wrong on their mark colours with a near-black icon; blank a plain ring. */
const STATUS_DOT: Record<QuestionStatus, string> = {
  correct: 'bg-success-mark text-on-mark',
  partial: 'bg-warning-mark text-on-mark',
  wrong: 'bg-danger-mark text-on-mark',
  blank: 'border-[1.5px] border-field text-ink',
}
const STATUS_TEXT: Record<QuestionStatus, string> = { correct: 'text-success', partial: 'text-warning', wrong: 'text-danger', blank: 'text-muted' }

/**
 * One question: its row (number, marks, status) at once; missed ones open. The body (the question, the
 * answers and the worked solution) is built only once it comes near the screen while open, or before
 * printing (reviewBody.ts): building every body at hand-in froze a phone for 10 s on the exam. Memo:
 * the page re-renders on every progress change, and a built body has dozens of KaTeX blocks.
 */
const QuestionReview = memo(function QuestionReview({ index, entry, state }: { index: number; entry: ProblemEntry; state: AssessmentResultsState }) {
  const result = state.results[index]
  const responses = state.responses[index] ?? {}
  const answered = isProblemStarted(entry.problem, responses)
  const possible = itemMarks(entry.problem)
  const earned = awardedMarks(entry.problem, result)
  const status: QuestionStatus = result?.correct ? 'correct' : !answered ? 'blank' : earned > 0 || result?.parts.some((p) => p.correct) ? 'partial' : 'wrong'
  const label = { correct: 'Correct', partial: 'Partly correct', wrong: 'Incorrect', blank: 'Not answered' }[status]
  const [open, setOpen] = useState(status !== 'correct')
  const rowRef = useRef<HTMLLIElement>(null)
  const built = useBuildWhenNear(rowRef, open)
  const estimate = reviewBodyEstimate(entry.problem)

  return (
    <li ref={rowRef}>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group/q rounded-card border border-line bg-surface">
        <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-card px-4 py-3 hover:bg-surface-2 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className={cx('grid size-7 shrink-0 place-items-center rounded-full', STATUS_DOT[status])}>
            {status === 'correct' ? (
              <CheckIcon size={15} strokeWidth={3} />
            ) : status === 'partial' ? (
              <HalfIcon size={16} strokeWidth={2.4} />
            ) : status === 'wrong' ? (
              <XIcon size={13} strokeWidth={3} />
            ) : (
              <MinusIcon size={14} strokeWidth={3} />
            )}
          </span>
          <span className="flex-1 text-body font-medium text-ink">
            Question {index + 1} <MarksTag earned={earned} possible={possible} className="ml-1" />
          </span>
          <span className={cx('text-body font-medium', STATUS_TEXT[status])}>{label}</span>
          <ChevronDownIcon size={18} className="shrink-0 text-ink transition-transform duration-200 group-open/q:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div
          // a built body off the screen skips layout and paint (content-visibility), sized by the estimate
          // until it has been drawn once: a run of bodies built while scrolling fast then costs no long layout
          className={cx(
            'border-t border-line px-3.5 py-5 sm:px-6',
            built &&
              '[content-visibility:auto] [contain-intrinsic-height:auto_var(--body-h)] md:[contain-intrinsic-height:auto_var(--body-h-wide)] print:[content-visibility:visible]',
          )}
          style={{ '--body-h': `${estimate.narrow}rem`, '--body-h-wide': `${estimate.wide}rem` } as CSSProperties}
          aria-busy={built ? undefined : true}
        >
          {!built ? (
            // until then a stand-in about as tall as the body will be, so the page hardly moves when it arrives
            <div className="min-h-(--body-h) md:min-h-(--body-h-wide)">
              <p className="text-body text-muted">Loading the solution…</p>
            </div>
          ) : result ? (
            <ProblemCard problem={entry.problem} responses={responses} result={result} hideInputs feedbackVariant="results" />
          ) : null}
        </div>
      </details>
    </li>
  )
})
