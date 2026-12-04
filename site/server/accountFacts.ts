/**
 * Account facts: a small per-account summary of saved progress (about 1 to 5 KB), used for the
 * exact account-holder figures in the admin analytics (adminAnalytics.ts). One row per account in
 * `account_facts`, keyed by user id only: no username, no answers, no notes and no free text.
 * Keys are lesson, unit, course, skill and misconception ids (src/lib/stats/contract.ts ID_RE).
 *
 * - `onSaved` runs after a successful progress save (progress.ts), at most once per account every
 *   5 minutes, from the already-cleaned state. It never throws into the save. A save it skips
 *   schedules a catch-up backfill 5 minutes later, so a study session's last save shows within
 *   minutes rather than at the next hourly pass.
 * - `backfill` (hourly and shortly after start, from index.ts) builds facts that are missing or
 *   older than the saved progress: up to BACKFILL_BUDGET accounts per call, read BACKFILL_ROWS ids
 *   at a time, each account on its own setImmediate, so only one parsed state is in memory at a
 *   time. When the budget runs out with accounts still lagging, another call follows 5 minutes later.
 *
 * `factsOf` is pure and defensive: anything malformed is skipped, and a state that isn't a progress
 * state at all gives `{}`. An id is kept only when it fits ID_RE for its kind, and at most
 * FACTS_MAX_LESSONS, FACTS_MAX_SKILLS, FACTS_MAX_UNITS, FACTS_MAX_COURSES and FACTS_MAX_MISTAKES of
 * each kind per account, so an account saving made-up ids keeps its facts small. It imports nothing
 * from src/ but the stats contract.
 *
 * The days with activity come from the times in the state: answers, sets and tests, skills, each
 * video's last update and every day it was played on (VideoProgress.days, from Dec 2026), so a day
 * spent only watching still counts after the video plays again later. A state saved before then has
 * no played days and counts as before. At most FACTS_VIDEO_DAYS_READ played days are read per video
 * and FACTS_VIDEO_DAYS_TOTAL per account.
 */
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import { ID_RE, MAX_KEY_LENGTH, scoreBand, torontoDay } from '../src/lib/stats/contract.ts'
import type { Db } from './db.ts'
import type { AccountFactsService } from './statsTypes.ts'

export const FACTS_VERSION = 1
/** Eastern days with activity kept per account (the newest). */
export const FACTS_DAYS = 120
/** A save builds facts at most this often per account; a catch-up backfill this long after a skipped save does the rest. */
export const FACTS_THROTTLE_MS = 5 * 60_000
/** Account ids read from the database at a time during a backfill. */
export const BACKFILL_ROWS = 20
/** Most accounts one backfill call rebuilds (at about 10 to 50 ms each, under half a minute of work). */
export const BACKFILL_BUDGET = 500
/** A catch-up that finds a backfill already running tries again this much later. */
const CATCH_UP_RETRY_MS = 30_000
/** Most mistakes kept per account (the most frequent). */
export const FACTS_MAX_MISTAKES = 200
/*
 * Most entries kept per account for each kind of id, sized from the published course (1 course, 3
 * units, 14 lessons and 72 skills now; a whole course about 10 units, 60 lessons and 400 skills)
 * with room for several courses. An account saving made-up ids keeps at most these, so its facts
 * stay small (and adminAnalytics.ts also caps the ids across accounts).
 */
/** Lessons, for videos and for lesson practice. */
export const FACTS_MAX_LESSONS = 400
/** Skills, for levels and for skill practice. */
export const FACTS_MAX_SKILLS = 600
/** Units (unit tests). */
export const FACTS_MAX_UNITS = 60
/** Courses (exams). */
export const FACTS_MAX_COURSES = 10
/**
 * Played days read per video at most, the last ones in the record. The app keeps as many
 * (src/lib/progress/videoDays.ts MAX_VIDEO_DAYS) and saves them oldest first, so these are the newest.
 */
