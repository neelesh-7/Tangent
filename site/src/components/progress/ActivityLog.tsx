// Progress → Activity: what you actually did (checked answers and real video playback), with filters.
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { addDays, startOfDay } from '../../lib/progress/dates'
import {
  activityLog,
  activityTotals,
  levelChanges,
  levelSummaryLabel,
  minutesLabel,
  weekStart,
  type ActivityRow,
  type ActivityType,
} from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { formatDay, formatTime, plural } from './format'
import { BoltIcon, ChevronDownIcon, ClipboardIcon, PencilIcon, PlayCircleIcon, RefreshIcon } from './icons'
import { LevelChangeList } from './LevelChangeList'
import { activityNames } from './names'
import { OntarioLevelBadge } from './OntarioLevelBadge'
import { buttonClass, cardClass, cx, inputClass } from './styles'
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
  challenge: 'Challenges',
  video: 'Videos',
  quiz: 'Lesson quizzes (old)',
}

const TYPE_ICON: Record<ActivityType, (p: { size?: number; className?: string }) => ReactNode> = {
  practice: PencilIcon,
  review: RefreshIcon,
  'unit-test': ClipboardIcon,
  exam: ClipboardIcon,
  challenge: BoltIcon,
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
        <div>
          <label htmlFor={rangeId} className="mb-1.5 block text-sm font-semibold text-ink">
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
        <div>
          <label htmlFor={typeId} className="mb-1.5 block text-sm font-semibold text-ink">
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

      <p id={statusId} aria-live="polite" className="mt-4 text-sm text-muted">
        {rows.length > 0 ? (
          <>
            <span className="font-semibold text-ink">{wholeMinutes(totals.practiceSec, 'practice')}</span>
            {' · '}
            <span className="font-semibold text-ink">{wholeMinutes(totals.totalSec, 'total learning')}</span>
            {' · '}
            {plural(rows.length, 'item')}
          </>
        ) : null}
      </p>

      {rows.length === 0 ? (
        <p className={cx(cardClass, 'mt-3 p-5 text-sm text-muted')}>
          Nothing in this range yet. Practice, tests and videos show up here as soon as you finish them.
        </p>
      ) : (
        <ul className={cx(cardClass, 'mt-3 divide-y divide-line overflow-hidden')}>
          {visible.map((r) => (
            <li key={r.id}>
              <Row row={r} state={state} />
            </li>
          ))}
        </ul>
      )}

      {rows.length > visible.length ? (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className={buttonClass('secondary', 'sm', 'mt-4')}>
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
      <span className="block text-sm font-semibold text-ink tabular-nums">
        {s.marks ? `${s.marks.earned}/${s.marks.possible}` : `${s.correct}/${s.total}`}
        <span className="sr-only">{s.marks ? ' marks' : ' right'}</span>
      </span>
      {s.pct !== null ? <span className="block text-xs text-muted tabular-nums">{s.pct}%</span> : null}
    </span>
  )
}

function Row({ row, state }: { row: ActivityRow; state: ProgressState }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const Icon = TYPE_ICON[row.type]
  const changes = useMemo(() => (open && row.sessionId ? levelChanges(state, row.sessionId) : []), [open, row.sessionId, state])
  const expandable = row.sessionId !== undefined && row.finished && (row.levels?.up ?? 0) + (row.levels?.down ?? 0) + (row.levels?.same ?? 0) > 0
  const meta: string[] = [`${formatDay(row.ts)}, ${formatTime(row.ts)}`]
  if (row.type === 'video') meta.push(row.detail)
  else {
    if (!row.finished) meta.push('Not finished')
    const lv = row.levels ? levelSummaryLabel(row.levels) : ''
    if (lv) meta.push(lv)
    meta.push(minutesLabel(row.seconds))
  }

  const head = (
    <>
      <span className={cx('grid size-9 shrink-0 place-items-center rounded-lg', row.type === 'video' ? 'bg-surface-2 text-muted' : 'bg-brand-50 text-brand-ink')}>
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug text-ink">{row.title}</span>
        <span className="mt-0.5 block text-xs text-muted">
          <time dateTime={new Date(row.ts).toISOString()}>{meta[0]}</time>
          {meta.slice(1).map((m) => (
            <span key={m}> · {m}</span>
          ))}
        </span>
      </span>
      <ScoreBits row={row} />
      {row.score?.level ? <OntarioLevelBadge level={row.score.level} size="sm" className="hidden sm:inline-flex" /> : null}
    </>
  )

  if (!expandable) {
    return <div className="flex min-h-14 items-center gap-3 px-4 py-3">{head}</div>
  }
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
      >
        {head}
        <ChevronDownIcon className={cx('shrink-0 text-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 border-t border-line bg-surface-2/50 px-4 pt-2 pb-4">
          <LevelChangeList changes={changes} title="Skills, before → after" />
          {row.href ? (
            <Link to={row.href} className={buttonClass('secondary', 'sm')}>
              {row.type === 'unit-test' || row.type === 'exam' ? 'Retake with new questions' : row.type === 'challenge' ? 'Another challenge' : 'Practice again'}
            </Link>
          ) : null}
        </div>
      ) : (
        <div id={panelId} hidden />
      )}
    </>
  )
}
