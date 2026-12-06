// Progress → Activity: what you actually did (checked answers and real video playback), with filters.
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { addDays, startOfDay } from '../../lib/progress/dates'
import { activityLog, activityTotals, weekStart, type ActivityRow, type ActivityType } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { RowArrow, RowList } from '../ui/Rows'
import { formatDay, formatDuration, formatTime, plural } from './format'
import { ClipboardIcon, PencilIcon, PlayCircleIcon, RefreshIcon } from './icons'
import { activityNames } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { buttonClass, cx, inputClass } from './styles'
import { useMinuteClock } from './useMinuteClock'

export type ActivityRange = 'today' | 'week' | '30d' | 'all'

const RANGE_LABEL: Record<ActivityRange, string> = { today: 'Today', week: 'This week', '30d': 'Last 30 days', all: 'All time' }

type TypeFilter = 'all' | ActivityType

const TYPE_LABEL: Record<TypeFilter, string> = {
  all: 'All',
  practice: 'Practice',
  review: 'Review',
  'unit-test': 'Unit tests',
  exam: 'Exam',
  video: 'Videos',
  quiz: 'Lesson quizzes (old)',
}

const TYPE_ICON: Record<ActivityType, (p: { size?: number; className?: string }) => ReactNode> = {
  practice: PencilIcon,
  review: RefreshIcon,
  'unit-test': ClipboardIcon,
  exam: ClipboardIcon,
  video: PlayCircleIcon,
  quiz: ClipboardIcon,
}

const PAGE = 20

/** "42 practice minutes", "1 total learning minute". */
function wholeMinutes(sec: number, what: string): string {
  const m = Math.round(sec / 60)
  return `${m.toLocaleString('en-CA')} ${what} ${m === 1 ? 'minute' : 'minutes'}`
}

/** Inclusive start of a range, local time (undefined = all time). */
function rangeStart(range: ActivityRange, now: number): number | undefined {
  if (range === 'today') return startOfDay(now).getTime()
  if (range === 'week') return weekStart(now)
  if (range === '30d') return addDays(startOfDay(now), -29).getTime()
  return undefined
}

