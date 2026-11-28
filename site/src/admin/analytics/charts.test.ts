/**
 * Charts rendered to static markup, since the tests run without a DOM; the labels and counts are
 * made up.
 *
 * - The line chart's hover point when its data changes under the pointer: a point picked on the
 *   30-day view must not be read on the 7-day view (it used to throw and blank the dashboard).
 * - The line chart's axis labels and tooltip: the labels are picked from the chart's measured width
 *   (they used to depend on the screen and overlap), so before that the server shows the first and
 *   the last only; the tooltip is never wider than the plot (the fit itself is in chartMath.test.ts).
 * - The funnel and the bars at phone width: in a narrow box each label sits above its bar (the
 *   bars used to shrink to nothing next to a fixed label and value column).
 * - The Overview's ranked lists name the minimum ranked() really uses, in the note and in the
 *   empty state (they used to say 20 and 5 for the same list).
 * - The table's scroll box keeps room for the focus outline of a link in its first column (the
 *   Lessons tab's lesson links sat on the box's edge and lost the left side of their outline).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { AnalyticsReport, StatRow } from '../../lib/stats/contract'
import { Bars, DataTable, Funnel, LinePlot, TableDetails, type LineChartProps } from './charts'
import { fmtPct, funnel, hoverIndex } from './chartMath'
import { Counts, RANK_MIN, outline, ranked, type TabContext } from './model'
import { Overview } from './Overview'

const labels = (n: number) => Array.from({ length: n }, (_, i) => `Day ${i + 1}`)
const props = (n: number): LineChartProps => ({
  labels: labels(n),
  series: [
    { label: 'Visitors', values: labels(n).map((_, i) => i) },
    { label: 'First visits', values: labels(n).map(() => 1) },
  ],
  ariaLabel: 'Visitors per day',
  table: false,
})
const draw = (n: number, hover: number | null) => renderToStaticMarkup(createElement(LinePlot, { ...props(n), hover, onHover: () => {} }))
/** the crosshair line (the form-field grey, 3:1 on the panel), drawn only while a point is hovered */
const CROSSHAIR = 'w-px bg-field'
/** The axis labels under the plot: their text and class lists. */
function axisLabels(html: string): { text: string; cls: string[] }[] {
  const start = html.indexOf('<div class="relative mt-1 h-4')
  const row = html.slice(start, html.indexOf('</div>', start))
  return [...row.matchAll(/<span class="([^"]*)"[^>]*>([^<]*)<\/span>/g)].map((m) => ({ text: m[2], cls: m[1].split(' ') }))
}

describe('the line chart under the pointer', () => {
  it('drops a point picked from longer data instead of reading past the end', () => {
    // the pointer rests on the last of 30 days, then the range shrinks to 7
    const picked = { i: 29, n: 30 }
    expect(draw(30, hoverIndex(picked, 30))).toContain(CROSSHAIR)
    expect(hoverIndex(picked, 7)).toBeNull()
    expect(() => draw(7, hoverIndex(picked, 7))).not.toThrow()
    expect(draw(7, hoverIndex(picked, 7))).not.toContain(CROSSHAIR)
  })

  it('ignores an out-of-range index handed straight to the drawing', () => {
    for (const bad of [29, 7, -1, 2.5]) {
      expect(() => draw(7, bad), String(bad)).not.toThrow()
      expect(draw(7, bad), String(bad)).not.toContain(CROSSHAIR)
    }
    const html = draw(7, 3)
    expect(html).toContain(CROSSHAIR)
    expect(html).toContain('Day 4')
  })

  it('before the label row is measured (the server render) shows only the first and the last label, at the ends', () => {
    const ticks = axisLabels(draw(30, null))
    expect(ticks.map((t) => t.text)).toEqual(['Day 1', 'Day 30'])
    expect(ticks[0].cls).not.toContain('-translate-x-full')
    expect(ticks[0].cls).not.toContain('-translate-x-1/2')
    expect(ticks[1].cls).toContain('-translate-x-full')
    // the count comes from the chart's own width now, never from the screen's
    expect(draw(30, null)).not.toMatch(/\bsm:inline\b/)
    // a lone point's label is centred under it
    expect(axisLabels(draw(1, null))).toEqual([{ text: 'Day 1', cls: expect.arrayContaining(['-translate-x-1/2']) }])
  })

  it('the tooltip is as wide as its text but never wider than the plot', () => {
    const tip = /<div class="(pointer-events-none absolute top-0 z-10 [^"]*)"/.exec(draw(30, 12))?.[1].split(' ')
    expect(tip).toEqual(expect.arrayContaining(['w-max', 'max-w-full']))
    expect(tip).not.toContain('min-w-32')
  })

  it('hoverIndex keeps a point only for data of the length it was picked from', () => {
    expect(hoverIndex(null, 7)).toBeNull()
    expect(hoverIndex({ i: 3, n: 7 }, 7)).toBe(3)
    // same index, other data: dropped, so a crosshair doesn't jump to another day
    expect(hoverIndex({ i: 3, n: 30 }, 7)).toBeNull()
    expect(hoverIndex({ i: 7, n: 7 }, 7)).toBeNull()
    expect(hoverIndex({ i: 0, n: 0 }, 0)).toBeNull()
  })
})

