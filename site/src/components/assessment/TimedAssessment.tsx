import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { getSkill } from '../../content/index'
import type { Course } from '../../content/types'
import { checkProblem } from '../../engine/api'
import type { StudentResponse } from '../../engine/types'
import type { SessionRecord } from '../../lib/progress/types'
import { finishSession, getProgress, recordAttempt, startSession, useProgress } from '../../lib/progress/store'
import { ActionBar } from '../problem/ActionBar'
import { pluralise } from '../problem/format'
import { CategoryName, MarksTag } from '../problem/Marks'
import { CATEGORY_LABEL, itemMarks } from '../problem/ontario'
import { ProblemCard } from '../problem/ProblemCard'
import { generateEntries, type ProblemEntry } from '../problem/problemSet'
import { QuizNavigator, type NavigatorSection } from '../problem/QuizNavigator'
import { QuizTimer } from '../problem/QuizTimer'
import { useCountdown } from '../problem/useCountdown'
import { MAX_SECONDS } from '../problem/useStopwatch'
import { buildAttempt, isProblemAnswered, isProblemStarted, normaliseResponses, type Responses } from '../problem/responses'
import { warmUp } from '../problem/warmUp'
import { Container } from '../layout/Container'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { Dialog } from '../ui/Dialog'
import { ChevronLeftIcon, ChevronRightIcon, FlagIcon } from '../ui/Icon'
import { AssessmentResults } from './AssessmentResults'
import { focusIntroTitle } from './introFocus'
import { assessmentLayout, assessmentMarks, limitMinutesFor, type AssessmentLayout } from './layout'
import {
  bankTime,
  clearAssessment,
  isReloadOfThisPage,
  loadAssessment,
  saveAssessment,
  type AssessmentActiveState,
  type AssessmentRef,
  type AssessmentState,
} from './storage'

export type TimedMode = Extract<SessionRecord['mode'], 'unit-test' | 'exam'>

export interface IntroRenderProps {
  /** the questions that Start will use (built fresh, new seeds) */
  draft: ProblemEntry[]
  layout: AssessmentLayout
  /** derived time limit in minutes */
  minutes: number
  marks: number
  onStart: () => void
  startError: string | null
  notice: string | null
}

export interface TimedAssessmentProps {
  /** localStorage key (see assessmentKeys) */
  storageKey: string
  mode: TimedMode
  scope: NonNullable<SessionRecord['scope']>
  /** builds a fresh set of questions (new seeds every call) */
  build: () => AssessmentRef[]
  /**
   * The time limit in minutes: the blueprint's, i.e. the same number the
   * cards, the intro and the timer show (the plan is fixed, only seeds change).
   */
  minutes: number
  /** "test" or "exam" (copy) */
  noun: 'test' | 'exam'
  /** sticky bar eyebrow, e.g. "Unit 1 test" */
  label: string
  /** e.g. the unit title */
  title: string
  /** exam: part titles by part id */
  partTitles?: Record<string, string>
  course: Course | undefined
  /** where nextStep looks from on the results screen */
  nextFrom?: { unitId?: string; lessonId?: string }
  back: { to: string; label: string }
  renderIntro: (p: IntroRenderProps) => ReactNode
}

/** Rebuilds a stored assessment's problems; null if any of them can't be regenerated any more. */
function regenerate(refs: AssessmentRef[]): ProblemEntry[] | null {
  const { entries, failed } = generateEntries(refs)
  return failed > 0 ? null : entries
}

/** True once the progress store has closed this session (e.g. it was submitted in another tab). */
function sessionFinished(sessionId: string): boolean {
  return getProgress().sessions.some((x) => x.id === sessionId && x.finishedAt !== null)
}

const marksOf = (entries: readonly ProblemEntry[]) => entries.reduce((n, e) => n + itemMarks(e.problem), 0)

/** Hand-in dialog line: blank questions earn nothing; a question with some parts filled in keeps the marks for those parts. */
function handInSummary(blank: number, partly: number): string {
  const none = blank > 0 ? `${pluralise(blank, 'question')} ${blank === 1 ? 'has' : 'have'} no answer and will get no marks.` : ''
  const some = partly > 0 ? `${pluralise(partly, 'question')} ${partly === 1 ? 'has' : 'have'} parts left blank; only the parts you answered can earn marks.` : ''
  return [none, some].filter(Boolean).join(' ') || 'You’ve answered every question.'
}

