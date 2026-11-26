/**
 * The dashboard home rendered to static markup (the tests run without a DOM), from made-up data
 * passed straight to HomeView: while loading (skeletons, no numbers), loaded (every figure, line and
 * link), with nothing counted yet (the empty states), and when calls fail (the empty dash and the
 * error in the card or panel it affects, the rest of the page still there).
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
/** The four stat cards' headline numbers (in the redesign's large size), in order. */
const headlines = (html: string) => [...html.matchAll(/text-large[^"]*">([^<]*)<\/p>/g)].map((m) => m[1])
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
