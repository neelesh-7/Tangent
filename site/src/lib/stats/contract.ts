/**
 * The anonymous usage counts: what a browser may send to POST /api/stats, how the server checks
 * it, and the shape of the admin report. Shared by the learner site (lib/stats), the server
 * (server/stats.ts, statsStore.ts, adminAnalytics.ts) and the admin dashboard (admin/analytics).
 *
 * No imports, no enums, no DOM and no import.meta: the server imports this file directly
 * (`../src/lib/stats/contract.ts`), and both tsconfigs use erasableSyntaxOnly.
 *
 * A count is a tuple [metric, key, bucket, n]. It never carries a name, a username, an id of a
 * person or browser, an answer or any free text: keys are lesson, unit, course, skill or
 * misconception ids, or one of the short fixed lists below.
 *
 * Frozen after Part 0 of the analytics build: change it only with every user in view.
 */

export const STATS_PATH = '/api/stats'
export const STATS_VERSION = 1
/** Most tuples in one request; more refuses the whole request. */
export const MAX_EVENTS = 60
export const MAX_BODY_BYTES = 8192
/** Score, level and mastery spreads built from fewer accounts than this are hidden. */
export const MIN_CELL = 5
/** Daily rows older than this are purged; running totals stay. */
export const RETENTION_DAYS = 400
/** Code only, never shown: the dashboard says "Eastern time". */
export const TIME_ZONE = 'America/Toronto'
/** Longest key, in characters. */
export const MAX_KEY_LENGTH = 120

export const PAGE_KINDS = [
  'home',
  'units',
  'unit',
  'lesson',
  'practice',
  'skill-practice',
  'test',
  'exam',
  'challenge',
  'review',
  'progress',
  'account',
  'settings',
  'privacy',
  'worksheet',
  'notes-print',
  'unit-print',
  'not-found',
] as const
export type PageKind = (typeof PAGE_KINDS)[number]

export const DEVICES = ['phone', 'tablet', 'desktop'] as const
export type Device = (typeof DEVICES)[number]

export const SOURCES = ['direct', 'search', 'social', 'school', 'other'] as const
export type Source = (typeof SOURCES)[number]

/** Score bands: 0 = under 50, then 50, 60, 70, 80, 90 and 100. */
export const BANDS = [0, 50, 60, 70, 80, 90, 100] as const

/** The mode number used in `answer`, `answer.sec` and `blank` buckets. */
export const MODE = { practice: 1, skill: 2, review: 3, challenge: 4, utest: 5, test: 6, exam: 7 } as const
export type Area = keyof typeof MODE

/** Achievement-chart categories, as used in `test.cat` and `exam.cat` keys. */
export const CATEGORIES = ['KU', 'APP', 'TH', 'COM'] as const

/**
 * How a metric is counted:
 * - once: once per browser, ever (a mark in localStorage); `reach` metrics send each new furthest bucket;
 * - daily, weekly, monthly: once per browser per Eastern day, ISO week or month;
 * - session: once per tab (sessionStorage);
 * - count: every time it happens; `n` is how many times since the last send;
 * - sum: `n` is an amount (seconds), added up;
 * - live: kept in server memory for "on the site now", never stored.
 */
export type Kind = 'once' | 'daily' | 'weekly' | 'monthly' | 'session' | 'count' | 'sum' | 'live'

/**
 * What a metric's key holds:
 * - none: always '';
 * - lesson, unit, course, skill: an id (ID_RE);
 * - mistake: `<skillId>:<misconceptionId>`;
 * - page, device, source: one of PAGE_KINDS, DEVICES, SOURCES;
 * - lessonOrUnit: a lesson id or a unit id;
 * - reviewKey: a lesson id, or 'mixed' for a review across lessons;
 * - unitCat: `<unitId>:<KU|APP|TH|COM>` (a unit test's category marks);
 * - courseCat: `<courseId>:<KU|APP|TH|COM>` (the exam's category marks).
 */
export type KeyClass =
  | 'none'
  | 'lesson'
  | 'unit'
  | 'course'
  | 'skill'
  | 'mistake'
  | 'page'
  | 'device'
  | 'source'
  | 'lessonOrUnit'
  | 'reviewKey'
  | 'unitCat'
  | 'courseCat'