/** The blueprint's limit; only if a page has none (0) is it derived from the questions themselves. */
const limitFor = (minutes: number, entries: readonly ProblemEntry[]) => (Number.isFinite(minutes) && minutes > 0 ? minutes : limitMinutesFor(entries))

/**
 * Timed assessment flow (unit test, course exam): intro → active (timed, no
 * feedback, flags, navigator, resume after reload, auto-submit at 0:00) →
 * Ontario-style results. One progress session per sitting; attempts are
 * recorded on submit, each under the lesson that owns its skill.
 */
export function TimedAssessment(props: TimedAssessmentProps) {
  const { storageKey, mode, scope, build, minutes, noun, label, title, partTitles, course, nextFrom, back, renderIntro } = props
  const [state, setState] = useState<AssessmentState | null>(() => {
    const saved = loadAssessment(storageKey)
    if (!saved || !regenerate(saved.refs)) return null // its questions can no longer be rebuilt
    // an unfinished test that was already submitted elsewhere (another tab) is stale
    if (saved.phase === 'active' && sessionFinished(saved.sessionId)) return null
    // just-finished results come back on a reload of this page only: found on any other visit, they
    // are from a page the learner left by a full page load (which skips the unmount cleanup below), and
    // "Take the exam again" or a unit test link must open the start screen (the persist effect clears them)
    if (saved.phase === 'results' && !isReloadOfThisPage()) return null
    // resumed (a reload, or back on the page): the time it was away doesn't count toward its question
    return saved.phase === 'active' ? { ...saved, currentSince: Date.now() } : saved
  })
  const [draft, setDraft] = useState<ProblemEntry[]>(() => (state ? [] : generateEntries(build()).entries))
  const [startError, setStartError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** Start was just pressed (not a resumed test): the run brings question 1 into view and focuses it */
  const [justStarted, setJustStarted] = useState(false)
  /** times the start screen took over from the results or a run (0 on a first visit): each opens at its top, its title focused */
  const [introShown, setIntroShown] = useState(0)
  const introRef = useRef<HTMLDivElement>(null)
  const refs = state?.refs
  const entries = useMemo(() => (refs ? (regenerate(refs) ?? []) : []), [refs])
  const layout = useMemo(() => assessmentLayout(entries.map((e) => ({ ref: e.ref as AssessmentRef, problem: e.problem })), partTitles), [entries, partTitles])
  const draftLayout = useMemo(() => assessmentLayout(draft.map((e) => ({ ref: e.ref as AssessmentRef, problem: e.problem })), partTitles), [draft, partTitles])
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })

  useEffect(() => warmUp(), [])

  // Persist on every change. An unfinished test survives closing the tab (localStorage); results are
  // cleared when the learner leaves the page by a link (unmount cleanup). A full page load skips that
  // cleanup, a refresh and leaving by a typed address alike, so the initial state keeps saved results
  // only on a reload of this page (isReloadOfThisPage).
  useEffect(() => {
    if (state) saveAssessment(state)
    else clearAssessment(storageKey)
  }, [state, storageKey])
  useEffect(
    () => () => {
      if (latest.current?.phase === 'results') clearAssessment(storageKey)
    },
    [storageKey],
  )

  // Time on a question counts only while the test is on screen, as in practice (useStopwatch): when
  // the page is hidden or left, the time so far goes to the question (saved at once, as the tab may
  // be closing), and its clock starts again when the page is shown.
  useEffect(() => {
    const pause = () => {
      const now = Date.now()
      if (latest.current?.phase === 'active') saveAssessment(bankTime(latest.current, now))
      setState((prev) => (prev?.phase === 'active' ? bankTime(prev, now) : prev))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause()
      else setState((prev) => (prev?.phase === 'active' ? { ...prev, currentSince: Date.now() } : prev))
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      if (document.visibilityState !== 'hidden') pause()
    }
  }, [])

  const toIntro = useCallback(
    (message: string | null = null) => {
      setState(null)
      setDraft(generateEntries(build()).entries)
      setNotice(message)
      setIntroShown((n) => n + 1)
    },
    [build],
  )

  // The start screen after Retake (or a run handed in elsewhere): back at the page's top, with focus on
  // its title (or the notice above it), since the button that had focus is gone (introFocus.ts).
  useEffect(() => {
    if (introShown > 0) focusIntroTitle(introRef.current)
  }, [introShown])

  const onFinishedElsewhere = useCallback(() => toIntro(`This ${noun} was handed in in another tab. Its result is saved in your progress.`), [toIntro, noun])

  const start = () => {
    const built = draft.length > 0 ? draft : generateEntries(build()).entries
    if (built.length === 0) {
      setStartError(`We couldn’t build this ${noun} right now. Please try again in a moment.`)
      return
    }
    const timeLimitSec = limitFor(minutes, built) * 60
    // scope/variant go to the progress store with the session (non-literal: older store signatures ignore them)
    const sessionOpts = { timeLimitSec, total: built.length, scope, variant: mode === 'unit-test' ? ('timed' as const) : undefined }
    const session = startSession(mode, null, sessionOpts)
    const now = Date.now()
    setStartError(null)
    setNotice(null)
    setJustStarted(true)
    setDraft([])
    setState({
      v: 1,
      phase: 'active',
      key: storageKey,
      sessionId: session.id,
      refs: built.map((e) => e.ref as AssessmentRef),
      responses: built.map(() => ({})),
      flags: built.map(() => false),
      current: 0,
      startedAt: now,
      timeLimitSec,
      timeSpent: built.map(() => 0),
      currentSince: now,
    })
  }

  // each phase brings its own page column (Container), so the running test's status bar can span the screen
  if (state?.phase === 'results' && entries.length) {
    return (
      <Container>
        <h1 className="sr-only">
          {label} results: {title}
        </h1>
        <AssessmentResults
          state={state}
          entries={entries}
          layout={layout}
          noun={noun}
          eyebrow={`${label} results`}
          course={course}
          nextFrom={nextFrom}
          onRetake={() => toIntro()}
          back={back}
        />
      </Container>
    )
  }

  if (state?.phase === 'active' && entries.length) {
    return (
      <ActiveRun
        state={state}
        entries={entries}
        layout={layout}
        setState={setState}
        onFinishedElsewhere={onFinishedElsewhere}
        mode={mode}
        scope={scope}
        noun={noun}
        label={label}
        title={title}
        focusOnMount={justStarted}
      />
    )
  }

  // the wrapper adds no box of its own (display: contents): it only finds the title for the focus above
  return (
    <Container>
      <div ref={introRef} className="contents">
        {renderIntro({ draft, layout: draftLayout, minutes: limitFor(minutes, draft), marks: marksOf(draft), onStart: start, startError, notice })}
      </div>
    </Container>
  )
}

