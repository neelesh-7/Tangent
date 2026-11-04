import { useMemo } from 'react'
import { addDays, dayKey, startOfDay } from '../../lib/progress/dates'
import { formatDay, plural } from './format'
import { cx } from './styles'
import { useToday } from './useToday'

export interface DayActivity {
  questions: number
  videos: number
}

export interface ActivityCalendarProps {
  /** activity keyed by local "YYYY-MM-DD" (see selectors.dailyActivity) */
  activity: Map<string, DayActivity>
  weeks?: number
  /** any time on the last day to show; defaults to today */
  now?: number
  className?: string
}

const INTENSITY = [
  'bg-surface-2 ring-1 ring-line ring-inset',
  'bg-brand-200 dark:bg-brand-900',
  'bg-brand-400 dark:bg-brand-700',
  'bg-brand-600 dark:bg-brand-500',
  'bg-brand-800 dark:bg-brand-300',
] as const

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''] as const
const monthFmt = new Intl.DateTimeFormat('en-CA', { month: 'short' })

function intensity(a: DayActivity | undefined): number {
  if (!a) return 0
  const q = a.questions
  if (q >= 30) return 4
  if (q >= 15) return 3
  if (q >= 5) return 2
  return q > 0 || a.videos > 0 ? 1 : 0
}

function describe(a: DayActivity | undefined): string {
  if (!a || (a.questions === 0 && a.videos === 0)) return 'no activity'
  const parts: string[] = []
  if (a.questions > 0) parts.push(plural(a.questions, 'question'))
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
        if (a && (a.questions > 0 || a.videos > 0)) active += 1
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
      <div role="img" aria-label={summary} className="w-full max-w-md">
        <div className="grid gap-[3px]" style={{ gridTemplateColumns: `2rem repeat(${weeks}, minmax(0, 1fr))` }}>
          <span aria-hidden="true" />
          {months.map((m, i) => (
            <span key={i} aria-hidden="true" className="truncate text-[0.7rem] leading-4 text-faint">
              {m}
            </span>
          ))}
          {WEEKDAY_LABELS.map((label, row) => (
            <Row key={row} label={label} cells={columns.map((col) => col[row])} />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        {/* already the grid's accessible name */}
        <span aria-hidden="true">{summary}</span>
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          Less
          {INTENSITY.map((cls, i) => (
            <span key={i} className={cx('inline-block size-2.5 rounded-[2px]', cls)} />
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
      <span aria-hidden="true" className="self-center text-[0.7rem] leading-none text-faint">
        {label}
      </span>
      {cells.map((c) => (
        <span
          key={c.key}
          title={c.future ? undefined : `${formatDay(c.ts)}: ${describe(c.activity)}`}
          className={cx('aspect-square w-full max-w-7 rounded-[3px]', c.future ? 'invisible' : INTENSITY[intensity(c.activity)])}
        />
      ))}
    </>
  )
}