export interface MetricSpec {
  kind: Kind
  key: KeyClass
  /**
   * Allowed buckets. Exactly two numbers are a range [min, max] (every integer from min to max);
   * any other length is the exact set, sorted. No set has exactly two values.
   */
  buckets: readonly number[] | readonly [min: number, max: number]
  /** Largest `n` one tuple may carry (1 for once, daily, weekly, monthly, session and live). */
  nMax: number
}

const ZERO = [0] as const
/** 0 started, k = answered k questions (1 to 99), 100 finished. */
const K_REACH = [0, 100] as const
const QUARTERS = [0, 25, 50, 75, 100] as const
const DECILES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const
/** A mode number, MODE.practice to MODE.exam. */
const MODES = [1, 7] as const
/** `mode * 100 + difficulty * 10 + correct`: modes 1 to 7, difficulty 1 to 3, correct 0 or 1. */
const ANSWER_BUCKETS: readonly number[] = [1, 2, 3, 4, 5, 6, 7].flatMap((m) => [1, 2, 3].flatMap((d) => [m * 100 + d * 10, m * 100 + d * 10 + 1]))

/** Counts of things that happen more than once; a queue may merge up to this many into one tuple. */
const COUNT_MAX = 50

/** The 'auth.*' counts come from the server only; a browser tuple naming one is dropped. */
export const SERVER_METRICS = ['auth.signup', 'auth.login', 'auth.login_fail'] as const
export type ServerMetric = (typeof SERVER_METRICS)[number]