export const FACTS_VIDEO_DAYS_READ = 1_000
/** Played days read per account at most, over all its videos: years of watching every lesson. */
export const FACTS_VIDEO_DAYS_TOTAL = 20_000
/** Throttle marks kept in memory before old ones are dropped. */
const THROTTLE_KEEP = 10_000
/** Times before this are not real activity (Tangent started in 2026). */
const EARLIEST_MS = Date.UTC(2024, 0, 1)
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000
/** A day key, 'YYYY-MM-DD' (stored facts days, and the days a video was played on). */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Level ranks: 0 not started, 1 attempted, 2 familiar, 3 proficient, 4 mastered. */
export type LevelRank = 0 | 1 | 2 | 3 | 4
const LEVEL_RANK: Record<string, LevelRank> = { 'not-started': 0, attempted: 1, familiar: 2, proficient: 3, mastered: 4 }

/**
 * What is kept per account. Counts are sessions; a band is a score band (contract BANDS) or -1 when
 * nothing was finished; a quartile is 0, 25, 50, 75 or 100, or -1.
 */
export interface AccountFacts {
  v: 1
  /** Eastern days with any activity, oldest first, the newest FACTS_DAYS */
  days: string[]
  /** lessonId → [furthest tenth reached 0..10, completed 0|1, seconds watched] (only videos actually played) */
  videos: Record<string, [decile: number, completed: number, watchedSec: number]>
  /** lessonId → lesson practice sets [started, finished, most questions answered in one set (≤ 99), best band] */
  practice: Record<string, [started: number, finished: number, maxAnswered: number, bestBand: number]>
  /** skillId → skill practice [started, finished] */
  skillPractice: Record<string, [started: number, finished: number]>
  /** unitId → timed test t and untimed test u */
  tests: Record<
    string,
    {
      t?: [started: number, handedIn: number, timedOut: number, bestBand: number, answeredQuartile: number]
      u?: [started: number, finished: number, maxAnswered: number]
    }
  >
  /** courseId → the exam [started, handed in, timed out, best band] */
  exam: Record<string, [started: number, handedIn: number, timedOut: number, bestBand: number]>
  review: [started: number, finished: number]
  challenge: [started: number, finished: number]
  /** skillId → level rank, only skills attempted or better */
  skills: Record<string, LevelRank>
  /** `<skillId>:<misconceptionId>` → times made */
  mistakes: Record<string, number>
}

/** A malformed state gives this: nothing to count. */
export type NoFacts = Record<string, never>

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const count = (v: unknown): number => {
  const n = finite(v)
  return n !== null && n > 0 ? Math.floor(n) : 0
}
const okKey = (re: RegExp, v: unknown): v is string => typeof v === 'string' && v.length <= MAX_KEY_LENGTH && re.test(v)

/** The session's score in percent, as the site shows it (selectors.ts sessionScorePct), or null. */
function scorePct(s: Obj): number | null {
  const marks = s.marks
  if (isObj(marks)) {
    const earned = finite(marks.earned)
    const possible = finite(marks.possible)
    if (earned !== null && possible !== null && possible > 0) return Math.round((earned / possible) * 100)
  }
  const total = finite(s.total) ?? 0
  if (total <= 0) return null
  if (s.mode === 'practice' && s.bonusRedeemed === true) return 100
  return Math.round(((finite(s.correct) ?? 0) / total) * 100)
}

/** A blank answer or "Show me how" (selectors.ts isBlankAttempt). */
function isBlankAttempt(a: Obj): boolean {
  const parts = a.parts
  return (
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.every((p) => isObj(p) && (p.generic === 'blank' || (p.correct !== true && (p.response === null || p.response === undefined))))
  )
}

/** The entry for a key of `map`, made while the map holds fewer than `max`; a new key after that gets undefined. */
function capped<T>(map: Record<string, T>, max: number): (key: string, make: () => T) => T | undefined {
  let size = Object.keys(map).length
  return (key, make) => {
    if (Object.hasOwn(map, key)) return map[key]
    if (size >= max) return undefined
    const v = make()
    map[key] = v
    size++
    return v
  }
}

/** `<skillId>:<misconceptionId>`, both well-formed. */
function mistakeKeyOk(key: string): boolean {
  const i = key.indexOf(':')
  return i > 0 && key.length <= MAX_KEY_LENGTH && ID_RE.skill.test(key.slice(0, i)) && ID_RE.misconception.test(key.slice(i + 1))
}

/**
 * The facts of one saved progress state (progress.ts sanitizeProgressState output, or a stored
 * state). Pure: `now` only bounds which times count as real. Never throws; a value that isn't a
 * progress state gives `{}`.
 */
export function factsOf(state: unknown, now: number = Date.now()): AccountFacts | NoFacts {
  try {
    return build(state, now)
  } catch {
    return {}
  }
}