export function ActivityLog({ state }: { state: ProgressState }) {
  const now = useMinuteClock()
  const rangeId = useId()
  const typeId = useId()
  const statusId = useId()
  const [range, setRange] = useState<ActivityRange>('week')
  const [type, setType] = useState<TypeFilter>('all')
  const [shown, setShown] = useState(PAGE)

  const hasOldQuizzes = useMemo(() => state.sessions.some((s) => s.mode === 'quiz' && s.attemptIds.length > 0), [state])
  const typeOptions = (Object.keys(TYPE_LABEL) as TypeFilter[]).filter((t) => t !== 'quiz' || hasOldQuizzes)
  const rows = useMemo(
    () => activityLog(state, { from: rangeStart(range, now), types: type === 'all' ? undefined : [type] }, activityNames),
    [state, range, type, now],
  )
  const totals = activityTotals(rows)
  const visible = rows.slice(0, shown)

  return (
    <div>
      <div className="grid max-w-xl grid-cols-2 gap-3">
        <div className="min-w-0">
          <label htmlFor={rangeId} className="mb-2 block font-medium text-ink">
            Date
          </label>
          <select
            id={rangeId}
            value={range}
            onChange={(e) => {
              setRange(e.target.value as ActivityRange)
              setShown(PAGE)
            }}
            aria-describedby={statusId}
            className={cx(inputClass, 'appearance-auto pr-8')}
          >
            {(Object.keys(RANGE_LABEL) as ActivityRange[]).map((r) => (
              <option key={r} value={r}>
                {RANGE_LABEL[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={typeId} className="mb-2 block font-medium text-ink">
            Type
          </label>
          <select
            id={typeId}
            value={type}
            onChange={(e) => {
              setType(e.target.value as TypeFilter)
              setShown(PAGE)
            }}
            aria-describedby={statusId}
            className={cx(inputClass, 'appearance-auto pr-8')}
          >
            {typeOptions.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p id={statusId} aria-live="polite" className="mt-5 text-body text-muted">
        {rows.length > 0 ? (
          <>
            <span className="font-medium text-ink">{wholeMinutes(totals.practiceSec, 'practice')}</span>
            {' · '}
            <span className="font-medium text-ink">{wholeMinutes(totals.totalSec, 'total learning')}</span>
            {' · '}
            {plural(rows.length, 'item')}
          </>
        ) : null}
      </p>

      {rows.length === 0 ? (
        <p className="mt-4 border-y border-line py-row-pad text-body text-muted">
          Nothing in this range yet. Your practice, tests and videos show up here once you start them.
        </p>
      ) : (
        <RowList as="ul" className="mt-4">
          {visible.map((r) => (
            <li key={r.id} className="border-b border-line">
              <Row row={r} />
            </li>
          ))}
        </RowList>
      )}

      {rows.length > visible.length ? (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className={buttonClass('secondary', 'md', 'mt-5')}>
          Show {Math.min(PAGE, rows.length - visible.length)} more
        </button>
      ) : null}
    </div>
  )
}

function ScoreBits({ row }: { row: ActivityRow }) {
  const s = row.score
  if (!s) return null
  return (
    <span className="shrink-0 text-right">
      <span className="block font-medium text-ink tabular-nums">
        {s.marks ? `${s.marks.earned}/${s.marks.possible}` : `${s.correct}/${s.total}`}
        <span className="sr-only">{s.marks ? ' marks' : ' right'}</span>
      </span>
      {s.pct !== null ? <span className="block text-sm text-muted tabular-nums">{s.pct}%</span> : null}
    </span>
  )
}

/** Where a row's link goes, said to a screen reader after its title. */
const GO_AGAIN: Record<ActivityType, string> = {
  practice: 'practice again',
  review: 'review again',
  'unit-test': 'take it again with new questions',
  exam: 'take it again with new questions',
  video: 'open the lesson',
  quiz: 'open the lesson',
}

/**
 * One thing done, as a row: its kind's icon in the label column, the title with when and how it
 * went, the score in the arrow column. A row with somewhere to go (practice again, the test again
 * with new questions, the lesson of a video) is a link whose click area is the whole row.
 */
function Row({ row }: { row: ActivityRow }) {
  const Icon = TYPE_ICON[row.type]
  const meta: string[] = [`${formatDay(row.ts)}, ${formatTime(row.ts)}`]
  if (row.type === 'video') {
    // only a video's latest day says how far it got
    if (row.detail) meta.push(row.detail)
  } else {
    if (!row.finished) meta.push('Not finished')
    // as Practice history says it (selectors.ts row.detail too): a set under a minute reads "32 s", not "1 min"
    meta.push(formatDuration(row.seconds))
  }

  return (
    <div className="group/row relative grid-row-cols min-h-16 items-start py-4">
      <span className="pt-0.5">
        <span className={cx('grid size-10 place-items-center rounded-full border', row.type === 'video' ? 'border-line-strong text-muted' : 'border-field text-ink')}>
          <Icon size={18} />
        </span>
      </span>
      <span className="min-w-0 self-center">
        {row.href ? (
          <Link
            to={row.href}
            className="block rounded-sm font-medium text-ink decoration-1 underline-offset-[0.15em] group-hover/row:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-brand-500"
          >
            {row.title}
            <span className="sr-only">, {GO_AGAIN[row.type]}</span>
          </Link>
        ) : (
          <span className="block font-medium text-ink">{row.title}</span>
        )}
        <span className="mt-0.5 block text-sm text-muted">
          <time dateTime={new Date(row.ts).toISOString()}>{meta[0]}</time>
          {meta.slice(1).map((m) => (
            <span key={m}> · {m}</span>
          ))}
        </span>
      </span>
      <span className="flex items-center gap-3 self-center">
        <ScoreBits row={row} />
        {row.score?.level ? <OntarioLevelBadge level={row.score.level} size="sm" className="hidden sm:inline-flex" /> : null}
        {row.href ? (
          <span aria-hidden="true" className="grid min-h-11 place-items-center text-medium text-ink">
            <RowArrow className="group-hover/row:-rotate-45" />
          </span>
        ) : null}
      </span>
    </div>
  )
}
