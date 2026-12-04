/**
 * The Days active calendar's month names. On a phone the grid scrolls sideways under a sticky Mon /
 * Wed / Fri column; a name that starts under that column showed cut ("ug" for Aug), so the calendar
 * marks the column and the names and hides any name that starts under the column, at every scroll
 * position (the browser check scrolled the 375 and 320 px grids through every position in 3 px
 * steps). And a name in the last week ran past the grid's right edge (Dec 1: "Dec" 7 to 11 px past
 * it from 768 to 1440 px), which made the whole box scroll sideways with a scrollbar and cut the name
 * to "De": now each name sits over its own run of weeks and is left out where it doesn't fit there.
 * Static markup (no DOM) and the source of the rules.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import progressPageSrc from '../../pages/ProgressPage.tsx?raw'
import { ActivityCalendar } from './ActivityCalendar'
import calendarSrc from './ActivityCalendar.tsx?raw'

/** The month row: each name's run of weeks, its classes and its text. */
function monthRow(html: string) {
  return [...html.matchAll(/<span data-month="" aria-hidden="true" class="([^"]*)" style="grid-column:span (\d+)">(.*?)<\/span>(?=<span data-month|<span aria-hidden="true" class="sticky)/g)].map((m) => ({
    cls: m[1],
    weeks: Number(m[2]),
    inner: m[3],
    label: m[3].replace(/<[^>]+>/g, ''),
  }))
}

describe('month names beside the sticky weekday column', () => {
  const now = new Date(2026, 10, 26, 15).getTime()
  const firstDay = new Date(2026, 4, 13, 9).getTime()
  const html = renderToStaticMarkup(createElement(ActivityCalendar, { activity: new Map(), now, firstDay }))

  it('marks the sticky corner and every month name, and a covered name is invisible', () => {
    expect(html).toMatch(/<span data-corner="" aria-hidden="true" class="sticky left-0 z-10 bg-canvas">/)
    const names = monthRow(html)
    expect(names.length).toBeGreaterThanOrEqual(12)
    for (const { cls } of names) expect(cls.split(' ')).toContain('data-covered:invisible')
    expect(names.map((m) => m.label).filter(Boolean)).toEqual(expect.arrayContaining(['Jun', 'Nov']))
    // nothing is hidden before the browser has measured
    expect(html).not.toContain('data-covered=""')
  })

  it('hides a name that starts left of the column’s right edge, on scroll and on resize', () => {
    expect(calendarSrc).toContain("label.toggleAttribute('data-covered', label.offsetLeft < edge)")
    expect(calendarSrc).toContain('const edge = box.scrollLeft + (corner?.offsetWidth ?? 0)')
    expect(calendarSrc).toMatch(/box\.addEventListener\('scroll', later, \{ passive: true \}\)/)
    expect(calendarSrc).toMatch(/new ResizeObserver\(later\)/)
  })
})

describe('a month name never runs past the grid’s right edge', () => {
  // Dec 1, 2026 (the audit's day): the last week (Nov 29 to Dec 5) holds the 1st of December
  const now = new Date(2026, 11, 1, 10).getTime()
  const firstDay = new Date(2025, 8, 1).getTime()
  const html = renderToStaticMarkup(createElement(ActivityCalendar, { activity: new Map(), now, firstDay }))
  const names = monthRow(html)

  it('puts each name over its own run of weeks, the runs filling the 53 weeks exactly', () => {
    expect(names.reduce((n, m) => n + m.weeks, 0)).toBe(53)
    // from Dec 2, 2025: last December has four weeks, this one the last week alone
    expect(names.map((m) => m.label)).toEqual(['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
    expect(names[0].weeks).toBe(4)
    // "Dec" has the last week alone: it is drawn only if one week is wide enough for it
    expect(names.at(-1)).toMatchObject({ label: 'Dec', weeks: 1 })
  })

  it('draws a name only inside its run: one too wide wraps to a second line that is cut off', () => {
    for (const m of names) {
      expect(m.cls.split(' ')).toEqual(expect.arrayContaining(['relative', 'h-5']))
      if (!m.label) continue
      expect(m.inner).toBe(
        `<span class="absolute inset-0 flex flex-wrap overflow-hidden"><span class="h-5 w-0"></span><span class="text-xs leading-5 whitespace-nowrap text-muted">${m.label}</span></span>`,
      )
    }
    // the old name had no width and spilled over (overflow-visible): that widened the scroll box
    expect(calendarSrc).not.toMatch(/overflow-visible/)
  })

  it('checks again whether the box scrolls when the view changes (its own size does not change then)', () => {
    expect(calendarSrc).toMatch(/if \(box\.firstElementChild\) ro\.observe\(box\.firstElementChild\)\n\s+return \(\) => ro\.disconnect\(\)\n\s+\}, \[grid\]\)/)
  })
})

describe('where the calendar starts', () => {
  it('at the earliest first visit: this browser’s, the one synced with the progress, or the first activity', () => {
    expect(progressPageSrc).toContain('Math.min(visit, state.firstVisit ?? visit, firstActivityAt(state) ?? visit)')
  })
})