function build(state: unknown, now: number): AccountFacts | NoFacts {
  if (!isObj(state) || state.schemaVersion !== 1) return {}
  const { attempts, sessions } = state
  if (!Array.isArray(attempts) || !Array.isArray(sessions)) return {}
  const videos = isObj(state.videos) ? state.videos : {}
  const skills = isObj(state.skills) ? state.skills : {}

  const out: AccountFacts = {
    v: 1,
    days: [],
    videos: {},
    practice: {},
    skillPractice: {},
    tests: {},
    exam: {},
    review: [0, 0],
    challenge: [0, 0],
    skills: {},
    mistakes: {},
  }
  const video = capped(out.videos, FACTS_MAX_LESSONS)
  const practice = capped(out.practice, FACTS_MAX_LESSONS)
  const skillPractice = capped(out.skillPractice, FACTS_MAX_SKILLS)
  const test = capped(out.tests, FACTS_MAX_UNITS)
  const exam = capped(out.exam, FACTS_MAX_COURSES)
  const level = capped(out.skills, FACTS_MAX_SKILLS)

  // Eastern days with activity; offsets are whole hours, so one lookup per hour is exact
  const latest = now + 2 * DAY_MS
  const dayOfHour = new Map<number, string>()
  const days = new Set<string>()
  const noteDay = (v: unknown) => {
    const t = finite(v)
    if (t === null || t < EARLIEST_MS || t > latest) return
    const hour = Math.floor(t / HOUR_MS)
    let day = dayOfHour.get(hour)
    if (day === undefined) {
      day = torontoDay(t)
      dayOfHour.set(hour, day)
    }
    days.add(day)
  }
  // The days a video was played on: a day key with the last time played that day and the seconds
  // played (videoDays.ts coerceVideoDays keeps the same). Its Eastern day comes from the time, like
  // every other day here; the key is the day on the device that played it.
  let videoDaysLeft = FACTS_VIDEO_DAYS_TOTAL
  const noteVideoDays = (v: unknown) => {
    if (!isObj(v) || videoDaysLeft <= 0) return
    const keys = Object.keys(v)
    const from = Math.max(0, keys.length - Math.min(FACTS_VIDEO_DAYS_READ, videoDaysLeft))
    videoDaysLeft -= keys.length - from
    for (let i = from; i < keys.length; i++) {
      const d = v[keys[i]]
      if (DAY_RE.test(keys[i]) && isObj(d) && (finite(d.sec) ?? 0) > 0) noteDay(d.at)
    }
  }

  // Answers: their days, and which ones were left blank (for the answered share of a timed test)
  const blank = new Set<string>()
  for (const a of attempts) {
    if (!isObj(a)) continue
    noteDay(a.ts)
    if (typeof a.id === 'string' && isBlankAttempt(a)) blank.add(a.id)
  }

  for (const [lessonId, raw] of Object.entries(videos)) {
    if (!isObj(raw) || !okKey(ID_RE.lesson, lessonId)) continue
    noteDay(raw.updatedAt)
    noteVideoDays(raw.days)
    const max = Math.max(0, finite(raw.maxWatchedSec) ?? 0)
    const watched = Math.max(0, finite(raw.watchedSec) ?? 0)
    const completed = raw.completed === true
    if (max <= 0 && watched <= 0 && !completed) continue // opened, never played
    const duration = finite(raw.durationSec) ?? 0
    let decile = duration > 0 ? Math.floor(Math.min(1, max / duration) * 10 + 1e-9) : 0
    if (completed) decile = Math.max(decile, 9) // the site's 90 % rule
    video(lessonId, () => [decile, completed ? 1 : 0, Math.round(watched)])
  }

  for (const s of sessions) {
    if (!isObj(s) || typeof s.mode !== 'string') continue
    noteDay(s.startedAt)
    noteDay(s.finishedAt)
    const finished = finite(s.finishedAt) !== null
    const ids = Array.isArray(s.attemptIds) ? s.attemptIds : []
    const answered = Math.min(99, ids.length)
    const pct = finished ? scorePct(s) : null
    const band = pct === null ? -1 : scoreBand(pct)
    const scope = isObj(s.scope) && typeof s.scope.kind === 'string' ? s.scope : null
    const scopeId = scope?.id

    switch (s.mode) {
      case 'practice': {
        if (scope?.kind === 'skill') {
          if (!okKey(ID_RE.skill, scopeId)) break
          const row = skillPractice(scopeId, (): [number, number] => [0, 0])
          if (!row) break
          row[0]++
          if (finished) row[1]++
          break
        }
        if (!okKey(ID_RE.lesson, s.lessonId)) break
        const row = practice(s.lessonId, (): [number, number, number, number] => [0, 0, 0, -1])
        if (!row) break
        row[0]++
        if (finished) row[1]++
        row[2] = Math.max(row[2], answered)
        row[3] = Math.max(row[3], band)
        break
      }
      case 'unit-test': {
        if (scope?.kind !== 'unit' || !okKey(ID_RE.unit, scopeId)) break
        const unit = test(scopeId, () => ({}))
        if (!unit) break
        if (s.variant === 'untimed') {
          const u = (unit.u ??= [0, 0, 0])
          u[0]++
          if (finished) u[1]++
          u[2] = Math.max(u[2], answered)
          break
        }
        const t = (unit.t ??= [0, 0, 0, -1, -1])
        t[0]++
        if (s.timedOut === true) t[2]++
        if (finished) {
          t[1]++
          t[3] = Math.max(t[3], band)
          // the answered share at hand-in; answers trimmed from the history were right, so not blank
          const total = Math.max(count(s.total), ids.length)
          const done = ids.filter((id) => !(typeof id === 'string' && blank.has(id))).length
          const quartile = total > 0 ? Math.floor((done / total) * 4 + 1e-9) * 25 : 0
          t[4] = Math.max(t[4], Math.min(100, quartile))
        }
        break
      }
      case 'exam': {
        if (scope?.kind !== 'course' || !okKey(ID_RE.course, scopeId)) break
        const row = exam(scopeId, (): [number, number, number, number] => [0, 0, 0, -1])
        if (!row) break
        row[0]++
        if (finished) {
          row[1]++
          row[3] = Math.max(row[3], band)
        }
        if (s.timedOut === true) row[2]++
        break
      }
      case 'review':
        out.review[0]++
        if (finished) out.review[1]++
        break
      case 'challenge':
        out.challenge[0]++
        if (finished) out.challenge[1]++
        break
      default:
        // old lesson quizzes and modes from a newer app version are not counted
        break
    }
  }

  const mistakes: [string, number][] = []
  for (const [skillId, raw] of Object.entries(skills)) {
    if (!isObj(raw) || !okKey(ID_RE.skill, skillId)) continue
    noteDay(raw.lastSeen)
    const rank = typeof raw.level === 'string' && Object.hasOwn(LEVEL_RANK, raw.level) ? LEVEL_RANK[raw.level] : 0
    if (rank > 0) level(skillId, () => rank)
    if (isObj(raw.misconceptions)) {
      for (const [mid, times] of Object.entries(raw.misconceptions)) {
        const n = count(times)
        const key = `${skillId}:${mid}`
        if (n > 0 && okKey(ID_RE.misconception, mid) && key.length <= MAX_KEY_LENGTH) mistakes.push([key, n])
      }
    }
  }
  mistakes.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  for (const [key, n] of mistakes.slice(0, FACTS_MAX_MISTAKES)) out.mistakes[key] = n

  out.days = [...days].sort().slice(-FACTS_DAYS)
  return out
}

