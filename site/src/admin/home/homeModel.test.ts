/**
 * The dashboard home's figures (homeModel.ts) against the bundled course and seeded fixture counts
 * (no real data): the stat cards' lines, the quick-stat rates and what they are out of, the most
 * opened lessons with their ties, and the recent jobs. Each analytics figure is also checked against
 * the Analytics tabs' own helpers over the same counts, so the home page and the tabs agree.
 */
import { describe, expect, it } from 'vitest'
import type { StatRow } from '../../lib/stats/contract'
import { Counts, HIDDEN_BUCKET, lessonName, lessonStats, outline, parseFilters, unitTestStats } from '../analytics/model'
import { parseRoute } from '../jobs'
import { FIXTURE_DAY as TODAY, makeJob as job, makeLive, makeReport as report, replacing } from './fixtures'
import {
  RECENT_JOBS,
  TOP_LESSONS,
  accountsFigure,
  liveFigure,
  quickStats,
  recentActivity,
  reviewFigure,
  topLessons,
  visitorsFigure,
  weekFilters,
  weekHref,
} from './homeModel'

const POWER = 'mcv4u.u2.power-rule'
const FIRST = 'mcv4u.u1.first-principles'
const FUTURE = 'mcv4u.u9.a-lesson-from-later'
const UNIT1 = 'mcv4u.u1'

const o = outline()

const figures = (rows: StatRow[]) => {
  const r = report(rows)
  return { r, counts: new Counts(rows) }
}

describe('the days and the links', () => {
  it('covers the Analytics tabs’ 7-day preset, every unit, everyone', () => {
    expect(weekFilters(TODAY)).toEqual({ preset: '7d', from: '2026-11-11', to: TODAY, unit: null, source: 'everyone' })
  })

  it('links to a tab showing those same 7 days', () => {
    expect(weekHref(TODAY, 'overview')).toBe('#/analytics/overview?range=7d')
    expect(weekHref(TODAY, 'accounts')).toBe('#/analytics/accounts?range=7d')
    expect(weekHref(TODAY, 'lesson', 'power-rule')).toBe('#/analytics/lesson/power-rule?range=7d')
    const route = parseRoute(weekHref(TODAY, 'lesson', 'power-rule'))
    expect(route).toEqual({ view: 'analytics', tab: 'lesson', id: 'power-rule', query: 'range=7d' })
    if (route.view !== 'analytics') throw new Error('not an analytics route')
    expect(parseFilters(route.query, TODAY)).toEqual(weekFilters(TODAY))
  })
})

describe('the stat cards', () => {
  it('puts yesterday under today, with no percentage: today is only part of a day', () => {
    const uniques = (today: number, yesterday: number) => ({ today, yesterday, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 })
    expect(visitorsFigure(uniques(12, 8))).toEqual({ value: 12, comparison: '8 yesterday' })
    // just after midnight: nobody yet today is no drop from yesterday
    expect(visitorsFigure(uniques(0, 4))).toEqual({ value: 0, comparison: '4 yesterday' })
    expect(visitorsFigure(uniques(1300, 1284)).comparison).toBe('1,284 yesterday')
    expect(visitorsFigure(uniques(4, 60)).comparison).not.toContain('%')
  })

  it('reads visitors and accounts from the report, as the Overview and Accounts tabs do', () => {
    expect(visitorsFigure(report([]).uniques)).toEqual({ value: 0, comparison: '0 yesterday' })
    const r = report([], {
      uniques: { today: 9, yesterday: 0, thisWeek: 30, lastWeek: 20, thisMonth: 90, lastMonth: 80 },
      accounts: { total: 42, createdInRange: 3, perDay: [3], synced: 20, active7: 5, active30: 9, signedInNow: 1, excludedAdmins: 1 },
    })
    expect(visitorsFigure(r.uniques)).toEqual({ value: 9, comparison: '0 yesterday' })
    expect(accountsFigure(r.accounts)).toEqual({ value: 42, comparison: '3 new this week' })
    expect(accountsFigure(report([]).accounts)).toEqual({ value: 0, comparison: '0 new this week' })
  })

  it('counts the tabs open now', () => {
    expect(liveFigure(makeLive(0))).toEqual({ value: 0, comparison: 'Tabs open in the last 2 minutes' })
    expect(liveFigure(makeLive(1))).toEqual({ value: 1, comparison: 'Tab open in the last 2 minutes' })
    expect(liveFigure(makeLive(7)).comparison).toBe('Tabs open in the last 2 minutes')
  })

  // the counting itself (jobAttention, shared with the Jobs badge and the bell) is tested in shell.test.ts
  it('counts the jobs that need a person: ready for review and failed', () => {
    expect(reviewFigure([])).toEqual({ value: 0, comparison: 'No failed jobs' })
    const jobs = [
      job('a', { status: 'ready_for_review' }),
      job('b', { status: 'ready_for_review' }),
      job('c', { status: 'failed' }),
      job('d', { status: 'processing' }),
      job('e', { status: 'published' }),
      job('f', { status: 'something_newer' }),
    ]
    expect(reviewFigure(jobs)).toEqual({ value: 2, comparison: '1 failed' })
    expect(reviewFigure([job('a', { status: 'failed' }), job('b', { status: 'failed' })])).toEqual({ value: 0, comparison: '2 failed' })
    expect(reviewFigure([job('a', { status: 'ready_for_review' })])).toEqual({ value: 1, comparison: 'No failed jobs' })
  })
})