export const METRICS: Record<string, MetricSpec> = {
  // Visits
  /** 0 first visit ever, 1 = 1 day since the last visit, 2 = 2-7 days, 3 = 8-30, 4 = 31 or more */
  'visit.day': { kind: 'daily', key: 'none', buckets: [0, 1, 2, 3, 4], nMax: 1 },
  'visit.week': { kind: 'weekly', key: 'none', buckets: ZERO, nMax: 1 },
  'visit.month': { kind: 'monthly', key: 'none', buckets: ZERO, nMax: 1 },
  'visit.device': { kind: 'daily', key: 'device', buckets: ZERO, nMax: 1 },
  'visit.from': { kind: 'session', key: 'source', buckets: ZERO, nMax: 1 },
  /** a day with an account hint present */
  'visit.acct': { kind: 'daily', key: 'none', buckets: ZERO, nMax: 1 },

  // Pages and the journey
  page: { kind: 'count', key: 'page', buckets: ZERO, nMax: COUNT_MAX },
  /** the Eastern-time hour (0 to 23) of a page view, sent with every `page` */
  'page.hour': { kind: 'count', key: 'none', buckets: [0, 23], nMax: COUNT_MAX },
  /** every 120 s while the tab is visible; never stored */
  beat: { kind: 'live', key: 'page', buckets: ZERO, nMax: 1 },
  /**
   * 1 visited, 2 opened a lesson, 3 played a video, 4 finished a video, 5 started practice,
   * 6 finished a set, 7 started a unit test, 8 handed one in, 9 started the exam, 10 handed it in,
   * 11 has an account
   */
  journey: { kind: 'once', key: 'none', buckets: [1, 11], nMax: 1 },
  /** 0 opened a lesson, 1 played a video, 2 started practice, 3 finished a set, 4 started its test, 5 handed one in */
  'unit.reach': { kind: 'once', key: 'unit', buckets: [0, 5], nMax: 1 },

  // Lessons and video
  'lesson.view': { kind: 'count', key: 'lesson', buckets: ZERO, nMax: COUNT_MAX },
  'lesson.open': { kind: 'once', key: 'lesson', buckets: ZERO, nMax: 1 },
  'lesson.day': { kind: 'daily', key: 'lesson', buckets: ZERO, nMax: 1 },
  /** how much of the video was played, in tens of percent (90 = finished, the site's 90% rule; counts from before Nov 30 hold the furthest point reached) */
  'video.reach': { kind: 'once', key: 'lesson', buckets: DECILES, nMax: 1 },
  /** seconds of playback */
  'video.sec': { kind: 'sum', key: 'lesson', buckets: ZERO, nMax: 1800 },
  /** opened with ?t= (a Rewatch or shared link) */
  'video.jump': { kind: 'count', key: 'lesson', buckets: ZERO, nMax: COUNT_MAX },
  'video.error': { kind: 'count', key: 'lesson', buckets: ZERO, nMax: COUNT_MAX },
  /** 0 worksheet, 1 notes, 2 unit */
  print: { kind: 'count', key: 'lessonOrUnit', buckets: [0, 1, 2], nMax: COUNT_MAX },

  // Practice sets (by lesson)
  'practice.reach': { kind: 'once', key: 'lesson', buckets: K_REACH, nMax: 1 },
  'practice.start': { kind: 'count', key: 'lesson', buckets: ZERO, nMax: COUNT_MAX },
  'practice.done': { kind: 'count', key: 'lesson', buckets: BANDS, nMax: COUNT_MAX },

  // Skill practice (by skill)
  'skill.reach': { kind: 'once', key: 'skill', buckets: K_REACH, nMax: 1 },
  'skill.start': { kind: 'count', key: 'skill', buckets: ZERO, nMax: COUNT_MAX },
  'skill.done': { kind: 'count', key: 'skill', buckets: BANDS, nMax: COUNT_MAX },

  // Review (by lesson, or 'mixed')
  'review.reach': { kind: 'once', key: 'reviewKey', buckets: K_REACH, nMax: 1 },
  'review.start': { kind: 'count', key: 'reviewKey', buckets: ZERO, nMax: COUNT_MAX },
  'review.done': { kind: 'count', key: 'reviewKey', buckets: BANDS, nMax: COUNT_MAX },

  // Challenge (by course)
  'challenge.reach': { kind: 'once', key: 'course', buckets: K_REACH, nMax: 1 },
  'challenge.start': { kind: 'count', key: 'course', buckets: ZERO, nMax: COUNT_MAX },
  'challenge.done': { kind: 'count', key: 'course', buckets: BANDS, nMax: COUNT_MAX },

  // Untimed unit tests (by unit)
  'utest.reach': { kind: 'once', key: 'unit', buckets: K_REACH, nMax: 1 },
  'utest.start': { kind: 'count', key: 'unit', buckets: ZERO, nMax: COUNT_MAX },
  'utest.done': { kind: 'count', key: 'unit', buckets: BANDS, nMax: COUNT_MAX },

  // Timed unit tests (by unit)
  /** 0 started, then the answered share (25, 50, 75, 100) while the test runs */
  'test.reach': { kind: 'once', key: 'unit', buckets: QUARTERS, nMax: 1 },
  'test.start': { kind: 'count', key: 'unit', buckets: ZERO, nMax: COUNT_MAX },
  'test.done': { kind: 'count', key: 'unit', buckets: BANDS, nMax: COUNT_MAX },
  /** the answered share at hand-in */
  'test.answered': { kind: 'count', key: 'unit', buckets: QUARTERS, nMax: COUNT_MAX },
  'test.timeout': { kind: 'count', key: 'unit', buckets: ZERO, nMax: COUNT_MAX },
  'test.cat': { kind: 'count', key: 'unitCat', buckets: BANDS, nMax: COUNT_MAX },

  // The course exam (by course)
  'exam.reach': { kind: 'once', key: 'course', buckets: QUARTERS, nMax: 1 },
  'exam.start': { kind: 'count', key: 'course', buckets: ZERO, nMax: COUNT_MAX },
  'exam.done': { kind: 'count', key: 'course', buckets: BANDS, nMax: COUNT_MAX },
  'exam.answered': { kind: 'count', key: 'course', buckets: QUARTERS, nMax: COUNT_MAX },
  'exam.timeout': { kind: 'count', key: 'course', buckets: ZERO, nMax: COUNT_MAX },
  /** the exam's marks per part (one part per unit) */
  'exam.part': { kind: 'count', key: 'unit', buckets: BANDS, nMax: COUNT_MAX },
  'exam.cat': { kind: 'count', key: 'courseCat', buckets: BANDS, nMax: COUNT_MAX },

  // Answers and skills
  /** first tries only; bucket `mode * 100 + difficulty * 10 + correct` */
  answer: { kind: 'count', key: 'skill', buckets: ANSWER_BUCKETS, nMax: COUNT_MAX },
  /** seconds spent, bucket = mode */
  'answer.sec': { kind: 'sum', key: 'skill', buckets: MODES, nMax: 600 },
  hint: { kind: 'count', key: 'skill', buckets: ZERO, nMax: COUNT_MAX },
  /** a blank answer or "Show me how"; bucket = mode */
  blank: { kind: 'count', key: 'skill', buckets: MODES, nMax: COUNT_MAX },
  mistake: { kind: 'count', key: 'mistake', buckets: ZERO, nMax: COUNT_MAX },
  /** 2 familiar, 3 proficient, 4 mastered */
  mastery: { kind: 'once', key: 'skill', buckets: [2, 3, 4], nMax: 1 },
  bonus: { kind: 'count', key: 'lesson', buckets: ZERO, nMax: COUNT_MAX },

  // Account and errors
  /** 0 opened, 1 signed up, 2 signed in */
  'account.form': { kind: 'count', key: 'none', buckets: [0, 1, 2], nMax: COUNT_MAX },
  /** a route crashed (RouteError) */
  error: { kind: 'count', key: 'page', buckets: ZERO, nMax: COUNT_MAX },

  // Server only (auth.ts); the server counts one event at a time
  'auth.signup': { kind: 'count', key: 'none', buckets: ZERO, nMax: 1 },
  'auth.login': { kind: 'count', key: 'none', buckets: ZERO, nMax: 1 },
  'auth.login_fail': { kind: 'count', key: 'none', buckets: ZERO, nMax: 1 },
}

