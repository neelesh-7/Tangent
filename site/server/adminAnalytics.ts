/**
 * The admin analytics routes, mounted behind the admin gate through AdminOptions.mount (admin.ts),
 * so every one answers 404 when the admin list is empty, 403 cross-site or for other accounts and
 * 401 signed out:
 *
 * - GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD: the AnalyticsReport (contract.ts) for
 *   Eastern days `from` to `to`, inclusive. Default the last 30 days, at most RETENTION_DAYS days;
 *   anything else is 400 invalid_range. Cached 60 s, at most 8 ranges and 8 MB (node:sqlite
 *   blocks); `fresh=1` (the dashboard's Refresh) builds it again, at most once every 10 s.
 * - GET /api/admin/analytics/live: who is on the site now (stats.live()), never cached.
 * - GET /api/admin/analytics/series?metric=&key=&from=&to=: one metric and key per day. Score and
 *   mastery metrics (SPREAD_METRICS) are refused (400 invalid_metric): a day by day spread would
 *   undo the hiding below.
 *
 * Accounts under a name on the admin list (ADMIN_USERNAMES) are left out of every account figure.
 * A score, level or mastery spread with any cell from 1 to MIN_CELL - 1 is hidden whole, on the
 * server, before anything is sent: account spreads become all null (suppressCells), and an
 * anonymous spread (one metric and key in the range's counts or the all-time counts) becomes one
 * row [metric, key, HIDDEN_BUCKET, n] (hideSmallSpreads). Activity counts stay exact. Nothing here
 * returns a username, a user id or anything typed by a learner.
 *
 * The account-holder figures hold at most LEARNER_MAX_KEYS ids of each kind, so accounts saving
 * made-up ids can't grow a report without bound; what is left out is logged once (a count, no ids).
 */
import type { Request, Response } from 'express'
import type { SQLOutputValue, StatementSync } from 'node:sqlite'
import { dirname } from 'node:path'
import {
  BANDS,
  METRICS,
  MIN_CELL,
  RETENTION_DAYS,
  SERIES,
  keyOk,
  metricSpec,
  torontoDay,
  type AnalyticsReport,
  type SeriesName,
  type SeriesReport,
  type StatRow,
} from '../src/lib/stats/contract.ts'
import { ensureFactsTable, readFacts, type AccountFacts } from './accountFacts.ts'
import type { Db } from './db.ts'
import { sendError } from './http.ts'
import type { AccountFactsService, MountAdmin, Stats, StatsStore } from './statsTypes.ts'
import { defaultStatfs, type StatfsFn } from './uploads.ts'

/** Days in the default range (today and the 29 before). */
export const DEFAULT_RANGE_DAYS = 30
export const REPORT_CACHE_MS = 60_000
/** Most date ranges cached at once. */
export const REPORT_CACHE_MAX = 8
/** Most report text cached at once (characters, about bytes: the JSON is mostly ASCII); a report over half of it isn't cached. */
export const REPORT_CACHE_MAX_BYTES = 8 * 1024 * 1024
/** `?fresh=1` (the dashboard's Refresh) skips the cache at most this often. */
export const REPORT_FRESH_MS = 10_000
/** Above this many rows in the range or all-time counts, a warning is logged once: unexpected keys may be getting through. */
export const REPORT_ROWS_WARN = 50_000
/** Sign-up cohorts shown (ISO weeks, the current one last). */
export const COHORT_WEEKS = 12
/** Most common mistakes returned. */
export const TOP_MISTAKES = 100
/**
 * Most distinct ids of each kind (lessons, units, courses, skills, mistakes) the account-holder
 * figures hold. The course has 14 lessons, 3 units and 72 skills; a full course a few hundred ids.
 */
export const LEARNER_MAX_KEYS = 5_000

const DAY_MS = 86_400_000
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export interface AdminAnalyticsOptions {
  db: Db
  store: StatsStore
  stats: Stats
  facts: AccountFactsService
  now?: () => number
  /** free disk space where the database lives (default node:fs statfs) */
  statfs?: StatfsFn
  /** the report cache's size in characters (default REPORT_CACHE_MAX_BYTES; tests make it small) */
  cacheMaxBytes?: number
  /** default console.warn; never given counts, ids or anything a learner typed */
  logWarn?: (msg: string) => void
}

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------