// ---------------------------------------------------------------------------
// Active (timed) phase
// ---------------------------------------------------------------------------

function ActiveRun({
  state,
  entries,
  layout,
  setState,
  onFinishedElsewhere,
  mode,
  scope,
  noun,
  label,
  title,
  focusOnMount,
}: {
  focusOnMount: boolean
  state: AssessmentActiveState
  entries: ProblemEntry[]
  layout: AssessmentLayout
  setState: Dispatch<SetStateAction<AssessmentState | null>>
  onFinishedElsewhere: () => void
  mode: TimedMode
  scope: NonNullable<SessionRecord['scope']>
  noun: 'test' | 'exam'
  label: string
  title: string
}) {
  const remaining = useCountdown(state.startedAt, state.timeLimitSec)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const submitted = useRef(false)
  const keepWorkingRef = useRef<HTMLButtonElement>(null)
  const questionTopRef = useRef<HTMLDivElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  const runRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const n = entries.length

  // Start was pressed, perhaps far down the intro: the clock is running, so show question 1 at once
  // (top of the page, timer bar in view) and put focus in it instead of on the vanished button. When
  // the navigator above it is long (the exam's on a phone), question 1 would start near the bottom of
  // the screen or below it: then scroll to the question itself (its anchor's scroll margin keeps it
  // under the status bar).
  useEffect(() => {
    if (!focusOnMount) return
    window.scrollTo({ top: 0, behavior: 'auto' })
    const group = questionRef.current
    const room = window.innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-pinned-h')) || 0) - 160
    if (group && group.getBoundingClientRect().top > room) questionTopRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' })
    // a math input may already have taken focus (desktop): leave it there
    if (!group?.contains(document.activeElement)) group?.focus({ preventScroll: true })
  }, [focusOnMount])

  // The sticky status bar covers the page under the header, and the page's scroll padding counts the
  // header only: give whatever takes focus in the run a scroll margin of the bar's height, so keyboard
  // focus (and a math box scrolled into view) stops below the bar instead of under it.
  useEffect(() => {
    const bar = statusRef.current
    const run = runRef.current
    if (!bar || !run) return
    const set = () => run.style.setProperty('--tg-status-h', `${bar.offsetHeight}px`)
    set()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null
    ro?.observe(bar)
    return () => ro?.disconnect()
  }, [])
  const current = state.current
  const entry = entries[current] as ProblemEntry

  const multiPart = layout.parts.length > 1
  const navSections = useMemo<NavigatorSection[]>(
    () =>
      layout.sections.map((sec) => {
        const part = sec.partId ? layout.parts.find((p) => p.id === sec.partId) : undefined
        return {
          key: sec.key,
          title: multiPart && part ? `Part ${part.number} · ${CATEGORY_LABEL[sec.category]}` : CATEGORY_LABEL[sec.category],
          letter: sec.letter,
          marks: sec.marks,
          indices: sec.indices,
        }
      }),
    [layout, multiPart],
  )
  const section = layout.sections.find((sec) => sec.indices.includes(current))
  const part = section?.partId ? layout.parts.find((p) => p.id === section.partId) : undefined

  const answered = entries.map((e, i) => isProblemAnswered(e.problem, state.responses[i] ?? {}))
  // a question with some parts filled in still earns marks for those parts
  const started = entries.map((e, i) => isProblemStarted(e.problem, state.responses[i]))
  const partly = answered.map((a, i) => !a && Boolean(started[i]))
  const unanswered = answered.filter((a) => !a).length
  const blankIndices = started.flatMap((st, i) => (st ? [] : [i]))
  const partlyIndices = partly.flatMap((p, i) => (p ? [i] : []))
  const flaggedCount = state.flags.filter(Boolean).length

  // Submitted from another tab (both tabs share the saved test): don't record it twice.
  const progress = useProgress()
  const finishedElsewhere = progress.sessions.some((x) => x.id === state.sessionId && x.finishedAt !== null)
  useEffect(() => {
    if (finishedElsewhere && !submitted.current) {
      submitted.current = true
      onFinishedElsewhere()
    }
  }, [finishedElsewhere, onFinishedElsewhere])

  const submit = useCallback(
    (timedOut: boolean) => {
      if (submitted.current) return
      submitted.current = true
      const now = Date.now()
      // a test that ran out while the tab was closed only counts time up to the limit
      const end = Math.min(now, state.startedAt + state.timeLimitSec * 1000)
      // the current question's time counts only while the test is on screen (not in a hidden tab)
      const { timeSpent } = bankTime(state, end, document.visibilityState !== 'hidden')
      const checked = entries.map((e, i) => {
        const responses = normaliseResponses(e.problem, state.responses[i])
        return { e, responses, result: checkProblem(e.problem, responses) }
      })
      const results = checked.map((c) => c.result)
      if (!sessionFinished(state.sessionId)) {
        checked.forEach(({ e, responses, result }, i) =>
          recordAttempt(
            buildAttempt({
              problem: e.problem,
              ref: e.ref,
              responses,
              result,
              sessionId: state.sessionId,
              mode,
              // cross-lesson session: each attempt belongs to the lesson that owns its skill
              lessonId: getSkill(e.problem.skillId)?.lessonId ?? e.problem.video?.lessonId ?? '',
              // at most practice's cap for one question (a test left open on screen)
              timeSec: Math.min(MAX_SECONDS, timeSpent[i] ?? 0),
            }),
          ),
        )
        const marks = assessmentMarks(
          entries.map((x) => x.problem),
          results,
          entries.map((x) => (x.ref as AssessmentRef).partId),
        )
        finishSession(state.sessionId, {
          timedOut,
          marks,
          // used only if the stored session vanished (e.g. reset in another tab) and is rebuilt from its answers
          scope,
          variant: mode === 'unit-test' ? 'timed' : undefined,
          timeLimitSec: state.timeLimitSec,
          startedAt: state.startedAt,
          total: entries.length,
        })
      }
      setState({
        v: 1,
        phase: 'results',
        key: state.key,
        sessionId: state.sessionId,
        refs: state.refs,
        responses: state.responses,
        results,
        startedAt: state.startedAt,
        submittedAt: end,
        timeLimitSec: state.timeLimitSec,
        timedOut,
      })
    },
    [entries, state, setState, mode, scope],
  )

  // Time's up (also covers coming back to an expired test after closing the tab).
  useEffect(() => {
    if (remaining <= 0) submit(true)
  }, [remaining, submit])

  const goTo = useCallback(
    (index: number) => {
      const target = Math.max(0, Math.min(n - 1, index))
      setState((prev) => {
        if (!prev || prev.phase !== 'active' || prev.current === target) return prev
        return { ...bankTime(prev, Date.now()), current: target }
      })
      // only scroll when the top of the question is under the status bar or above it (the bar is
      // taller on a phone, and a long title can wrap, so measure it)
      const anchor = questionTopRef.current
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) * 16 || 56
      const bar = statusRef.current?.offsetHeight ?? 64
      if (anchor && anchor.getBoundingClientRect().top < header + bar + 8) anchor.scrollIntoView({ block: 'start', behavior: 'auto' })
    },
    [n, setState],
  )

  const setResponse = useCallback(
    (partId: string, response: StudentResponse | null) => {
      setState((prev) => {
        if (!prev || prev.phase !== 'active') return prev
        const responses = prev.responses.map((r, i): Responses => (i === prev.current ? { ...r, [partId]: response } : r))
        return { ...prev, responses }
      })
    },
    [setState],
  )

  const toggleFlag = () =>
    setState((prev) => {
      if (!prev || prev.phase !== 'active') return prev
      return { ...prev, flags: prev.flags.map((f, i) => (i === prev.current ? !f : f)) }
    })

  const isLast = current === n - 1
  const flagged = state.flags[current] ?? false
  const marks = itemMarks(entry.problem)
  const firstInSection = section?.indices[0] === current
  const firstInPart = part?.indices[0] === current
  const Noun = noun === 'exam' ? 'exam' : 'test'

  const jumpList = (indices: number[], tone: 'plain' | 'flag') =>
    indices.map((i) => (
      <button
        key={i}
        type="button"
        onClick={() => {
          setConfirmOpen(false)
          goTo(i)
        }}
        className={cx(
          'grid size-11 place-items-center rounded-full border text-body font-medium tabular-nums transition-colors',
          tone === 'flag' ? 'border-brand-600 bg-brand-600 text-on-brand hover:bg-brand-700' : 'border-field text-ink hover:bg-brand-50',
        )}
        aria-label={tone === 'flag' ? `Go to flagged question ${i + 1}` : `Go to question ${i + 1}`}
      >
        {i + 1}
      </button>
    ))

  return (
    // --tg-status-h: the status bar's height (set above), the scroll margin of whatever has focus
    <div ref={runRef} className="[&_:focus]:scroll-mt-(--tg-status-h)">
      <h1 className="sr-only">
        {label}: {title}
      </h1>

      {/* sticky status bar across the screen: what this is, the timer, hand in. Once the test runs it
          holds the only visible copy of the title (the h1 is sr-only), so the title wraps instead of
          being cut off: on a phone it takes a row of its own ("Exam · Calculus Final Exam") above the
          timer and Hand in; from sm up the label sits over it, beside them, as before. */}
      <div ref={statusRef} className="sticky top-(--app-header-h) z-20 border-b border-line bg-canvas/95 backdrop-blur-md">
        <Container className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2 sm:min-h-16 sm:flex-nowrap sm:py-2.5">
          <p data-status-title className="w-full text-body font-medium break-words text-ink sm:w-auto sm:min-w-0 sm:flex-1">
            <span className="text-sm font-normal text-muted sm:block">{label}</span>
            <span aria-hidden="true" className="text-sm font-normal text-muted sm:hidden">
              {' · '}
            </span>
            {title}
          </p>
          <QuizTimer remainingSec={remaining} limitSec={state.timeLimitSec} className="max-sm:mr-auto" />
          <Button variant="secondary" onClick={() => setConfirmOpen(true)} className="shrink-0">
            Hand in
          </Button>
        </Container>
      </div>

      <Container className="pt-6 sm:pt-8">
        <div className="max-w-[48rem] space-y-6">
          <QuizNavigator count={n} current={current} answered={answered} partial={partly} flagged={state.flags} onSelect={goTo} sections={navSections} />

          {/* the bar's measured height (taller on a phone, where the title has a row of its own) plus a gap */}
          <div ref={questionTopRef} className="scroll-mt-[calc(var(--app-header-h,3.5rem)+var(--tg-status-h,4rem)+1rem)]" />
          <div className="space-y-2">
            {part && layout.parts.length > 0 ? (
              <p className="text-body font-medium text-muted">
                Part {part.number} · {part.title}
                {firstInPart ? null : <span className="sr-only">, continued</span>}
              </p>
            ) : null}
            {section ? (
              <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
                <h2 className="min-w-0 text-medium text-ink">
                  <span className="mr-2 text-muted">Section {section.letter}</span>
                  <CategoryName category={section.category} />
                </h2>
                <p className="shrink-0 pb-[0.15em] text-body tabular-nums text-muted">
                  {section.marks} mark{section.marks === 1 ? '' : 's'}
                  {firstInSection ? null : <span className="sr-only">, continued</span>}
                </p>
              </div>
            ) : null}
          </div>
          {/* focus lands here when the question changes (no outline-none: a keyboard user sees where it went) */}
          <div ref={questionRef} tabIndex={-1} role="group" aria-label={`Question ${current + 1} of ${n}`} className="rounded-card focus-visible:outline-offset-[10px]">
            <div key={current} className="animate-fade-in motion-reduce:animate-none">
              <ProblemCard
                problem={entry.problem}
                responses={state.responses[current] ?? {}}
                onResponseChange={setResponse}
                onSubmit={() => (isLast ? setConfirmOpen(true) : goTo(current + 1))}
                label={
                  <>
                    Question {current + 1} of {n} <MarksTag possible={marks} className="ml-1" />
                  </>
                }
                headerAside={
                  <button
                    type="button"
                    onClick={toggleFlag}
                    aria-pressed={flagged}
                    className={cx(
                      'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-body font-medium transition-colors',
                      flagged ? 'border-brand-600 bg-brand-600 text-on-brand hover:bg-brand-700' : 'border-field text-ink hover:bg-brand-50',
                    )}
                  >
                    <FlagIcon size={16} />
                    {flagged ? (
                      'Flagged'
                    ) : (
                      <>
                        Flag<span className="max-sm:hidden"> for review</span>
                      </>
                    )}
                  </button>
                }
                autoFocus
              />
            </div>
          </div>
        </div>

        <ActionBar className="sm:mt-8">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => goTo(current - 1)}
            disabled={current === 0}
            leading={<ChevronLeftIcon size={18} />}
            className="px-3 sm:px-5"
          >
            <span className="max-sm:sr-only">Previous</span>
          </Button>
          <span className="flex-1 text-center text-body text-muted">
            {n - unanswered} of {n} answered
          </span>
          {isLast ? (
            <Button size="lg" onClick={() => setConfirmOpen(true)}>
              Review &amp; hand in
            </Button>
          ) : (
            <Button size="lg" onClick={() => goTo(current + 1)} trailing={<ChevronRightIcon size={18} />}>
              Next
            </Button>
          )}
        </ActionBar>
      </Container>

      <Dialog
        open={confirmOpen && remaining > 0}
        onClose={() => setConfirmOpen(false)}
        initialFocusRef={keepWorkingRef}
        title={`Hand in your ${Noun}?`}
        description={handInSummary(blankIndices.length, partlyIndices.length)}
        footer={
          <>
            <Button ref={keepWorkingRef} variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep working
            </Button>
            <Button onClick={() => submit(false)}>Hand in {Noun}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {unanswered > 0 || flaggedCount > 0 ? (
            <ul role="list" className="space-y-2 text-body text-ink">
              {blankIndices.length > 0 ? (
                <li className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Not answered:</span>
                  {jumpList(blankIndices, 'plain')}
                </li>
              ) : null}
              {partlyIndices.length > 0 ? (
                <li className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Parts left blank:</span>
                  {jumpList(partlyIndices, 'plain')}
                </li>
              ) : null}
              {flaggedCount > 0 ? (
                <li className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">Flagged:</span>
                  {jumpList(
                    state.flags.flatMap((f, i) => (f ? [i] : [])),
                    'flag',
                  )}
                </li>
              ) : null}
            </ul>
          ) : null}
          <p className="text-body text-muted">After you hand it in you’ll see your marks and level, the right answers and a full solution for each question.</p>
        </div>
      </Dialog>
    </div>
  )
}