// ---------------------------------------------------------------------------
// Reading stored facts back (adminAnalytics.ts)
// ---------------------------------------------------------------------------

function numbers(v: unknown, len: number): number[] | null {
  if (!Array.isArray(v) || v.length !== len) return null
  const out: number[] = []
  for (const x of v) {
    const n = finite(x)
    if (n === null) return null
    out.push(n)
  }
  return out
}

function tuples<T extends number[]>(v: unknown, re: RegExp, len: number, max: number): Record<string, T> {
  const out: Record<string, T> = {}
  if (!isObj(v)) return out
  let size = 0
  for (const [k, x] of Object.entries(v)) {
    if (size >= max) break
    const row = numbers(x, len)
    if (row && okKey(re, k)) {
      out[k] = row as T
      size++
    }
  }
  return out
}

/**
 * Stored facts JSON back to AccountFacts, keeping only well-formed parts, at most as many of each
 * kind as factsOf keeps (facts stored by an older build could hold more); null for `{}` or junk.
 */
export function readFacts(json: string): AccountFacts | null {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return null
  }
  if (!isObj(raw) || raw.v !== 1) return null
  const tests: AccountFacts['tests'] = {}
  if (isObj(raw.tests)) {
    let size = 0
    for (const [unitId, x] of Object.entries(raw.tests)) {
      if (size >= FACTS_MAX_UNITS) break
      if (!isObj(x) || !okKey(ID_RE.unit, unitId)) continue
      const t = numbers(x.t, 5)
      const u = numbers(x.u, 3)
      const row: AccountFacts['tests'][string] = {}
      if (t) row.t = t as NonNullable<typeof row.t>
      if (u) row.u = u as NonNullable<typeof row.u>
      tests[unitId] = row
      size++
    }
  }
  const skills: AccountFacts['skills'] = {}
  if (isObj(raw.skills)) {
    let size = 0
    for (const [k, x] of Object.entries(raw.skills)) {
      if (size >= FACTS_MAX_SKILLS) break
      if (okKey(ID_RE.skill, k) && (x === 1 || x === 2 || x === 3 || x === 4)) {
        skills[k] = x
        size++
      }
    }
  }
  const mistakes: Record<string, number> = {}
  if (isObj(raw.mistakes)) {
    let size = 0
    for (const [k, x] of Object.entries(raw.mistakes)) {
      if (size >= FACTS_MAX_MISTAKES) break
      const n = count(x)
      if (n > 0 && mistakeKeyOk(k)) {
        mistakes[k] = n
        size++
      }
    }
  }
  return {
    v: 1,
    days: Array.isArray(raw.days) ? raw.days.filter((d): d is string => typeof d === 'string' && DAY_RE.test(d)).slice(-FACTS_DAYS) : [],
    videos: tuples(raw.videos, ID_RE.lesson, 3, FACTS_MAX_LESSONS),
    practice: tuples(raw.practice, ID_RE.lesson, 4, FACTS_MAX_LESSONS),
    skillPractice: tuples(raw.skillPractice, ID_RE.skill, 2, FACTS_MAX_SKILLS),
    tests,
    exam: tuples(raw.exam, ID_RE.course, 4, FACTS_MAX_COURSES),
    review: (numbers(raw.review, 2) ?? [0, 0]) as [number, number],
    challenge: (numbers(raw.challenge, 2) ?? [0, 0]) as [number, number],
    skills,
    mistakes,
  }
}