/** The class lists of the list items in a chart's first list (the rows, not the "Show as table"). */
function rowClasses(html: string, list: 'ol' | 'ul'): string[][] {
  const body = html.slice(html.indexOf(`<${list}`), html.indexOf(`</${list}>`))
  return [...body.matchAll(/<li class="([^"]*)"/g)].map((m) => m[1].split(' '))
}
/** The class lists of the first row's label, bar track and value (the value is the one in tabular figures). */
function cellClasses(html: string, list: 'ol' | 'ul'): { label: string[]; track: string[]; value: string[] | undefined } {
  const body = html.slice(html.indexOf(`<${list}`), html.indexOf(`</${list}>`))
  const first = body.slice(body.indexOf('<li'), body.indexOf('</li>'))
  const spans = [...first.matchAll(/<span class="([^"]*)"/g)].map((m) => m[1].split(' '))
  return { label: spans[0], track: spans[1], value: spans.find((c) => c.includes('tabular-nums')) }
}

describe('the funnel and the bars in a narrow box', () => {
  const steps = funnel([
    { label: 'Opened the account form', value: 120 },
    { label: 'Signed up', value: 30 },
  ])

  it('the funnel puts each label above its bar until its box is 32rem wide', () => {
    const html = renderToStaticMarkup(createElement(Funnel, { steps, pct: fmtPct }))
    expect(html.startsWith('<div class="@container">')).toBe(true)
    const rows = rowClasses(html, 'ol')
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      // two columns (bar, value) under a full-width label; three columns from @lg
      expect(row).toContain('grid-cols-[minmax(0,1fr)_auto]')
      expect(row).toContain('@lg:grid-cols-[minmax(0,12rem)_1fr_auto]')
      expect(row.some((c) => /^(sm|md|lg):grid-cols/.test(c)), 'decided by the box, not the screen').toBe(false)
    }
    const { label, track, value } = cellClasses(html, 'ol')
    expect(label).toEqual(expect.arrayContaining(['col-span-2', '@lg:col-span-1', 'truncate']))
    expect(track).toContain('bg-surface-2')
    // one fixed value width in every row, so every bar is drawn against the same track; narrower in
    // a small box (beside the dashboard's icon rail on a phone), decided by the box, not the screen
    expect(value).toEqual(expect.arrayContaining(['w-24', '@lg:w-36']))
    expect(value?.some((c) => /^(sm|md|lg):w-/.test(c))).toBe(false)
    expect(html).toContain('Opened the account form')
    expect(html).toContain('25% of the step before')
  })

  it('the bars put each label above its bar until their box is 24rem wide', () => {
    const items = [
      { key: 'a', label: 'First visit', value: 30, note: '60%' },
      { key: 'b', label: 'Came back', value: 20, note: '40%' },
    ]
    const html = renderToStaticMarkup(createElement(Bars, { items }))
    expect(html.startsWith('<div class="@container">')).toBe(true)
    const rows = rowClasses(html, 'ul')
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row).toContain('grid-cols-[minmax(0,1fr)_auto]')
      expect(row).toContain('@sm:grid-cols-[minmax(0,10rem)_1fr_auto]')
      expect(row).toContain('@xl:grid-cols-[minmax(0,14rem)_1fr_auto]')
      expect(row.some((c) => /^(sm|md|lg):grid-cols/.test(c)), 'decided by the box, not the screen').toBe(false)
    }
    const { label, track } = cellClasses(html, 'ul')
    expect(track).toContain('bg-surface-2')
    expect(label).toEqual(expect.arrayContaining(['col-span-2', '@sm:col-span-1', 'truncate']))
  })

  it('an empty funnel and empty bars still say so', () => {
    expect(renderToStaticMarkup(createElement(Funnel, { steps: funnel([{ label: 'Visited', value: 0 }]), pct: fmtPct }))).toContain('Nothing counted yet.')
    expect(renderToStaticMarkup(createElement(Bars, { items: [], empty: 'Nobody right now.' }))).toContain('Nobody right now.')
  })
})

