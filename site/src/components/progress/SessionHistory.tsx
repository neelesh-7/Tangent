import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { levelChanges, quizResult, sessionScorePct, type QuizResult } from '../../lib/progress/selectors'
import type { ProgressState, SessionRecord } from '../../lib/progress/types'
import { RowArrow, RowList } from '../ui/Rows'
import { formatClock, formatDate, formatDuration, formatTime, plural } from './format'
import { AlertIcon } from './icons'
import { LevelChangeList } from './LevelChangeList'
import { courseTitle, findUnit, numberedLessonTitle, sessionHref, skillTitle, unitTitle } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { CATEGORY_LABEL, LEVEL_BAND, levelText } from './ontarioLevels'
import { panelIndentClass, rowButtonClass } from './pageStyles'
import { buttonClass, cx } from './styles'

const INITIAL_ROWS = 10

function ScorePill({ session }: { session: SessionRecord }) {
  const pct = sessionScorePct(session)
  if (pct === null) return <span className="text-muted">–</span>
  const tone = pct >= 80 ? 'bg-success-soft text-success' : pct >= 50 ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger'
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cx('rounded-full px-2.5 py-0.5 text-sm font-medium tabular-nums', tone)}>{pct}%</span>
      <span className="text-muted tabular-nums">
        {session.correct}/{session.total}
        <span className="sr-only"> right</span>
      </span>
    </span>
  )
}

/** "Show all N" / "Show fewer" under a long list. */
function ShowMore({ count, all, onToggle, controls }: { count: number; all: boolean; onToggle: () => void; controls: string }) {
  if (count <= INITIAL_ROWS) return null
  return (
    <div className="mt-4">
      <button type="button" aria-controls={controls} aria-expanded={all} onClick={onToggle} className={buttonClass('ghost', 'md', '-ml-2.5')}>
        {all ? 'Show fewer' : `Show all ${count}`}
      </button>
    </div>
  )
}

