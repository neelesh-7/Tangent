import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { checkProblem, randomSeed, type ProblemRef, type ReviewReason } from '../../engine/api'
import type { Problem, ProblemResult, StudentResponse } from '../../engine/types'
import type { SessionRecord } from '../../lib/progress/types'
import { getSkill } from '../../content/index'
import { finishSession, recordAttempt, startSession } from '../../lib/progress/store'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { AlertIcon, ArrowRightIcon, BoltIcon, CheckIcon, RotateIcon, SparkleIcon, TargetIcon } from '../ui/Icon'
import { ActionBar } from './ActionBar'
import { estimatedSeconds, generateEntries, type ProblemEntry } from './problemSet'
import { ProblemCard } from './ProblemCard'
import { buildAttempt, isProblemAnswered, normaliseResponses, type Responses } from './responses'
import { SessionProgress, type DotStatus } from './SessionProgress'
import { SessionSummary, type BonusOutcome } from './SessionSummary'
import { useStopwatch } from './useStopwatch'
import { prefersReducedMotion } from '../ui/useMediaQuery'
import { mathTextToSpeech } from '../math/speech'
import { RETRY_CORRECT_LINE } from './messages'

function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}

const fingerprint = (p: Problem): string => `${p.stem}\u0000${p.parts.map((part) => part.prompt).join('\u0000')}`

/** A fresh problem of the same kind at the same difficulty, not identical to any question in the set. */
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

const allBlank = (r: ProblemResult) => r.parts.length > 0 && r.parts.every((p) => p.generic === 'blank')

/**
 * What a screen reader hears right after Check (the feedback panel itself is not a live
 * region, and focus moves to "Try again" or "Next"). Plain words, no LaTeX.
 */
function resultAnnouncement(problem: Problem, r: ProblemResult, opts: { hint: boolean; retry: boolean }): string {
  if (allBlank(r)) return 'Here’s how to do it. The worked solution is below.'
  if (r.correct) return opts.retry ? `That’s it. ${RETRY_CORRECT_LINE}` : 'Correct.'
  const right = r.parts.filter((p) => p.correct).length
  const head = problem.parts.length > 1 && right > 0 ? `Not quite: ${right} of ${problem.parts.length} parts right.` : 'Not quite.'
  const label = r.parts.find((p) => !p.correct && p.misconception)?.misconception?.label
  const why = label ? ` ${mathTextToSpeech(label).replace(/\.?$/, '.')}` : ''
  return opts.hint ? `${head}${why} Try again, or choose Show me how.` : `${head}${why} The correct answer and the worked solution are below.`
}

/**
 * Where the learner is on the current question:
 * answer → (wrong) hint → retry → done, or answer → done (right, or "Show me how").
 */
type Stage = 'answer' | 'hint' | 'retry' | 'done'

export type RunnerMode = Extract<SessionRecord['mode'], 'practice' | 'review' | 'unit-test'>

export interface PracticeRunnerProps {
  /** a lesson's practice set, review, or the untimed unit test */
  mode: RunnerMode
  refs: ProblemRef[]
  /** lesson the session belongs to; null for cross-lesson sessions (review, unit test) */
  lessonId: string | null
  /** what the session covers when it isn't a whole lesson (a unit) */
  scope?: SessionRecord['scope']
  /** the untimed unit test is `variant: 'untimed'` */
  variant?: SessionRecord['variant']
  /** start a fresh set ("Practice again" / "New review set"); omitted = no restart button */
  onRestart?: () => void
  /**
   * The runner appears because the learner pressed Start (or Practice again): bring
   * question 1 to the top of the screen and put focus in it, since the button they
   * pressed is gone.
   */
  focusOnStart?: boolean
  /**
   * The page opens straight onto question 1 (practice has no start screen): question 1's
   * block takes focus, so a screen reader reads the question before its answer box, and
   * the box doesn't take focus by itself (it is the next Tab stop). Questions 2 onwards
   * work as usual. With focusOnStart (Practice again) the page also goes back to the top.
   * Opening the page isn't starting the set: the progress session (and with it the
   * anonymous practice.start count) begins with the first checked answer or "Show me how",
   * so a quick look leaves no empty unfinished set behind.
   */
  opensOnQuestion?: boolean
}

