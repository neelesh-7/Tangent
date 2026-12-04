// The Days active calendar's grid (ActivityCalendar.tsx), as pure data: kept out of the component
// file for fast refresh and for the tests (calendarGrid.test.ts).
import { addDays, dayKey, startOfDay } from '../../lib/progress/dates'

export interface DayActivity {
  /** questions answered (one left blank isn't answered, as in selectors.totals) */
  questions: number
  /** questions left blank ("Show me how" first, or a timed test ran out): the day is active, nothing answered */
  blank?: number
  videos: number
}

export const isActiveDay = (a: DayActivity | undefined): a is DayActivity => !!a && (a.questions > 0 || (a.blank ?? 0) > 0 || a.videos > 0)

/**
 * What a cell is: `day` a day of the learner's (shaded by its activity, with a tooltip); `before`
 * a day in the range before their first visit (faint, no tooltip, not counted); `hidden` a day
 * outside the range or after today (not drawn, it only keeps the grid's shape).
 */
export type CellKind = 'day' | 'before' | 'hidden'

export interface CalendarCell {
  key: string
  ts: number
  kind: CellKind
  today: boolean
  activity: DayActivity | undefined
}

/** Which stretch the calendar shows: the 12 months up to today, or one calendar year. */
export type CalendarView = { kind: 'recent' } | { kind: 'year'; year: number }

export interface CalendarGrid {
  /** Sunday-first weeks, oldest first; each has 7 cells, Sunday to Saturday */
  weeks: CalendarCell[][]
  /** a month's short name over the week its first day falls in ('' elsewhere) */
  months: string[]
  /** the range shown, local midnights (inclusive) */
  from: number
  to: number
  /** questions answered and days active over the learner's days in the range */
  questions: number
  activeDays: number
  /** true when some of the range lies before the first visit */
  hasBefore: boolean
}

const monthFmt = new Intl.DateTimeFormat('en-CA', { month: 'short' })

/** The range a view covers: the last 365 days ending today, or 1 January to 31 December. */
export function viewRange(view: CalendarView, today: number): { from: number; to: number } {
  if (view.kind === 'year') return { from: new Date(view.year, 0, 1).getTime(), to: new Date(view.year, 11, 31).getTime() }
  const end = startOfDay(today)
  return { from: addDays(end, -364).getTime(), to: end.getTime() }
}

/**
 * The calendar for a view: whole Sunday-first weeks from the one holding the range's first day to
 * the one holding its last (53 for the last year, 53 or 54 for a calendar year). `firstDay` is the
 * learner's first visit (any time on it); `today` any time today.
 */
export function calendarGrid(view: CalendarView, opts: { today: number; firstDay: number; activity: ReadonlyMap<string, DayActivity> }): CalendarGrid {
  const today = startOfDay(opts.today).getTime()
  const first = Math.min(startOfDay(opts.firstDay).getTime(), today)
  const { from, to } = viewRange(view, today)
  const start = addDays(new Date(from), -new Date(from).getDay())
  const weeks: CalendarCell[][] = []
  const months: string[] = []
  let questions = 0
  let activeDays = 0
  let hasBefore = false
  for (let w = 0; ; w++) {
    const week: CalendarCell[] = []
    let label = ''
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d)
      const ts = date.getTime()
      const inRange = ts >= from && ts <= to
      const kind: CellKind = !inRange || ts > today ? 'hidden' : ts < first ? 'before' : 'day'
      const key = dayKey(ts)
      const activity = kind === 'day' ? opts.activity.get(key) : undefined
      if (kind === 'before') hasBefore = true
      if (isActiveDay(activity)) activeDays += 1
      questions += activity?.questions ?? 0
      // a month is named over the week its 1st is in; the range's first month over the first week
      if (inRange && (date.getDate() === 1 || ts === from)) label = monthFmt.format(ts)
      week.push({ key, ts, kind, today: ts === today, activity })
    }
    weeks.push(week)
    months.push(label)
    if (addDays(start, w * 7 + 6).getTime() >= to) break
  }
  // the first week's label is dropped when the next month's starts within two weeks (they would overlap)
  if (months[0] && months.slice(1, 3).some(Boolean)) months[0] = ''
  return { weeks, months, from, to, questions, activeDays, hasBefore }
}

/** One name in the month row and the run of weeks it sits over. */
export interface MonthSpan {
  /** the month's short name ('' for the weeks before the first name) */
  label: string
  weeks: number
}

/**
 * The month row the way GitHub draws it: each name over its own run of weeks, from the week its 1st
 * is in up to the next name (the weeks before the first name are one blank run). The runs fill the
 * row exactly, so a name always ends inside the grid: a name wider than its run (the current month's
 * while it has only the last week, on all but the widest screens) is not drawn at all
 * (ActivityCalendar.tsx).
 */
export function monthSpans(months: readonly string[]): MonthSpan[] {
  const out: MonthSpan[] = []
  for (const label of months) {
    const last = out.at(-1)
    if (!last || label) out.push({ label, weeks: 1 })
    else last.weeks += 1
  }
  return out
}

/** The years to choose from: the first visit's year to this year, newest first. */
export function calendarYears(firstDay: number, today: number): number[] {
  const last = new Date(today).getFullYear()
  const first = Math.min(new Date(firstDay).getFullYear(), last)
  const out: number[] = []
  for (let y = last; y >= first; y--) out.push(y)
  return out
}
