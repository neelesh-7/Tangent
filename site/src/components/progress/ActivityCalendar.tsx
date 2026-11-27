import { useMemo } from 'react'
import { addDays, dayKey, startOfDay } from '../../lib/progress/dates'
import { ACTIVITY_LEVELS, activityLevel } from './activityLevels'
import { formatDay, plural } from './format'
import { cx } from './styles'
import { useToday } from './useToday'

export interface DayActivity {
  /** questions answered (one left blank isn't answered, as in selectors.totals) */
  questions: number
  /** questions left blank ("Show me how" first, or a timed test ran out): the day is active, nothing answered */
  blank?: number
  videos: number
}

const isActive = (a: DayActivity | undefined): a is DayActivity => !!a && (a.questions > 0 || (a.blank ?? 0) > 0 || a.videos > 0)

/** The day's shade: by questions answered, and at least the lightest one on any active day. */
const shade = (a: DayActivity | undefined) => (isActive(a) ? Math.max(1, activityLevel(a)) : 0)

export interface ActivityCalendarProps {
  /** activity keyed by local "YYYY-MM-DD" (see selectors.dailyActivity) */
  activity: Map<string, DayActivity>
  weeks?: number
  /** any time on the last day to show; defaults to today */
  now?: number
  className?: string
}

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''] as const
const monthFmt = new Intl.DateTimeFormat('en-CA', { month: 'short' })

function describe(a: DayActivity | undefined): string {
  if (!isActive(a)) return 'no activity'
  const parts: string[] = []
  if (a.questions > 0) parts.push(`${plural(a.questions, 'question')} answered`)
  if (a.blank) parts.push(`${plural(a.blank, 'question')} left blank`)
  if (a.videos > 0) parts.push(`watched ${plural(a.videos, 'video')}`)
  return parts.join(', ')
}

interface Cell {
  key: string
  ts: number
  future: boolean
  activity: DayActivity | undefined
}

/** GitHub-style grid of the last `weeks` weeks (Sunday-first columns, today in the last one). */
export function ActivityCalendar({ activity, weeks = 10, now, className }: ActivityCalendarProps) {
  const currentDay = useToday()
  const end = now ?? currentDay
  const { columns, activeDays, questions, months } = useMemo(() => {
    const today = startOfDay(end)
    const firstSunday = addDays(today, -today.getDay() - (weeks - 1) * 7)
    const cols: Cell[][] = []
    let active = 0
    let total = 0
    for (let w = 0; w < weeks; w++) {
      const col: Cell[] = []
      for (let d = 0; d < 7; d++) {
        const date = addDays(firstSunday, w * 7 + d)
        const key = dayKey(date.getTime())
        const future = date.getTime() > today.getTime()
        const a = future ? undefined : activity.get(key)
        if (isActive(a)) active += 1
        total += a?.questions ?? 0
        col.push({ key, ts: date.getTime(), future, activity: a })
      }
      cols.push(col)
    }
    const monthLabels = cols.map((col, i) => {
      const m = new Date(col[0].ts).getMonth()
      return i === 0 || m !== new Date(cols[i - 1][0].ts).getMonth() ? monthFmt.format(col[0].ts) : ''
    })
    return { columns: cols, activeDays: active, questions: total, months: monthLabels }
  }, [activity, weeks, end])

  const summary = `Active on ${plural(activeDays, 'day')} in the last ${weeks} weeks, ${plural(questions, 'question')} answered.`

  return (
    <figure className={cx('m-0', className)}>
      <div role="img" aria-label={summary} className="w-full max-w-xl">
        <div className="grid gap-1" style={{ gridTemplateColumns: `2.25rem repeat(${weeks}, minmax(0, 1fr))` }}>
          <span aria-hidden="true" />
          {months.map((m, i) => (
            <span key={i} aria-hidden="true" className="truncate text-xs leading-5 text-muted">
              {m}
            </span>
          ))}
          {WEEKDAY_LABELS.map((label, row) => (
            <Row key={row} label={label} cells={columns.map((col) => col[row])} />
          ))}
        </div>
      </div>
      <figcaption className="mt-4 flex max-w-xl flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted">
        {/* already the grid's accessible name */}
        <span aria-hidden="true">{summary}</span>
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          Less
          {ACTIVITY_LEVELS.map((cls, i) => (
            <span key={i} className={cx('inline-block size-3.5 rounded-[3px]', cls)} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  )
}

function Row({ label, cells }: { label: string; cells: Cell[] }) {
  return (
    <>
      <span aria-hidden="true" className="self-center text-xs leading-none text-muted">
        {label}
      </span>
      {cells.map((c) => (
        <span
          key={c.key}
          title={c.future ? undefined : `${formatDay(c.ts)}: ${describe(c.activity)}`}
          className={cx('aspect-square w-full max-w-8 rounded-[4px]', c.future ? 'invisible' : ACTIVITY_LEVELS[shade(c.activity)])}
        />
      ))}
    </>
  )
}
