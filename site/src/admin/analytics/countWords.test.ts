/**
 * Counts of one in the analytics tabs read in the singular, on screen and in the charts' aria-labels
 * (what a screen reader announces). The tabs are rendered to static markup (the tests run without a
 * DOM) from made-up reports where the count in question is exactly one.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MODE, type AnalyticsReport, type StatRow } from '../../lib/stats/contract'
import { FIXTURE_DAY, makeReport } from '../home/fixtures'
import { fmtCountOf } from './chartMath'
import { LessonDetail } from './LessonDetail'
import { LessonsTab } from './LessonsTab'
import { Counts, outline, parseFilters, type Source, type TabContext } from './model'
import { Overview } from './Overview'
import { SiteTab } from './SiteTab'
import { TestsTab } from './TestsTab'

const o = outline()
const lessonId = [...o.lessons.keys()][0]
const generator = [...o.generatorLessons.keys()][0]
const unitId = o.units[0].id

function ctx(report: AnalyticsReport, source: Source = 'everyone', unit: string | null = null): TabContext {
  return {
    report,
    counts: new Counts(report.rows),
    totals: new Counts(report.totals),
    filters: { ...parseFilters(source === 'accounts' ? 'source=accounts' : '', FIXTURE_DAY, o), unit },
    o,
    href: (tab, id) => `#/analytics/${tab}${id ? `/${id}` : ''}`,
    onAuthLost: () => {},
  }
}

/** The page's text, and every aria-label it has. */
function read(el: ReactElement): { text: string; labels: string[] } {
  const html = renderToStaticMarkup(el)
  return {
    text: html
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' '),
    labels: [...html.matchAll(/\saria-label="([^"]*)"/g)].map((m) => m[1]),
  }
}

/** A report whose rows are `rows`, with `patch` on its learners and system figures. */
function reportWith(rows: StatRow[], patch: { learners?: Partial<AnalyticsReport['learners']>; system?: Partial<AnalyticsReport['system']> } = {}): AnalyticsReport {
  const r = makeReport(rows)
  return { ...r, learners: { ...r.learners, ...patch.learners }, system: { ...r.system, ...patch.system } }
}

describe('fmtCountOf', () => {
  it('is singular for exactly one and plural otherwise', () => {
    expect(fmtCountOf(1, 'browser-day')).toBe('1 browser-day')
    expect(fmtCountOf(0, 'browser-day')).toBe('0 browser-days')
    expect(fmtCountOf(2, 'first try', 'first tries')).toBe('2 first tries')
    expect(fmtCountOf(12_900, 'open')).toBe('12.9K opens')
  })
})

describe('a count of one in the analytics tabs', () => {
  it('Visitors per day: "1 browser-day" in its aria-label', () => {
    const r = makeReport([])
    const report: AnalyticsReport = { ...r, daily: { ...r.daily, 'visit.day': [1] } }
    const { labels } = read(createElement(Overview, { ctx: ctx(report) }))
    expect(labels).toContain('Visitors per day: 1 browser-day in these dates')
    expect(labels.join('\n')).not.toContain('1 browser-days')

    const two: AnalyticsReport = { ...r, daily: { ...r.daily, 'visit.day': [2] } }
    expect(read(createElement(Overview, { ctx: ctx(two) })).labels).toContain('Visitors per day: 2 browser-days in these dates')
  })

  it('a lesson opened once: "1 open in all"', () => {
    const report = reportWith([
      ['lesson.open', lessonId, 0, 1],
      ['lesson.view', lessonId, 0, 1],
    ])
    const { text } = read(createElement(LessonDetail, { ctx: ctx(report), lessonKey: o.lessons.get(lessonId)!.slug }))
    expect(text).toContain('1 open in all')
    expect(text).not.toContain('1 opens')
  })

  it('one first try from a retired practice page, and one account with saved progress', () => {
    const lessons = read(createElement(LessonsTab, { ctx: ctx(reportWith([['answer', generator, MODE.skill * 100 + 21, 1]])) })).text
    expect(lessons).toContain('Practice includes 1 first try from practice pages the site no longer has.')

    const one = reportWith([], { learners: { accounts: 1 } })
    for (const el of [createElement(LessonsTab, { ctx: ctx(one, 'accounts') }), createElement(TestsTab, { ctx: ctx(one, 'accounts') })]) {
      const { text } = read(el)
      expect(text).toContain('Exact figures from 1 account with saved progress')
      expect(text).not.toContain('1 accounts')
    }
  })

  it('a unit test started once: "1 test in all" and "of the 1 test started"', () => {
    const { text } = read(createElement(TestsTab, { ctx: ctx(reportWith([['test.start', unitId, 0, 1]]), 'everyone', unitId) }))
    expect(text).toContain('browsers; 1 test in all')
    expect(text).toContain('of the 1 test started')
    expect(text).not.toContain('1 tests')
  })

  it('a database with one daily count row', () => {
    const { text } = read(createElement(SiteTab, { ctx: ctx(reportWith([], { system: { statsDailyRows: 1 } })) }))
    expect(text).toContain('1 daily count row')
    expect(text).not.toContain('1 daily count rows')
  })
})