/** UTC midnight of a real 'YYYY-MM-DD' day, or null. */
export function dayMs(day: string): number | null {
  const m = DAY_RE.exec(day)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const t = Date.UTC(y, mo - 1, d)
  const back = new Date(t)
  if (y < 2000 || y > 2999 || back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return t
}

const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

/** `day` moved by `n` calendar days. `day` must be valid. */
export function addDays(day: string, n: number): string {
  return dayOf((dayMs(day) ?? 0) + n * DAY_MS)
}

/** Every day from `from` to `to`, inclusive. */
export function daysFrom(from: string, to: string): string[] {
  const a = dayMs(from)
  const b = dayMs(to)
  if (a === null || b === null || b < a) return []
  const out: string[] = []
  for (let t = a; t <= b; t += DAY_MS) out.push(dayOf(t))
  return out
}

/** The Monday that starts the ISO week of `day`. */
export function mondayOf(day: string): string {
  const t = dayMs(day) ?? 0
  const dow = (new Date(t).getUTCDay() + 6) % 7
  return dayOf(t - dow * DAY_MS)
}

/**
 * The report range from the query: `from` and `to` are Eastern days, inclusive, at most
 * RETENTION_DAYS days apart. Missing `to` is today; missing `from` is DEFAULT_RANGE_DAYS before `to`.
 * Null when anything is malformed.
 */
export function parseRange(query: Record<string, unknown>, today: string): { from: string; to: string } | null {
  const rawFrom = query.from
  const rawTo = query.to
  if ((rawFrom !== undefined && typeof rawFrom !== 'string') || (rawTo !== undefined && typeof rawTo !== 'string')) return null
  const to = rawTo === undefined || rawTo === '' ? today : rawTo
  if (dayMs(to) === null) return null
  const from = rawFrom === undefined || rawFrom === '' ? addDays(to, -(DEFAULT_RANGE_DAYS - 1)) : rawFrom
  const a = dayMs(from)
  const b = dayMs(to)
  if (a === null || b === null || a > b) return null
  if ((b - a) / DAY_MS + 1 > RETENTION_DAYS) return null
  return { from, to }
}

// ---------------------------------------------------------------------------
// Suppression
// ---------------------------------------------------------------------------

/**
 * A spread (score bands, levels, mastery) with small cells hidden: when any cell holds 1 to min - 1,
 * every cell is null. Hiding only the small cells isn't enough: the total is shown next to the
 * spread (finished, handed in, accounts), and hidden cells of at least 1 that add up to what the
 * shown ones leave are each pinned down. All zeros stay zeros (nothing to hide). The dashboard
 * applies the same rule (src/admin/analytics/chartMath.ts suppress).
 */
export function suppressCells(cells: readonly number[], min: number = MIN_CELL): (number | null)[] {
  return cells.some((n) => n > 0 && n < min) ? cells.map(() => null) : [...cells]
}

/** The bucket of the row that stands for a hidden anonymous spread (src/admin/analytics/model.ts HIDDEN_BUCKET). */
export const HIDDEN_BUCKET = -1

const isBands = (b: readonly number[]): boolean => b.length === BANDS.length && b.every((v, i) => v === BANDS[i])

/**
 * Metrics whose buckets are a score band or a mastery level, so each key's buckets are a spread:
 * every `<area>.done`, `test.cat`, `exam.cat`, `exam.part` (score bands) and `mastery` (levels).
 */
export const SPREAD_METRICS: readonly string[] = [...Object.keys(METRICS).filter((m) => isBands(METRICS[m].buckets)), 'mastery'].sort()
const SPREADS = new Set(SPREAD_METRICS)

/**
 * Anonymous counts with every small spread hidden: the rows of one spread metric and key are kept
 * when every cell is 0 or at least `min`, and otherwise replaced by one row
 * [metric, key, HIDDEN_BUCKET, n]. n is how many were counted in the spread (hand-ins, finished sets:
 * activity counts, exact like the rest), except for mastery, where adding up the levels a browser
 * passed would give its level away, so n is 0. Other rows pass unchanged, in order.
 */
export function hideSmallSpreads(rows: readonly StatRow[], min: number = MIN_CELL): StatRow[] {
  /** metric → key → bucket → n */
  const spreads = new Map<string, Map<string, Map<number, number>>>()
  for (const [metric, key, bucket, n] of rows) {
    if (!SPREADS.has(metric)) continue
    let byKey = spreads.get(metric)
    if (!byKey) spreads.set(metric, (byKey = new Map()))
    let cells = byKey.get(key)
    if (!cells) byKey.set(key, (cells = new Map()))
    cells.set(bucket, (cells.get(bucket) ?? 0) + n)
  }
  /** metric → key → the row standing for its hidden spread, until it is sent */
  const hidden = new Map<string, Map<string, StatRow | null>>()
  for (const [metric, byKey] of spreads) {
    for (const [key, cells] of byKey) {
      const values = [...cells.values()]
      if (suppressCells(values, min).every((v) => v !== null)) continue
      let rowsOf = hidden.get(metric)
      if (!rowsOf) hidden.set(metric, (rowsOf = new Map()))
      rowsOf.set(key, [metric, key, HIDDEN_BUCKET, metric === 'mastery' ? 0 : values.reduce((a, b) => a + b, 0)])
    }
  }
  const out: StatRow[] = []
  for (const row of rows) {
    const rowsOf = hidden.get(row[0])
    if (!rowsOf?.has(row[1])) {
      out.push(row)
      continue
    }
    const marker = rowsOf.get(row[1])
    if (marker) out.push(marker) // in place of the spread's first row; the rest are left out
    rowsOf.set(row[1], null)
  }
  return out
}

// ---------------------------------------------------------------------------
// Account facts → learners
// ---------------------------------------------------------------------------

type Learners = AnalyticsReport['learners']

/** One account's facts. */
export interface FactsRow {
  facts: AccountFacts
  userId: number
}

const bandIndex = (band: number): number => (BANDS as readonly number[]).indexOf(band)

/** Entries left out of the account-holder figures because their kind already held LEARNER_MAX_KEYS ids. */
export interface DroppedKeys {
  lessons: number
  units: number
  exams: number
  skills: number
  mistakes: number
}

export const noDroppedKeys = (): DroppedKeys => ({ lessons: 0, units: 0, exams: 0, skills: 0, mistakes: 0 })

export interface AggregateOptions {
  /** most distinct ids of each kind (default LEARNER_MAX_KEYS) */
  maxKeys?: number
  /** counts entries left out once a kind is full (an account's id that isn't held yet) */
  dropped?: DroppedKeys
}

/** The entry for `id`, made when there is room: at most `max` entries, then new ids are counted in `drop` and skipped. */
function bounded<T>(map: Map<string, T>, max: number, make: () => T, drop: () => void): (id: string) => T | undefined {
  return (id) => {
    let v = map.get(id)
    if (v === undefined) {
      if (map.size >= max) {
        drop()
        return undefined
      }
      v = make()
      map.set(id, v)
    }
    return v
  }
}

/**
 * The account-holder figures from every account's facts (admins already left out). `days` is the
 * report range; `cohorts` are the sign-up weeks (Mondays) with their accounts, and its `members`
 * sets receive each cohort account's active weeks as the rows go by.
 *
 * Each kind of id holds at most `maxKeys` entries, the first seen (the report reads the oldest
 * accounts first), so a flood of accounts saving made-up ids can't grow the report without bound;
 * what is left out is counted in `dropped`.
 */
export function aggregateLearners(
  rows: Iterable<FactsRow>,
  days: readonly string[],
  cohorts: CohortInput,
  opts: AggregateOptions = {},
): Omit<Learners, 'partial'> {
  const maxKeys = opts.maxKeys ?? LEARNER_MAX_KEYS
  const dropped = opts.dropped ?? noDroppedKeys()
  const dayIdx = new Map(days.map((d, i) => [d, i]))
  const activeByDay = days.map(() => 0)
  let accounts = 0

  interface LessonAcc {
    videoReached: number[]
    watchSec: number
    practiceStarted: number
    practiceFinished: number
    practiceReached: number[]
    bands: number[]
  }
  const lessons = new Map<string, LessonAcc>()
  const lesson = bounded(
    lessons,
    maxKeys,
    (): LessonAcc => ({ videoReached: Array<number>(11).fill(0), watchSec: 0, practiceStarted: 0, practiceFinished: 0, practiceReached: [], bands: BANDS.map(() => 0) }),
    () => dropped.lessons++,
  )
  interface UnitAcc {
    t: { started: number; handedIn: number; timedOut: number; abandoned: number; bands: number[] }
    u: { started: number; finished: number }
  }
  const units = new Map<string, UnitAcc>()
  const unit = bounded(
    units,
    maxKeys,
    (): UnitAcc => ({ t: { started: 0, handedIn: 0, timedOut: 0, abandoned: 0, bands: BANDS.map(() => 0) }, u: { started: 0, finished: 0 } }),
    () => dropped.units++,
  )
  const exams = new Map<string, { started: number; handedIn: number; timedOut: number; bands: number[] }>()
  const exam = bounded(exams, maxKeys, () => ({ started: 0, handedIn: 0, timedOut: 0, bands: BANDS.map(() => 0) }), () => dropped.exams++)
  const review: [number, number] = [0, 0]
  const challenge: [number, number] = [0, 0]
  const skills = new Map<string, number[]>() // levels 1..4 at index 1..4
  const skill = bounded(skills, maxKeys, () => [0, 0, 0, 0, 0], () => dropped.skills++)
  const mistakes = new Map<string, [times: number, accounts: number]>()
  const mistake = bounded(mistakes, maxKeys, (): [number, number] => [0, 0], () => dropped.mistakes++)

  for (const { facts, userId } of rows) {
    accounts++
    const weeks = cohorts.members.get(userId)
    for (const d of facts.days) {
      const i = dayIdx.get(d)
      if (i !== undefined) activeByDay[i]++
      if (weeks) weeks.add(mondayOf(d))
    }

    for (const [id, [decile, , sec]] of Object.entries(facts.videos)) {
      const l = lesson(id)
      if (!l) continue
      const top = Math.max(0, Math.min(10, Math.floor(decile)))
      for (let k = 0; k <= top; k++) l.videoReached[k]++
      l.watchSec += Math.max(0, sec)
    }
    for (const [id, [started, finished, maxAnswered, best]] of Object.entries(facts.practice)) {
      const l = lesson(id)
      if (!l) continue
      if (started > 0) l.practiceStarted++
      if (finished > 0) l.practiceFinished++
      if (started > 0) {
        const top = Math.max(0, Math.min(99, Math.floor(maxAnswered)))
        while (l.practiceReached.length <= top) l.practiceReached.push(0)
        for (let k = 0; k <= top; k++) l.practiceReached[k]++
      }
      const b = bandIndex(best)
      if (finished > 0 && b !== -1) l.bands[b]++
    }
    for (const [id, row] of Object.entries(facts.tests)) {
      const u = unit(id)
      if (!u) continue
      if (row.t && row.t[0] > 0) {
        const [, handedIn, timedOut, best] = row.t
        u.t.started++
        if (handedIn > 0) u.t.handedIn++
        else u.t.abandoned++
        if (timedOut > 0) u.t.timedOut++
        const b = bandIndex(best)
        if (handedIn > 0 && b !== -1) u.t.bands[b]++
      }
      if (row.u && row.u[0] > 0) {
        u.u.started++
        if (row.u[1] > 0) u.u.finished++
      }
    }
    for (const [id, [started, handedIn, timedOut, best]] of Object.entries(facts.exam)) {
      if (started <= 0) continue
      const e = exam(id)
      if (!e) continue
      e.started++
      if (handedIn > 0) e.handedIn++
      if (timedOut > 0) e.timedOut++
      const b = bandIndex(best)
      if (handedIn > 0 && b !== -1) e.bands[b]++
    }
    if (facts.review[0] > 0) review[0]++
    if (facts.review[1] > 0) review[1]++
    if (facts.challenge[0] > 0) challenge[0]++
    if (facts.challenge[1] > 0) challenge[1]++
    for (const [id, rank] of Object.entries(facts.skills)) {
      const s = skill(id)
      if (s) s[rank]++
    }
    for (const [id, times] of Object.entries(facts.mistakes)) {
      const m = mistake(id)
      if (!m) continue
      m[0] += times
      m[1]++
    }
  }

  const out: Omit<Learners, 'partial'> = {
    accounts,
    activeByDay,
    lessons: {},
    units: {},
    exam: {},
    review,
    challenge,
    skills: {},
    mistakes: [...mistakes.entries()]
      .sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, TOP_MISTAKES)
      .map(([id, [times, n]]) => [id, times, n]),
    cohorts: [],
  }
  for (const [id, l] of lessons) {
    out.lessons[id] = {
      videoReached: l.videoReached,
      watchSec: l.watchSec,
      practiceStarted: l.practiceStarted,
      practiceFinished: l.practiceFinished,
      practiceReached: l.practiceReached,
      bestBands: suppressCells(l.bands),
    }
  }
  for (const [id, u] of units) {
    out.units[id] = { timed: { ...u.t, bands: suppressCells(u.t.bands) }, untimed: u.u }
  }
  for (const [id, e] of exams) out.exam[id] = { ...e, bands: suppressCells(e.bands) }
  for (const [id, s] of skills) {
    const reached = s[1] + s[2] + s[3] + s[4]
    s[0] = Math.max(0, accounts - reached) // not started
    out.skills[id] = suppressCells(s)
  }
  out.cohorts = cohorts.weeks.map((week) => {
    const members = cohorts.byWeek.get(week) ?? []
    const span = Math.max(0, Math.round(((dayMs(cohorts.currentWeek) ?? 0) - (dayMs(week) ?? 0)) / (7 * DAY_MS)))
    const active = Array.from({ length: span + 1 }, (_, w) => {
      const monday = addDays(week, 7 * w)
      return members.filter((id) => cohorts.members.get(id)?.has(monday)).length
    })
    return { week: isoWeekLabel(week), signups: members.length, active }
  })
  return out
}

