/**
 * Every analytics tab rendered to static markup (the tests run without a DOM) from a report full of
 * the counts the site sends, or once sent, about its question generators, mastery levels and the
 * retired practice modes: no text on screen, aria-label or title may name them, and nothing links to
 * the Skills tab the dashboard no longer has. An old link to it shows the overview. A mistake's
 * label draws its maths (it showed the generator's dollar signs and LaTeX). The counts are made up.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { mathTextToSpeech } from '../../components/math/speech'
import { BANDS, MODE, PAGE_KINDS, type AnalyticsReport, type StatRow } from '../../lib/stats/contract'
import { FIXTURE_DAY, makeReport } from '../home/fixtures'
import { mathTextToPlain } from '../mathPlain'
import { AccountsTab } from './AccountsTab'
import { AnalyticsPage } from './AnalyticsPage'
import { LessonDetail } from './LessonDetail'
import { LessonsTab } from './LessonsTab'
import {
  Counts,
  PRACTICE_START_NOTE,
  WATCH_BEFORE_NOTE,
  lessonOfGenerator,
  mistakeLabel,
  mistakeRows,
  outline,
  parseFilters,
  type Source,
  type TabContext,
} from './model'
import { Overview } from './Overview'
import { SiteTab } from './SiteTab'
import { TestsTab } from './TestsTab'

const RETIRED_WORDS = /skill|mastery|challenge|proficient|familiar|mastered/i
const o = outline()
const generators = [...o.generatorLessons.keys()]
const lessonIds = [...o.lessons.keys()]
const unitIds = o.units.map((u) => u.id)
const COURSE = o.courses[0].id

/** Six of everything the counts can say, retired modes and levels included. */
function rows(): StatRow[] {
  const out: StatRow[] = []
  for (const g of generators) {
    for (const mode of Object.values(MODE)) {
      for (const d of [1, 2, 3]) out.push(['answer', g, mode * 100 + d * 10 + 1, 6], ['answer', g, mode * 100 + d * 10, 6])
      out.push(['answer.sec', g, mode, 60], ['blank', g, mode, 6])
    }
    out.push(['hint', g, 0, 6], ['mastery', g, 2, 6], ['mastery', g, 3, 6], ['mastery', g, 4, 6])
    out.push(['skill.start', g, 0, 6], ['skill.reach', g, 0, 6], ['skill.reach', g, 100, 6])
    for (const b of BANDS) out.push(['skill.done', g, b, 6])
  }
  // a few mistakes (labelling one generates problems)
  for (const g of generators.slice(0, 6)) out.push(['mistake', `${g}:made-up-slip`, 0, 9])
  for (const id of lessonIds) {
    for (const b of [0, 10, 50, 90, 100]) out.push(['video.reach', id, b, 6])
    out.push(['lesson.open', id, 0, 6], ['lesson.view', id, 0, 6], ['practice.reach', id, 0, 6], ['practice.reach', id, 100, 6])
    for (const b of BANDS) out.push(['practice.done', id, b, 6])
    out.push(['review.start', id, 0, 6], ['review.reach', id, 0, 6], ['review.reach', id, 100, 6])
    for (const b of BANDS) out.push(['review.done', id, b, 6])
  }
  for (const u of unitIds) {
    out.push(['test.start', u, 0, 6], ['utest.reach', u, 0, 6])
    for (const b of BANDS) out.push(['test.done', u, b, 6])
  }
  out.push(['challenge.start', COURSE, 0, 6], ['challenge.reach', COURSE, 0, 6], ['challenge.reach', COURSE, 100, 6])
  for (const b of BANDS) out.push(['challenge.done', COURSE, b, 6])
  for (const kind of PAGE_KINDS) out.push(['page', kind, 0, 6], ['error', kind, 0, 6])
  return out
}

function report(): AnalyticsReport {
  const r = makeReport(rows())
  return {
    ...r,
    learners: {
      ...r.learners,
      accounts: 12,
      review: [6, 3],
      challenge: [6, 3],
      skills: Object.fromEntries(generators.map((g) => [g, [6, 6, 6, 6, 6]])),
      mistakes: generators.slice(0, 6).map((g) => [`${g}:made-up-slip`, 9, 6]),
    },
  }
}

const REPORT = report()

function ctx(source: Source, unit: string | null = null): TabContext {
  return {
    report: REPORT,
    counts: new Counts(REPORT.rows),
    totals: new Counts(REPORT.totals),
    filters: { ...parseFilters(source === 'accounts' ? 'source=accounts' : '', FIXTURE_DAY, o), unit },
    o,
    href: (tab, id) => `#/analytics/${tab}${id ? `/${id}` : ''}`,
    onAuthLost: () => {},
  }
}

/** The page's text, and every aria-label, title and link it has. */
function read(el: ReactElement): { text: string; attrs: string[]; links: string[] } {
  const html = renderToStaticMarkup(el)
  return {
    text: html
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' '),
    attrs: [...html.matchAll(/\s(?:aria-label|title)="([^"]*)"/g)].map((m) => m[1]),
    links: [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => m[1]),
  }
}

