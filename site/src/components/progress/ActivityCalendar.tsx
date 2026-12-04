import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ACTIVITY_LEVELS, activityLevel } from './activityLevels'
import { calendarGrid, calendarYears, isActiveDay, monthSpans, type CalendarCell, type CalendarView, type DayActivity } from './calendarGrid'
import { CheckIcon } from './icons'
import { formatFullDate, plural } from './format'
import { cx } from './styles'
import { useToday } from './useToday'

export type { DayActivity } from './calendarGrid'

/** The day's shade: by questions answered, and at least the lightest one on any active day. */
const shade = (a: DayActivity | undefined) => (isActiveDay(a) ? Math.max(1, activityLevel(a)) : 0)

/** A day before the learner's first visit: there, but faint (no ring, no tooltip). */
const BEFORE = 'bg-surface-2 opacity-40'

export interface ActivityCalendarProps {
  /** activity keyed by local "YYYY-MM-DD" (see selectors.dailyActivity) */
  activity: Map<string, DayActivity>
  /** the learner's first visit (any time on that day): the calendar starts there */
  firstDay: number
  /** any time on the last day to show; defaults to today */
  now?: number
  /** the view to open on; defaults to the last 12 months */
  initialView?: CalendarView
  className?: string
}

const WEEKDAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''] as const
const dayFmt = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

function describe(a: DayActivity | undefined): string {
  if (!isActiveDay(a)) return 'no activity'
  const parts: string[] = []
  if (a.questions > 0) parts.push(`${plural(a.questions, 'question')} answered`)
  if (a.blank) parts.push(`${plural(a.blank, 'question')} left blank`)
  if (a.videos > 0) parts.push(`watched ${plural(a.videos, 'video')}`)
  return parts.join(', ')
}

/**
 * Days active, the way GitHub draws contributions (owner, Nov 28): one rounded square per day in
 * Sunday-first week columns across the whole content width, month names on top (each only where it
 * fits), Mon, Wed and Fri on the left, the Less to More key under it and a heading that counts the
 * questions answered. It
 * opens on the last 12 months; the years beside it (above it on a phone), from the learner's first
 * visit to this one, show a calendar year instead. Days before the first visit are faint and say
 * nothing; days after today aren't drawn.
 *
 * The squares share the row (they grow to fill it) down to a readable size; where that no longer
 * fits (a phone) the grid scrolls sideways inside its own box, opened at today. The grid is one
 * image to a screen reader, named by its summary; each day says what it was in its tooltip.
 */
export function ActivityCalendar({ activity, firstDay, now, initialView = { kind: 'recent' }, className }: ActivityCalendarProps) {
  const currentDay = useToday()
  const today = now ?? currentDay
  const [view, setView] = useState<CalendarView>(initialView)
  const grid = useMemo(() => calendarGrid(view, { today, firstDay, activity }), [view, today, firstDay, activity])
  const years = useMemo(() => calendarYears(firstDay, today), [firstDay, today])
  const scrollRef = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)

  const where = view.kind === 'year' ? `in ${view.year}` : 'in the last year'
  const heading = `${plural(grid.questions, 'question')} answered ${where}`
  const summary = `Days active ${where}: active on ${plural(grid.activeDays, 'day')}, ${plural(grid.questions, 'question')} answered.`

  // whether the grid is wider than its box (a phone): then the box scrolls and takes keyboard focus.
  // Checked again when the view changes: the grid's width can change then (53 or 54 weeks), the box's does not.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const check = () => setScrolls(box.scrollWidth > box.clientWidth + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(box)
    if (box.firstElementChild) ro.observe(box.firstElementChild)
    return () => ro.disconnect()
  }, [grid])

  // open each view at its latest day: today's week at the right edge (the year's end for a past year)
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box) return
    const mark = box.querySelector<HTMLElement>('[data-today]')
    box.scrollLeft = mark ? Math.max(0, mark.offsetLeft + mark.offsetWidth - box.clientWidth + 4) : box.scrollWidth
  }, [view, today, scrolls])

  // a month name that starts under the sticky weekday column would show cut ("ug" for Aug): hide it,
  // at every scroll position (checked once a frame while the box scrolls, and when it resizes)
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (!box) return
    const pending = { frame: 0 }
    const update = () => {
      pending.frame = 0
      const corner = box.querySelector<HTMLElement>('[data-corner]')
      const edge = box.scrollLeft + (corner?.offsetWidth ?? 0)
      for (const label of box.querySelectorAll<HTMLElement>('[data-month]')) label.toggleAttribute('data-covered', label.offsetLeft < edge)
    }
    const later = () => {
      if (!pending.frame) pending.frame = requestAnimationFrame(update)
    }
    update()
    box.addEventListener('scroll', later, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later)
    ro?.observe(box)
    return () => {
      box.removeEventListener('scroll', later)
      ro?.disconnect()
      cancelAnimationFrame(pending.frame)
    }
  }, [grid, scrolls])

  const choose = (next: CalendarView) => setView(next)
  const pressed = (v: CalendarView) => (v.kind === 'recent' ? view.kind === 'recent' : view.kind === 'year' && view.year === v.year)

  return (
    <div className={cx('grid grid-cols-1 gap-y-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-x-col-gap', className)}>
      <h3 className="font-sans text-body font-medium tracking-normal text-ink xl:col-start-1 xl:row-start-1">{heading}</h3>

      <div role="group" aria-label="Choose a year" className="flex flex-wrap gap-2 xl:col-start-2 xl:row-span-3 xl:row-start-1 xl:w-40 xl:flex-col">
        <YearButton pressed={pressed({ kind: 'recent' })} onClick={() => choose({ kind: 'recent' })}>
          Last 12 months
        </YearButton>
        {years.map((y) => (
          <YearButton key={y} pressed={pressed({ kind: 'year', year: y })} onClick={() => choose({ kind: 'year', year: y })}>
            {y}
          </YearButton>
        ))}
      </div>

      <div
        ref={scrollRef}
        // a box that scrolls can be scrolled from the keyboard too (arrow keys once it has focus)
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? 'region' : undefined}
        aria-label={scrolls ? 'Days active, scrolls sideways' : undefined}
        className="relative min-w-0 overflow-x-auto overscroll-x-contain rounded-sm pb-1 [--cal-cell:0.875rem] focus-visible:outline-offset-2 sm:[--cal-cell:0.5625rem] xl:col-start-1"
      >
        <div
          role="img"
          aria-label={summary}
          className="grid w-full min-w-max gap-[3px] sm:gap-0.5 xl:gap-1"
          style={{ gridTemplateColumns: `2rem repeat(${grid.weeks.length}, minmax(var(--cal-cell), 1fr))` }}
        >
          <span data-corner="" aria-hidden="true" className="sticky left-0 z-10 bg-canvas" />
          {monthSpans(grid.months).map((m, i) => (
            <MonthName key={i} label={m.label} weeks={m.weeks} />
          ))}
          {WEEKDAY_LABELS.map((label, row) => (
            <WeekdayRow key={row} label={label} cells={grid.weeks.map((week) => week[row])} />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted xl:col-start-1">
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          Less
          {ACTIVITY_LEVELS.map((cls, i) => (
            <span key={i} className={cx('inline-block size-3.5 rounded-[3px]', cls)} />
          ))}
          More
        </span>
        {grid.hasBefore ? (
          <span className="inline-flex items-center gap-1.5" aria-hidden="true">
            <span className={cx('inline-block size-3.5 rounded-[3px]', BEFORE)} />
            Before your first visit ({formatFullDate(firstDay)})
          </span>
        ) : null}
      </div>
    </div>
  )
}

function YearButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string | number }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors motion-reduce:transition-none xl:w-full',
        pressed ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-field text-ink hover:bg-brand-50',
      )}
    >
      {/* the chosen one carries a tick as well as its fill */}
      {pressed ? <CheckIcon size={16} /> : null}
      {children}
    </button>
  )
}