/** Sign-up cohorts: the weeks (Mondays, oldest first) and which accounts signed up in each. */
export interface CohortInput {
  weeks: string[]
  currentWeek: string
  byWeek: Map<string, number[]>
  /** userId → Mondays of the weeks it was active in (filled by aggregateLearners) */
  members: Map<number, Set<string>>
}

/** '2026-11-16' (a Monday) → '2026-W47'. */
function isoWeekLabel(monday: string): string {
  const t = (dayMs(monday) ?? 0) + 3 * DAY_MS // that week's Thursday
  const year = new Date(t).getUTCFullYear()
  const week = 1 + Math.floor((t - Date.UTC(year, 0, 1)) / (7 * DAY_MS))
  return `${year}-W${String(week).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// The routes
// ---------------------------------------------------------------------------

const toNum = (v: SQLOutputValue | undefined): number => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : 0)

/** The series names grouped by stored metric: metric → [name, bucket or null for every bucket]. */
const SERIES_BY_METRIC = (() => {
  const map = new Map<string, [SeriesName, number | null][]>()
  for (const name of SERIES) {
    const i = name.indexOf(':')
    const metric = i === -1 ? name : name.slice(0, i)
    const bucket = i === -1 ? null : Number(name.slice(i + 1))
    const list = map.get(metric) ?? []
    list.push([name, bucket])
    map.set(metric, list)
  }
  return map
})()

export function createAdminAnalytics(opts: AdminAnalyticsOptions): MountAdmin {
  const { db, store, stats, facts } = opts
  const now = opts.now ?? Date.now
  const statfs = opts.statfs ?? defaultStatfs
  const cacheMaxBytes = opts.cacheMaxBytes ?? REPORT_CACHE_MAX_BYTES
  const logWarn = opts.logWarn ?? ((msg: string) => console.warn(msg))
  const sqlite = db.sqlite
  ensureFactsTable(sqlite)

  /** user ids are passed as a JSON array, so one statement serves any admin list */
  const NOT_ADMIN = (col: string) => `${col} NOT IN (SELECT value FROM json_each(?))`
  const q = {
    users: sqlite.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${NOT_ADMIN('id')}`),
    createdBetween: sqlite.prepare(`SELECT id, created_at FROM users WHERE created_at >= ? AND created_at < ? AND ${NOT_ADMIN('id')}`),
    synced: sqlite.prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(updated_at >= ?), 0) AS a7, COALESCE(SUM(updated_at >= ?), 0) AS a30
       FROM progress WHERE ${NOT_ADMIN('user_id')}`,
    ),
    signedIn: sqlite.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM sessions WHERE expires_at > ? AND ${NOT_ADMIN('user_id')}`),
    /** oldest accounts first, so ids saved before a flood of new accounts keep their place (aggregateLearners) */
    facts: sqlite.prepare(`SELECT user_id, facts FROM account_facts WHERE ${NOT_ADMIN('user_id')} ORDER BY user_id`),
    jobs: sqlite.prepare('SELECT status, COUNT(*) AS n FROM lesson_jobs GROUP BY status'),
    pageCount: sqlite.prepare('PRAGMA page_count'),
    pageSize: sqlite.prepare('PRAGMA page_size'),
    dbFile: sqlite.prepare('PRAGMA database_list'),
  } satisfies Record<string, StatementSync>

  /** date range → a built report, oldest first; bounded by REPORT_CACHE_MAX entries and cacheMaxBytes */
  const cache = new Map<string, { at: number; body: string }>()
  let cachedBytes = 0
  let lastFresh = Number.NEGATIVE_INFINITY
  let warnedRows = false
  let warnedKeys = false

  function uncache(key: string): void {
    const hit = cache.get(key)
    if (!hit) return
    cachedBytes -= hit.body.length
    cache.delete(key)
  }

  /** Keeps a report for REPORT_CACHE_MS, dropping expired ones, then the oldest, to stay in bounds. */
  function remember(key: string, at: number, body: string): void {
    uncache(key)
    for (const [k, v] of cache) if (at - v.at >= REPORT_CACHE_MS || at < v.at) uncache(k)
    if (body.length > cacheMaxBytes / 2) return
    for (const k of cache.keys()) {
      if (cache.size < REPORT_CACHE_MAX && cachedBytes + body.length <= cacheMaxBytes) break
      uncache(k)
    }
    cache.set(key, { at, body })
    cachedBytes += body.length
  }

  return (router, { listedAt }) => {
    /** Accounts under a listed admin name (made before or after the listing). */
    function adminIds(): number[] {
      const ids: number[] = []
      for (const name of listedAt.keys()) {
        const user = db.findUserByUsername(name)
        if (user) ids.push(user.id)
      }
      return ids
    }

    async function diskFree(): Promise<number | null> {
      try {
        const main = q.dbFile.all().find((r) => r.name === 'main')
        const file = typeof main?.file === 'string' ? main.file : ''
        if (file === '') return null
        const s = await statfs(dirname(file))
        const free = Number(s.bavail) * Number(s.bsize)
        return Number.isFinite(free) ? free : null
      } catch {
        return null
      }
    }

    async function build(from: string, to: string): Promise<AnalyticsReport> {
      const t = now()
      try {
        stats.flush() // counts still in memory, so the report is up to the minute
      } catch {
        // a failed flush is retried by the ingest; report what is stored
      }
      const days = daysFrom(from, to)
      const dayIdx = new Map(days.map((d, i) => [d, i]))
      const adminList = adminIds()
      const admins = JSON.stringify(adminList)

      // Anonymous counts
      const rangeRows: StatRow[] = store.range(from, to)
      const allTime: StatRow[] = store.totals()
      if (!warnedRows && Math.max(rangeRows.length, allTime.length) > REPORT_ROWS_WARN) {
        warnedRows = true
        logWarn(
          `[tangent] analytics: ${Math.max(rangeRows.length, allTime.length)} count rows in one report (more than ${REPORT_ROWS_WARN}); ` +
            'unexpected keys may be getting through, so check the new-key cap in stats.ts',
        )
      }
      // small score and mastery spreads never leave the server
      const rows = hideSmallSpreads(rangeRows)
      const totals = hideSmallSpreads(allTime)
      const daily = Object.fromEntries(SERIES.map((name) => [name, days.map(() => 0)])) as Record<SeriesName, number[]>
      for (const [day, metric, bucket, n] of store.series(from, to, [...SERIES_BY_METRIC.keys()])) {
        const i = dayIdx.get(day)
        if (i === undefined) continue
        for (const [name, b] of SERIES_BY_METRIC.get(metric) ?? []) if (b === null || b === bucket) daily[name][i] += n
      }
      const hours = Array<number>(24).fill(0)
      for (const [metric, , bucket, n] of rows) if (metric === 'page.hour' && bucket >= 0 && bucket < 24) hours[bucket] += n

      // Unique browsers today, this week and this month, and the period before each
      const today = torontoDay(t)
      const yesterday = addDays(today, -1)
      const week = mondayOf(today)
      const lastWeek = addDays(week, -7)
      const month = `${today.slice(0, 8)}01`
      const lastMonth = `${addDays(month, -1).slice(0, 8)}01`
      const uniques = { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 }
      for (const [day, metric, , n] of store.series(lastMonth < lastWeek ? lastMonth : lastWeek, today, ['visit.day', 'visit.week', 'visit.month'])) {
        if (metric === 'visit.day') {
          if (day === today) uniques.today += n
          else if (day === yesterday) uniques.yesterday += n
        } else if (metric === 'visit.week') {
          if (day >= week) uniques.thisWeek += n
          else if (day >= lastWeek) uniques.lastWeek += n
        } else if (metric === 'visit.month') {
          if (day >= month) uniques.thisMonth += n
          else if (day >= lastMonth) uniques.lastMonth += n
        }
      }

      // Accounts (server tables)
      const perDay = days.map(() => 0)
      let createdInRange = 0
      const lo = (dayMs(from) ?? 0) - DAY_MS
      const hi = (dayMs(to) ?? 0) + 2 * DAY_MS
      for (const r of q.createdBetween.iterate(lo, hi, admins)) {
        const i = dayIdx.get(torontoDay(toNum(r.created_at)))
        if (i === undefined) continue
        perDay[i]++
        createdInRange++
      }
      const synced = q.synced.get(t - 7 * DAY_MS, t - 30 * DAY_MS, admins)

      // Sign-up cohorts: the last COHORT_WEEKS ISO weeks
      const currentWeek = mondayOf(today)
      const weeks = Array.from({ length: COHORT_WEEKS }, (_, i) => addDays(currentWeek, -7 * (COHORT_WEEKS - 1 - i)))
      const cohorts: CohortInput = { weeks, currentWeek, byWeek: new Map(), members: new Map() }
      for (const r of q.createdBetween.iterate((dayMs(weeks[0]) ?? 0) - DAY_MS, t + DAY_MS, admins)) {
        const monday = mondayOf(torontoDay(toNum(r.created_at)))
        if (monday < weeks[0]) continue
        const id = toNum(r.id)
        const list = cohorts.byWeek.get(monday) ?? []
        list.push(id)
        cohorts.byWeek.set(monday, list)
        cohorts.members.set(id, new Set())
      }

      // Account facts, one row at a time
      function* factRows(): Generator<FactsRow> {
        for (const r of q.facts.iterate(admins)) {
          const f = readFacts(typeof r.facts === 'string' ? r.facts : '')
          if (f) yield { facts: f, userId: toNum(r.user_id) }
        }
      }
      const dropped = noDroppedKeys()
      const learners = aggregateLearners(factRows(), days, cohorts, { dropped })
      const left = dropped.lessons + dropped.units + dropped.exams + dropped.skills + dropped.mistakes
      if (!warnedKeys && left > 0) {
        warnedKeys = true
        logWarn(
          `[tangent] analytics: account figures hold at most ${LEARNER_MAX_KEYS} ids of each kind; ${left} entries were left out ` +
            `(lessons ${dropped.lessons}, units ${dropped.units}, exams ${dropped.exams}, skills ${dropped.skills}, mistakes ${dropped.mistakes}). ` +
            'Accounts may be saving made-up ids',
        )
      }
      const lagging = facts.lagging()

      const jobs: Record<string, number> = {}
      for (const r of q.jobs.all()) jobs[typeof r.status === 'string' ? r.status : 'unknown'] = toNum(r.n)
      const mem = process.memoryUsage()

      return {
        v: 1,
        generatedAt: t,
        range: { from, to, days },
        firstDay: store.firstDay(),
        rows,
        totals,
        daily,
        hours,
        uniques,
        accounts: {
          total: toNum(q.users.get(admins)?.n),
          createdInRange,
          perDay,
          synced: toNum(synced?.n),
          active7: toNum(synced?.a7),
          active30: toNum(synced?.a30),
          signedInNow: toNum(q.signedIn.get(t, admins)?.n),
          excludedAdmins: adminList.length,
        },
        learners: { ...learners, partial: lagging > 0 },
        system: {
          uptimeSec: Math.round(process.uptime()),
          rssBytes: mem.rss,
          heapUsedBytes: mem.heapUsed,
          dbBytes: toNum(q.pageCount.get()?.page_count) * toNum(q.pageSize.get()?.page_size),
          statsDailyRows: store.rowCount(),
          factsRows: facts.rows(),
          factsLagging: lagging,
          diskFreeBytes: await diskFree(),
          ingest: stats.ingest(),
          jobs,
        },
      }
    }

    function sendJson(res: Response, body: string): void {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.send(body)
    }

    router.get('/analytics', async (req: Request, res: Response) => {
      const t = now()
      const range = parseRange(req.query as Record<string, unknown>, torontoDay(t))
      if (!range) return sendError(res, 400, 'invalid_range')
      const key = `${range.from}|${range.to}`
      // Refresh asks for a new build; allowed once every REPORT_FRESH_MS, so it can't be used to load the server
      const fresh = req.query.fresh === '1' && (t - lastFresh >= REPORT_FRESH_MS || t < lastFresh)
      if (fresh) lastFresh = t
      const hit = cache.get(key)
      if (!fresh && hit && t - hit.at < REPORT_CACHE_MS && t >= hit.at) {
        res.setHeader('X-Report-Cache', 'hit')
        return sendJson(res, hit.body)
      }
      let body: string
      try {
        body = JSON.stringify(await build(range.from, range.to))
      } catch {
        return sendError(res, 500, 'report_failed')
      }
      remember(key, t, body)
      res.setHeader('X-Report-Cache', 'miss')
      sendJson(res, body)
    })

    router.get('/analytics/live', (_req, res) => {
      try {
        sendJson(res, JSON.stringify(stats.live()))
      } catch {
        sendError(res, 500, 'report_failed')
      }
    })

    router.get('/analytics/series', (req, res) => {
      const query = req.query as Record<string, unknown>
      const range = parseRange(query, torontoDay(now()))
      if (!range) return sendError(res, 400, 'invalid_range')
      const metric = query.metric
      const spec = typeof metric === 'string' ? metricSpec(metric) : undefined
      // a score or mastery spread day by day would undo hideSmallSpreads
      if (typeof metric !== 'string' || !spec || SPREADS.has(metric)) return sendError(res, 400, 'invalid_metric')
      const key = query.key ?? ''
      if (typeof key !== 'string' || !keyOk(spec.key, key)) return sendError(res, 400, 'invalid_key')
      const days = daysFrom(range.from, range.to)
      const dayIdx = new Map(days.map((d, i) => [d, i]))
      const out: SeriesReport = { days, buckets: {} }
      try {
        for (const [day, bucket, n] of store.keySeries(metric, key, range.from, range.to)) {
          const i = dayIdx.get(day)
          if (i === undefined) continue
          const list = (out.buckets[bucket] ??= days.map(() => 0))
          list[i] += n
        }
      } catch {
        return sendError(res, 500, 'report_failed')
      }
      sendJson(res, JSON.stringify(out))
    })
  }
}
