/**
 * The admin analytics routes (adminAnalytics.ts) behind the real admin gate, with seeded fixture
 * counts in a small in-memory store and fixture accounts whose progress goes through the real
 * progress route and account facts. Nothing here is real data.
 */
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import express from 'express'
import cookieParser from 'cookie-parser'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { torontoDay, type AnalyticsReport, type IngestCounters, type LiveReport, type StatRow } from '../src/lib/stats/contract.ts'
import { FACTS_MAX_LESSONS, FACTS_MAX_SKILLS, createAccountFacts, factsOf, type AccountFacts } from './accountFacts.ts'
import { createAdminRouter } from './admin.ts'
import {
  HIDDEN_BUCKET,
  LEARNER_MAX_KEYS,
  REPORT_CACHE_MAX,
  SPREAD_METRICS,
  addDays,
  aggregateLearners,
  createAdminAnalytics,
  hideSmallSpreads,
  mondayOf,
  noDroppedKeys,
  parseRange,
  suppressCells,
  type CohortInput,
  type FactsRow,
} from './adminAnalytics.ts'
import { createAuth } from './auth.ts'
import { openDb, type Db } from './db.ts'
import { createProgressRouter } from './progress.ts'
import type { AccountFactsService, DayRow, Stats, StatsStore } from './statsTypes.ts'
import { UploadActivity } from './uploads.ts'

const POWER = 'mcv4u.u1.power-rule'
const SKILL = 'mcv4u.power-rule.basic-polynomial'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-analytics-test-'))
let counter = 0

