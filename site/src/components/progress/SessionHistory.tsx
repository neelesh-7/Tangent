import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { levelChanges, quizResult, sessionScorePct, type QuizResult } from '../../lib/progress/selectors'
import type { ProgressState, SessionRecord } from '../../lib/progress/types'
import { formatClock, formatDate, formatDuration, formatTime, plural } from './format'
import { ChevronDownIcon } from './icons'
import { LevelChangeList } from './LevelChangeList'
import { courseTitle, findUnit, numberedLessonTitle, sessionHref, skillTitle, unitTitle } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { CATEGORY_LABEL, LEVEL_BAND, levelText } from './ontarioLevels'
import { buttonClass, cardClass, cx } from './styles'

const INITIAL_ROWS = 10

function ScorePill({ session }: { session: SessionRecord }) {
  const pct = sessionScorePct(session)
  if (pct === null) return <span className="text-muted">—</span>
  const tone = pct >= 80 ? 'bg-success-soft text-success' : pct >= 50 ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger'
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums', tone)}>{pct}%</span>
      <span className="text-muted tabular-nums">
        {session.correct}/{session.total}
      </span>
    </span>
  )
}

/** "Show all N" / "Show fewer" under a long list. */
function ShowMore({ count, all, onToggle, controls }: { count: number; all: boolean; onToggle: () => void; controls: string }) {
  if (count <= INITIAL_ROWS) return null
  return (
    <div className="border-t border-line px-4 py-2.5">
      <button type="button" aria-controls={controls} aria-expanded={all} onClick={onToggle} className={buttonClass('ghost', 'sm')}>
        {all ? 'Show fewer' : `Show all ${count}`}
      </button>
    </div>
  )
}