// ---------------------------------------------------------------------------
// The service
// ---------------------------------------------------------------------------

const FACTS_DDL = `
CREATE TABLE IF NOT EXISTS account_facts (
  user_id INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  facts TEXT NOT NULL
);
`

/** Creates `account_facts` if it isn't there (also used by adminAnalytics.ts, which reads it). */
export function ensureFactsTable(sqlite: DatabaseSync): void {
  sqlite.exec(FACTS_DDL)
}

function toNum(v: SQLOutputValue | undefined): number {
  if (typeof v === 'number') return v
  if (typeof v === 'bigint') return Number(v)
  return 0
}

export interface AccountFactsOptions {
  db: Db
  now?: () => number
}

export function createAccountFacts(opts: AccountFactsOptions): AccountFactsService {
  const sqlite = opts.db.sqlite
  const now = opts.now ?? Date.now
  ensureFactsTable(sqlite)
  const q = {
    upsert: sqlite.prepare(
      `INSERT INTO account_facts (user_id, version, updated_at, facts) VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET version = excluded.version, updated_at = excluded.updated_at, facts = excluded.facts
       WHERE excluded.version >= account_facts.version`,
    ),
    /** lagging accounts after a user id (a backfill walks forward, so an account that fails isn't picked again) */
    lagging: sqlite.prepare(
      `SELECT p.user_id AS user_id FROM progress p LEFT JOIN account_facts f ON f.user_id = p.user_id
       WHERE (f.user_id IS NULL OR f.version < p.version) AND p.user_id > ? ORDER BY p.user_id LIMIT ?`,
    ),
    laggingCount: sqlite.prepare(
      `SELECT COUNT(*) AS n FROM progress p LEFT JOIN account_facts f ON f.user_id = p.user_id
       WHERE f.user_id IS NULL OR f.version < p.version`,
    ),
    rows: sqlite.prepare('SELECT COUNT(*) AS n FROM account_facts'),
    progress: sqlite.prepare('SELECT state, version FROM progress WHERE user_id = ?'),
  }

  /** userId → when its facts were last built from a save */
  const lastBuilt = new Map<number, number>()
  let disposed = false
  let running = false
  let timer: NodeJS.Immediate | null = null
  let catchUp: NodeJS.Timeout | null = null

  function write(userId: number, version: number, facts: AccountFacts | NoFacts, t: number): void {
    q.upsert.run(userId, version, t, JSON.stringify(facts))
  }

  function forgetOld(t: number): void {
    if (lastBuilt.size < THROTTLE_KEEP) return
    for (const [id, at] of lastBuilt) if (t - at >= FACTS_THROTTLE_MS) lastBuilt.delete(id)
    // still full (a burst of saves): start again rather than grow
    if (lastBuilt.size >= THROTTLE_KEEP) lastBuilt.clear()
  }

  /** One account's facts from its stored progress. */
  function rebuild(userId: number): void {
    try {
      const row = q.progress.get(userId)
      if (!row) return
      const t = now()
      let facts: AccountFacts | NoFacts
      try {
        facts = factsOf(JSON.parse(String(row.state)) as unknown, t)
      } catch {
        facts = {} // unreadable state: stored as nothing, so it isn't retried every hour
      }
      write(userId, toNum(row.version), facts, t)
    } catch {
      // the account was deleted meanwhile, or the database is closing
    }
  }

  /** A backfill `delay` from now, unless one is already planned. */
  function scheduleCatchUp(delay: number): void {
    if (disposed || catchUp) return
    catchUp = setTimeout(() => {
      catchUp = null
      if (disposed) return
      if (running) scheduleCatchUp(CATCH_UP_RETRY_MS) // a pass is under way and may have read its ids already
      else backfill()
    }, delay)
    catchUp.unref()
  }

  function backfill(maxRows: number = BACKFILL_BUDGET): void {
    if (disposed || running) return
    let left = Number.isFinite(maxRows) ? Math.max(1, Math.floor(maxRows)) : BACKFILL_BUDGET
    let after = Number.MIN_SAFE_INTEGER
    let ids: number[] = []
    let full = false
    /** The next lagging ids after the last one handled; false when there are none (or the budget is spent). */
    const nextPage = (): boolean => {
      const limit = Math.min(BACKFILL_ROWS, left)
      if (limit <= 0) return false
      try {
        ids = q.lagging.all(after, limit).map((r) => toNum(r.user_id))
      } catch {
        return false
      }
      full = ids.length === limit
      return ids.length > 0
    }
    if (!nextPage()) return
    running = true
    let i = 0
    const step = () => {
      timer = null
      if (disposed) {
        running = false
        return
      }
      if (i >= ids.length) {
        // a full page may have more behind it; the budget bounds one call
        if (!full || !nextPage()) {
          running = false
          if (left <= 0) scheduleCatchUp(FACTS_THROTTLE_MS) // budget spent: the rest a little later
          return
        }
        i = 0
      }
      const userId = ids[i++]
      after = userId
      left--
      rebuild(userId)
      timer = setImmediate(step)
    }
    timer = setImmediate(step)
  }

  return {
    onSaved(userId, clean, version) {
      try {
        if (disposed || !Number.isSafeInteger(userId) || !Number.isSafeInteger(version)) return
        const t = now()
        const last = lastBuilt.get(userId)
        if (last !== undefined && t - last < FACTS_THROTTLE_MS && t >= last) {
          scheduleCatchUp(FACTS_THROTTLE_MS) // this save's facts follow a few minutes later
          return
        }
        forgetOld(t)
        lastBuilt.set(userId, t)
        write(userId, version, factsOf(clean, t), t)
      } catch {
        // facts must never fail a save; the backfill tries again
      }
    },

    backfill,

    lagging() {
      try {
        return toNum(q.laggingCount.get()?.n)
      } catch {
        return 0
      }
    },

    rows() {
      try {
        return toNum(q.rows.get()?.n)
      } catch {
        return 0
      }
    },

    dispose() {
      disposed = true
      if (timer) clearImmediate(timer)
      timer = null
      if (catchUp) clearTimeout(catchUp)
      catchUp = null
      running = false
      lastBuilt.clear()
    },
  }
}