function expectClean(el: ReactElement) {
  const { text, attrs, links } = read(el)
  const hit = RETIRED_WORDS.exec(text)
  // the words around it, to say where
  expect(hit ? text.slice(Math.max(0, hit.index - 80), hit.index + 80) : null).toBeNull()
  for (const a of attrs) expect(a).not.toMatch(RETIRED_WORDS)
  for (const l of links) expect(l).not.toMatch(/skills|challenge/)
  return text
}

describe('the analytics tabs never name a question generator, a mastery level or a retired mode', () => {
  const lessonSlug = o.lessons.get(lessonIds[1])!.slug

  for (const source of ['everyone', 'accounts'] as const) {
    it(`with ${source === 'everyone' ? 'the anonymous counts' : 'account holders’ figures'}`, () => {
      const c = ctx(source)
      expectClean(createElement(Overview, { ctx: c }))
      expectClean(createElement(LessonsTab, { ctx: c }))
      expectClean(createElement(LessonsTab, { ctx: ctx(source, unitIds[0]) }))
      expectClean(createElement(LessonDetail, { ctx: c, lessonKey: lessonSlug }))
      expectClean(createElement(TestsTab, { ctx: c }))
      expectClean(createElement(AccountsTab, { ctx: c }))
      expectClean(createElement(SiteTab, { ctx: c }))
    })
  }

  it('keeps what still means something: answers by mode, mistakes by lesson, review and a lesson’s questions', () => {
    const lessons = expectClean(createElement(LessonsTab, { ctx: ctx('everyone') }))
    expect(lessons).toContain('First tries per day')
    expect(lessons).toContain('Mode First tries Right first time')
    // the retired modes' answers count under practice, and it says so
    expect(lessons).toMatch(/Practice includes [\d,]+ first tries from practice pages the site no longer has\./)
    expect(lessons).toContain('Made up slip (')
    expect(lessons).toContain('Practice your mistakes, plus check-ins on questions answered right a while ago.')

    const lesson = expectClean(createElement(LessonDetail, { ctx: ctx('everyone'), lessonKey: o.lessons.get(lessonIds[1])!.slug }))
    expect(lesson).toContain('Questions')
    expect(lesson).toContain('Right first time')
    expect(lesson).toContain('Easier ')
    expect(lesson).toContain('Most common mistakes')

    const accounts = expectClean(createElement(LessonsTab, { ctx: ctx('accounts') }))
    expect(accounts).toContain('Accounts that started one')
    expect(accounts).toContain('6 accounts')
    const tab = expectClean(createElement(AccountsTab, { ctx: ctx('everyone') }))
    expect(tab).toContain('Started a review')

    // the retired page's views are still counted, under a plain name (the two kinds of practice page
    // are one row: model.test.ts)
    expect(expectClean(createElement(SiteTab, { ctx: ctx('everyone') }))).toContain('Removed page')
  })

  it('has no Skills tab; an old link to it shows the overview', () => {
    const html = renderToStaticMarkup(createElement(AnalyticsPage, { tab: 'skills', query: '', onAuthLost: () => {} }))
    const tabs = [...html.matchAll(/<a href="#\/analytics\/([a-z]+)[^"]*"( aria-current="page")?/g)].map((m) => [m[1], m[2] !== undefined])
    expect(tabs).toEqual([
      ['overview', true],
      ['lessons', false],
      ['tests', false],
      ['accounts', false],
      ['site', false],
    ])
    expect(html).not.toMatch(RETIRED_WORDS)
  })
})

describe('watching', () => {
  it('says it counts how much of each video was played, and what it counted before the new design', () => {
    // since Nov 30 maxWatchedSec is the seconds of the video played, not the furthest point reached
    expect(WATCH_BEFORE_NOTE).toBe('Before the new design, it counted how far into the video they got.')
    const lessonSlug = o.lessons.get(lessonIds[1])!.slug
    const accounts = read(createElement(LessonsTab, { ctx: ctx('accounts') })).text
    expect(accounts).toContain(`Watching counts how much of each video accounts have played. ${WATCH_BEFORE_NOTE}`)
    for (const source of ['everyone', 'accounts'] as const) {
      const who = source === 'everyone' ? 'browsers' : 'accounts'
      const lesson = read(createElement(LessonDetail, { ctx: ctx(source), lessonKey: lessonSlug }))
      expect(lesson.text, source).toContain(`Share of ${who} who started the video and played at least this much of it. ${WATCH_BEFORE_NOTE}`)
    }
    // no tab says it counts the furthest point any more
    for (const source of ['everyone', 'accounts'] as const) {
      const c = ctx(source)
      const tabs = [
        createElement(Overview, { ctx: c }),
        createElement(LessonsTab, { ctx: c }),
        createElement(LessonDetail, { ctx: c, lessonKey: lessonSlug }),
        createElement(TestsTab, { ctx: c }),
        createElement(AccountsTab, { ctx: c }),
        createElement(SiteTab, { ctx: c }),
      ]
      for (const el of tabs) expect(read(el).text, source).not.toMatch(/furthest/i)
    }
  })
})

describe('practice starts', () => {
  it('say what a started set is wherever they are counted: the journey, the lesson tables and a lesson', () => {
    // the new design records a set at its first answer; the figures from the old design (the live site
    // until it ships) were counted when Start practice was pressed, so the note says both
    expect(PRACTICE_START_NOTE).toBe('A practice set counts as started at its first answer. Before the new design, it counted as soon as Start practice was pressed.')
    const lessonSlug = o.lessons.get(lessonIds[1])!.slug
    expect(read(createElement(Overview, { ctx: ctx('everyone') })).text).toContain(PRACTICE_START_NOTE)
    for (const source of ['everyone', 'accounts'] as const) {
      expect(read(createElement(LessonsTab, { ctx: ctx(source) })).text, source).toContain(PRACTICE_START_NOTE)
      expect(read(createElement(LessonDetail, { ctx: ctx(source), lessonKey: lessonSlug })).text, source).toContain(PRACTICE_START_NOTE)
    }
  })
})

describe('mistake labels', () => {
  it('draw a mistake’s maths, never its dollar signs and LaTeX, on the Lessons tab and the lesson page', () => {
    // the generators' labels are content markdown: "Wrote $(x+h)^{2}$ as $x^{2} + h^{2}$"
    const FXH = 'mcv4u.first-principles.fxh'
    const label = mistakeLabel(FXH, 'binomial-square')
    expect(label).toMatch(/\$.*\^\{\d\}.*\$/)
    const lesson = o.lessons.get(lessonOfGenerator(FXH, o)!)!
    const r = makeReport([['mistake', `${FXH}:binomial-square`, 0, 9]])
    const c: TabContext = { ...ctx('everyone'), report: r, counts: new Counts(r.rows), totals: new Counts(r.totals) }
    const { lessonName } = mistakeRows(c.counts, r, 'everyone', { o })[0]
    const pages = [
      // the Lessons tab names the lesson each mistake came from; the lesson's own page doesn't
      { html: renderToStaticMarkup(createElement(LessonsTab, { ctx: c })), after: ` (${lessonName})` },
      { html: renderToStaticMarkup(createElement(LessonDetail, { ctx: c, lessonKey: lesson.slug })), after: '' },
    ]
    const TEX = /[$^{}\\]/
    for (const { html, after } of pages) {
      const at = html.indexOf('Most common mistakes')
      const panel = html.slice(at, html.indexOf('</section>', at))
      // the bar and its "Show as table" row: KaTeX's maths, the TeX only in its MathML annotation
      expect(panel.split('class="tg-mathtext"')).toHaveLength(3)
      expect(panel).toContain('class="katex"')
      const shown = panel
        .replace(/<annotation[\s\S]*?<\/annotation>/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
      expect(shown).not.toMatch(TEX)
      expect(shown).toContain('Wrote ')
      if (after) expect(shown).toContain(after)
      // the tooltip (the bar cuts a long label short) shows the label with its maths in plain text,
      // not in words: the words are for screen readers only
      const titles = [...panel.matchAll(/<span title="([^"]*)" class="relative"><span class="tg-mathtext"/g)].map((m) => m[1])
      expect(titles).toHaveLength(2)
      for (const t of titles) {
        expect(t).toBe(`${mathTextToPlain(label)}${after}`)
        expect(t).toContain('Wrote (x+h)² as x² + h²')
        expect(t).not.toMatch(TEX)
        expect(t).not.toMatch(/squared|to the power/)
      }
      // screen readers get the words, not KaTeX: in the table the label is the row header, and Chrome
      // leaves KaTeX's MathML out of a name built from content ("Wrote as")
      const words = `<span class="sr-only">${mathTextToSpeech(label)}</span>`
      expect(panel.split('<span class="tg-mathtext" aria-hidden="true">')).toHaveLength(3)
      expect(panel.split(`${words}${after}</span>`)).toHaveLength(3)
      expect(panel).toMatch(/<th scope="row"[^>]*><span title="[^"]*" class="relative"><span class="tg-mathtext" aria-hidden="true">/)
      // the words' sr-only span is placed (absolute) at the end of the whole label, past the bar's
      // cut: its wrapper is positioned, so the cut-short cell clips it rather than it widening a
      // 320 px page
      const wrappers = [...panel.matchAll(/<span title="[^"]*"( class="[^"]*")?><span class="tg-mathtext"/g)].map((m) => m[1] ?? '')
      expect(wrappers).toHaveLength(2)
      for (const w of wrappers) expect(w).toMatch(/\brelative\b/)
    }
  })
})