function Table({ caption, head, rows, empty }: { caption: string; head: string[]; rows: ReactNode[][]; empty: string }) {
  const [all, setAll] = useState(false)
  const regionId = useId()
  if (rows.length === 0) return <p className={cx(cardClass, 'p-5 text-sm text-muted')}>{empty}</p>
  const visible = all ? rows : rows.slice(0, INITIAL_ROWS)
  return (
    <div className={cx(cardClass, 'overflow-hidden')}>
      <div id={regionId} role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto focus-visible:outline-offset-[-2px]">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((cells, i) => (
              <tr key={i} className="text-ink">
                {cells.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                      {c}
                    </th>
                  ) : (
                    <td key={j} className="px-4 py-3">
                      {c}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowMore count={rows.length} all={all} onToggle={() => setAll((v) => !v)} controls={regionId} />
    </div>
  )
}

function usedSec(s: SessionRecord): number {
  const used = Math.max(0, ((s.finishedAt ?? s.startedAt) - s.startedAt) / 1000)
  return s.timeLimitSec ? Math.min(used, s.timeLimitSec) : used
}

// ---------------------------------------------------------------------------
// Tests & exams (unit tests, the course exam, mastery challenges, old lesson quizzes)
// ---------------------------------------------------------------------------

const KIND_LABEL: Partial<Record<SessionRecord['mode'], string>> = {
  'unit-test': 'Unit test',
  exam: 'Course exam',
  challenge: 'Mastery challenge',
  quiz: 'Lesson quiz (old)',
}

/** The name under the kind label: the unit, course or lesson the session covered. */
function coveredName(s: SessionRecord): string {
  if (s.mode === 'challenge') return s.scope?.kind === 'course' ? courseTitle(s.scope.id) : 'Skills you’ve practised'
  if (s.scope?.kind === 'unit') return unitTitle(s.scope.id)
  if (s.scope?.kind === 'course') return courseTitle(s.scope.id)
  return numberedLessonTitle(s.lessonId)
}

/** Ontario levels are for tests, the exam and old quizzes, not for challenges. */
const showsLevel = (s: SessionRecord) => s.mode !== 'challenge'

/**
 * Finished unit tests, exams, challenges and old lesson quizzes, newest first:
 * marks, %, Ontario level; expand for marks by part and by category, time,
 * and each skill's level before → after.
 */
export function TestsHistory({ sessions, state }: { sessions: SessionRecord[]; state: ProgressState }) {
  const [all, setAll] = useState(false)
  const listId = useId()
  if (sessions.length === 0) {
    return (
      <p className={cx(cardClass, 'p-5 text-sm text-muted')}>
        No tests yet. Each unit has a 30-minute unit test and the course has a final exam. Mastery challenges show up here too.
      </p>
    )
  }
  const visible = all ? sessions : sessions.slice(0, INITIAL_ROWS)
  return (
    <div className={cx(cardClass, 'overflow-hidden')}>
      <ul id={listId} aria-label="Tests and exams" className="divide-y divide-line">
        {visible.map((s) => (
          <TestRow key={s.id} session={s} state={state} />
        ))}
      </ul>
      <ShowMore count={sessions.length} all={all} onToggle={() => setAll((v) => !v)} controls={listId} />
    </div>
  )
}

function TestRow({ session, state }: { session: SessionRecord; state: ProgressState }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const result = quizResult(session)
  const unit = result?.byMarks ? 'marks' : 'right'
  const untimed = session.variant === 'untimed'

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px] sm:gap-4"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold tracking-wide text-muted uppercase">
            {KIND_LABEL[session.mode] ?? 'Test'}
            {untimed ? ' · Untimed practice' : ''}
          </span>
          <span className="mt-0.5 block truncate font-semibold text-ink">{coveredName(session)}</span>
          <span className="mt-0.5 block text-xs text-muted">
            <time dateTime={new Date(session.startedAt).toISOString()}>{formatDate(session.startedAt)}</time>
            {session.timedOut ? <span className="font-semibold text-warning"> · Ran out of time</span> : null}
          </span>
        </span>
        {result ? (
          <span className="shrink-0 text-right">
            <span className="block text-sm font-semibold text-ink tabular-nums">
              {result.earned}/{result.possible}
              <span className="sr-only"> {unit},</span>
            </span>
            <span className="block text-xs text-muted tabular-nums">{result.pct}%</span>
          </span>
        ) : (
          <span className="shrink-0 text-sm text-muted">No questions</span>
        )}
        {result && showsLevel(session) ? <OntarioLevelBadge level={result.level} /> : null}
        <ChevronDownIcon className={cx('shrink-0 text-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open ? (
        <div id={panelId} className="border-t border-line bg-surface-2/50 px-4 pt-3 pb-4">
          <TestDetails session={session} result={result} state={state} />
        </div>
      ) : null}
    </li>
  )
}

/** Exam parts are keyed by unit id when possible ("Part 1 · Derivatives"). */
function partTitle(partId: string, index: number): string {
  const found = findUnit(partId)
  return found ? `Part ${index + 1} · ${found.unit.title}` : `Part ${index + 1}`
}

interface MarksRow {
  key: string
  long: string
  short?: string
  earned: number
  possible: number
  pct: number
  level: QuizResult['level']
}

