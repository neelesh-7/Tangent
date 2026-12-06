/**
 * The dashboard home rendered to static markup (the tests run without a DOM), from made-up data
 * passed straight to HomeView: while loading (skeletons, no numbers), loaded (every figure, line and
 * link), with nothing counted yet (the empty states), and when calls fail (the empty dash and the
 * error in the card or panel it affects, the rest of the page still there). Also the owner's
 * template layout: the stat cards' grid and parts (icon tile, trend arrow only where the data has
 * one, a number sized to fit), the three columns below them, and the icon tile on each job row.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EMPTY } from '../analytics/chartMath'
import { STANDING_NOTE, lessonName, outline } from '../analytics/model'
import { FIXTURE_DAY, makeJob, makeLive, makeReport, replacing } from './fixtures'
import { HomeView, type HomeViewProps } from './HomePage'

const POWER = 'mcv4u.u2.power-rule'
const FIRST = 'mcv4u.u1.first-principles'
const NOW = Date.UTC(2026, 10, 17, 15, 0)
const MIN = 60_000

const render = (patch: Partial<HomeViewProps> = {}): string =>
  renderToStaticMarkup(
    createElement(HomeView, { jobs: null, jobsError: null, report: null, reportError: null, live: null, liveError: null, today: FIXTURE_DAY, now: NOW, ...patch }),
  )

const count = (html: string, text: string) => html.split(text).length - 1
/** The four stat cards' headline numbers (the redesign's large size, capped by the card's width), in order. */
const headlines = (html: string) => [...html.matchAll(/<p class="text-\[length:min\(var\(--text-large\),\d+cqi\)\][^"]*">([^<]*)<\/p>/g)].map((m) => m[1])
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
/** Every link with its href and its words (what a screen reader names it by, with no aria-label). */
const links = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(([, href, inner]) => ({ href, text: text(inner).trim() }))

const power = outline().lessons.get(POWER)
if (!power) throw new Error('the bundled course has changed')

describe('the dashboard home', () => {
  it('shows skeletons, never numbers, while loading', () => {
    const html = render()
    expect(headlines(html)).toEqual([])
    expect(html).toContain('skeleton-shimmer')
    expect(count(html, '<span class="sr-only">Loading</span>')).toBe(4)
    for (const h of ['Recent activity', 'Quick stats', 'Top lessons']) expect(html).toMatch(new RegExp(`<h2 [^>]*>${h}</h2>`))
    // the shell's header holds the page's only h1
    expect(html).not.toContain('<h1')
  })

  it('shows every figure, line and link once loaded', () => {
    const report = makeReport(
      [
        ['lesson.view', POWER, 0, 12],
        ['lesson.view', FIRST, 0, 3],
        ['video.reach', POWER, 0, 10],
        ['video.reach', POWER, 90, 4],
        ['test.start', 'mcv4u.u1', 0, 4],
        ['test.done', 'mcv4u.u1', 80, 1],
      ],
      {
        uniques: { today: 12, yesterday: 8, thisWeek: 40, lastWeek: 30, thisMonth: 90, lastMonth: 70 },
        accounts: { total: 42, createdInRange: 3, perDay: [3], synced: 20, active7: 5, active30: 9, signedInNow: 1, excludedAdmins: 1 },
      },
    )
    const jobs = [
      makeJob('a1', { title: 'The Chain Rule', status: 'ready_for_review', updatedAt: NOW - 3 * MIN }),
      makeJob('b2', { title: '', status: 'failed', createdAt: NOW - 10 * MIN }),
      makeJob('c3', { title: 'The Power Rule', status: 'published', replaces: replacing(POWER), updatedAt: NOW - 30 * MIN }),
    ]
    const html = render({ report, live: makeLive(3), jobs })
    const words = text(html)

    // the stat cards, each a link to its section with the same 7 days
    expect(headlines(html)).toEqual(['12', '3', '42', '1'])
    expect(words).toContain('Visitors today')
    expect(words).toContain('8 yesterday')
    expect(words).not.toContain('8 yesterday,')
    expect(words).toContain('Tabs open in the last 2 minutes')
    expect(words).toContain('3 new this week')
    expect(words).toContain('1 failed')
    expect(count(html, 'href="#/analytics/overview?range=7d"')).toBe(2)
    expect(html).toContain('href="#/analytics/accounts?range=7d"')
    expect(count(html, 'href="#/jobs"')).toBe(2) // the card and "All jobs"

    // recent activity: newest first, with status and time
    expect(html.indexOf('#/jobs/a1')).toBeLessThan(html.indexOf('#/jobs/b2'))
    expect(html.indexOf('#/jobs/b2')).toBeLessThan(html.indexOf('#/jobs/c3'))
    expect(words).toContain('The Chain Rule')
    expect(words).toContain('Ready for review')
    expect(words).toContain('3 min ago')
    expect(words).toContain('Untitled lesson')
    expect(words).toContain(`New video of ${lessonName(power)}`)

    // quick stats: each row one link, named by its words (the bar is drawn only)
    const rows = links(html)
    expect(rows).toContainEqual({ href: '#/analytics/lessons?range=7d', text: 'Videos finished 40% of 10 started' })
    expect(rows).toContainEqual({ href: '#/analytics/lessons?range=7d', text: 'Practice sets finished – Nothing started yet' })
    expect(rows).toContainEqual({ href: '#/analytics/tests?range=7d', text: 'Unit tests handed in 25% of 4 started' })
    expect(html).toContain('width:40%')
    expect(html).not.toContain('role="progressbar"')
    expect(words).toContain(STANDING_NOTE)

    // top lessons: by opens, each row a link to the lesson's page for the same days, bars against the top one
    const lessonRows = rows.filter((l) => l.href?.startsWith('#/analytics/lesson/'))
    expect(lessonRows).toEqual([
      { href: `#/analytics/lesson/${power.slug}?range=7d`, text: `${lessonName(power)} 12 opens` },
      { href: expect.stringMatching(/\?range=7d$/), text: expect.stringMatching(/ 3 opens$/) },
    ])
    expect(html).toContain('width:100%')
    expect(html).toContain('width:25%')

    expect(html).not.toContain('skeleton-shimmer')
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('<h1')
    // no em dash, no course code
    expect(html).not.toContain('—')
    expect(html).not.toContain('mcv4u')
  })

  it('says so when nothing has happened yet', () => {
    const html = render({ report: makeReport([]), live: makeLive(0), jobs: [] })
    const words = text(html)
    expect(headlines(html)).toEqual(['0', '0', '0', '0'])
    expect(words).toContain('0 yesterday')
    expect(words).toContain('0 new this week')
    expect(words).toContain('No failed jobs')
    expect(words).toContain('No jobs yet.')
    expect(html).toMatch(/<a href="#\/new"[^>]*>.*New lesson<\/a>/)
    expect(words).toContain('No lessons opened this week.')
    expect(count(words, 'Nothing started yet')).toBe(3)
    expect(count(html, `>${EMPTY}</span>`)).toBe(3)
    // no bar is filled for a rate that can't be worked out, not even to 0%
    expect(html).not.toContain('width:')
  })

  it('shows each error in the card or panel it affects, with the empty dash', () => {
    const html = render({ reportError: 'The server took too long to answer.', liveError: 'The server sent something unexpected.', jobsError: 'Not found.' })
    expect(headlines(html)).toEqual([EMPTY, EMPTY, EMPTY, EMPTY])
    // visitors and accounts, quick stats and top lessons
    expect(count(html, 'The server took too long to answer.')).toBe(4)
    expect(count(html, 'The server sent something unexpected.')).toBe(1)
    // the review card and recent activity
    expect(count(html, 'Not found.')).toBe(2)
    // each call's error is announced once: by Quick stats (the report), Recent activity (the jobs)
    // and the live card (the only place its error shows), never from inside the other cards
    expect(count(html, 'role="alert"')).toBe(3)
    expect([...html.matchAll(/role="alert"[^>]*>.*?<div[^>]*>([^<]*)<\/div>/g)].map((m) => m[1])).toEqual([
      'The server sent something unexpected.',
      'Not found.',
      'The server took too long to answer.',
    ])
    expect(html).not.toContain('skeleton-shimmer')
    // the page itself is still there
    for (const h of ['Recent activity', 'Quick stats', 'Top lessons']) expect(html).toContain(`>${h}</h2>`)
  })

  it('keeps the last figures when a later call fails, marked as not updated', () => {
    const html = render({ report: makeReport([['lesson.view', POWER, 0, 2]]), reportError: 'The server took too long to answer.', jobs: [], jobsError: 'Not found.' })
    // visitors, accounts and waiting for review (the live count is still loading)
    expect(headlines(html)).toEqual(['0', '0', '0'])
    expect(html).toContain(lessonName(power))
    // the visitors, accounts and review cards keep their figures and say they weren't updated
    expect(count(text(html), 'Not updated: The server took too long to answer.')).toBe(2)
    expect(count(text(html), 'Not updated: Not found.')).toBe(1)
    // and the panels show the errors as before
    expect(count(html, 'The server took too long to answer.')).toBe(4)
    expect(count(html, 'Not found.')).toBe(2)
  })
})

describe('the layout of the owner’s template', () => {
  const tagOf = (html: string, re: RegExp) => re.exec(html)?.[0] ?? ''
  const classesOf = (tag: string) => (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ')
  /** The four stat cards: each one's classes and inner markup. */
  const cards = (html: string) =>
    [...html.matchAll(/<a href="[^"]*" class="([^"]*\brow-span-3\b[^"]*)">(.*?)<\/a>/g)].map(([, classes, inner]) => ({ classes: classes.split(' '), inner }))
  const loaded = (patch: Partial<HomeViewProps> = {}) =>
    render({
      report: makeReport([], { accounts: { total: 42, createdInRange: 3, perDay: [3], synced: 0, active7: 0, active30: 0, signedInNow: 0, excludedAdmins: 0 } }),
      live: makeLive(3),
      jobs: [],
      ...patch,
    })

  it('puts the stat cards in one column on a phone, two from 768 px and four from 1024 px', () => {
    const grid = classesOf(tagOf(render(), /<div class="grid grid-cols-1[^"]*">/))
    expect(grid).toEqual(expect.arrayContaining(['grid', 'grid-cols-1', 'md:grid-cols-2', 'lg:grid-cols-4']))
    expect(grid.some((c) => /^(?:sm|xl):grid-cols-/.test(c))).toBe(false)
    // each card takes three of its rows (icons, labels, numbers), so the numbers side by side line up
    for (const html of [render(), loaded()]) {
      const all = cards(html)
      expect(all).toHaveLength(4)
      for (const { classes } of all) expect(classes).toEqual(expect.arrayContaining(['row-span-3', 'grid', 'grid-rows-subgrid']))
    }
  })

  it('starts each stat card with its icon in a tinted tile, then the label', () => {
    for (const html of [render(), loaded()]) {
      for (const { inner } of cards(html)) {
        // the top row's first thing is the tile, holding the card's icon
        expect(inner).toMatch(/^<div class="flex items-center justify-between gap-3"><span aria-hidden="true" class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-ink"><svg /)
      }
    }
    expect(cards(loaded()).map(({ inner }) => text(inner).trim().split(' ').slice(0, 2).join(' '))).toEqual(['Visitors today', 'On the', 'Accounts 42', 'Waiting for'])
  })

  it('sizes each number by its card, in a size container, so four fit beside the open sidebar at 1024 px', () => {
    const figures = [...loaded().matchAll(/<div class="(@container[^"]*)"><p class="([^"]*)">/g)]
    expect(figures).toHaveLength(4)
    for (const [, box, figure] of figures) {
      expect(box.split(' ')).toContain('min-w-0')
      expect(figure).toMatch(/^text-\[length:min\(var\(--text-large\),28cqi\)\] /)
    }
    // "12,345" is about 3 em wide in Inter Tight (digits about 0.55 em, the comma 0.25 em), so at
    // 28cqi it takes 84% of the card's inside: at 1024 px beside the 256 px sidebar each card has
    // (1024 - 256 - 64 - 3 * 16) / 4 - 48 = 116 px inside, and the number is 32 px
    expect((1024 - 256 - 64 - 3 * 16) / 4 - 48).toBe(116)
    expect((5 * 0.55 + 0.25) * 0.28).toBeLessThan(0.9)
    // the loading skeleton takes the same height
    expect(render()).toContain('h-[min(var(--text-large),28cqi)]')
  })

  it('draws a trend arrow only where the data has a fair earlier count', () => {
    const arrows = (html: string) => [...html.matchAll(/data-trend="(up|down)"/g)].map((m) => m[1])
    // visitors (a part of today against yesterday), the live count with no strip, the accounts while
    // the week before is unknown, and the jobs: no arrow
    expect(arrows(loaded({ report: makeReport([], { uniques: { today: 2, yesterday: 50, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 } }) }))).toEqual([])
    // the live strip (the server running for a day) and the week before give one each, at the top
    // right of their cards
    const base = makeReport([], { accounts: { total: 42, createdInRange: 3, perDay: [3], synced: 0, active7: 0, active30: 0, signedInNow: 0, excludedAdmins: 0 } })
    const running = { ...base, system: { ...base.system, uptimeSec: 86_400 } }
    const html = loaded({ report: running, live: makeLive(3, [5, 4, 3]), priorWeekAccounts: 1 })
    expect(arrows(html)).toEqual(['down', 'up'])
    const [, onSite, accounts] = cards(html)
    expect(onSite.inner).toMatch(/^<div class="flex items-center justify-between gap-3"><span [^>]*><svg .*?<\/svg><\/span><svg [^>]*data-trend="down"/)
    expect(text(onSite.inner)).toContain('5 tabs 2 minutes ago')
    expect(text(accounts.inner)).toContain('3 new this week, 1 the week before')
    // drawn only: the line says it in words
    expect(html).not.toMatch(/<svg [^>]*data-trend="[^"]*"[^>]*role="img"/)
    // the same count either way: no arrow
    expect(arrows(loaded({ report: running, live: makeLive(3, [3, 3]), priorWeekAccounts: 3 }))).toEqual([])
    // the server started a second before the report: the strip's first minutes weren't counted
    expect(arrows(loaded({ live: makeLive(3, [5, 4, 3]) }))).toEqual([])
    // the live report's own start wins over the report's: restarted a minute ago with the page open
    // (the report from before still says a day), no arrow; counting for a day, an arrow
    expect(arrows(loaded({ report: running, live: makeLive(3, [5, 4, 3], -MIN) }))).toEqual([])
    expect(arrows(loaded({ live: makeLive(3, [5, 4, 3], -24 * 60 * MIN) }))).toEqual(['down'])
  })

  it('from 1024 px: Recent activity over two columns, Quick stats above Top lessons in the third', () => {
    const html = loaded()
    const grid = classesOf(tagOf(html, /<div class="grid gap-6[^"]*">/))
    expect(grid).toContain('lg:grid-cols-3')
    expect(grid.some((c) => c.startsWith('xl:'))).toBe(false)
    expect(classesOf(tagOf(html, /<section aria-labelledby="home-recent"[^>]*>/))).toContain('lg:col-span-2')
    // the third column: one block holding Quick stats, then Top lessons
    const column = html.indexOf('<div class="flex min-w-0 flex-col gap-6 lg:gap-8">')
    expect(column).toBeGreaterThan(html.indexOf('aria-labelledby="home-recent"'))
    expect(html.indexOf('aria-labelledby="home-quick"')).toBeGreaterThan(column)
    expect(html.indexOf('aria-labelledby="home-top"')).toBeGreaterThan(html.indexOf('aria-labelledby="home-quick"'))
    // Top lessons closes that column, the grid and the page: nothing after it but closing tags
    expect(html.slice(html.indexOf('aria-labelledby="home-top"'))).toMatch(/<\/section><\/div><\/div><\/div>$/)
  })

  it('starts each job row with a tile holding its status’s icon, a different one for each status', () => {
    const statuses = ['uploading', 'queued', 'processing', 'ready_for_review', 'approved', 'publishing', 'published', 'failed', 'rejected']
    const tilesOf = (jobs: string[]) => {
      const html = render({ jobs: jobs.map((status, i) => makeJob(`j${i}`, { status, updatedAt: NOW - (i + 1) * MIN })) })
      expect(html).not.toContain('size-2.5')
      return [...html.matchAll(/<a href="#\/jobs\/j\d"[^>]*><span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-lg [^"]*">(<svg.*?<\/svg>)<\/span>/g)].map((m) => m[1])
    }
    // six rows at most, so in two goes
    const icons = [...tilesOf(statuses.slice(0, 5)), ...tilesOf(statuses.slice(5))]
    expect(icons).toHaveLength(statuses.length)
    expect(new Set(icons).size).toBe(statuses.length)
  })

  it('gives a dry-run publish its own icon in a hollow tile and the words Dry run, never the green published tile', () => {
    const rowOf = (patch: Parameters<typeof makeJob>[1]) => {
      const html = render({ jobs: [makeJob('j1', { status: 'published', updatedAt: NOW - MIN, ...patch })] })
      const m = /<a href="#\/jobs\/j1"[^>]*><span aria-hidden="true" class="([^"]*)">(<svg.*?<\/svg>)<\/span>(.*?)<\/a>/.exec(html)
      if (!m) throw new Error('no job row')
      return { tile: m[1], icon: m[2], words: text(m[3]) }
    }
    const dry = rowOf({ step: 'dry-run', result: { dryRun: true } })
    const live = rowOf({ step: 'published', result: { dryRun: false } })
    expect(live.tile).toContain('bg-success-soft')
    expect(live.words).toContain('Published')
    expect(dry.tile).toContain('border-field')
    expect(dry.tile).not.toContain('bg-success-soft')
    expect(dry.icon).not.toBe(live.icon)
    expect(dry.words).toContain('Dry run')
    expect(dry.words).not.toContain('Published')
  })
})