/** A list that has nothing in it yet: one line between two lines. */
function EmptyLine({ children }: { children: string }) {
  return <p className="border-y border-line py-row-pad text-body text-muted">{children}</p>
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
 * Finished unit tests, exams, challenges and old lesson quizzes, newest first, as rows (the date
 * in the label column): marks, %, Ontario level. A row is one button that opens the marks by part
 * and by category, the time, and each skill's level before → after.
 */
export function TestsHistory({ sessions, state }: { sessions: SessionRecord[]; state: ProgressState }) {
  const [all, setAll] = useState(false)
  const listId = useId()
  if (sessions.length === 0) {
    return <EmptyLine>No tests yet. Each unit has a timed unit test and the course has a final exam. Mastery challenges show up here too.</EmptyLine>
  }
  const visible = all ? sessions : sessions.slice(0, INITIAL_ROWS)
  return (
    <div>
      <RowList as="ul" id={listId} aria-label="Tests and exams">
        {visible.map((s) => (
          <TestRow key={s.id} session={s} state={state} />
        ))}
      </RowList>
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
    <li className="border-b border-line">
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)} className={cx(rowButtonClass, 'py-5')}>
        <span className="pt-[0.15em] text-body text-ink tabular-nums">
          <time dateTime={new Date(session.startedAt).toISOString()}>{formatDate(session.startedAt)}</time>
        </span>
        <span className="min-w-0">
          <span className="block text-body text-muted">
            {KIND_LABEL[session.mode] ?? 'Test'}
            {untimed ? ' · Untimed practice' : ''}
          </span>
          <span className="mt-1 block text-medium text-ink decoration-1 underline-offset-[0.1em] group-hover/row:underline">{coveredName(session)}</span>
          <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body">
            {result ? (
              <>
                <span className="font-medium text-ink tabular-nums">
                  {result.earned}/{result.possible}
                  <span className="sr-only"> {unit},</span>
                </span>
                <span className="text-muted tabular-nums">{result.pct}%</span>
                {showsLevel(session) ? <OntarioLevelBadge level={result.level} /> : null}
              </>
            ) : (
              <span className="text-muted">No questions</span>
            )}
            {session.timedOut ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-warning">
                <AlertIcon size={16} className="text-warning-mark" />
                Ran out of time
              </span>
            ) : null}
          </span>
        </span>
        <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
          <RowArrow className={open ? 'rotate-90' : undefined} />
        </span>
      </button>
      {open ? (
        <div id={panelId} className={cx('pb-row-pad', panelIndentClass)}>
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
    <table className="w-full max-w-3xl text-left text-body">
      <caption className="mb-2 text-left font-medium text-ink">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Marks</th>
          <th scope="col">Percent</th>
          <th scope="col">Level</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line border-y border-line">
        {rows.map((c) => (
          <tr key={c.key} className="text-ink">
            <th scope="row" className="py-2.5 pr-3 font-normal">
              {c.short ? (
                <>
                  <span className="sm:hidden">{c.short}</span>
                  <span className="hidden sm:inline">{c.long}</span>
                </>
              ) : (
                c.long
              )}
              <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
                <span className="block h-full rounded-full bg-brand-500" style={{ width: `${c.pct}%` }} />
              </span>
            </th>
            <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">
              {c.earned}/{c.possible}
            </td>
            <td className="py-2.5 pr-3 text-muted tabular-nums">{c.pct}%</td>
            <td className="py-2.5 text-right">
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
    <div className="space-y-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-body text-muted">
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
        <p className="text-body text-muted">
          {result?.byMarks ? 'No category breakdown for this one.' : 'Marks by category (K/U, Application, Thinking, Communication) weren’t saved for this one.'}
        </p>
      ) : null}
      {session.variant === 'untimed' ? <p className="text-body text-muted">Untimed practice tests don’t change skill levels. The timed test does.</p> : null}
      <LevelChangeList changes={changes} title="Skills, before → after" className="max-w-3xl" />
      {again ? (
        <Link to={again} className={buttonClass('secondary', 'md')}>
          {session.mode === 'challenge' ? 'Another challenge' : 'Retake with new questions'}
        </Link>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Practice
// ---------------------------------------------------------------------------

const PRACTICE_TAG = 'ml-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 align-[0.1em] text-xs font-medium whitespace-nowrap text-brand-ink'

/**
 * Finished practice, skill practice and review sets, newest first, as rows: the date in the label
 * column, then the lesson or skill, the score, the number of questions and the time spent.
 * `practiceSec` maps session id → seconds spent answering.
 */
export function PracticeHistory({ sessions, practiceSec }: { sessions: SessionRecord[]; practiceSec: Map<string, number> }) {
  const [all, setAll] = useState(false)
  const listId = useId()
  if (sessions.length === 0) return <EmptyLine>No practice sets finished yet.</EmptyLine>
  const visible = all ? sessions : sessions.slice(0, INITIAL_ROWS)
  return (
    <div>
      <RowList as="ul" id={listId} aria-label="Practice history">
        {visible.map((s) => (
          <li key={s.id} className="grid-row-cols items-start border-b border-line py-4">
            <span className="pt-px text-body text-ink tabular-nums">
              <time dateTime={new Date(s.startedAt).toISOString()}>{formatDate(s.startedAt)}</time>
            </span>
            <div className="min-w-0">
              <p className="font-medium text-ink">
                {s.scope?.kind === 'skill' ? skillTitle(s.scope.id) : numberedLessonTitle(s.lessonId)}
                {s.mode === 'review' ? <span className={PRACTICE_TAG}>Review</span> : null}
                {s.scope?.kind === 'skill' ? <span className={PRACTICE_TAG}>Skill practice</span> : null}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-body text-muted">
                <ScorePill session={s} />
                {s.bonusRedeemed ? (
                  <span
                    title="Your one miss was erased by getting the bonus question right"
                    className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-medium whitespace-nowrap text-accent-ink"
                  >
                    Bonus earned
                  </span>
                ) : null}
                <span className="tabular-nums">{plural(s.total, 'question')}</span>
                {/* the rows lost the old table's column heads, so the time says what it is to a screen reader */}
                <span className="whitespace-nowrap tabular-nums">
                  <span className="sr-only">Time spent: </span>
                  {formatDuration(practiceSec.get(s.id) ?? usedSec(s))}
                </span>
              </p>
            </div>
            <span aria-hidden="true" />
          </li>
        ))}
      </RowList>
      <ShowMore count={sessions.length} all={all} onToggle={() => setAll((v) => !v)} controls={listId} />
    </div>
  )
}
