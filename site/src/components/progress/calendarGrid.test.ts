/**
 * The Days active calendar's grid, the GitHub way: whole Sunday-first weeks, 53 of them for the last
 * 12 months, a calendar year from 1 January to 31 December, days before the first visit faint and
 * uncounted, days after today not drawn, and the years to pick from the first visit's to this one.
 */
import { describe, expect, it } from 'vitest'
import { dayKey } from '../../lib/progress/dates'
import { calendarGrid, calendarYears, monthSpans, viewRange, type DayActivity } from './calendarGrid'

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
const midnight = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()
const cells = (g: ReturnType<typeof calendarGrid>) => g.weeks.flat()

describe('the last 12 months', () => {
  const today = day(2026, 11, 28)
  const activity = new Map<string, DayActivity>([
    [dayKey(today), { questions: 4, videos: 0 }],
    [dayKey(day(2026, 1, 5)), { questions: 0, blank: 2, videos: 0 }],
    [dayKey(day(2025, 6, 1)), { questions: 9, videos: 1 }],
  ])
  const g = calendarGrid({ kind: 'recent' }, { today, firstDay: day(2025, 3, 1), activity })

  it('covers the 365 days up to today in 53 Sunday-first weeks', () => {
    expect(viewRange({ kind: 'recent' }, today)).toEqual({ from: midnight(2025, 11, 29), to: midnight(2026, 11, 28) })
    expect(g.weeks).toHaveLength(53)
    for (const week of g.weeks) {
      expect(week).toHaveLength(7)
      expect(new Date(week[0].ts).getDay()).toBe(0)
    }
    const shown = cells(g).filter((c) => c.kind === 'day')
    expect(shown).toHaveLength(365)
    expect(shown[0].key).toBe('2025-11-29')
    expect(shown.at(-1)?.key).toBe('2026-11-28')
    expect(cells(g).filter((c) => c.today).map((c) => c.key)).toEqual(['2026-11-28'])
  })

  it('counts the questions answered and the days active in the range only', () => {
    expect(g.questions).toBe(4)
    expect(g.activeDays).toBe(2)
  })

  it('names each month once, over the week its first day is in', () => {
    const named = g.months.filter(Boolean)
    expect(named).toEqual(['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'])
    const dec = g.months.indexOf('Dec')
    expect(g.weeks[dec].some((c) => c.key === '2025-12-01')).toBe(true)
  })

  it('draws the days before the first visit faint and leaves them out of the counts', () => {
    const late = calendarGrid({ kind: 'recent' }, { today, firstDay: day(2026, 2, 1, 18), activity })
    const before = cells(late).filter((c) => c.kind === 'before')
    expect(before[0].key).toBe('2025-11-29')
    expect(before.at(-1)?.key).toBe('2026-01-31')
    expect(before.every((c) => c.activity === undefined)).toBe(true)
    expect(late.hasBefore).toBe(true)
    // the blank day on 5 Jan is before the first visit, so it no longer counts
    expect(late.activeDays).toBe(1)
    expect(g.hasBefore).toBe(false)
  })
})

describe('a calendar year', () => {
  const today = day(2026, 11, 28)
  const activity = new Map<string, DayActivity>([
    [dayKey(day(2025, 6, 1)), { questions: 9, videos: 1 }],
    [dayKey(day(2025, 12, 31)), { questions: 2, videos: 0 }],
    [dayKey(day(2026, 1, 1)), { questions: 5, videos: 0 }],
  ])

  it('runs from 1 January to 31 December, the days around it not drawn', () => {
    const g = calendarGrid({ kind: 'year', year: 2025 }, { today, firstDay: day(2025, 1, 1), activity })
    const shown = cells(g).filter((c) => c.kind === 'day')
    expect(shown).toHaveLength(365)
    expect(shown[0].key).toBe('2025-01-01')
    expect(shown.at(-1)?.key).toBe('2025-12-31')
    expect(g.weeks).toHaveLength(53)
    expect(g.questions).toBe(11)
    expect(g.months.filter(Boolean)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  })

  it('takes 54 weeks when a leap year starts on a Saturday', () => {
    const g = calendarGrid({ kind: 'year', year: 2028 }, { today: day(2029, 3, 1), firstDay: day(2028, 1, 1), activity })
    expect(g.weeks).toHaveLength(54)
    expect(cells(g).filter((c) => c.kind === 'day')).toHaveLength(366)
  })

  it('this year stops at today: later days are not drawn', () => {
    const g = calendarGrid({ kind: 'year', year: 2026 }, { today, firstDay: day(2025, 5, 1), activity })
    const shown = cells(g).filter((c) => c.kind === 'day')
    expect(shown.at(-1)?.key).toBe('2026-11-28')
    expect(cells(g).find((c) => c.key === '2026-12-25')?.kind).toBe('hidden')
    expect(g.questions).toBe(5)
  })
})

describe('the month row (each name over its own run of weeks)', () => {
  it('fills the row exactly, every day of the year, in both views: no name can start or end past the last week', () => {
    for (let d = new Date(2026, 0, 1); d.getFullYear() < 2029; d.setDate(d.getDate() + 1)) {
      const today = d.getTime()
      for (const view of [{ kind: 'recent' }, { kind: 'year', year: d.getFullYear() }] as const) {
        const g = calendarGrid(view, { today, firstDay: day(2025, 1, 1), activity: new Map() })
        const runs = monthSpans(g.months)
        expect(runs.reduce((n, r) => n + r.weeks, 0)).toBe(g.weeks.length)
        // each name starts over the week its own label is on, in order
        let week = 0
        for (const r of runs) {
          expect(g.months[week]).toBe(r.label)
          expect(g.months.slice(week + 1, week + r.weeks).every((m) => m === '')).toBe(true)
          week += r.weeks
        }
      }
    }
  })

  it('gives the current month the last week alone on the 1st (Dec 1, 2026), and a blank run before the first name', () => {
    const dec1 = calendarGrid({ kind: 'recent' }, { today: day(2026, 12, 1), firstDay: day(2025, 1, 1), activity: new Map() })
    expect(monthSpans(dec1.months).at(-1)).toEqual({ label: 'Dec', weeks: 1 })
    expect(monthSpans(['', '', 'Jan', '', '', '', 'Feb', ''])).toEqual([
      { label: '', weeks: 2 },
      { label: 'Jan', weeks: 4 },
      { label: 'Feb', weeks: 2 },
    ])
  })
})

describe('the years to pick', () => {
  it('run from the first visit’s year to this one, newest first', () => {
    expect(calendarYears(day(2024, 9, 3), day(2026, 11, 28))).toEqual([2026, 2025, 2024])
    expect(calendarYears(day(2026, 2, 1), day(2026, 11, 28))).toEqual([2026])
    // a first visit stamped in the future (a clock set ahead) still lists this year
    expect(calendarYears(day(2027, 1, 1), day(2026, 11, 28))).toEqual([2026])
  })
})