/** Ids as they appear in keys. Every key is at most MAX_KEY_LENGTH characters. */
export const ID_RE = {
  lesson: /^[a-z0-9]+\.u[0-9]+(?:-[0-9]+)?\.[a-z0-9]+(?:-[a-z0-9]+)*$/,
  unit: /^[a-z0-9]+\.u[0-9]+(?:-[0-9]+)?$/,
  course: /^[a-z0-9]+$/,
  skill: /^[a-z0-9]+(?:\.[a-z0-9-]+){1,3}$/,
  misconception: /^[a-z0-9-]{1,60}$/,
} as const

export type StatsTuple = [metric: string, key: string, bucket: number, n?: number]

export interface StatsBatch {
  v: 1
  e: StatsTuple[]
}

/** The spec of a metric a browser may send, or undefined (unknown, inherited or server-only). */
export function metricSpec(metric: string): MetricSpec | undefined {
  if (!Object.hasOwn(METRICS, metric)) return undefined
  return METRICS[metric]
}

export function isServerMetric(metric: string): metric is ServerMetric {
  return (SERVER_METRICS as readonly string[]).includes(metric)
}

const inList = (list: readonly string[], v: string): boolean => list.includes(v)

function splitCat(key: string): [prefix: string, cat: string] | null {
  const i = key.lastIndexOf(':')
  if (i <= 0) return null
  return [key.slice(0, i), key.slice(i + 1)]
}

/** True when `key` fits the key class (and MAX_KEY_LENGTH). */
export function keyOk(cls: KeyClass, key: string): boolean {
  if (typeof key !== 'string' || key.length > MAX_KEY_LENGTH) return false
  switch (cls) {
    case 'none':
      return key === ''
    case 'lesson':
      return ID_RE.lesson.test(key)
    case 'unit':
      return ID_RE.unit.test(key)
    case 'course':
      return ID_RE.course.test(key)
    case 'skill':
      return ID_RE.skill.test(key)
    case 'mistake': {
      const i = key.indexOf(':')
      return i > 0 && ID_RE.skill.test(key.slice(0, i)) && ID_RE.misconception.test(key.slice(i + 1))
    }
    case 'page':
      return inList(PAGE_KINDS, key)
    case 'device':
      return inList(DEVICES, key)
    case 'source':
      return inList(SOURCES, key)
    case 'lessonOrUnit':
      return ID_RE.lesson.test(key) || ID_RE.unit.test(key)
    case 'reviewKey':
      return key === 'mixed' || ID_RE.lesson.test(key)
    case 'unitCat': {
      const parts = splitCat(key)
      return parts !== null && ID_RE.unit.test(parts[0]) && inList(CATEGORIES, parts[1])
    }
    case 'courseCat': {
      const parts = splitCat(key)
      return parts !== null && ID_RE.course.test(parts[0]) && inList(CATEGORIES, parts[1])
    }
  }
}

/** True when `bucket` is an integer the metric allows (see MetricSpec.buckets). */
export function bucketOk(spec: MetricSpec, bucket: number): boolean {
  if (!Number.isSafeInteger(bucket)) return false
  const b = spec.buckets
  if (b.length === 2) return bucket >= b[0] && bucket <= b[1]
  return b.includes(bucket)
}