/**
 * One problem at a time with instant feedback. Starts a progress session on
 * mount (opening on question 1: at the first Check or "Show me how") and
 * records an attempt on the FIRST Check of each problem (that is what counts
 * for the score and for review). A wrong first answer gets a hint
 * (the likely mistake, a self-check and the video moment) and one "Try again";
 * a second miss — or "Show me how" — shows the full worked solution. The
 * session finishes after the last question, then the summary shows. A
 * practice set that ends with exactly one miss offers a bonus question first
 * (recorded in the same session); getting it right finishes with `bonusRedeemed`.
 */
export function PracticeRunner({ mode, refs, lessonId, scope, variant, onRestart, focusOnStart = false, opensOnQuestion = false }: PracticeRunnerProps) {
  const { entries, failed } = useMemo(() => generateEntries(refs), [refs])
  const [index, setIndex] = useState(0)
  const [responses, setResponses] = useState<Responses>({})
  const responsesRef = useRef<Responses>({})
  /** first-check result of each question (the one that counts) */
  const [results, setResults] = useState<(ProblemResult | null)[]>(() => entries.map(() => null))
  const [times, setTimes] = useState<number[]>(() => entries.map(() => 0))
  const [stage, setStage] = useState<Stage>('answer')
  /** the second try's result on the current question (not recorded) */
  const [retryResult, setRetryResult] = useState<ProblemResult | null>(null)
  const [usedHint, setUsedHint] = useState(false)
  const [nudge, setNudge] = useState(false)
  /** the latest checked result in words, for the polite live region */
  const [announcement, setAnnouncement] = useState('')
  /** the set is finished: the summary shows */
  const [finished, setFinished] = useState(false)
  /** the one missed question, while the bonus is on offer */
  const [bonusOffer, setBonusOffer] = useState<number | null>(null)
  const [bonus, setBonus] = useState<{ entry: ProblemEntry; missedIndex: number } | null>(null)

  const all = useMemo(() => (bonus ? [...entries, bonus.entry] : entries), [entries, bonus])
  const sessionId = useRef<string | null>(null)
  const stopwatch = useStopwatch()
  const feedbackRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const tryAgainRef = useRef<HTMLButtonElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  const offerRef = useRef<HTMLDivElement>(null)
  /** indices already recorded / session already closed — guards fast double Enter */
  const recorded = useRef(new Set<number>())
  const closed = useRef(false)
  /** when the current answer was checked: the Enter that checks it must not also press the next button */
  const checkedAt = useRef(0)

  const entry = all[index]
  const result = results[index] ?? null
  const isBonus = bonus !== null && index === entries.length

  // One session per runner instance (the ref survives StrictMode's double effect run). Behind a
  // Start button it begins on mount; a page that opens on question 1 begins it with the first answer.
  const ensureSession = useCallback((): string | null => {
    if (sessionId.current) return sessionId.current
    if (entries.length === 0) return null
    // scope/variant go to the progress store with the session (non-literal: older store signatures ignore them)
    const opts = { total: entries.length, scope, variant }
    sessionId.current = startSession(mode, lessonId, opts).id
    return sessionId.current
  }, [entries, mode, lessonId, scope, variant])
  useEffect(() => {
    if (!opensOnQuestion) ensureSession()
  }, [opensOnQuestion, ensureSession])

  // Each new problem: restart the clock and bring the question into view.
  useEffect(() => {
    if (finished || bonusOffer !== null || !entries.length) return
    stopwatch.restart()
    if (index > 0) {
      topRef.current?.scrollIntoView({ block: 'start', behavior: scrollBehavior() })
      // the Next button just disappeared: keep focus in the new question (a math input may take it on desktop)
      questionRef.current?.focus({ preventScroll: true })
    } else if (focusOnStart || opensOnQuestion) {
      // the Start button just disappeared, possibly far down the page: start at the top with question 1
      if (focusOnStart) window.scrollTo({ top: 0, behavior: 'auto' })
      // a math input may already have taken focus (desktop): leave it there (opening on question 1,
      // none does, so the question block takes it)
      if (!questionRef.current?.contains(document.activeElement)) questionRef.current?.focus({ preventScroll: true })
    }
  }, [index, finished, bonusOffer, entries.length, stopwatch, focusOnStart, opensOnQuestion])

  // How the last check was asked for: from `sm` up the action row sits under the feedback, often below
  // the fold, so a keyboard user is shown the button focus moves to (a mouse user keeps the feedback's
  // top in view; on phones the row is pinned on screen anyway).
  const viaKeyboard = useRef(false)
  useEffect(() => {
    const key = () => {
      viaKeyboard.current = true
    }
    const pointer = () => {
      viaKeyboard.current = false
    }
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', pointer, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('pointerdown', pointer, true)
    }
  }, [])

  // After checking: show the feedback and move focus to the next action (Try again or Next).
  useEffect(() => {
    const focusNext = (button: HTMLButtonElement | null) => {
      button?.focus({ preventScroll: true })
      if (!viaKeyboard.current) {
        feedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
        return
      }
      // keyboard: the feedback (at once, so where that leaves the button can be measured), then the
      // button if it is still off screen, which puts it just above the bottom edge with as much of
      // the feedback above it as fits
      feedbackRef.current?.scrollIntoView({ block: 'nearest' })
      const r = button?.getBoundingClientRect()
      if (button && r && (r.bottom > window.innerHeight || r.top < 0)) button.scrollIntoView({ block: 'nearest' })
    }
    if (stage === 'hint') focusNext(tryAgainRef.current)
    else if (stage === 'done') focusNext(nextRef.current)
    else if (stage === 'retry') {
      const input = questionRef.current?.querySelector<HTMLElement>('math-field, input:not([type="radio"]), input[type="radio"]:checked, input[type="radio"], textarea')
      input?.focus({ preventScroll: true })
      // the first answer box may be above the fold by now (Try again sits under the feedback): show it
      // to a keyboard user (a hidden radio is drawn by its label)
      const box = input?.closest('label') ?? input
      const r = box?.getBoundingClientRect()
      if (box && r && viaKeyboard.current && (r.bottom > window.innerHeight || r.top < 0)) box.scrollIntoView({ block: 'nearest' })
    }
  }, [stage])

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

  /** First check of a question: recorded (the score, and what review brings back). */
  const submitFirst = useCallback(
    (reveal = false) => {
      if (!entry || recorded.current.has(index)) return
      const current = responsesRef.current
      if (!reveal && !isProblemAnswered(entry.problem, current)) {
        setNudge(true)
        return
      }
      // the set starts here when the page opened on question 1
      const session = ensureSession()
      if (!session) return
      recorded.current.add(index)
      checkedAt.current = performance.now()
      // "Show me how" before answering counts as a skip (blank), whatever was half-typed
      if (reveal) {
        responsesRef.current = {}
        setResponses({})
      }
      const normalised = normaliseResponses(entry.problem, reveal ? {} : current)
      const checked = checkProblem(entry.problem, normalised)
      const timeSec = stopwatch.stop()
      const skillLesson = getSkill(entry.problem.skillId)?.lessonId
      recordAttempt(
        buildAttempt({
          problem: entry.problem,
          ref: entry.ref,
          responses: normalised,
          result: checked,
          sessionId: session,
          mode,
          lessonId: lessonId ?? skillLesson ?? entry.problem.video?.lessonId ?? '',
          timeSec,
          usedHint,
        }),
      )
      setResults((prev) => prev.map((r, i) => (i === index ? checked : r)))
      setTimes((prev) => prev.map((t, i) => (i === index ? timeSec : t)))
      setNudge(false)
      const toHint = !(checked.correct || reveal || allBlank(checked))
      setAnnouncement(resultAnnouncement(entry.problem, checked, { hint: toHint, retry: false }))
      setStage(toHint ? 'hint' : 'done')
    },
    [entry, index, stopwatch, mode, lessonId, usedHint, ensureSession],
  )

  /** Second try: checked for feedback only (the first answer already counted). */
  const submitRetry = useCallback(
    (reveal = false) => {
      if (!entry || stage !== 'retry') return
      if (reveal) {
        setStage('done')
        return
      }
      const current = responsesRef.current
      if (!isProblemAnswered(entry.problem, current)) {
        setNudge(true)
        return
      }
      checkedAt.current = performance.now()
      const again = checkProblem(entry.problem, normaliseResponses(entry.problem, current))
      setRetryResult(again)
      setNudge(false)
      setAnnouncement(resultAnnouncement(entry.problem, again, { hint: false, retry: true }))
      setStage('done')
    },
    [entry, stage],
  )

  const tryAgain = () => {
    if (performance.now() - checkedAt.current < 400) return
    setStage('retry')
  }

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

  const resetQuestion = () => {
    responsesRef.current = {}
    setResponses({})
    setUsedHint(false)
    setStage('answer')
    setRetryResult(null)
  }

  // plain function (not useCallback): it reads this render's results/offer, and nothing depends on its identity
  const next = () => {
    if (!results[index] || stage !== 'done') return
    if (performance.now() - checkedAt.current < 400) return
    if (index < entries.length - 1) {
      resetQuestion()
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
    resetQuestion()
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
          onRestart ? (
            <Button variant="secondary" onClick={onRestart}>
              Try again
            </Button>
          ) : undefined
        }
      >
        {failed > 0 ? 'Something went wrong while building this set. Try again, or come back to it later.' : 'There are no questions in this set yet.'}
      </EmptyState>
    )
  }

  if (finished) {
    const outcome: BonusOutcome | undefined = bonus ? { missedIndex: bonus.missedIndex, correct: Boolean(results[entries.length]?.correct) } : undefined
    return (
      <SessionSummary
        mode={mode}
        entries={entries}
        results={mainResults}
        times={times}
        lessonId={lessonId}
        scope={scope}
        variant={variant}
        onRestart={onRestart}
        bonus={outcome}
      />
    )
  }

  if (bonusOffer !== null) {
    return (
      <div className="max-w-[48rem] animate-rise pt-[calc(var(--row-pad)*1.25)] motion-reduce:animate-none">
        {/* focus lands here when the offer appears (no outline-none: a keyboard user sees where it went) */}
        <div ref={offerRef} tabIndex={-1} className="rounded-card focus-visible:outline-offset-[10px]">
          <p className="flex items-center gap-2 text-body font-medium text-muted">
            <BoltIcon size={18} />
            Bonus question
          </p>
          <h2 className="mt-3 text-large text-ink">Get it right and it counts as a perfect set</h2>
          <p className="mt-5 max-w-[62ch] text-body text-muted">
            You got every question but one. Here’s one more like question {bonusOffer + 1}, at the same difficulty, with new numbers. Answer it correctly
            and your missed question is forgiven.
          </p>
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button size="lg" onClick={startBonus} leading={<SparkleIcon size={18} />}>
            Try the bonus question
          </Button>
          <Button size="lg" variant="ghost" onClick={() => finish(false)}>
            No thanks, see my results
          </Button>
        </div>
      </div>
    )
  }

  if (!entry) return null

  const statuses: DotStatus[] = mainResults.map((r) => (r ? (r.correct ? 'correct' : 'wrong') : 'pending'))
  const done = stage === 'done' && result !== null
  const remaining = isBonus ? [] : entries.slice(done ? index + 1 : index)
  const minutesLeft = estimatedSeconds(remaining) / 60
  const isLast = index === all.length - 1
  const answered = isProblemAnswered(entry.problem, responses)
  // after the last main question, a single miss leads to the bonus offer
  const leadsToBonus = isLast && !isBonus && done && missedOnlyOne(mainResults) !== null && mode === 'practice'
  const reason = mode === 'review' ? reasonOf(entry.ref) : undefined
  const badgeText = reason ? REASON_BADGE[reason] : mode === 'review' && entry.ref.targetMisconception ? 'From your mistakes' : undefined
  let aside: ReactNode = null
  if (isBonus)
    aside = (
      <Badge tone="outline" icon={<BoltIcon size={14} />}>
        Bonus
      </Badge>
    )
  else if (badgeText)
    aside = (
      <Badge tone="outline" icon={reason === 'due' ? <RotateIcon size={14} /> : <TargetIcon size={14} />}>
        {badgeText}
      </Badge>
    )

  // what the card shows: the first result (hint), nothing while retrying, then the final result
  const shown = stage === 'answer' || stage === 'retry' ? null : stage === 'hint' ? result : (retryResult ?? result)
  const onCardSubmit = () => {
    if (stage === 'answer') submitFirst()
    else if (stage === 'retry') submitRetry()
    else if (stage === 'hint') tryAgain()
    else next()
  }
  const finalCorrect = Boolean((retryResult ?? result)?.correct)

  return (
    <div className="max-w-[48rem] space-y-6 pt-6 sm:pt-8">
      {/* always rendered, so each new result is announced (empty between questions) */}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {stage === 'answer' || stage === 'retry' ? '' : announcement}
      </p>
      <div ref={topRef} className="scroll-mt-[calc(var(--app-header-h,3.5rem)+1rem)] border-b border-line pb-5">
        {isBonus ? (
          <div className="flex items-start gap-3 rounded-card border border-field px-4 py-3 text-body text-ink" aria-live="polite">
            <BoltIcon size={18} className="mt-1 shrink-0" />
            <span>
              <strong className="font-medium">Bonus question.</strong> Get it right and it counts as a perfect set.
            </span>
          </div>
        ) : (
          <SessionProgress statuses={statuses} current={index} minutesLeft={minutesLeft} />
        )}
      </div>

      {/* focus lands here on each new question (no outline-none: a keyboard user sees where it went) */}
      <div ref={questionRef} tabIndex={-1} key={index} className="rounded-card focus-visible:outline-offset-[10px]">
        <div className="animate-fade-in motion-reduce:animate-none">
          <ProblemCard
            problem={entry.problem}
            responses={responses}
            onResponseChange={setResponse}
            onSubmit={onCardSubmit}
            result={shown}
            feedbackTier={stage === 'hint' ? 'hint' : 'full'}
            feedbackRetry={stage === 'done' && retryResult !== null}
            label={isBonus ? 'Bonus question' : `Question ${index + 1}`}
            labelHidden
            headerAside={aside}
            allowHint
            onHintShown={() => setUsedHint(true)}
            // opening on question 1, its block has focus (the answer box is the next Tab stop)
            autoFocus={!(opensOnQuestion && index === 0)}
            feedbackRef={feedbackRef}
          />
          {stage === 'retry' ? (
            <p role="status" className="mt-5 flex items-center gap-2 text-body font-medium text-muted">
              <RotateIcon size={18} className="shrink-0" />
              Second try. Fix your answer and check it again.
            </p>
          ) : null}
          {/* the nudge carries a warning sign and words, not only the warning colour */}
          <p role="status" aria-live="polite" className={nudge ? 'mt-5 flex items-start gap-2 text-body font-medium text-warning' : 'sr-only'}>
            {nudge ? <AlertIcon size={18} className="mt-0.5 shrink-0" /> : null}
            {nudge ? 'Enter an answer first, or choose “Show me how” to see the solution.' : ''}
          </p>
        </div>
      </div>

      <ActionBar className="sm:pt-2">
        {stage === 'done' ? (
          <>
            <span className="hidden flex-1 items-center gap-2 text-body text-muted sm:flex">
              {finalCorrect ? <CheckIcon size={18} className="shrink-0 text-success" /> : null}
              {isBonus
                ? result?.correct
                  ? 'Bonus earned. This counts as a perfect set.'
                  : 'Not this time. Your score stays the same.'
                : leadsToBonus
                  ? 'Only one missed, so you’ve earned a bonus question.'
                  : isLast
                    ? 'That was the last question.'
                    : 'Press Enter to continue.'}
            </span>
            <Button ref={nextRef} size="lg" onClick={next} trailing={<ArrowRightIcon size={18} />} className="flex-1 sm:flex-none">
              {leadsToBonus ? 'Continue' : isLast ? 'See results' : 'Next question'}
            </Button>
          </>
        ) : stage === 'hint' ? (
          <>
            <Button variant="ghost" size="lg" onClick={() => setStage('done')} className="-ml-3 shrink-0">
              Show me how
            </Button>
            <span className="hidden flex-1 sm:block" />
            <Button ref={tryAgainRef} size="lg" onClick={tryAgain} leading={<RotateIcon size={18} />} className="flex-1 sm:flex-none sm:min-w-36">
              Try again
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => (stage === 'retry' ? submitRetry(true) : submitFirst(true))}
              className="-ml-3 shrink-0"
            >
              Show me how
            </Button>
            <span className="hidden flex-1 sm:block" />
            <Button
              size="lg"
              onClick={() => (stage === 'retry' ? submitRetry() : submitFirst())}
              aria-disabled={!answered || undefined}
              className="flex-1 sm:flex-none sm:min-w-36"
            >
              Check
            </Button>
          </>
        )}
      </ActionBar>
    </div>
  )
}
