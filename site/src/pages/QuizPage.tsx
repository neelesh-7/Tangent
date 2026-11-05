import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Link, useParams } from 'react-router-dom'
import { buildQuiz, checkProblem, type ProblemRef } from '../engine/api'
import type { StudentResponse } from '../engine/types'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { finishSession, getProgress, recordAttempt, startSession, useProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { ActionBar } from '../components/problem/ActionBar'
import { formatMinutes, pluralise } from '../components/problem/format'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { CategoryName, MarksTag } from '../components/problem/Marks'
import { CATEGORY_LABEL, computeQuizMarks, groupSections, itemMarks, marksLabel, sectionBreakdown, TEST_INSTRUCTIONS } from '../components/problem/ontario'
import { ProblemCard } from '../components/problem/ProblemCard'
import { generateEntries, type ProblemEntry } from '../components/problem/problemSet'
import { QuizNavigator, type NavigatorSection } from '../components/problem/QuizNavigator'
import { QuizResults } from '../components/problem/QuizResults'
import { clearQuiz, loadQuiz, saveQuiz, type QuizActiveState, type QuizState } from '../components/problem/quizStorage'
import { QuizTimer } from '../components/problem/QuizTimer'
import { useCountdown } from '../components/problem/useCountdown'
import { buildAttempt, isProblemAnswered, normaliseResponses, type Responses } from '../components/problem/responses'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { cx } from '../components/ui/cx'
import { Dialog } from '../components/ui/Dialog'
import {
  AlertIcon,
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FileIcon,
  FlagIcon,
  InfoIcon,
  ListIcon,
  PencilIcon,
  StopwatchIcon,
} from '../components/ui/Icon'

/** /quiz/:lessonId — timed quiz laid out like an Ontario unit test, no feedback until submitted, then marks and a full review. */
export default function QuizPage() {
  const { lessonId = '' } = useParams()
  const loc = getLesson(lessonId)
  useDocumentTitle(loc ? `Quiz: ${loc.lesson.title}` : 'Quiz')

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
      {loc && loc.lesson.status === 'ready' && loc.lesson.quiz?.items.length ? (
        <QuizScreen key={loc.lesson.id} loc={loc} />
      ) : (
        <LessonUnavailable loc={loc} what="quiz" />
      )}
    </div>
  )
}

/** Rebuilds a stored quiz's problems; null if any of them can't be regenerated any more. */
function regenerate(refs: ProblemRef[]): ProblemEntry[] | null {
  const { entries, failed } = generateEntries(refs)
  return failed > 0 ? null : entries
}

/** A freshly built quiz (new seeds). The intro shows its marks, so the breakdown is exactly what will be asked. */
function buildDraft(loc: LessonLocation): ProblemEntry[] {
  return generateEntries(buildQuiz(loc.lesson)).entries
}

/** True once the progress store has closed this session (e.g. it was submitted in another tab). */
function sessionFinished(sessionId: string): boolean {
  return getProgress().sessions.some((x) => x.id === sessionId && x.finishedAt !== null)
}

const sectionLetter = (i: number) => String.fromCharCode(65 + i)