describe('quick stats', () => {
  it('has nothing to divide by when nothing was started', () => {
    const { r, counts } = figures([])
    expect(quickStats(counts, r, o)).toEqual([
      { key: 'videos', label: 'Videos finished', tab: 'lessons', done: 0, started: 0, rate: null },
      { key: 'practice', label: 'Practice sets finished', tab: 'lessons', done: 0, started: 0, rate: null },
      { key: 'tests', label: 'Unit tests handed in', tab: 'tests', done: 0, started: 0, rate: null },
    ])
  })

  it('stays empty when lessons were only opened', () => {
    const { r, counts } = figures([
      ['lesson.open', POWER, 0, 6],
      ['lesson.view', POWER, 0, 9],
    ])
    expect(quickStats(counts, r, o).map((s) => s.rate)).toEqual([null, null, null])
  })

  it('adds up every lesson, known or not, as the Lessons tab counts each one', () => {
    const rows: StatRow[] = [
      // power rule: 10 started, 3 reached 90 % (one of them also the end)
      ['video.reach', POWER, 0, 10],
      ['video.reach', POWER, 50, 6],
      ['video.reach', POWER, 90, 3],
      ['video.reach', POWER, 100, 1],
      // first principles: one browser skipped straight to the end, so it counts as started too
      ['video.reach', FIRST, 100, 2],
      // a lesson this build doesn't know
      ['video.reach', FUTURE, 0, 4],
      ['video.reach', FUTURE, 90, 4],
      // practice: started, answered some, finished
      ['practice.reach', POWER, 0, 8],
      ['practice.reach', POWER, 3, 5],
      ['practice.reach', POWER, 100, 2],
      ['practice.reach', FUTURE, 0, 2],
    ]
    const { r, counts } = figures(rows)
    const [videos, practice] = quickStats(counts, r, o)
    expect(videos).toMatchObject({ started: 16, done: 9, rate: 9 / 16 })
    expect(practice).toMatchObject({ started: 10, done: 2, rate: 0.2 })

    // the Lessons tab's own per-lesson figures add up to the same
    const per = [POWER, FIRST, FUTURE].map((id) => lessonStats(id, counts, r, 'everyone', o))
    expect(per.reduce((n, l) => n + l.started, 0)).toBe(videos.started)
    expect(per.reduce((n, l) => n + l.finished, 0)).toBe(videos.done)
    expect(per.reduce((n, l) => n + l.practiceStarted, 0)).toBe(practice.started)
    expect(per.reduce((n, l) => n + l.practiceFinished, 0)).toBe(practice.done)
  })

  it('counts unit tests per test taken, retakes and hidden score rows included, as the Tests tab does', () => {
    const rows: StatRow[] = [
      ['test.reach', UNIT1, 0, 3],
      ['test.start', UNIT1, 0, 5],
      ['test.done', UNIT1, 80, 2],
      // a unit this build doesn't know, its scores hidden by the server (n = hand-ins)
      ['test.start', 'mcv4u.u9', 0, 3],
      ['test.done', 'mcv4u.u9', HIDDEN_BUCKET, 1],
    ]
    const { r, counts } = figures(rows)
    const tests = quickStats(counts, r, o)[2]
    expect(tests).toMatchObject({ started: 8, done: 3, rate: 3 / 8 })
    const tab = [UNIT1, 'mcv4u.u9'].map((id) => unitTestStats(id, counts, r, 'everyone', o).timed)
    expect(tab.reduce((n, t) => n + (t.sessions ?? 0), 0)).toBe(tests.started)
    expect(tab.reduce((n, t) => n + t.handedIn, 0)).toBe(tests.done)
  })

  it('stops at 100% when tests started before these days are handed in during them', () => {
    const { r, counts } = figures([
      ['test.start', UNIT1, 0, 2],
      ['test.done', UNIT1, 90, 3],
    ])
    expect(quickStats(counts, r, o)[2]).toMatchObject({ started: 2, done: 2, rate: 1 })
  })

  it('never lets one unit’s extra hand-ins cover another unit’s tests that weren’t handed in', () => {
    const UNIT2 = 'mcv4u.u2'
    const UNIT3 = 'mcv4u.u3'
    const { r, counts } = figures([
      // unit 2: three hand-ins of tests started before these days, none started in them
      ['test.done', UNIT2, 80, 3],
      // unit 3: three started, none handed in
      ['test.start', UNIT3, 0, 3],
    ])
    expect(quickStats(counts, r, o)[2]).toMatchObject({ started: 3, done: 0, rate: 0 })
    // the Tests tab: unit 3's three tests are not handed in, unit 2 has none left over
    const tab = [UNIT2, UNIT3].map((id) => unitTestStats(id, counts, r, 'everyone', o).timed)
    expect(tab.map((t) => t.abandoned)).toEqual([0, 3])
  })
})