/** Every allowed bucket of a metric, in order (a range is expanded). */
export function bucketList(spec: MetricSpec): number[] {
  const b = spec.buckets
  if (b.length !== 2) return [...b]
  const out: number[] = []
  for (let i = b[0]; i <= b[1]; i++) out.push(i)
  return out
}

/**
 * One tuple from a browser, checked: [metric, key, bucket] or [metric, key, bucket, n], with a
 * known metric that is not server-only, a key of the metric's class, an allowed bucket and n an
 * integer from 1 to nMax (1 when left out). Returns it with n filled in, or null.
 */
export function cleanTuple(raw: unknown): StatsTuple | null {
  if (!Array.isArray(raw) || raw.length < 3 || raw.length > 4) return null
  const [metric, key, bucket, n = 1] = raw as unknown[]
  if (typeof metric !== 'string' || typeof key !== 'string' || typeof bucket !== 'number' || typeof n !== 'number') return null
  if (isServerMetric(metric)) return null
  const spec = metricSpec(metric)
  if (!spec) return null
  if (!keyOk(spec.key, key) || !bucketOk(spec, bucket)) return null
  if (!Number.isSafeInteger(n) || n < 1 || n > spec.nMax) return null
  return [metric, key, bucket, n]
}

/**
 * Checks a request body (already JSON-parsed). Returns null, which the server answers with
 * 400 invalid_body, when the body is not an object, `v` is not 1, `e` is not a list or it holds
 * more than MAX_EVENTS tuples. Otherwise every good tuple (n filled in) and how many were dropped:
 * an unknown or server-only metric, a key of the wrong class, a bucket out of range or a bad n.
 */
export function parseBatch(raw: unknown): { ok: StatsTuple[]; dropped: number } | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const body = raw as Record<string, unknown>
  if (body.v !== STATS_VERSION) return null
  const e = body.e
  if (!Array.isArray(e) || e.length > MAX_EVENTS) return null
  const ok: StatsTuple[] = []
  let dropped = 0
  for (const t of e) {
    const clean = cleanTuple(t)
    if (clean) ok.push(clean)
    else dropped++
  }
  return { ok, dropped }
}

/** A score in percent as a band: 0 (under 50), 50, 60, 70, 80, 90 or 100. Anything not a number is 0. */
export function scoreBand(pct: number): number {
  if (!Number.isFinite(pct) || pct < 50) return 0
  if (pct >= 100) return 100
  // a hair of slack so 7/10 * 100 (69.99999…) still lands in 70
  return Math.min(90, Math.floor((pct + 1e-9) / 10) * 10)
}

/** The Ontario level of a band: 0 (R, under 50), 1 (50s), 2 (60s), 3 (70s) or 4 (80 and up). */
export function levelOfBand(band: number): 0 | 1 | 2 | 3 | 4 {
  if (!(band >= 50)) return 0
  if (band < 60) return 1
  if (band < 70) return 2
  if (band < 80) return 3
  return 4
}

let eastern: Intl.DateTimeFormat | null = null
function easternParts(ms: number): Record<string, string> {
  eastern ??= new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  })
  const out: Record<string, string> = {}
  for (const p of eastern.formatToParts(new Date(ms))) out[p.type] = p.value
  return out
}

/** The Eastern-time calendar day of a moment, 'YYYY-MM-DD' (daylight saving included). Throws on an invalid time. */
export function torontoDay(ms: number): string {
  const p = easternParts(ms)
  return `${p.year}-${p.month}-${p.day}`
}

/** The Eastern-time hour of a moment, 0 to 23 (the `page.hour` bucket). Throws on an invalid time. */
export function torontoHour(ms: number): number {
  return Number(easternParts(ms).hour) % 24
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

/** Milliseconds (UTC midnight) of a 'YYYY-MM-DD' day; throws when it isn't a real date. */
function dayMs(day: string): number {
  const m = DAY_RE.exec(day)
  if (!m) throw new Error(`not a day: ${day}`)
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const t = Date.UTC(y, mo - 1, d)
  const back = new Date(t)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) throw new Error(`not a day: ${day}`)
  return t
}

