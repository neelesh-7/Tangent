import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { checkProblem, randomSeed, type ProblemRef, type ReviewReason } from '../../engine/api'
import type { Problem, ProblemResult, StudentResponse } from '../../engine/types'
import type { MasteryLevel } from '../../lib/progress/types'
import { getSkill } from '../../content/index'
import { finishSession, getProgress, recordAttempt, startSession } from '../../lib/progress/store'
import { skillLevel } from '../../lib/progress/selectors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'
import { AlertIcon, ArrowRightIcon, BoltIcon, CheckIcon, SparkleIcon } from '../ui/Icon'
import { ActionBar } from './ActionBar'
import { estimatedSeconds, generateEntries, type ProblemEntry } from './problemSet'
import { ProblemCard } from './ProblemCard'
import { buildAttempt, isProblemAnswered, normaliseResponses, type Responses } from './responses'
import { SessionProgress, type DotStatus } from './SessionProgress'
import { SessionSummary, type BonusOutcome } from './SessionSummary'
import { useStopwatch } from './useStopwatch'

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

const fingerprint = (p: Problem): string => `${p.stem}\u0000${p.parts.map((part) => part.prompt).join('\u0000')}`

/** A fresh problem from the same skill at the same difficulty, not identical to any question in the set. */
function buildBonus(missed: ProblemEntry, all: readonly ProblemEntry[]): ProblemEntry | null {
  const seen = new Set(all.map((e) => fingerprint(e.problem)))
  let fallback: ProblemEntry | null = null
  for (let k = 0; k < 8; k++) {
    const ref: ProblemRef = { skillId: missed.ref.skillId, seed: randomSeed(), difficulty: missed.ref.difficulty }
    const entry = generateEntries([ref]).entries[0]
    if (!entry) continue
    if (!seen.has(fingerprint(entry.problem))) return entry
    fallback ??= entry
  }
  return fallback
}

/** Khan rule: a practice set (2+ questions) that ends with exactly one miss earns a bonus question. */
function missedOnlyOne(results: readonly (ProblemResult | null)[]): number | null {
  if (results.length < 2 || results.some((r) => r === null)) return null
  const wrong = results.flatMap((r, i) => (r && !r.correct ? [i] : []))
  return wrong.length === 1 ? (wrong[0] as number) : null
}

const REASON_BADGE: Partial<Record<ReviewReason, string>> = { mistake: 'From your mistakes', due: 'Due for review' }