afterAll(() => {
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

// ---------------------------------------------------------------------------
// Fakes for the ingest side (stats.ts and statsStore.ts belong to another part)
// ---------------------------------------------------------------------------

function sumBy<K extends unknown[]>(rows: DayRow[], key: (r: DayRow) => K): [...K, number][] {
  const map = new Map<string, [...K, number]>()
  for (const r of rows) {
    const k = key(r)
    const id = JSON.stringify(k)
    const cur = map.get(id)
    if (cur) cur[cur.length - 1] = (cur[cur.length - 1] as number) + r[4]
    else map.set(id, [...k, r[4]])
  }
  return [...map.values()]
}

function fakeStore(rows: DayRow[]): StatsStore & { calls: { range: number } } {
  const calls = { range: 0 }
  const between = (from: string, to: string) => rows.filter((r) => r[0] >= from && r[0] <= to)
  return {
    calls,
    add(more) {
      for (const r of more) rows.push(r)
    },
    range(from, to) {
      calls.range++
      return sumBy(between(from, to), (r) => [r[1], r[2], r[3]] as [string, string, number]) as StatRow[]
    },
    series(from, to, metrics) {
      return sumBy(
        between(from, to).filter((r) => metrics.includes(r[1])),
        (r) => [r[0], r[1], r[3]] as [string, string, number],
      )
    },
    keySeries(metric, key, from, to) {
      return sumBy(
        between(from, to).filter((r) => r[1] === metric && r[2] === key),
        (r) => [r[0], r[3]] as [string, number],
      )
    },
    totals() {
      return sumBy(rows, (r) => [r[1], r[2], r[3]] as [string, string, number]) as StatRow[]
    },
    firstDay() {
      return rows.length === 0 ? null : rows.map((r) => r[0]).sort()[0]
    },
    newKeysOn: () => 0,
    purgeBefore: () => 0,
    rowCount: () => rows.length,
  }
}

const zero = (): IngestCounters => ({ batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 })
/** when the fake stats started counting beats (stats.ts live().startedAt) */
const STARTED_AT = Date.parse('2026-11-30T12:00:00Z')

function fakeStats(): Stats & { calls: { live: number; flush: number } } {
  const calls = { live: 0, flush: 0 }
  return {
    calls,
    router: express.Router(),
    count() {},
    live(): LiveReport {
      calls.live++
      return { at: Date.now(), windowSec: 120, onlineNow: 3, byPage: { lesson: 2, home: 1 }, perMinute: Array<number>(15).fill(1), startedAt: STARTED_AT }
    },
    ingest: () => ({ sinceStart: { ...zero(), batches: 4, events: 30 }, lastHour: zero() }),
    flush() {
      calls.flush++
    },
    daily() {},
    dispose() {},
  }
}

// ---------------------------------------------------------------------------
// The harness: index.ts's order (cookies, session, auth, progress with facts, admin with analytics)
// ---------------------------------------------------------------------------

interface Harness {
  base: string
  db: Db
  facts: AccountFactsService
  store: ReturnType<typeof fakeStore>
  stats: ReturnType<typeof fakeStats>
  shift: { ms: number }
  warnings: string[]
  close(): Promise<void>
}
const running: Harness[] = []

afterEach(async () => {
  for (const h of running.splice(0)) await h.close()
})

async function start(rows: DayRow[] = [], adminUsernames = ['teacher'], opts: { cacheMaxBytes?: number } = {}): Promise<Harness> {
  const dir = join(tmpRoot, `app-${++counter}`)
  mkdirSync(dir, { recursive: true })
  const db = openDb(join(dir, 'tangent.db'))
  const auth = createAuth({ db, secureCookies: false, signupLimitPerHour: 1000 })
  const facts = createAccountFacts({ db })
  const store = fakeStore(rows)
  const stats = fakeStats()
  const shift = { ms: 0 }
  const warnings: string[] = []
  const admin = createAdminRouter({
    db,
    auth,
    adminUsernames,
    uploadDir: join(dir, 'uploads'),
    uploadMaxBytes: 10_000,
    uploadChunkBytes: 64,
    statfs: async () => ({ bavail: 1_000_000_000n, bsize: 1n }),
    activity: new UploadActivity(),
    // listed a minute from now, so accounts made during a test are older than the list
    now: () => Date.now() + 60_000,
    mount: createAdminAnalytics({
      db,
      store,
      stats,
      facts,
      now: () => Date.now() + shift.ms,
      statfs: async () => ({ bavail: 2_000_000n, bsize: 4096n }),
      cacheMaxBytes: opts.cacheMaxBytes,
      logWarn: (msg) => warnings.push(msg),
    }),
  })
  const api = express.Router()
  api.use(cookieParser())
  api.use(auth.session)
  api.use(auth.router)
  api.use('/progress', createProgressRouter(db, auth, Date.now, { onSaved: facts.onSaved }))
  api.use('/admin', admin)
  const app = express()
  app.use('/api', api)
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo
  const h: Harness = {
    base: `http://127.0.0.1:${port}`,
    db,
    facts,
    store,
    stats,
    shift,
    warnings,
    async close() {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      facts.dispose()
      auth.dispose()
      db.close()
    },
  }
  running.push(h)
  return h
}

function call(h: Harness, path: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...init.headers }
  if (init.cookie) headers.Cookie = init.cookie
  return fetch(h.base + path, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
}

async function signup(h: Harness, username: string): Promise<string> {
  const res = await call(h, '/api/auth/signup', { method: 'POST', body: { username, password: 'secret123' } })
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('tg_session='))
  if (!raw) throw new Error(`signup for ${username} returned no cookie (status ${res.status})`)
  return raw.split(';')[0]
}

/** A learner who watched half of a lesson and finished its practice set with `pct` %. */
function learnerState(pct: number) {
  const t = Date.now()
  return {
    schemaVersion: 1,
    deviceId: 'fixture-device',
    updatedAt: t,
    videos: { [POWER]: { lessonId: POWER, maxWatchedSec: 150, watchedSec: 160, lastPositionSec: 150, durationSec: 300, completed: false, updatedAt: t } },
    attempts: [],
    sessions: [{ id: 's1', mode: 'practice', lessonId: POWER, startedAt: t, finishedAt: t, total: 10, correct: pct / 10, attemptIds: ['a', 'b', 'c', 'd'] }],
    skills: { [SKILL]: { skillId: SKILL, level: 'familiar', misconceptions: { 'sign-slip': 2 }, lastSeen: t } },
  }
}

/**
 * A made-up progress state from an account saving junk: `n` fake ids of each kind (lessons with a
 * played video and a finished set, unit tests, exams, mastered skills with a mistake each), all of
 * them well-formed for the contract's ID_RE. Within what a save accepts while n ≤ 1,000.
 */
function junkState(tag: string, n: number) {
  const t = Date.now()
  const videos: Record<string, unknown> = {}
  const skills: Record<string, unknown> = {}
  const sessions: Record<string, unknown>[] = []
  for (let i = 0; i < n; i++) {
    const lesson = `junk${tag}.u1.fake-${i}`
    videos[lesson] = { lessonId: lesson, maxWatchedSec: 10, watchedSec: 10, lastPositionSec: 0, durationSec: 10, completed: true, updatedAt: t }
    sessions.push({ id: `p${i}`, mode: 'practice', lessonId: lesson, startedAt: t, finishedAt: t, total: 10, correct: 9, attemptIds: ['a', 'b'] })
    sessions.push({ id: `u${i}`, mode: 'unit-test', startedAt: t, finishedAt: t, total: 4, correct: 4, attemptIds: [], scope: { kind: 'unit', id: `junk${tag}.u${i}` } })
    sessions.push({ id: `e${i}`, mode: 'exam', startedAt: t, finishedAt: t, total: 4, correct: 4, attemptIds: [], scope: { kind: 'course', id: `junk${tag}c${i}` } })
    skills[`junk${tag}.fake.s${i}`] = { level: 'mastered', misconceptions: { [`m${i}`]: 1 }, lastSeen: t }
  }
  return { schemaVersion: 1, deviceId: 'fixture-device', updatedAt: t, videos, attempts: [], sessions, skills }
}

const asFacts = (f: ReturnType<typeof factsOf>): AccountFacts => {
  if (!('v' in f)) throw new Error('expected facts')
  return f as AccountFacts
}

/** What 6 fixture accounts at 80 % give for POWER (learnerState). */
const SIX_AT_80 = {
  videoReached: [6, 6, 6, 6, 6, 6, 0, 0, 0, 0, 0],
  watchSec: 960,
  practiceStarted: 6,
  practiceFinished: 6,
  practiceReached: [6, 6, 6, 6, 6],
  bestBands: [0, 0, 0, 0, 6, 0, 0],
}

async function learner(h: Harness, name: string, pct = 70): Promise<string> {
  const cookie = await signup(h, name)
  const res = await call(h, '/api/progress', { method: 'PUT', cookie, body: { baseVersion: 0, state: learnerState(pct) } })
  expect(res.status).toBe(200)
  return cookie
}

async function report(h: Harness, cookie: string, query = ''): Promise<{ res: Response; body: AnalyticsReport }> {
  const res = await call(h, `/api/admin/analytics${query}`, { cookie })
  return { res, body: (await res.json()) as AnalyticsReport }
}

// ---------------------------------------------------------------------------
// Fixture counts around today
// ---------------------------------------------------------------------------

const today = () => torontoDay(Date.now())

function seededRows(): DayRow[] {
  const d0 = today()
  const d1 = addDays(d0, -1)
  const lastWeek = addDays(mondayOf(d0), -3)
  const month = `${d0.slice(0, 8)}01`
  const lastMonthEnd = addDays(month, -1)
  return [
    [d0, 'visit.day', '', 0, 12],
    [d0, 'visit.day', '', 1, 5],
    [d1, 'visit.day', '', 0, 7],
    [d1, 'visit.day', '', 2, 3],
    [d0, 'visit.week', '', 0, 20],
    [lastWeek, 'visit.week', '', 0, 9],
    [d0, 'visit.month', '', 0, 30],
    [lastMonthEnd, 'visit.month', '', 0, 11],
    [d0, 'page', 'lesson', 0, 40],
    [d1, 'page', 'home', 0, 25],
    [d0, 'page.hour', '', 9, 15],
    [d1, 'page.hour', '', 20, 4],
    [d0, 'video.reach', POWER, 0, 10],
    [d0, 'video.reach', POWER, 50, 6],
    [d1, 'video.reach', POWER, 90, 4],
    [d0, 'auth.signup', '', 0, 2],
    // outside the default 30 days: in the totals only
    [addDays(d0, -45), 'page', 'home', 0, 100],
  ]
}

// ---------------------------------------------------------------------------

describe('access', () => {
  it('sits behind the admin gate: 401 signed out, 403 for other accounts and cross-site', async () => {
    const h = await start()
    for (const path of ['/api/admin/analytics', '/api/admin/analytics/live', '/api/admin/analytics/series?metric=page&key=home']) {
      const out = await call(h, path)
      expect(out.status).toBe(401)
      expect(await out.json()).toMatchObject({ error: 'unauthenticated' })
    }
    const learnerCookie = await signup(h, 'learner1')
    const other = await call(h, '/api/admin/analytics', { cookie: learnerCookie })
    expect(other.status).toBe(403)
    expect(await other.json()).toMatchObject({ error: 'forbidden' })

    const teacher = await signup(h, 'teacher')
    const cross = await call(h, '/api/admin/analytics', { cookie: teacher, headers: { 'Sec-Fetch-Site': 'cross-site' } })
    expect(cross.status).toBe(403)
    expect(await cross.json()).toMatchObject({ error: 'cross_site_request' })
    expect((await call(h, '/api/admin/analytics', { cookie: teacher })).status).toBe(200)
  })

  it('is a 404 when the admin list is empty', async () => {
    const h = await start([], [])
    const cookie = await signup(h, 'teacher')
    expect((await call(h, '/api/admin/analytics', { cookie })).status).toBe(404)
  })
})

describe('GET /api/admin/analytics', () => {
  it('answers the report shape for the last 30 days by default', async () => {
    const h = await start(seededRows())
    const teacher = await signup(h, 'teacher')
    const { res, body } = await report(h, teacher)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(body.v).toBe(1)
    expect(body.range.to).toBe(today())
    expect(body.range.from).toBe(addDays(today(), -29))
    expect(body.range.days).toHaveLength(30)
    expect(body.firstDay).toBe(addDays(today(), -45))
    expect(h.stats.calls.flush).toBe(1)

    // anonymous counts over the range, and all time
    const row = (rows: StatRow[], m: string, k: string, b: number) => rows.find((r) => r[0] === m && r[1] === k && r[2] === b)?.[3]
    expect(row(body.rows, 'page', 'home', 0)).toBe(25)
    expect(row(body.rows, 'page', 'lesson', 0)).toBe(40)
    expect(row(body.totals, 'page', 'home', 0)).toBe(125)
    expect(row(body.rows, 'video.reach', POWER, 90)).toBe(4)

    // day-by-day series, aligned with the days
    for (const series of Object.values(body.daily)) expect(series).toHaveLength(30)
    expect(body.daily['visit.day'].at(-1)).toBe(17)
    expect(body.daily['visit.day'].at(-2)).toBe(10)
    expect(body.daily['visit.day:0'].at(-1)).toBe(12)
    expect(body.daily['video.reach:90'].at(-2)).toBe(4)
    expect(body.daily['video.reach:0'].at(-1)).toBe(10)
    expect(body.daily.page.reduce((a, b) => a + b, 0)).toBe(65)
    expect(body.daily['auth.signup'].at(-1)).toBe(2)

    // activity by hour (Eastern time)
    expect(body.hours).toHaveLength(24)
    expect(body.hours[9]).toBe(15)
    expect(body.hours[20]).toBe(4)
    expect(body.hours.reduce((a, b) => a + b, 0)).toBe(19)

    expect(body.uniques).toEqual({ today: 17, yesterday: 10, thisWeek: 20, lastWeek: 9, thisMonth: 30, lastMonth: 11 })

    expect(body.system).toMatchObject({
      statsDailyRows: 17,
      factsRows: 0,
      factsLagging: 0,
      diskFreeBytes: 2_000_000 * 4096,
      ingest: { sinceStart: { batches: 4, events: 30 } },
      jobs: {},
    })
    expect(body.system.dbBytes).toBeGreaterThan(0)
    expect(body.system.rssBytes).toBeGreaterThan(0)
    expect(h.warnings).toEqual([])
  })

  it('counts accounts and their facts, leaving the admins out', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    // the admin's own practice is not counted
    expect((await call(h, '/api/progress', { method: 'PUT', cookie: teacher, body: { baseVersion: 0, state: learnerState(100) } })).status).toBe(200)
    for (const name of ['learner1', 'learner2', 'learner3']) await learner(h, name)
    await signup(h, 'learner4') // an account that never saved

    const { body } = await report(h, teacher)
    expect(body.accounts).toEqual({
      total: 4,
      createdInRange: 4,
      perDay: [...Array<number>(29).fill(0), 4],
      synced: 3,
      active7: 3,
      active30: 3,
      signedInNow: 4,
      excludedAdmins: 1,
    })
    const L = body.learners
    expect(L.accounts).toBe(3)
    expect(L.partial).toBe(false)
    expect(L.activeByDay.at(-1)).toBe(3)
    expect(L.lessons[POWER]).toEqual({
      videoReached: [3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0],
      watchSec: 480,
      practiceStarted: 3,
      practiceFinished: 3,
      practiceReached: [3, 3, 3, 3, 3],
      // three accounts in one band: fewer than 5, so hidden
      bestBands: [null, null, null, null, null, null, null],
    })
    expect(L.skills[SKILL]).toEqual([null, null, null, null, null])
    expect(L.mistakes).toEqual([[`${SKILL}:sign-slip`, 6, 3]])
    const current = L.cohorts.at(-1)
    expect(L.cohorts).toHaveLength(12)
    expect(current).toMatchObject({ signups: 4, active: [3] })
    expect(L.cohorts[0].active).toHaveLength(12)
    // no username or device id ("learners" is the report's own key)
    expect(JSON.stringify(body)).not.toMatch(/learner\d|teacher|fixture-device/)
  })

  it('counts a day a learner only watched a video, before the video’s last update', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    const cookie = await signup(h, 'watcher')
    const state = learnerState(70)
    const t = state.updatedAt
    const earlier = t - 3 * 86_400_000
    // played 3 days ago and again today (VideoProgress.days); the video's last update is today
    const days = { [torontoDay(earlier)]: { at: earlier, sec: 60 }, [torontoDay(t)]: { at: t, sec: 100 } }
    const watched = { ...state, videos: { [POWER]: { ...state.videos[POWER], days } } }
    expect((await call(h, '/api/progress', { method: 'PUT', cookie, body: { baseVersion: 0, state: watched } })).status).toBe(200)

    const { body } = await report(h, teacher)
    const active = (day: string) => body.learners.activeByDay[body.range.days.indexOf(day)]
    expect(body.learners.accounts).toBe(1)
    expect(active(torontoDay(earlier))).toBe(1)
    expect(active(torontoDay(t))).toBe(1)
    expect(body.learners.activeByDay.reduce((a, b) => a + b, 0)).toBe(2)
  })

  it('leaves out an account made after its name was listed (the gate refuses it, and it stays out of the figures)', async () => {
    const h = await start([], ['teacher', 'lateadmin'])
    const teacher = await signup(h, 'teacher')
    for (const name of ['learner1', 'learner2']) await learner(h, name)
    // the list was made a minute from now (see start); this account two minutes from now
    const late = h.db.createUser('lateadmin', 'hash', 'salt', Date.now() + 120_000)
    if (!late) throw new Error('user not created')
    const state = learnerState(100)
    expect(h.db.insertProgress(late.id, JSON.stringify(state), Date.now())).toBe(true)
    h.facts.onSaved(late.id, state, 1)
    expect(h.facts.rows()).toBe(3)

    const { body } = await report(h, teacher)
    expect(body.accounts).toMatchObject({ total: 2, synced: 2, excludedAdmins: 2 })
    expect(body.learners.accounts).toBe(2)
    expect(body.learners.lessons[POWER]).toMatchObject({ practiceStarted: 2, practiceFinished: 2 })
    expect(body.learners.mistakes).toEqual([[`${SKILL}:sign-slip`, 4, 2]])
  })

  it('shows score spreads once at least 5 accounts are in them', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    for (let i = 1; i <= 6; i++) await learner(h, `learner${i}`, 80)
    const { body } = await report(h, teacher)
    expect(body.learners.lessons[POWER].bestBands).toEqual([0, 0, 0, 0, 6, 0, 0])
    expect(body.learners.skills[SKILL]).toEqual([0, 0, 6, 0, 0])

    // one more account in another band: the whole spread is hidden, not just its cell (the other
    // cells and "finished 7" would give it back)
    await learner(h, 'learner7', 50)
    const after = (await report(h, teacher, '?fresh=1')).body
    expect(after.learners.lessons[POWER].practiceFinished).toBe(7)
    expect(after.learners.lessons[POWER].bestBands).toEqual([null, null, null, null, null, null, null])
  })

  it('never sends an anonymous score or mastery spread with a cell under 5, in the range or all time', async () => {
    const U2 = 'mcv4u.u2'
    const d0 = today()
    const rows: DayRow[] = [
      // one browser hands in the unit 2 timed test today
      [d0, 'test.done', U2, 50, 1],
      [d0, 'test.cat', `${U2}:KU`, 60, 1],
      [d0, 'test.answered', U2, 100, 1],
      [d0, 'exam.part', U2, 70, 1],
      [d0, 'mastery', SKILL, 4, 1],
      // enough finished sets in every band they fall in: shown
      [addDays(d0, -1), 'practice.done', POWER, 70, 6],
      [addDays(d0, -1), 'practice.done', POWER, 90, 5],
      // long ago: the all-time spread of unit 2 is 9 + 1, still hidden
      [addDays(d0, -45), 'test.done', U2, 80, 9],
    ]
    const h = await start(rows)
    const teacher = await signup(h, 'teacher')
    const find = (list: StatRow[], m: string, k: string) => list.filter((r) => r[0] === m && r[1] === k)

    const todayOnly = (await report(h, teacher, `?from=${d0}&to=${d0}`)).body
    expect(find(todayOnly.rows, 'test.done', U2)).toEqual([['test.done', U2, HIDDEN_BUCKET, 1]])
    expect(find(todayOnly.rows, 'test.cat', `${U2}:KU`)).toEqual([['test.cat', `${U2}:KU`, HIDDEN_BUCKET, 1]])
    expect(find(todayOnly.rows, 'exam.part', U2)).toEqual([['exam.part', U2, HIDDEN_BUCKET, 1]])
    expect(find(todayOnly.rows, 'mastery', SKILL)).toEqual([['mastery', SKILL, HIDDEN_BUCKET, 0]])
    // activity counts stay exact
    expect(find(todayOnly.rows, 'test.answered', U2)).toEqual([['test.answered', U2, 100, 1]])
    expect(todayOnly.daily['test.done']).toEqual([1])

    const month = (await report(h, teacher)).body
    expect(find(month.rows, 'practice.done', POWER).sort((a, b) => a[2] - b[2])).toEqual([
      ['practice.done', POWER, 70, 6],
      ['practice.done', POWER, 90, 5],
    ])
    expect(find(month.totals, 'test.done', U2)).toEqual([['test.done', U2, HIDDEN_BUCKET, 10]])

    for (const body of [todayOnly, month]) {
      for (const [metric, , bucket, n] of [...body.rows, ...body.totals]) {
        if (SPREAD_METRICS.includes(metric) && bucket !== HIDDEN_BUCKET) expect(n, metric).toBeGreaterThanOrEqual(5)
      }
    }
  })

  it('caps a junk account’s made-up ids, and the real figures stay the same', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    for (let i = 1; i <= 6; i++) await learner(h, `learner${i}`, 80)
    const junk = await signup(h, 'junk1')
    const state = junkState('a', 1_000)
    const res = await call(h, '/api/progress', { method: 'PUT', cookie: junk, body: { baseVersion: 0, state } })
    expect(res.status).toBe(200)

    const raw = await call(h, '/api/admin/analytics', { cookie: teacher })
    const text = await raw.text()
    const L = (JSON.parse(text) as AnalyticsReport).learners
    expect(L.accounts).toBe(7)
    expect(L.lessons[POWER]).toEqual(SIX_AT_80)
    expect(Object.keys(L.lessons)).toHaveLength(FACTS_MAX_LESSONS + 1)
    expect(Object.keys(L.skills)).toHaveLength(FACTS_MAX_SKILLS + 1)
    expect(L.mistakes[0]).toEqual([`${SKILL}:sign-slip`, 12, 6])
    expect(text.length).toBeLessThan(1_000_000)
    expect(h.warnings).toEqual([])
  })

  it('holds at most LEARNER_MAX_KEYS ids of each kind across accounts, and says once what was left out', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    for (let i = 1; i <= 6; i++) await learner(h, `learner${i}`, 80)
    // enough junk accounts, made after the real ones, to pass the cap on lessons and skills
    const accounts = Math.ceil(LEARNER_MAX_KEYS / FACTS_MAX_LESSONS) + 1
    for (let i = 0; i < accounts; i++) {
      const u = h.db.createUser(`junk${i}`, 'hash', 'salt', Date.now())
      if (!u) throw new Error('user not created')
      h.facts.onSaved(u.id, junkState(`b${i}`, 1_000), 1)
    }
    const { body } = await report(h, teacher)
    const L = body.learners
    expect(L.accounts).toBe(6 + accounts)
    expect(Object.keys(L.lessons)).toHaveLength(LEARNER_MAX_KEYS)
    expect(Object.keys(L.skills)).toHaveLength(LEARNER_MAX_KEYS)
    expect(L.lessons[POWER]).toEqual(SIX_AT_80)
    expect(L.mistakes[0]).toEqual([`${SKILL}:sign-slip`, 12, 6])
    expect(h.warnings).toHaveLength(1)
    expect(h.warnings[0]).toMatch(/at most 5000 ids of each kind; \d+ entries were left out/)
    expect(h.warnings[0]).not.toMatch(/junk|fake|mcv4u/)
    await report(h, teacher, '?fresh=1')
    expect(h.warnings).toHaveLength(1)
  })

  it('caches a range for 60 s', async () => {
    const h = await start(seededRows())
    const teacher = await signup(h, 'teacher')
    const first = await report(h, teacher)
    expect(first.res.headers.get('x-report-cache')).toBe('miss')
    await learner(h, 'learner1')
    const second = await report(h, teacher)
    expect(second.res.headers.get('x-report-cache')).toBe('hit')
    expect(second.body.generatedAt).toBe(first.body.generatedAt)
    expect(second.body.accounts.total).toBe(0)
    expect(h.store.calls.range).toBe(1)

    // another range is built on its own
    expect((await report(h, teacher, `?from=${addDays(today(), -6)}`)).res.headers.get('x-report-cache')).toBe('miss')
    expect(h.store.calls.range).toBe(2)

    h.shift.ms = 61_000
    const third = await report(h, teacher)
    expect(third.res.headers.get('x-report-cache')).toBe('miss')
    expect(third.body.accounts.total).toBe(1)
    expect(h.store.calls.range).toBe(3)
  })

  const cacheOf = async (h: Harness, cookie: string, query: string) => (await report(h, cookie, query)).res.headers.get('x-report-cache')

  it('keeps at most 8 ranges, dropping the oldest', async () => {
    const h = await start(seededRows())
    const teacher = await signup(h, 'teacher')
    const d = today()
    const range = (i: number) => `?from=${addDays(d, -i)}&to=${d}`
    for (let i = 0; i <= REPORT_CACHE_MAX; i++) expect(await cacheOf(h, teacher, range(i)), range(i)).toBe('miss')
    // the ninth range pushed the first out; the eight newest are kept
    expect(await cacheOf(h, teacher, range(REPORT_CACHE_MAX))).toBe('hit')
    expect(await cacheOf(h, teacher, range(1))).toBe('hit')
    expect(await cacheOf(h, teacher, range(0))).toBe('miss')
  })

  it('keeps the cache under its size, and never caches a report over half of it', async () => {
    const d = today()
    const oneDay = (i: number) => `?from=${addDays(d, -i)}&to=${addDays(d, -i)}`
    // how long a one-day report is, from a first server
    const probe = await start()
    const probeCookie = await signup(probe, 'teacher')
    const size = (await (await call(probe, `/api/admin/analytics${oneDay(0)}`, { cookie: probeCookie })).text()).length
    expect(size).toBeGreaterThan(500)

    // room for two such reports, not three: the oldest goes
    const h = await start([], ['teacher'], { cacheMaxBytes: Math.round(size * 2.5) })
    const teacher = await signup(h, 'teacher')
    for (const i of [1, 2, 3]) expect(await cacheOf(h, teacher, oneDay(i))).toBe('miss')
    expect(await cacheOf(h, teacher, oneDay(3))).toBe('hit')
    expect(await cacheOf(h, teacher, oneDay(2))).toBe('hit')
    expect(await cacheOf(h, teacher, oneDay(1))).toBe('miss')

    // a report over half the cache isn't kept at all
    const small = await start([], ['teacher'], { cacheMaxBytes: size })
    const cookie = await signup(small, 'teacher')
    expect(await cacheOf(small, cookie, oneDay(1))).toBe('miss')
    expect(await cacheOf(small, cookie, oneDay(1))).toBe('miss')
  })

  it('builds again for Refresh (fresh=1), at most once every 10 s', async () => {
    const h = await start(seededRows())
    const teacher = await signup(h, 'teacher')
    expect(await cacheOf(h, teacher, '')).toBe('miss')
    expect(await cacheOf(h, teacher, '')).toBe('hit')
    expect(await cacheOf(h, teacher, '?fresh=1')).toBe('miss')
    expect(await cacheOf(h, teacher, '?fresh=1')).toBe('hit') // too soon: answered from the cache
    h.shift.ms = 10_000
    expect(await cacheOf(h, teacher, '?fresh=1')).toBe('miss')
    expect(await cacheOf(h, teacher, '?fresh=yes')).toBe('hit')
    expect(h.store.calls.range).toBe(3)
  })

  it('answers 400 invalid_range for a bad range', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    const d = today()
    for (const q of [
      '?from=2026-11-10&to=2026-11-01',
      '?from=2026-02-30',
      '?to=tomorrow',
      `?from=${addDays(d, -400)}&to=${d}`,
      '?from=2026-11-01&from=2026-11-02',
      '?from=1999-01-01&to=1999-01-02',
    ]) {
      const res = await call(h, `/api/admin/analytics${q}`, { cookie: teacher })
      expect(res.status, q).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_range' })
    }
    const { res, body } = await report(h, teacher, `?from=${addDays(d, -399)}&to=${d}`)
    expect(res.status).toBe(200)
    expect(body.range.days).toHaveLength(400)
  })
})

