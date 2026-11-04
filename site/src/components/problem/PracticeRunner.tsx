import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { checkProblem, type ProblemRef } from '../../engine/api'
import type { ProblemResult, StudentResponse } from '../../engine/types'
import type { MasteryLevel } from '../../lib/progress/types'
import { getSkill } from '../../content/index'
import { finishSession, getProgress, recordAttempt, startSession } from '../../lib/progress/store'
import { skillLevel } from '../../lib/progress/selectors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'
import { AlertIcon, ArrowRightIcon, CheckIcon } from '../ui/Icon'
import { ActionBar } from './ActionBar'
import { estimatedSeconds, generateEntries } from './problemSet'
import { ProblemCard } from './ProblemCard'
import { buildAttempt, isProblemAnswered, normaliseResponses, type Responses } from './responses'
import { SessionProgress, type DotStatus } from './SessionProgress'
import { SessionSummary } from './SessionSummary'
import { useStopwatch } from './useStopwatch'

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

export interface PracticeRunnerProps {
  mode: 'practice' | 'review'
  refs: ProblemRef[]
  /** lesson the session belongs to; null for a cross-lesson review */
  lessonId: string | null
  /** start a fresh set ("Practise again" / "New review set") */
  onRestart: () => void
}

/**
 * One problem at a time with instant feedback. Starts a progress session on
 * mount, records an attempt on the first Check of each problem and finishes
 * the session after the last one, then shows the summary.
 */