/** Quiz flow for one lesson: intro → active (timed) → results. Exported for the dev harness. */
export function QuizScreen({ loc }: { loc: LessonLocation }) {
  const { lesson } = loc
  const [state, setState] = useState<QuizState | null>(() => {
    const saved = loadQuiz(lesson.id)
    if (!saved || !regenerate(saved.refs)) return null // its questions can no longer be rebuilt
    // an unfinished quiz that was already submitted elsewhere (another tab) is stale
    if (saved.phase === 'active' && sessionFinished(saved.sessionId)) return null
    return saved
  })
  const [draft, setDraft] = useState<ProblemEntry[]>(() => (state ? [] : buildDraft(loc)))
  const [startError, setStartError] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const refs = state?.refs
  const entries = useMemo(() => (refs ? (regenerate(refs) ?? []) : []), [refs])
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })

  useEffect(() => warmUp(), [])

  // Persist on every change. An unfinished quiz survives closing the tab (localStorage); results are
  // cleared when the learner leaves the page (a refresh skips unmount cleanup, so they survive it).
  useEffect(() => {
    if (state) saveQuiz(state)
    else clearQuiz(lesson.id)
  }, [state, lesson.id])
  useEffect(
    () => () => {
      if (latest.current?.phase === 'results') clearQuiz(lesson.id)
    },
    [lesson.id],
  )

  const toIntro = useCallback(
    (message: string | null = null) => {
      setState(null)
      setDraft(buildDraft(loc))
      setNotice(message)
    },
    [loc],
  )
  const onFinishedElsewhere = useCallback(() => toIntro('This quiz was submitted in another tab. Its result is saved in your progress.'), [toIntro])

  const start = () => {
    const quiz = lesson.quiz
    if (!quiz) return
    const built = draft.length > 0 ? draft : buildDraft(loc)
    if (built.length === 0) {
      setStartError(true)
      return
    }
    const timeLimitSec = Math.round(quiz.timeLimitMinutes * 60)
    const session = startSession('quiz', lesson.id, { timeLimitSec, total: built.length })
    const now = Date.now()
    setStartError(false)
    setNotice(null)
    setDraft([])
    setState({
      v: 1,
      phase: 'active',
      lessonId: lesson.id,
      sessionId: session.id,
      refs: built.map((e) => e.ref),
      responses: built.map(() => ({})),
      flags: built.map(() => false),
      current: 0,
      startedAt: now,
      timeLimitSec,
      timeSpent: built.map(() => 0),
      currentSince: now,
    })
  }

  if (state?.phase === 'results' && entries.length) {
    return (
      <>
        <h1 className="sr-only">Quiz results: {lesson.title}</h1>
        <QuizResults state={state} entries={entries} onRetake={() => toIntro()} />
      </>
    )
  }

  if (state?.phase === 'active' && entries.length) {
    return <ActiveQuiz loc={loc} state={state} entries={entries} setState={setState} onFinishedElsewhere={onFinishedElsewhere} />
  }

  return <QuizIntro loc={loc} draft={draft} onStart={start} startError={startError} notice={notice} />
}

// ---------------------------------------------------------------------------
// Intro
// ---------------------------------------------------------------------------