describe('GET /api/admin/analytics/live and /series', () => {
  it('never caches the live report', async () => {
    const h = await start()
    const teacher = await signup(h, 'teacher')
    for (let i = 0; i < 2; i++) {
      const res = await call(h, '/api/admin/analytics/live', { cookie: teacher })
      expect(res.status).toBe(200)
      expect(await res.json()).toMatchObject({ windowSec: 120, onlineNow: 3, byPage: { lesson: 2, home: 1 }, startedAt: STARTED_AT })
    }
    expect(h.stats.calls.live).toBe(2)
  })

  it('answers one metric and key per day', async () => {
    const h = await start(seededRows())
    const teacher = await signup(h, 'teacher')
    const d = today()
    const res = await call(h, `/api/admin/analytics/series?metric=video.reach&key=${POWER}&from=${addDays(d, -6)}&to=${d}`, { cookie: teacher })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { days: string[]; buckets: Record<string, number[]> }
    expect(body.days).toHaveLength(7)
    expect(body.buckets).toEqual({ 0: [0, 0, 0, 0, 0, 0, 10], 50: [0, 0, 0, 0, 0, 0, 6], 90: [0, 0, 0, 0, 0, 4, 0] })

    const bad = async (q: string, error: string) => {
      const r = await call(h, `/api/admin/analytics/series?${q}`, { cookie: teacher })
      expect(r.status, q).toBe(400)
      expect(await r.json()).toEqual({ error })
    }
    await bad('metric=nope&key=', 'invalid_metric')
    await bad('key=home', 'invalid_metric')
    await bad('metric=page&key=nowhere', 'invalid_key')
    // score and mastery spreads day by day would undo the hiding: refused
    await bad('metric=test.done&key=mcv4u.u2', 'invalid_metric')
    await bad('metric=test.cat&key=mcv4u.u2:KU', 'invalid_metric')
    await bad(`metric=practice.done&key=${POWER}`, 'invalid_metric')
    await bad('metric=exam.part&key=mcv4u.u2', 'invalid_metric')
    await bad(`metric=mastery&key=${SKILL}`, 'invalid_metric')
    // what the dashboard asks for still answers
    for (const q of ['metric=visit.acct&key=', `metric=lesson.day&key=${POWER}`]) {
      expect((await call(h, `/api/admin/analytics/series?${q}`, { cookie: teacher })).status, q).toBe(200)
    }
    await bad(`metric=video.reach&key=${POWER}&from=2026-13-01`, 'invalid_range')
  })
})