/** The ISO-8601 week of a 'YYYY-MM-DD' day, like '2026-W47' (weeks start on Monday; week 1 holds the first Thursday). */
export function isoWeek(day: string): string {
  const t = dayMs(day)
  const dow = (new Date(t).getUTCDay() + 6) % 7 // Monday 0 … Sunday 6
  const thursday = t + (3 - dow) * DAY_MS
  const year = new Date(thursday).getUTCFullYear()
  const week = 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / (7 * DAY_MS))
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** The month of a 'YYYY-MM-DD' day, 'YYYY-MM'. */
export function monthOf(day: string): string {
  dayMs(day)
  return day.slice(0, 7)
}

// ---------------------------------------------------------------------------
// The admin report (GET /api/admin/analytics and friends)
// ---------------------------------------------------------------------------

/** A summed count: [metric, key, bucket, n]. */
export type StatRow = [metric: string, key: string, bucket: number, n: number]

/** Day-by-day series in every report; `metric:bucket` picks one bucket, a bare metric sums all of them. */
export const SERIES = [
  'visit.day',
  'visit.day:0',
  'page',
  'lesson.view',
  'video.reach:0',
  'video.reach:90',
  'video.sec',
  'practice.start',
  'practice.done',
  'test.start',
  'test.done',
  'exam.done',
  'answer',
  'auth.signup',
  'auth.login',
  'auth.login_fail',
] as const
export type SeriesName = (typeof SERIES)[number]

export interface IngestCounters {
  batches: number
  events: number
  dropped: number
  limited: number
  optedOut: number
  rejected: number
}

/** GET /api/admin/analytics/live, never cached. */
export interface LiveReport {
  at: number
  windowSec: 120
  onlineNow: number
  byPage: Record<string, number>
  /** 15 one-minute counts, oldest first */
  perMinute: number[]
  /**
   * When this server started counting beats (ms, the same clock as `at`). Beats live in memory
   * only, so a count from before then is 0 because nothing was counted yet, not because nobody
   * was on the site. Missing from an API older than this field.
   */
  startedAt?: number
}

/** GET /api/admin/analytics/series */
export interface SeriesReport {
  days: string[]
  buckets: Record<number, number[]>
}

/** GET /api/admin/analytics?from=&to= (Eastern days, inclusive). */
export interface AnalyticsReport {
  v: 1
  generatedAt: number
  range: { from: string; to: string; days: string[] }
  /** the first day anything was counted ("Counting since"), or null */
  firstDay: string | null
  /** stats_daily summed over the range */
  rows: StatRow[]
  /** stats_total (all time) */
  totals: StatRow[]
  /** aligned with range.days */
  daily: Record<SeriesName, number[]>
  /** page views by Eastern-time hour over the range (`page.hour`), 24 sums, index = hour */
  hours: number[]
  uniques: { today: number; yesterday: number; thisWeek: number; lastWeek: number; thisMonth: number; lastMonth: number }
  accounts: {
    total: number
    createdInRange: number
    perDay: number[]
    synced: number
    active7: number
    active30: number
    signedInNow: number
    excludedAdmins: number
  }
  /** account facts, admins excluded; a null cell was built from fewer than MIN_CELL accounts */
  learners: {
    accounts: number
    partial: boolean
    activeByDay: number[]
    lessons: Record<
      string,
      {
        /** 11 values: accounts whose furthest point is at least k * 10 % */
        videoReached: number[]
        watchSec: number
        practiceStarted: number
        practiceFinished: number
        practiceReached: number[]
        bestBands: (number | null)[]
      }
    >
    units: Record<
      string,
      {
        timed: { started: number; handedIn: number; timedOut: number; abandoned: number; bands: (number | null)[] }
        untimed: { started: number; finished: number }
      }
    >
    exam: Record<string, { started: number; handedIn: number; timedOut: number; bands: (number | null)[] }>
    review: [started: number, finished: number]
    challenge: [started: number, finished: number]
    /** 5 levels: not started, attempted, familiar, proficient, mastered */
    skills: Record<string, (number | null)[]>
    mistakes: [id: string, times: number, accounts: number][]
    cohorts: { week: string; signups: number; active: number[] }[]
  }
  system: {
    uptimeSec: number
    rssBytes: number
    heapUsedBytes: number
    dbBytes: number
    statsDailyRows: number
    factsRows: number
    factsLagging: number
    diskFreeBytes: number | null
    ingest: { sinceStart: IngestCounters; lastHour: IngestCounters }
    jobs: Record<string, number>
  }
}