/** Review refs from buildReviewSet carry why they were chosen. */
function reasonOf(ref: ProblemRef): ReviewReason | undefined {
  const r = (ref as { reason?: unknown }).reason
  return r === 'mistake' || r === 'due' || r === 'weak' ? r : undefined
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
 * the session after the last one, then shows the summary. A practice set that
 * ends with exactly one miss offers a bonus question first (recorded in the same
 * session); getting it right finishes the session with `bonusRedeemed`.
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
  /** the one missed question, while the bonus is on offer */
  const [bonusOffer, setBonusOffer] = useState<number | null>(null)
  const [bonus, setBonus] = useState<{ entry: ProblemEntry; missedIndex: number } | null>(null)

  const all = useMemo(() => (bonus ? [...entries, bonus.entry] : entries), [entries, bonus])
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
  const offerRef = useRef<HTMLDivElement>(null)
  /** indices already recorded / session already closed — guards fast double Enter */
  const recorded = useRef(new Set<number>())
  const closed = useRef(false)
  /** when the current answer was checked: the Enter that checks it must not also press Next (focus moves there mid-keystroke) */
  const checkedAt = useRef(0)

  const entry = all[index]
  const result = results[index] ?? null
  const isBonus = bonus !== null && index === entries.length

  // One session per runner instance (the ref survives StrictMode's double effect run).
  useEffect(() => {
    if (sessionId.current || entries.length === 0) return
    sessionId.current = startSession(mode, lessonId, { total: entries.length }).id
  }, [entries, mode, lessonId])

  // Each new problem: restart the clock and bring the question into view.
  useEffect(() => {
    if (finished || bonusOffer !== null || !entries.length) return
    stopwatch.restart()
    if (index > 0) {
      topRef.current?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
      // the Next button just disappeared: keep focus in the new question (a math input may take it on desktop)
      questionRef.current?.focus({ preventScroll: true })
    }
  }, [index, finished, bonusOffer, entries.length, stopwatch])

  // After checking: show the feedback and move focus to Next so Enter continues.
  useEffect(() => {
    if (!result) return
    feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
    nextRef.current?.focus({ preventScroll: true })
  }, [result])

  useEffect(() => {
    if (bonusOffer === null) return
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
    offerRef.current?.focus({ preventScroll: true })
  }, [bonusOffer])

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

  const finish = useCallback((bonusRedeemed: boolean) => {
    if (closed.current) return
    closed.current = true
    setBonusOffer(null)
    if (sessionId.current) finishSession(sessionId.current, bonusRedeemed ? { bonusRedeemed: true } : undefined)
    setFinished(true)
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
  }, [])

  const mainResults = results.slice(0, entries.length)
  const offerIndex = mode === 'practice' && bonus === null ? missedOnlyOne(mainResults) : null

  // plain function (not useCallback): it reads this render's results/offer, and nothing depends on its identity
  const next = () => {
    if (!results[index]) return
    if (performance.now() - checkedAt.current < 400) return
    if (index < entries.length - 1) {
      responsesRef.current = {}
      setResponses({})
      setUsedHint(false)
      setIndex(index + 1)
      return
    }
    if (isBonus) {
      finish(Boolean(results[index]?.correct))
      return
    }
    if (offerIndex !== null) {
      setBonusOffer(offerIndex)
      return
    }
    finish(false)
  }

  const startBonus = () => {
    const missedIndex = bonusOffer
    const missed = missedIndex === null ? undefined : entries[missedIndex]
    const built = missed ? buildBonus(missed, entries) : null
    if (missedIndex === null || !built) {
      finish(false)
      return
    }
    responsesRef.current = {}
    setResponses({})
    setUsedHint(false)
    setNudge(false)
    setResults((prev) => [...prev.slice(0, entries.length), null])
    setTimes((prev) => [...prev.slice(0, entries.length), 0])
    setBonus({ entry: built, missedIndex })
    setBonusOffer(null)
    setIndex(entries.length)
  }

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
    const outcome: BonusOutcome | undefined = bonus
      ? { missedIndex: bonus.missedIndex, correct: Boolean(results[entries.length]?.correct) }
      : undefined
    return (
      <SessionSummary
        mode={mode}
        entries={entries}
        results={mainResults}
        times={times}
        levelsBefore={levelsBefore}
        lessonId={lessonId}
        onRestart={onRestart}
        bonus={outcome}
      />
    )
  }

  if (bonusOffer !== null) {
    const missed = entries[bonusOffer]
    const skillTitle = missed ? getSkill(missed.problem.skillId)?.title : undefined
    return (
      <Card padding="lg" className="animate-rise motion-reduce:animate-none">
        <div ref={offerRef} tabIndex={-1} className="outline-none">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-accent-ink">
            <BoltIcon size={16} />
            Bonus question
          </p>
          <h2 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">Get it right and it counts as a perfect set</h2>
          <p className="mt-3 max-w-prose text-[1.05rem] leading-relaxed text-muted">
            You got every question but one. Here’s one more on the same skill{skillTitle ? <> (<strong className="font-semibold text-ink">{skillTitle}</strong>)</> : null}, at
            the same difficulty as question {bonusOffer + 1}, with new numbers. Answer it correctly and your missed question is forgiven.
          </p>
        </div>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" onClick={startBonus} leading={<SparkleIcon size={18} />}>
            Try the bonus question
          </Button>
          <Button size="lg" variant="ghost" onClick={() => finish(false)}>
            No thanks, see my results
          </Button>
        </div>
      </Card>
    )
  }

  if (!entry) return null

  const statuses: DotStatus[] = mainResults.map((r) => (r ? (r.correct ? 'correct' : 'wrong') : 'pending'))
  const remaining = isBonus ? [] : entries.slice(result ? index + 1 : index)
  const minutesLeft = estimatedSeconds(remaining) / 60
  const isLast = index === all.length - 1
  const answered = isProblemAnswered(entry.problem, responses)
  // after the last main question, a single miss leads to the bonus offer
  const leadsToBonus = isLast && !isBonus && result !== null && missedOnlyOne(mainResults) !== null && mode === 'practice'
  const reason = mode === 'review' ? reasonOf(entry.ref) : undefined
  const badgeText = reason ? REASON_BADGE[reason] : mode === 'review' && entry.ref.targetMisconception ? 'From your mistakes' : undefined
  let aside: ReactNode = null
  if (isBonus) aside = <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink">Bonus</span>
  else if (badgeText)
    aside = (
      <span className={reason === 'due' ? 'rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-ink' : 'rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink'}>
        {badgeText}
      </span>
    )

  return (
    <div className="space-y-5">
      <div ref={topRef} className="scroll-mt-[calc(var(--app-header-h,3.5rem)+1rem)]">
        {isBonus ? (
          <div className="flex items-center gap-3 rounded-card border border-accent-500/40 bg-accent-soft/60 px-4 py-3 text-[0.98rem] text-ink" aria-live="polite">
            <BoltIcon size={18} className="shrink-0 text-accent-ink" />
            <span>
              <strong className="font-semibold">Bonus question.</strong> Get it right and it counts as a perfect set.
            </span>
          </div>
        ) : (
          <SessionProgress statuses={statuses} current={index} minutesLeft={minutesLeft} />
        )}
      </div>

      <div ref={questionRef} tabIndex={-1} key={index} className="rounded-card outline-none">
        <Card padding="none" className="animate-fade-in p-4 motion-reduce:animate-none sm:p-8">
          <ProblemCard
            problem={entry.problem}
            responses={responses}
            onResponseChange={setResponse}
            onSubmit={() => (result ? next() : submit())}
            result={result}
            label={isBonus ? 'Bonus question' : `Question ${index + 1}`}
            labelHidden
            headerAside={aside}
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
              {isBonus
                ? result.correct
                  ? 'Bonus earned — that counts as a perfect set.'
                  : 'Not this time — your score stays as it was.'
                : leadsToBonus
                  ? 'Just one missed — you’ve earned a bonus question.'
                  : isLast
                    ? 'That was the last question.'
                    : 'Press Enter to continue.'}
            </span>
            <Button ref={nextRef} size="lg" onClick={next} trailing={<ArrowRightIcon size={18} />} className="flex-1 sm:flex-none">
              {leadsToBonus ? 'Continue' : isLast ? 'See results' : 'Next question'}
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