export function PracticeRunner({ mode, refs, lessonId, onRestart }: PracticeRunnerProps) {
  const { entries, failed } = useMemo(() => generateEntries(refs), [refs])
  const [index, setIndex] = useState(0)
  const [responses, setResponses] = useState<Responses>({})
  const responsesRef = useRef<Responses>({})
  const [results, setResults] = useState<(ProblemResult | null)[]>(() => entries.map(() => null))
  const [times, setTimes] = useState<number[]>(() => entries.map(() => 0))
  const [usedHint, setUsedHint] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [finished, setFinished] = useState(false)

  const sessionId = useRef<string | null>(null)
  // mastery before this set, for "Attempted → Familiar" on the summary
  const [levelsBefore] = useState<Record<string, MasteryLevel>>(() => {
    const progress = getProgress()
    return Object.fromEntries(entries.map((e) => [e.problem.skillId, skillLevel(progress, e.problem.skillId)]))
  })
  const stopwatch = useStopwatch()
  const feedbackRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  /** indices already recorded / session already closed — guards fast double Enter */
  const recorded = useRef(new Set<number>())
  const closed = useRef(false)
  /** when the current answer was checked: the Enter that checks it must not also press Next (focus moves there mid-keystroke) */
  const checkedAt = useRef(0)

  const entry = entries[index]
  const result = results[index] ?? null

  // One session per runner instance (the ref survives StrictMode's double effect run).
  useEffect(() => {
    if (sessionId.current || entries.length === 0) return
    sessionId.current = startSession(mode, lessonId, { total: entries.length }).id
  }, [entries, mode, lessonId])

  // Each new problem: restart the clock and bring the question into view.
  useEffect(() => {
    if (finished || !entries.length) return
    stopwatch.restart()
    if (index > 0) {
      topRef.current?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
      // the Next button just disappeared: keep focus in the new question (a math input may take it on desktop)
      questionRef.current?.focus({ preventScroll: true })
    }
  }, [index, finished, entries.length, stopwatch])

  // After checking: show the feedback and move focus to Next so Enter continues.
  useEffect(() => {
    if (!result) return
    feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
    nextRef.current?.focus({ preventScroll: true })
  }, [result])

  const setResponse = useCallback((partId: string, response: StudentResponse | null) => {
    const next = { ...responsesRef.current, [partId]: response }
    responsesRef.current = next
    setResponses(next)
    setNudge(false)
  }, [])

  const submit = useCallback(
    (reveal = false) => {
      if (!entry || recorded.current.has(index) || !sessionId.current) return
      const current = responsesRef.current
      if (!reveal && !isProblemAnswered(entry.problem, current)) {
        setNudge(true)
        return
      }
      recorded.current.add(index)
      checkedAt.current = performance.now()
      const normalised = normaliseResponses(entry.problem, current)
      const checked = checkProblem(entry.problem, normalised)
      const timeSec = stopwatch.stop()
      const skillLesson = getSkill(entry.problem.skillId)?.lessonId
      recordAttempt(
        buildAttempt({
          problem: entry.problem,
          ref: entry.ref,
          responses: normalised,
          result: checked,
          sessionId: sessionId.current,
          mode,
          lessonId: lessonId ?? skillLesson ?? entry.problem.video?.lessonId ?? '',
          timeSec,
          usedHint,
        }),
      )
      setResults((prev) => prev.map((r, i) => (i === index ? checked : r)))
      setTimes((prev) => prev.map((t, i) => (i === index ? timeSec : t)))
      setNudge(false)
    },
    [entry, index, stopwatch, mode, lessonId, usedHint],
  )

  const next = useCallback(() => {
    if (!results[index]) return
    if (performance.now() - checkedAt.current < 400) return
    if (index < entries.length - 1) {
      responsesRef.current = {}
      setResponses({})
      setUsedHint(false)
      setIndex(index + 1)
      return
    }
    if (closed.current) return
    closed.current = true
    if (sessionId.current) finishSession(sessionId.current)
    setFinished(true)
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
  }, [results, index, entries.length])

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<AlertIcon size={22} />}
        title="We couldn’t load these questions"
        actions={
          <Button variant="secondary" onClick={onRestart}>
            Try again
          </Button>
        }
      >
        {failed > 0 ? 'Something went wrong while building this set. Try again, or come back to it later.' : 'There are no questions in this set yet.'}
      </EmptyState>
    )
  }

  if (finished) {
    return (
      <SessionSummary
        mode={mode}
        entries={entries}
        results={results}
        times={times}
        levelsBefore={levelsBefore}
        lessonId={lessonId}
        onRestart={onRestart}
      />
    )
  }

  const statuses: DotStatus[] = results.map((r) => (r ? (r.correct ? 'correct' : 'wrong') : 'pending'))
  const remaining = entries.slice(result ? index + 1 : index)
  const minutesLeft = estimatedSeconds(remaining) / 60
  const isLast = index === entries.length - 1
  const answered = isProblemAnswered(entry.problem, responses)
  const targeted = mode === 'review' && entry.ref.targetMisconception

  return (
    <div className="space-y-5">
      <div ref={topRef} className="scroll-mt-[calc(var(--app-header-h,3.5rem)+1rem)]">
        <SessionProgress statuses={statuses} current={index} minutesLeft={minutesLeft} />
      </div>

      <div ref={questionRef} tabIndex={-1} key={index} className="rounded-card outline-none">
        <Card padding="none" className="animate-fade-in p-4 motion-reduce:animate-none sm:p-8">
          <ProblemCard
            problem={entry.problem}
            responses={responses}
            onResponseChange={setResponse}
            onSubmit={() => (result ? next() : submit())}
            result={result}
            label={`Question ${index + 1}`}
            labelHidden
            headerAside={
              targeted ? (
                <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink">From your mistakes</span>
              ) : null
            }
            allowHint
            onHintShown={() => setUsedHint(true)}
            autoFocus
            feedbackRef={feedbackRef}
          />
          <p role="status" aria-live="polite" className={nudge ? 'mt-4 text-sm font-medium text-warning' : 'sr-only'}>
            {nudge ? 'Enter an answer first — or choose “Show me how” to see the solution.' : ''}
          </p>
        </Card>
      </div>

      <ActionBar>
        {result ? (
          <>
            <span className="hidden flex-1 items-center gap-2 text-sm text-muted sm:flex">
              {result.correct ? <CheckIcon size={16} className="text-success" /> : null}
              {isLast ? 'That was the last question.' : 'Press Enter to continue.'}
            </span>
            <Button ref={nextRef} size="lg" onClick={next} trailing={<ArrowRightIcon size={18} />} className="flex-1 sm:flex-none">
              {isLast ? 'See results' : 'Next question'}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="lg" onClick={() => submit(true)} className="shrink-0 px-3 text-muted sm:px-4">
              Show me how
            </Button>
            <span className="hidden flex-1 sm:block" />
            <Button size="lg" onClick={() => submit()} aria-disabled={!answered || undefined} className="flex-1 sm:flex-none sm:min-w-36">
              Check
            </Button>
          </>
        )}
      </ActionBar>
    </div>
  )
}