describe('top lessons', () => {
  const number = (id: string) => o.lessons.get(id)?.number ?? Number.POSITIVE_INFINITY

  it('is empty when nothing was opened', () => {
    const { r, counts } = figures([])
    expect(topLessons(counts, r, o)).toEqual([])
    // opened once per browser (`lesson.open`) is not the opens count
    const only = figures([['lesson.open', POWER, 0, 4]])
    expect(topLessons(only.counts, only.r, o)).toEqual([])
  })

  it('ranks by opens, every open counted, with the lesson page’s number and title', () => {
    const { r, counts } = figures([
      ['lesson.view', FIRST, 0, 3],
      ['lesson.view', POWER, 0, 12],
      ['lesson.open', FIRST, 0, 40],
    ])
    const top = topLessons(counts, r, o)
    const power = o.lessons.get(POWER)
    const first = o.lessons.get(FIRST)
    if (!power || !first) throw new Error('the bundled course has changed')
    expect(top).toEqual([
      { id: POWER, slug: power.slug, name: lessonName(power), opens: 12, ofTop: 1 },
      { id: FIRST, slug: first.slug, name: lessonName(first), opens: 3, ofTop: 0.25 },
    ])
    // the same figure as the lesson page's "opens in all"
    expect(top[0].opens).toBe(lessonStats(POWER, counts, r, 'everyone', o).views)
  })

  it('keeps ties in course order, then lessons this build doesn’t know by id, without a link', () => {
    const { r, counts } = figures([
      ['lesson.view', 'mcv4u.u9.zed', 0, 5],
      ['lesson.view', FUTURE, 0, 5],
      ['lesson.view', POWER, 0, 5],
      ['lesson.view', FIRST, 0, 5],
    ])
    const top = topLessons(counts, r, o)
    const known = [POWER, FIRST].sort((a, b) => number(a) - number(b))
    expect(top.map((t) => t.id)).toEqual([...known, FUTURE, 'mcv4u.u9.zed'])
    expect(top.every((t) => t.ofTop === 1)).toBe(true)
    const future = top.find((t) => t.id === FUTURE)
    expect(future).toMatchObject({ slug: null, name: 'u9.a-lesson-from-later' })
    expect(top.map((t) => t.name).join(' ')).not.toContain('mcv4u')
  })

  it('shows at most five', () => {
    const ids = Array.from({ length: TOP_LESSONS + 2 }, (_, i) => `mcv4u.u9.lesson-${i}`)
    const { r, counts } = figures(ids.map((id, i): StatRow => ['lesson.view', id, 0, i + 1]))
    const top = topLessons(counts, r, o)
    expect(top).toHaveLength(TOP_LESSONS)
    expect(top.map((t) => t.opens)).toEqual([7, 6, 5, 4, 3])
    expect(top[TOP_LESSONS - 1].ofTop).toBeCloseTo(3 / 7)
    expect(topLessons(counts, r, o, 2)).toHaveLength(2)
  })
})