function MarksTable({ caption, rows }: { caption: string; rows: MarksRow[] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="mb-1.5 text-left text-xs font-semibold tracking-wide text-muted uppercase">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Marks</th>
          <th scope="col">Percent</th>
          <th scope="col">Level</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((c) => (
          <tr key={c.key} className="text-ink">
            <th scope="row" className="py-2 pr-3 font-medium">
              {c.short ? (
                <>
                  <span className="sm:hidden">{c.short}</span>
                  <span className="hidden sm:inline">{c.long}</span>
                </>
              ) : (
                c.long
              )}
              <span aria-hidden="true" className="mt-1 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
                <span className="block h-full rounded-full bg-brand-500" style={{ width: `${c.pct}%` }} />
              </span>
            </th>
            <td className="py-2 pr-3 tabular-nums whitespace-nowrap">
              {c.earned}/{c.possible}
            </td>
            <td className="py-2 pr-3 text-muted tabular-nums">{c.pct}%</td>
            <td className="py-2 text-right">
              <OntarioLevelBadge level={c.level} size="sm" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TestDetails({ session, result, state }: { session: SessionRecord; result: QuizResult | null; state: ProgressState }) {
  const changes = useMemo(() => levelChanges(state, session.id), [state, session.id])
  const facts: string[] = []
  if (result && showsLevel(session)) facts.push(`${levelText(result.level)} (${LEVEL_BAND[result.level]})`)
  facts.push(`${session.correct} of ${plural(session.total, 'question')} right`)
  if (session.timeLimitSec) {
    facts.push(`${formatClock(usedSec(session))} used of ${formatClock(session.timeLimitSec)}${session.timedOut ? ', ran out of time' : ''}`)
  } else {
    facts.push(formatDuration(usedSec(session)))
  }
  if (session.finishedAt !== null) facts.push(`Finished ${formatTime(session.finishedAt)}`)
  const again = session.mode === 'quiz' ? undefined : sessionHref(session)
  const marked = session.mode === 'quiz' || session.mode === 'unit-test' || session.mode === 'exam'

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {result && result.parts.length > 0 ? (
        <MarksTable caption="Marks by part" rows={result.parts.map((p, i) => ({ key: p.partId, long: partTitle(p.partId, i), ...p }))} />
      ) : null}
      {result && result.categories.length > 0 ? (
        <MarksTable
          caption="Marks by category"
          rows={result.categories.map((c) => ({ key: c.category, long: CATEGORY_LABEL[c.category].long, short: CATEGORY_LABEL[c.category].short, ...c }))}
        />
      ) : marked ? (
        <p className="text-sm text-muted">
          {result?.byMarks ? 'No category breakdown for this one.' : 'Marks by category (K/U, Application, Thinking, Communication) weren’t saved for this one.'}
        </p>
      ) : null}
      {session.variant === 'untimed' ? <p className="text-sm text-muted">Untimed practice tests don’t change skill levels. The timed test does.</p> : null}
      <LevelChangeList changes={changes} title="Skills, before → after" />
      {again ? (
        <Link to={again} className={buttonClass('secondary', 'sm')}>
          {session.mode === 'challenge' ? 'Another challenge' : 'Retake with new questions'}
        </Link>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Practice
// ---------------------------------------------------------------------------

const PRACTICE_TAG = 'ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-brand-ink'

/** Finished practice, skill practice and review sets, newest first. `practiceSec` maps session id → seconds spent answering. */
export function PracticeHistory({ sessions, practiceSec }: { sessions: SessionRecord[]; practiceSec: Map<string, number> }) {
  const rows = sessions.map((s) => [
    formatDate(s.startedAt),
    <span key="lesson">
      {s.scope?.kind === 'skill' ? skillTitle(s.scope.id) : numberedLessonTitle(s.lessonId)}
      {s.mode === 'review' ? <span className={PRACTICE_TAG}>Review</span> : null}
      {s.scope?.kind === 'skill' ? <span className={PRACTICE_TAG}>Skill practice</span> : null}
    </span>,
    <span key="score" className="inline-flex flex-wrap items-center gap-2">
      <ScorePill session={s} />
      {s.bonusRedeemed ? (
        <span
          title="Your one miss was erased by getting the bonus question right"
          className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-accent-ink"
        >
          Bonus earned
        </span>
      ) : null}
    </span>,
    <span key="n" className="tabular-nums">
      {s.total}
    </span>,
    <span key="t" className="whitespace-nowrap tabular-nums">
      {formatDuration(practiceSec.get(s.id) ?? usedSec(s))}
    </span>,
  ])
  return <Table caption="Practice history" head={['Date', 'Lesson', 'Score', 'Questions', 'Time']} rows={rows} empty="No practice sets finished yet." />
}