function QuizIntro({
  loc,
  draft,
  onStart,
  startError,
  notice,
}: {
  loc: LessonLocation
  draft: ProblemEntry[]
  onStart: () => void
  startError: boolean
  notice: string | null
}) {
  const { lesson, unit, course } = loc
  const quiz = lesson.quiz
  const sections = useMemo(() => groupSections(draft.map((e) => e.problem)), [draft])
  const totalMarks = sections.reduce((n, sec) => n + sec.marks, 0)
  const count = draft.length || (quiz?.items.reduce((n, item) => n + item.count, 0) ?? 0)
  const minutes = quiz?.timeLimitMinutes ?? 20

  return (
    <>
      <Link
        to={lessonPath(lesson.id)}
        className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeftIcon size={16} />
        {lesson.title}
      </Link>
      {notice ? (
        <p role="status" className="mb-4 flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-[0.98rem] text-ink">
          <InfoIcon size={20} className="shrink-0 text-brand-ink" />
          {notice}
        </p>
      ) : null}
      <Card padding="lg" className="animate-rise motion-reduce:animate-none">
        <p className="text-sm font-bold uppercase tracking-[0.08em] text-brand-ink">
          Quiz · {course.code ? `${course.code} ` : ''}Unit {unit.number}
        </p>
        <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-extrabold text-ink sm:text-4xl">{lesson.title}</h1>

        {/* the header of an Ontario test */}
        <div className="mt-6 rounded-xl border-2 border-ink/75 px-4 py-3.5 sm:px-5">
          <p className="flex items-start gap-2.5 text-[1.05rem] font-semibold text-ink">
            <PencilIcon size={19} className="mt-1 text-brand-ink" />
            {TEST_INSTRUCTIONS}
          </p>
          <p className="mt-1 pl-[1.85rem] text-[0.98rem] text-muted">
            Time limit: <strong className="font-semibold text-ink">{formatMinutes(minutes)}</strong>
            {totalMarks > 0 ? (
              <>
                {' · '}Total: <strong className="font-semibold text-ink">{marksLabel(totalMarks)}</strong>
              </>
            ) : null}
          </p>
        </div>

        <ul role="list" className="mt-4 grid grid-cols-3 gap-2 text-[1.02rem] text-ink sm:gap-3">
          <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:px-3 max-sm:text-[0.95rem]">
            <ListIcon size={20} className="text-brand-ink" />
            <span>
              <strong className="font-semibold">{count}</strong> questions
            </span>
          </li>
          {totalMarks > 0 ? (
            <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:px-3 max-sm:text-[0.95rem]">
              <FileIcon size={20} className="text-brand-ink" />
              <span>
                <strong className="font-semibold">{totalMarks}</strong> marks
              </span>
            </li>
          ) : null}
          <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:px-3 max-sm:text-[0.95rem]">
            <StopwatchIcon size={20} className="text-brand-ink" />
            <span>
              <strong className="font-semibold">{formatMinutes(minutes)}</strong> time limit
            </span>
          </li>
        </ul>

        {sections.length ? (
          <div className="mt-6">
            <h2 className="font-sans text-base font-bold text-ink">Sections</h2>
            <p className="mt-1 text-[0.98rem] text-muted">{sectionBreakdown(sections)}</p>
            <ol role="list" className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
              {sections.map((sec, i) => (
                <li key={sec.category} className="flex items-center gap-3 px-4 py-2.5 text-[0.98rem]">
                  <span aria-hidden="true" className="w-5 shrink-0 font-bold text-muted">
                    {sectionLetter(i)}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold text-ink">
                    <CategoryName category={sec.category} />
                  </span>
                  <span className="shrink-0 text-sm text-muted max-sm:hidden">{pluralise(sec.indices.length, 'question')}</span>
                  <span className="w-20 shrink-0 text-right font-semibold tabular-nums text-ink">{marksLabel(sec.marks)}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <h2 className="mt-7 font-sans text-base font-bold text-ink">Before you start</h2>
        <ul role="list" className="mt-3 space-y-2.5 text-[1.02rem] leading-relaxed text-muted">
          {[
            'Like a unit test, each question shows its marks in brackets, e.g. [3]. A question with several parts earns marks for the parts you get right.',
            'No feedback until you submit — then you’ll see your marks, your level in each category, every answer, why it was wrong and how to do it.',
            'Move between questions and change your answers any time. Flag a question to come back to it.',
            'The timer keeps running even if you close this tab. When it reaches zero, your quiz is submitted automatically.',
            'Questions are new every time you take the quiz.',
          ].map((rule) => (
            <li key={rule} className="flex gap-3">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        {startError ? (
          <p role="alert" className="mt-6 flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            <AlertIcon size={18} />
            We couldn’t build this quiz right now. Please try again in a moment.
          </p>
        ) : null}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" onClick={onStart} leading={<ClockIcon size={18} />}>
            Start the quiz
          </Button>
          <Button to={`/practice/${encodeURIComponent(lesson.id)}`} size="lg" variant="ghost">
            Practise first
          </Button>
        </div>
      </Card>
    </>
  )
}

// ---------------------------------------------------------------------------
// Active quiz
// ---------------------------------------------------------------------------

function ActiveQuiz({
  loc,
  state,
  entries,
  setState,
  onFinishedElsewhere,
}: {
  loc: LessonLocation
  state: QuizActiveState
  entries: ProblemEntry[]
  setState: Dispatch<SetStateAction<QuizState | null>>
  /** the session was closed by another tab */
  onFinishedElsewhere: () => void
}) {
  const { lesson } = loc
  const remaining = useCountdown(state.startedAt, state.timeLimitSec)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const submitted = useRef(false)
  const keepWorkingRef = useRef<HTMLButtonElement>(null)
  const questionTopRef = useRef<HTMLDivElement>(null)
  const n = entries.length
  const current = state.current
  const entry = entries[current]

  const sections = useMemo(() => groupSections(entries.map((e) => e.problem)), [entries])
  const navSections = useMemo<NavigatorSection[]>(
    () => sections.map((sec, i) => ({ key: sec.category, title: CATEGORY_LABEL[sec.category], letter: sectionLetter(i), marks: sec.marks, indices: sec.indices })),
    [sections],
  )
  const sectionIndex = Math.max(0, sections.findIndex((sec) => sec.indices.includes(current)))
  const section = sections[sectionIndex]

  const answered = entries.map((e, i) => isProblemAnswered(e.problem, state.responses[i] ?? {}))
  const unanswered = answered.filter((a) => !a).length
  const flaggedCount = state.flags.filter(Boolean).length

  // Submitted from another tab (both tabs share the saved quiz): don't record it twice.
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
      // a quiz that ran out while the tab was closed only counts time up to the limit
      const end = Math.min(now, state.startedAt + state.timeLimitSec * 1000)
      const timeSpent = state.timeSpent.map((t, i) => (i === state.current ? t + Math.max(0, (end - state.currentSince) / 1000) : t))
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
              mode: 'quiz',
              lessonId: state.lessonId,
              timeSec: timeSpent[i] ?? 0,
            }),
          ),
        )
        finishSession(state.sessionId, { timedOut, marks: computeQuizMarks(entries.map((e) => e.problem), results) })
      }
      setState({
        v: 1,
        phase: 'results',
        lessonId: state.lessonId,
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
    [entries, state, setState],
  )

  // Time's up (also covers coming back to an expired quiz after closing the tab).
  useEffect(() => {
    if (remaining <= 0) submit(true)
  }, [remaining, submit])

  const goTo = useCallback(
    (index: number) => {
      const target = Math.max(0, Math.min(n - 1, index))
      setState((prev) => {
        if (!prev || prev.phase !== 'active' || prev.current === target) return prev
        const now = Date.now()
        const timeSpent = prev.timeSpent.map((t, i) => (i === prev.current ? t + Math.max(0, (now - prev.currentSince) / 1000) : t))
        return { ...prev, current: target, timeSpent, currentSince: now }
      })
      // only scroll when the learner has scrolled past the top of the question
      const anchor = questionTopRef.current
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-header-h')) * 16 || 56
      if (anchor && anchor.getBoundingClientRect().top < header + 72) anchor.scrollIntoView({ block: 'start', behavior: 'auto' })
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

  return (
    <>
      <h1 className="sr-only">Quiz: {lesson.title}</h1>

      {/* sticky status bar: lesson, timer, submit */}
      <div className="sticky top-(--app-header-h) z-20 -mx-4 mb-5 border-b border-line bg-canvas/90 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">Quiz</p>
            <p className="truncate text-sm font-semibold text-ink">{lesson.title}</p>
          </div>
          <QuizTimer remainingSec={remaining} limitSec={state.timeLimitSec} />
          <Button size="sm" variant="secondary" onClick={() => setConfirmOpen(true)} className="h-10">
            Submit
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        <QuizNavigator count={n} current={current} answered={answered} flagged={state.flags} onSelect={goTo} sections={navSections} />

        <div ref={questionTopRef} className="scroll-mt-[calc(var(--app-header-h,3.5rem)+5rem)]" />
        {section ? (
          <div className="flex items-end justify-between gap-3 border-b-2 border-ink/75 pb-2">
            <h2 className="min-w-0 font-display text-lg font-bold leading-tight text-ink sm:text-xl">
              <span className="mr-2 text-muted">Section {sectionLetter(sectionIndex)}</span>
              <CategoryName category={section.category} />
            </h2>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-muted">
              {marksLabel(section.marks)}
              {firstInSection ? null : <span className="sr-only">, continued</span>}
            </p>
          </div>
        ) : null}
        <Card padding="none" key={current} className="animate-fade-in p-4 motion-reduce:animate-none sm:p-8">
          <ProblemCard
            problem={entry.problem}
            responses={state.responses[current] ?? {}}
            onResponseChange={setResponse}
            onSubmit={() => (isLast ? setConfirmOpen(true) : goTo(current + 1))}
            label={
              <>
                Question {current + 1} of {n} <MarksTag possible={marks} className="ml-1 normal-case tracking-normal" />
              </>
            }
            headerAside={
              <button
                type="button"
                onClick={toggleFlag}
                aria-pressed={flagged}
                className={cx(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors',
                  flagged ? 'border-accent-500 bg-accent-soft text-accent-ink' : 'border-line bg-surface text-muted hover:text-ink',
                )}
              >
                <FlagIcon size={16} />
                {flagged ? 'Flagged' : (
                  <>
                    Flag<span className="max-sm:hidden"> for review</span>
                  </>
                )}
              </button>
            }
            autoFocus
          />
        </Card>
      </div>

      <ActionBar className="sm:mt-5">
        <Button variant="secondary" size="lg" onClick={() => goTo(current - 1)} disabled={current === 0} leading={<ChevronLeftIcon size={18} />} className="px-3 sm:px-4">
          <span className="max-sm:sr-only">Previous</span>
        </Button>
        <span className="flex-1 text-center text-sm text-muted">
          {n - unanswered} of {n} answered
        </span>
        {isLast ? (
          <Button size="lg" onClick={() => setConfirmOpen(true)}>
            Review &amp; submit
          </Button>
        ) : (
          <Button size="lg" onClick={() => goTo(current + 1)} trailing={<ChevronRightIcon size={18} />}>
            Next
          </Button>
        )}
      </ActionBar>

      <Dialog
        open={confirmOpen && remaining > 0}
        onClose={() => setConfirmOpen(false)}
        initialFocusRef={keepWorkingRef}
        title="Submit your quiz?"
        description={
          unanswered > 0
            ? `You have ${pluralise(unanswered, 'unanswered question')}. They’ll get no marks.`
            : 'You’ve answered every question.'
        }
        footer={
          <>
            <Button ref={keepWorkingRef} variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep working
            </Button>
            <Button onClick={() => submit(false)}>Submit quiz</Button>
          </>
        }
      >
        <div className="space-y-4">
          {unanswered > 0 || flaggedCount > 0 ? (
            <ul role="list" className="space-y-2 text-[0.98rem] text-ink">
              {unanswered > 0 ? (
                <li className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">Not answered:</span>
                  {answered.map((a, i) =>
                    a ? null : (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setConfirmOpen(false)
                          goTo(i)
                        }}
                        className="grid size-9 place-items-center rounded-lg border border-line-strong text-sm font-bold text-ink hover:border-brand-400"
                        aria-label={`Go to question ${i + 1}`}
                      >
                        {i + 1}
                      </button>
                    ),
                  )}
                </li>
              ) : null}
              {flaggedCount > 0 ? (
                <li className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">Flagged:</span>
                  {state.flags.map((f, i) =>
                    f ? (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setConfirmOpen(false)
                          goTo(i)
                        }}
                        className="grid size-9 place-items-center rounded-lg border border-accent-500 bg-accent-soft text-sm font-bold text-accent-ink"
                        aria-label={`Go to flagged question ${i + 1}`}
                      >
                        {i + 1}
                      </button>
                    ) : null,
                  )}
                </li>
              ) : null}
            </ul>
          ) : null}
          <p className="text-sm text-muted">After you submit you’ll see your marks and level, the right answers and a full solution for each question.</p>
        </div>
      </Dialog>
    </>
  )
}