describe('recent activity', () => {
  it('is empty without jobs', () => {
    expect(recentActivity([], o)).toEqual([])
  })

  it('lists the newest change first: updatedAt, else createdAt; jobs with no time last', () => {
    const jobs = [
      job('old', { createdAt: 1_000, updatedAt: 2_000 }),
      job('none'),
      job('created-only', { createdAt: 5_000 }),
      job('updated', { createdAt: 1_000, updatedAt: 9_000 }),
      job('tie-a', { updatedAt: 3_000 }),
      job('tie-b', { createdAt: 3_000 }),
    ]
    const rows = recentActivity(jobs, o)
    expect(rows.map((x) => x.id)).toEqual(['updated', 'created-only', 'tie-a', 'tie-b', 'old', 'none'])
    expect(rows.map((x) => x.at)).toEqual([9_000, 5_000, 3_000, 3_000, 2_000, null])
    // the shell's list is left as it was
    expect(jobs.map((j) => j.id)).toEqual(['old', 'none', 'created-only', 'updated', 'tie-a', 'tie-b'])
  })

  it('shows at most six', () => {
    const jobs = Array.from({ length: RECENT_JOBS + 3 }, (_, i) => job(`j${i}`, { createdAt: (i + 1) * 1_000 }))
    const rows = recentActivity(jobs, o)
    expect(rows).toHaveLength(RECENT_JOBS)
    expect(rows[0].id).toBe(`j${RECENT_JOBS + 2}`)
  })

  it('titles, status and link', () => {
    const [a, b, c] = recentActivity(
      [
        job('a1', { title: 'The Chain Rule', status: 'ready_for_review', updatedAt: 3 }),
        job('b2', { title: '   ', status: 'failed', updatedAt: 2 }),
        job('c3', { title: '', status: 'something_newer', updatedAt: 1 }),
      ],
      o,
    )
    expect(a).toEqual({ id: 'a1', title: 'The Chain Rule', statusLabel: 'Ready for review', tone: 'accent', at: 3, href: '#/jobs/a1' })
    expect(b).toMatchObject({ title: 'Untitled lesson', statusLabel: 'Failed', tone: 'danger' })
    expect(c).toMatchObject({ title: 'Untitled lesson', statusLabel: 'something newer', tone: 'outline' })
  })

  it('names the lesson a replacement job replaces by its title, never its id', () => {
    const power = o.lessons.get(POWER)
    if (!power) throw new Error('the bundled course has changed')
    const [known, unknown] = recentActivity(
      [
        job('r1', { title: 'The Power Rule', replaces: replacing(POWER), updatedAt: 2 }),
        job('r2', { title: '', replaces: replacing(FUTURE), updatedAt: 1 }),
      ],
      o,
    )
    expect(known.title).toBe(`New video of ${lessonName(power)}`)
    expect(unknown.title).toBe('New video of u9.a-lesson-from-later')
    expect(`${known.title} ${unknown.title}`).not.toContain('mcv4u')
    // a job built without `replaces` (or with null) is a new lesson
    expect(recentActivity([job('n', { title: 'New one', replaces: null })], o)[0].title).toBe('New one')
  })
})