/**
 * A month's name over its run of weeks (calendarGrid.ts monthSpans), drawn only where it fits: the
 * name follows a zero-width spacer in a one-line box that wraps, so a name wider than its run moves
 * to the second line, which the box cuts off. Nothing runs past the grid's right edge, so the box
 * around the grid never scrolls sideways for a name, and a name is never shown cut ("De").
 *
 * The maths, with N weeks (53 for the last 12 months): a run of k weeks is k·c + (k−1)·g wide, where
 * c = max(--cal-cell, (W − 2rem − N·g) / N) for a grid W wide, g the gap (3 px on a phone, 2 px from
 * sm, 4 px from xl) and --cal-cell 14 px on a phone, 9 px from sm. A name is 12 px text, about 20 to
 * 23 px wide. So the name over the last week alone (1 week: 9.6 px at 768, 13.3 at 1024, 11.3 at
 * 1280, 13.6 at 1440, 14 on a phone) is left out, as GitHub does, until a very wide screen has room.
 * Over the last two weeks it shows from 1024 (26.7 px at 1280, more at 1024 and 1440) and on a phone
 * (31 px); at 768 (21.2 px) "Dec" fits and "May" does not.
 */
function MonthName({ label, weeks }: { label: string; weeks: number }) {
  return (
    // no width of its own (its text is out of the flow), so a name never widens a column
    <span data-month="" aria-hidden="true" className="relative h-5 data-covered:invisible" style={{ gridColumn: `span ${weeks}` }}>
      {label ? (
        <span className="absolute inset-0 flex flex-wrap overflow-hidden">
          <span className="h-5 w-0" />
          <span className="text-xs leading-5 whitespace-nowrap text-muted">{label}</span>
        </span>
      ) : null}
    </span>
  )
}

function WeekdayRow({ label, cells }: { label: string; cells: CalendarCell[] }) {
  return (
    <>
      {/* the label covers the squares that scroll under it; its text takes no height, so a row is as tall as a square */}
      <span aria-hidden="true" className="sticky left-0 z-10 bg-canvas">
        <span className="absolute inset-y-0 left-0 flex items-center text-xs leading-none text-muted">{label}</span>
      </span>
      {cells.map((c) => (
        <span
          key={c.key}
          data-today={c.today ? '' : undefined}
          title={c.kind === 'day' ? `${dayFmt.format(c.ts)}: ${describe(c.activity)}` : undefined}
          className={cx('aspect-square w-full rounded-[3px]', c.kind === 'hidden' ? 'invisible' : c.kind === 'before' ? BEFORE : ACTIVITY_LEVELS[shade(c.activity)])}
        />
      ))}
    </>
  )
}