describe('the ranked lists on the Overview', () => {
  const TODAY = '2026-11-17'
  /** just what the Overview and ranked() read, with nothing counted */
  const report = {
    range: { from: TODAY, to: TODAY, days: [TODAY] },
    uniques: { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 },
    daily: { 'visit.day': [0], 'visit.day:0': [0] },
    learners: { accounts: 0, lessons: {}, units: {}, exam: {}, mistakes: [] },
  } as unknown as AnalyticsReport
  const rank = (rows: StatRow[]) => ranked(new Counts(rows), report, 'everyone')
  /** a question generator of the first lesson */
  const GENERATOR = 'mcv4u.first-principles.fxh'
  const LESSON = 'mcv4u.u2.power-rule'
  /** the fewest counted that ranked() ranks, found by trying */
  const fewest = (rows: (n: number) => StatRow[], list: 'dropOff' | 'lowAccuracy' | 'abandoned'): number => {
    for (let n = 1; n <= 500; n++) if (rank(rows(n))[list].length > 0) return n
    throw new Error(`${list} never ranks`)
  }
  const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

  it('name the minimum ranked() uses, in the note and when nothing is ranked yet', () => {
    // n first tries at one lesson's questions (mode 1, difficulty 2), a quarter of them right
    const accuracy = fewest((n) => [['answer', GENERATOR, 120, n - Math.floor(n / 4)], ['answer', GENERATOR, 121, Math.floor(n / 4)]], 'lowAccuracy')
    const dropOff = fewest((n) => [['video.reach', LESSON, 0, n]], 'dropOff')
    const abandoned = fewest((n) => [['practice.reach', LESSON, 0, n]], 'abandoned')
    expect([dropOff, accuracy, abandoned]).toEqual([RANK_MIN, 4 * RANK_MIN, RANK_MIN])

    const ctx = {
      report,
      counts: new Counts([]),
      totals: new Counts([]),
      filters: {},
      o: outline(),
      href: () => '#',
      onAuthLost: () => {},
    } as unknown as TabContext
    const page = text(renderToStaticMarkup(createElement(Overview, { ctx })))
    expect(page).toContain(`Lessons whose questions had at least ${accuracy} first tries, in any mode.`)
    expect(page).toContain(`Not enough counted yet: a lesson needs at least ${accuracy} first tries.`)
    expect(page).toContain(`Not enough counted yet: a video needs at least ${dropOff} starts.`)
    expect(page).toContain(`Not enough counted yet: a set needs at least ${abandoned} starts.`)
  })
})

describe('the data table', () => {
  const box = (html: string) => /^<div class="([^"]*)"><table/.exec(html)?.[1].split(' ') ?? []
  const link = createElement('a', { href: '#/analytics/lessons/l1', className: 'inline-flex min-h-11 min-w-11 items-center' }, 'Lesson one')

  it('keeps room in its scroll box for the focus outline of a link at its left edge', () => {
    // the outline is 2 px wide and 2 px out (index.css); the first column has no left padding
    const html = renderToStaticMarkup(createElement(DataTable, { head: ['Lesson', 'Views'], rows: [[link, '12']] }))
    const first = /<th scope="row" class="([^"]*)"><a /.exec(html)?.[1].split(' ') ?? []
    expect(first).toContain('pl-0')
    expect(box(html)).toContain('overflow-x-auto')
    expect(box(html)).toEqual(expect.arrayContaining(['-mx-1', 'px-1']))
  })

  it('keeps that room under a chart too, beside the classes it is given', () => {
    const html = renderToStaticMarkup(createElement(TableDetails, { head: ['Lesson', 'Views'], rows: [[link, '12']] }))
    const table = html.slice(html.indexOf('<div class='))
    expect(box(table)).toEqual(expect.arrayContaining(['-mx-1', 'overflow-x-auto', 'px-1', 'mt-2']))
  })
})