describe('helpers', () => {
  it('parseRange', () => {
    const d = '2026-11-17'
    expect(parseRange({}, d)).toEqual({ from: '2026-10-19', to: d })
    expect(parseRange({ from: '2026-11-01' }, d)).toEqual({ from: '2026-11-01', to: d })
    expect(parseRange({ to: '2026-11-10' }, d)).toEqual({ from: '2026-10-12', to: '2026-11-10' })
    expect(parseRange({ from: '2026-11-17', to: '2026-11-17' }, d)).toEqual({ from: d, to: d })
    expect(parseRange({ from: ['2026-11-01'] }, d)).toBeNull()
    expect(parseRange({ from: '2026-11-1' }, d)).toBeNull()
  })

  it('suppressCells hides the whole spread when any cell holds 1 to 4', () => {
    const hidden = (n: number) => Array<null>(n).fill(null)
    expect(suppressCells([1, 2, 1])).toEqual(hidden(3)) // total under 5
    expect(suppressCells([0, 0, 0])).toEqual([0, 0, 0]) // nothing to hide
    expect(suppressCells([0, 6, 0])).toEqual([0, 6, 0])
    expect(suppressCells([5, 5])).toEqual([5, 5])
    expect(suppressCells([0, 6, 2, 7])).toEqual(hidden(4))
    expect(suppressCells([3, 4, 9])).toEqual(hidden(3))
    // the old rule showed [null, null, 10, 0, ...] next to "finished 12": each hidden cell was exactly 1
    expect(suppressCells([1, 1, 10, 0, 0, 0, 0])).toEqual(hidden(7))
    // skills add up to the accounts shown: [N - 3, 1, 1, 1, 0] pinned each hidden cell to 1
    expect(suppressCells([20, 1, 1, 1, 0])).toEqual(hidden(5))
  })

  it('SPREAD_METRICS are every score band metric and mastery', () => {
    expect(SPREAD_METRICS).toEqual([
      'challenge.done',
      'exam.cat',
      'exam.done',
      'exam.part',
      'mastery',
      'practice.done',
      'review.done',
      'skill.done',
      'test.cat',
      'test.done',
      'utest.done',
    ])
  })

  it('hideSmallSpreads keeps a spread whole or sends one hidden row for it', () => {
    const U2 = 'mcv4u.u2'
    const rows: StatRow[] = [
      ['page', 'lesson', 0, 3],
      ['test.done', U2, 50, 1],
      ['test.done', U2, 80, 9],
      ['test.cat', `${U2}:KU`, 60, 1],
      ['practice.done', POWER, 70, 6],
      ['practice.done', POWER, 90, 5],
      ['mastery', SKILL, 2, 1],
      ['mastery', SKILL, 3, 1],
      ['mastery', SKILL, 4, 1],
      ['exam.part', U2, 60, 2],
      ['test.answered', U2, 100, 1], // not a spread: exact
      ['video.reach', POWER, 50, 1],
    ]
    expect(hideSmallSpreads(rows)).toEqual([
      ['page', 'lesson', 0, 3],
      ['test.done', U2, HIDDEN_BUCKET, 10], // hand-ins stay counted
      ['test.cat', `${U2}:KU`, HIDDEN_BUCKET, 1],
      ['practice.done', POWER, 70, 6],
      ['practice.done', POWER, 90, 5],
      ['mastery', SKILL, HIDDEN_BUCKET, 0], // the sum of levels passed would give a level away
      ['exam.part', U2, HIDDEN_BUCKET, 2],
      ['test.answered', U2, 100, 1],
      ['video.reach', POWER, 50, 1],
    ])
    expect(HIDDEN_BUCKET).toBe(-1) // model.ts HIDDEN_BUCKET reads the same value
    // no cell of 1 to 4 is ever sent for a spread metric
    for (const [metric, , bucket, n] of hideSmallSpreads(rows)) {
      if (SPREAD_METRICS.includes(metric) && bucket !== HIDDEN_BUCKET) expect(n).toBeGreaterThanOrEqual(5)
    }
  })

  it('aggregateLearners builds cohorts from the facts days', () => {
    const monday = '2026-11-09'
    const cohorts = {
      weeks: [monday, '2026-11-16'],
      currentWeek: '2026-11-16',
      byWeek: new Map([[monday, [1, 2]]]),
      members: new Map([
        [1, new Set<string>()],
        [2, new Set<string>()],
      ]),
    }
    const facts = (days: string[]) => ({
      v: 1 as const,
      days,
      videos: {},
      practice: {},
      skillPractice: {},
      tests: {},
      exam: {},
      review: [0, 0] as [number, number],
      challenge: [0, 0] as [number, number],
      skills: {},
      mistakes: {},
    })
    const out = aggregateLearners(
      [
        { userId: 1, facts: facts(['2026-11-10', '2026-11-17']) },
        { userId: 2, facts: facts(['2026-11-11']) },
        { userId: 3, facts: facts(['2026-11-17']) },
      ],
      ['2026-11-16', '2026-11-17'],
      cohorts,
    )
    expect(out.accounts).toBe(3)
    expect(out.activeByDay).toEqual([0, 2])
    expect(out.cohorts).toEqual([
      { week: '2026-W46', signups: 2, active: [2, 1] },
      { week: '2026-W47', signups: 0, active: [0] },
    ])
  })

  it('aggregateLearners stays the same size however many junk accounts there are', () => {
    const days = [today()]
    const noCohorts = (): CohortInput => ({ weeks: [], currentWeek: mondayOf(today()), byWeek: new Map(), members: new Map() })
    const real: FactsRow[] = Array.from({ length: 6 }, (_, i) => ({ userId: i + 1, facts: asFacts(factsOf(learnerState(80))) }))
    const junk = (count: number, from: number): FactsRow[] =>
      Array.from({ length: count }, (_, i) => ({ userId: 100 + from + i, facts: asFacts(factsOf(junkState(`c${from + i}`, 1_000))) }))
    const few = junk(20, 0)
    const many = [...few, ...junk(20, 20)]

    const baseline = aggregateLearners(real, days, noCohorts())
    const droppedFew = noDroppedKeys()
    const withFew = aggregateLearners([...real, ...few], days, noCohorts(), { dropped: droppedFew })
    const droppedMany = noDroppedKeys()
    const withMany = aggregateLearners([...real, ...many], days, noCohorts(), { dropped: droppedMany })

    for (const out of [withFew, withMany]) {
      expect(Object.keys(out.lessons)).toHaveLength(LEARNER_MAX_KEYS)
      expect(Object.keys(out.skills)).toHaveLength(LEARNER_MAX_KEYS)
      // the real accounts' figures are untouched
      expect(out.lessons[POWER]).toEqual(baseline.lessons[POWER])
      expect(out.lessons[POWER]).toEqual(SIX_AT_80)
      expect(out.mistakes[0]).toEqual(baseline.mistakes[0])
    }
    // every lesson id past the cap is left out twice: once as a video, once as a practice set
    expect(droppedFew.lessons).toBe(2 * (1 + 20 * FACTS_MAX_LESSONS - LEARNER_MAX_KEYS))
    expect(droppedMany.lessons).toBe(2 * (1 + 40 * FACTS_MAX_LESSONS - LEARNER_MAX_KEYS))
    expect(droppedMany.skills).toBeGreaterThan(droppedFew.skills)
    // with these short ids it stays under half the report cache, so it is still cached. With ids at
    // the 120-character limit a flooded report reaches about 5 MB and is then rebuilt on every load,
    // not cached (docs/ANALYTICS.md section 4); memory stays bounded either way.
    expect(JSON.stringify(withMany).length).toBeLessThan(4_000_000)

    // once every kind is full, twice the junk accounts give the same size: bounded
    const flood: FactsRow[] = Array.from({ length: 120 }, (_, i) => ({ userId: 1_000 + i, facts: asFacts(factsOf(junkState(`d${i}`, 100))) }))
    const sizeOf = (rows: FactsRow[]) => {
      const out = aggregateLearners([...real, ...rows], days, noCohorts(), { maxKeys: 500 })
      for (const kind of [out.lessons, out.units, out.exam, out.skills]) expect(Object.keys(kind)).toHaveLength(500)
      expect(out.lessons[POWER]).toEqual(SIX_AT_80)
      return JSON.stringify(out).length
    }
    const sizeFew = sizeOf(flood.slice(0, 60))
    const sizeMany = sizeOf(flood)
    expect(sizeMany).toBeLessThan(sizeFew * 1.01)
  })
})
