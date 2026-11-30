/**
 * The Days active calendar on a phone scrolls sideways under a sticky Mon / Wed / Fri column. A month
 * name that starts under that column showed cut ("ug" for Aug); the calendar marks the column and
 * the names so it can hide any name that starts under the column, at every scroll position. Here:
 * the marks and the hiding class (static markup, no DOM) and the rule itself. The browser check
 * scrolled the 375 and 320 px grids through every position in 3 px steps.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActivityCalendar } from './ActivityCalendar'
import calendarSrc from './ActivityCalendar.tsx?raw'

describe('month names beside the sticky weekday column', () => {
  const now = new Date(2026, 10, 26, 15).getTime()
  const firstDay = new Date(2026, 4, 13, 9).getTime()
  const html = renderToStaticMarkup(createElement(ActivityCalendar, { activity: new Map(), now, firstDay }))

  it('marks the sticky corner and every month name, and a covered name is invisible', () => {
    expect(html).toMatch(/<span data-corner="" aria-hidden="true" class="sticky left-0 z-10 bg-canvas">/)
    const names = [...html.matchAll(/<span data-month="" aria-hidden="true" class="([^"]*)">([^<]*)<\/span>/g)]
    expect(names.length).toBeGreaterThan(40)
    for (const [, cls] of names) expect(cls.split(' ')).toContain('data-covered:invisible')
    expect(names.map((m) => m[2]).filter(Boolean)).toEqual(expect.arrayContaining(['Jun', 'Nov']))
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
