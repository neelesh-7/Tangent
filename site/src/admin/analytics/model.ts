/**
 * The analytics dashboard's data model: filters in the hash query, the course outline from the
 * bundled content (lessons are grouped by the unit they sit in, never by parsing ids), and the
 * figures each tab shows, from the report's anonymous counts ("Everyone") or account facts
 * ("Account holders"). Pure apart from reading the bundled course and skills.
 *
 * Ids are shown by title. An id the bundled course doesn't know (a lesson published after this
 * dashboard was built) is listed under "Not in this dashboard build", by its last part only, so no
 * course code is shown.
 */
import { courses as publishedCourses, skills as skillRegistry } from '../../content/index'
import type { Course } from '../../content/types'
import { generateWith } from '../../engine/generate'
import type { Skill } from '../../engine/types'
import { BANDS, CATEGORIES, MODE, PAGE_KINDS, type AnalyticsReport, type StatRow } from '../../lib/stats/contract'
import { levelsOfBands, reachCurve, share, suppress } from './chartMath'

/** What the counts are, and aren't: on the Analytics page, and under the dashboard home's quick stats. */
export const STANDING_NOTE = 'Counts are browsers, not people. Nothing here identifies a student. Turn off counting on your own devices in Settings.'

const DAY_MS = 86_400_000

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** UTC midnight of a real 'YYYY-MM-DD', or null. */
export function dayMs(day: string): number | null {
  const m = DAY_RE.exec(day)
  if (!m) return null
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(t)
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? t : null
}

export function addDays(day: string, n: number): string {
  return new Date((dayMs(day) ?? 0) + n * DAY_MS).toISOString().slice(0, 10)
}

/** Days from `from` to `to`, inclusive (0 when the range is backwards). */
export function spanDays(from: string, to: string): number {
  const a = dayMs(from)
  const b = dayMs(to)
  return a === null || b === null || b < a ? 0 : Math.round((b - a) / DAY_MS) + 1
}

// ---------------------------------------------------------------------------
// Filters (#/analytics/<tab>?range=7d&unit=derivatives&source=accounts)
// ---------------------------------------------------------------------------

export type Preset = 'today' | '7d' | '30d' | '90d' | 'school' | 'all' | 'custom'
export const PRESETS: readonly { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'school', label: 'School year' },
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Custom' },
]
export const DEFAULT_PRESET: Exclude<Preset, 'custom'> = '30d'
/** Longest range the server answers (contract RETENTION_DAYS). */
export const MAX_RANGE_DAYS = 400

export type Source = 'everyone' | 'accounts'

export interface Filters {
  preset: Preset
  from: string
  to: string
  /** a unit id, or null for every unit */
  unit: string | null
  source: Source
}

/** The days a preset covers, ending today (Eastern). The school year starts on Sep 1. */
export function presetRange(preset: Exclude<Preset, 'custom'>, today: string): { from: string; to: string } {
  switch (preset) {
    case 'today':
      return { from: today, to: today }
    case '7d':
      return { from: addDays(today, -6), to: today }
    case '30d':
      return { from: addDays(today, -29), to: today }
    case '90d':
      return { from: addDays(today, -89), to: today }
    case 'school': {
      const year = Number(today.slice(0, 4))
      const month = Number(today.slice(5, 7))
      return { from: `${month >= 9 ? year : year - 1}-09-01`, to: today }
    }
    case 'all':
      // everything daily rows still hold; all-time totals are shown separately
      return { from: addDays(today, -(MAX_RANGE_DAYS - 1)), to: today }
  }
}

const isRolling = (v: string | null): v is Exclude<Preset, 'custom'> => v !== 'custom' && PRESETS.some((p) => p.id === v)

/** The filters in a hash query (without '?'). Anything unknown or out of range falls back to the defaults. */
export function parseFilters(query: string, today: string, o: Outline = outline()): Filters {
  const p = new URLSearchParams(query)
  const unitKey = p.get('unit')
  const unit = unitKey ? (o.units.find((u) => u.slug === unitKey || u.id === unitKey)?.id ?? null) : null
  const source: Source = p.get('source') === 'accounts' ? 'accounts' : 'everyone'
  const range = p.get('range')
  if (range === 'custom') {
    const from = p.get('from') ?? ''
    const to = p.get('to') ?? ''
    const n = spanDays(from, to)
    if (n >= 1 && n <= MAX_RANGE_DAYS) return { preset: 'custom', from, to, unit, source }
  }
  const preset: Exclude<Preset, 'custom'> = isRolling(range) ? range : DEFAULT_PRESET
  return { preset, ...presetRange(preset, today), unit, source }
}

/** The hash query for some filters (presets stay rolling: "7d" is always the last 7 days). */
export function filtersQuery(f: Filters, o: Outline = outline()): string {
  const p = new URLSearchParams()
  if (f.preset === 'custom') {
    p.set('range', 'custom')
    p.set('from', f.from)
    p.set('to', f.to)
  } else if (f.preset !== DEFAULT_PRESET) {
    p.set('range', f.preset)
  }
  if (f.unit) p.set('unit', o.unitById.get(f.unit)?.slug ?? f.unit)
  if (f.source === 'accounts') p.set('source', 'accounts')
  return p.toString()
}

// ---------------------------------------------------------------------------
// The course outline
// ---------------------------------------------------------------------------

export interface OutlineLesson {
  id: string
  slug: string
  title: string
  /** its number on the site, 1-based across the course */
  number: number
  unitId: string
  courseId: string
  skills: string[]
}
export interface OutlineUnit {
  id: string
  slug: string
  number: number
  title: string
  courseId: string
  lessons: OutlineLesson[]
}
export interface OutlineCourse {
  id: string
  title: string
}
export interface Outline {
  courses: OutlineCourse[]
  units: OutlineUnit[]
  lessons: Map<string, OutlineLesson>
  unitById: Map<string, OutlineUnit>
  skills: Map<string, { id: string; title: string; lessonId: string }>
}

/** Published units and lessons, in course order; a lesson belongs to the unit that lists it. */
export function buildOutline(courses: readonly Course[], skills: Record<string, Skill>): Outline {
  const out: Outline = { courses: [], units: [], lessons: new Map(), unitById: new Map(), skills: new Map() }
  for (const course of courses) {
    out.courses.push({ id: course.id, title: course.title })
    let n = 0
    for (const unit of course.units) {
      const u: OutlineUnit = { id: unit.id, slug: unit.slug, number: unit.number, title: unit.title, courseId: course.id, lessons: [] }
      for (const lesson of unit.lessons) {
        const l: OutlineLesson = {
          id: lesson.id,
          slug: lesson.slug,
          title: lesson.title,
          number: ++n,
          unitId: unit.id,
          courseId: course.id,
          skills: [...lesson.skills],
        }
        u.lessons.push(l)
        out.lessons.set(l.id, l)
      }
      out.units.push(u)
      out.unitById.set(u.id, u)
    }
  }
  for (const s of Object.values(skills)) {
    if (out.lessons.has(s.lessonId)) out.skills.set(s.id, { id: s.id, title: s.title, lessonId: s.lessonId })
  }
  return out
}

let built: Outline | null = null
/** The outline of the course bundled into this dashboard. */
export function outline(): Outline {
  built ??= buildOutline(publishedCourses, skillRegistry)
  return built
}

/** An id without its first part (the course code): 'mcv4u.u2.power-rule' → 'u2.power-rule'. */
export function shortId(id: string): string {
  const i = id.indexOf('.')
  return i === -1 ? id : id.slice(i + 1)
}

export const unitName = (u: OutlineUnit): string => `Unit ${u.number}: ${u.title}`
export const lessonName = (l: OutlineLesson): string => `${l.number}. ${l.title}`

export function lessonTitle(id: string, o: Outline = outline()): string {
  const l = o.lessons.get(id)
  return l ? lessonName(l) : shortId(id)
}
export function unitTitle(id: string, o: Outline = outline()): string {
  const u = o.unitById.get(id)
  return u ? unitName(u) : shortId(id)
}
export function courseTitle(id: string, o: Outline = outline()): string {
  return o.courses.find((c) => c.id === id)?.title ?? 'A course not in this dashboard build'
}
export function skillTitle(id: string, o: Outline = outline()): string {
  return o.skills.get(id)?.title ?? shortId(id)
}

/** A lesson from the route: its slug (what the dashboard links to) or its id. */
export function lessonFromRoute(key: string | undefined, o: Outline = outline()): string | null {
  if (!key) return null
  if (o.lessons.has(key)) return key
  for (const l of o.lessons.values()) if (l.slug === key) return l.id
  return null
}

// ---------------------------------------------------------------------------
// Counts
// ---------------------------------------------------------------------------

/** Summed rows, looked up by metric, key and bucket. */
export class Counts {
  private readonly map = new Map<string, Map<string, Map<number, number>>>()

  constructor(rows: readonly StatRow[]) {
    for (const [metric, key, bucket, n] of rows) {
      let byKey = this.map.get(metric)
      if (!byKey) this.map.set(metric, (byKey = new Map()))
      let byBucket = byKey.get(key)
      if (!byBucket) byKey.set(key, (byBucket = new Map()))
      byBucket.set(bucket, (byBucket.get(bucket) ?? 0) + n)
    }
  }

  get(metric: string, key = '', bucket = 0): number {
    return this.map.get(metric)?.get(key)?.get(bucket) ?? 0
  }

  /** Every bucket of one key, or of every key when `key` is left out. */
  sum(metric: string, key?: string): number {
    const byKey = this.map.get(metric)
    if (!byKey) return 0
    let n = 0
    for (const [k, buckets] of byKey) if (key === undefined || k === key) for (const v of buckets.values()) n += v
    return n
  }

  buckets(metric: string, key = ''): Map<number, number> {
    return this.map.get(metric)?.get(key) ?? new Map()
  }

  /** Bucket → n summed over every key. */
  bucketTotals(metric: string): Map<number, number> {
    const out = new Map<number, number>()
    for (const buckets of this.map.get(metric)?.values() ?? []) for (const [b, n] of buckets) out.set(b, (out.get(b) ?? 0) + n)
    return out
  }

  keys(metric: string): string[] {
    return [...(this.map.get(metric)?.keys() ?? [])]
  }
}

/** The counts of a bucket list, in order. */
export const bucketValues = (m: Map<number, number>, list: readonly number[]): number[] => list.map((b) => m.get(b) ?? 0)

const DECILES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
const QUARTERS = [0, 25, 50, 75, 100]

/** An "answered k" reach (0 started, 1..99, 100 finished) as a curve: [bucket, at least this far]. */
export function kReach(m: Map<number, number>): { bucket: number; value: number }[] {
  const answered = [...m.keys()].filter((b) => b > 0 && b < 100)
  const maxK = answered.length > 0 ? Math.max(...answered) : 0
  const list = [...Array.from({ length: maxK + 1 }, (_, i) => i), 100]
  const curve = reachCurve(bucketValues(m, list))
  return list.map((bucket, i) => ({ bucket, value: curve[i] }))
}

/** A score spread: counts per band (BANDS order) and per level (R, 1 to 4), small cells hidden. */
export interface Spread {
  bands: (number | null)[]
  levels: (number | null)[]
}

/**
 * The bucket of the one row the server sends in place of a hidden score or mastery spread
 * (server/adminAnalytics.ts HIDDEN_BUCKET, the same value): `[metric, key, -1, n]`, where n is how
 * many were counted in it (hand-ins, finished sets), or 0 for mastery.
 */
export const HIDDEN_BUCKET = -1

const HIDDEN_SPREAD = (): Spread => ({ bands: BANDS.map(() => null), levels: [null, null, null, null, null] })

/**
 * From band counts: hidden whole when any band holds 1 to 4 (suppress), then levels added up from
 * the bands. The server already hides small anonymous spreads before the report leaves it; this
 * applies the same rule again, so counts from anywhere are drawn the same way.
 */
export function spreadOf(raw: readonly number[]): Spread {
  const bands = suppress(raw)
  return { bands, levels: levelsOfBands(bands) }
}

/** One key's anonymous score spread: hidden when the server sent the hidden row, else spreadOf. */
export function bandSpread(m: Map<number, number>): Spread {
  return m.has(HIDDEN_BUCKET) ? HIDDEN_SPREAD() : spreadOf(bucketValues(m, BANDS))
}

/**
 * Every key of a score metric together. A sum is only shown when every key's own spread shows: with
 * one key hidden, the others and the sum would give it back, so the sum is hidden too.
 */
export function combinedSpread(counts: Counts, metric: string): Spread {
  const sum = BANDS.map(() => 0)
  for (const key of counts.keys(metric)) {
    const s = bandSpread(counts.buckets(metric, key))
    if (s.bands.some((v) => v === null)) return HIDDEN_SPREAD()
    s.bands.forEach((v, i) => (sum[i] += v ?? 0))
  }
  return spreadOf(sum)
}

/** From bands the server already hid (account holders): shown whole or hidden whole. */
export function spreadOfHidden(bands: readonly (number | null)[] | undefined): Spread {
  const b = bands && bands.length === BANDS.length ? suppress(bands) : BANDS.map(() => null)
  return { bands: b, levels: levelsOfBands(b) }
}

/** Browsers that reached familiar, proficient and mastered (`mastery` 2, 3, 4), hidden whole like a spread. */
export function masterySpread(m: Map<number, number>): [number | null, number | null, number | null] {
  if (m.has(HIDDEN_BUCKET)) return [null, null, null]
  const [a, b, c] = suppress([2, 3, 4].map((level) => m.get(level) ?? 0))
  return [a, b, c]
}

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

export interface LessonStats {
  id: string
  name: string
  known: boolean
  /** browsers that opened it (Everyone only) */
  opened: number | null
  /** page opens (Everyone only) */
  views: number | null
  started: number
  finished: number
  finishRate: number | null
  watchSec: number
  /** at least k × 10 % reached, k = 0..10 */
  reach: number[]
  /** opened but never played (Everyone only) */
  neverPlayed: number | null
  practiceStarted: number
  practiceFinished: number
  practiceRate: number | null
  /** [bucket, at least this far]: 0 started, k answered, 100 finished (Everyone); index k for accounts */
  practiceReach: { bucket: number; value: number }[]
  /** scores of finished sets (Everyone) or each account's best (account holders) */
  scores: Spread
  jumps: number | null
  errors: number | null
  /** practice sets finished by redeeming the bonus question (Everyone only) */
  bonus: number | null
}

export function lessonStats(id: string, counts: Counts, report: AnalyticsReport, source: Source, o: Outline = outline()): LessonStats {
  const known = o.lessons.has(id)
  const name = lessonTitle(id, o)
  if (source === 'accounts') {
    const f = report.learners.lessons[id]
    const reach = f ? reachCurve(f.videoReached) : DECILES.map(() => 0)
    const started = reach[0] ?? 0
    const finished = reach[9] ?? 0
    const practiceReach = (f?.practiceReached ?? []).map((value, bucket) => ({ bucket, value }))
    if (f && f.practiceFinished > 0) practiceReach.push({ bucket: 100, value: f.practiceFinished })
    return {
      id,
      name,
      known,
      opened: null,
      views: null,
      started,
      finished,
      finishRate: share(finished, started),
      watchSec: f?.watchSec ?? 0,
      reach,
      neverPlayed: null,
      practiceStarted: f?.practiceStarted ?? 0,
      practiceFinished: f?.practiceFinished ?? 0,
      practiceRate: share(f?.practiceFinished ?? 0, f?.practiceStarted ?? 0),
      practiceReach,
      scores: spreadOfHidden(f?.bestBands),
      jumps: null,
      errors: null,
      bonus: null,
    }
  }
  const reach = reachCurve(bucketValues(counts.buckets('video.reach', id), DECILES))
  const opened = counts.get('lesson.open', id)
  const practiceReach = kReach(counts.buckets('practice.reach', id))
  const practiceStarted = practiceReach[0]?.value ?? 0
  const practiceFinished = practiceReach[practiceReach.length - 1]?.value ?? 0
  return {
    id,
    name,
    known,
    opened,
    views: counts.get('lesson.view', id),
    started: reach[0],
    finished: reach[9],
    finishRate: share(reach[9], reach[0]),
    watchSec: counts.get('video.sec', id),
    reach,
    neverPlayed: Math.max(0, opened - reach[0]),
    practiceStarted,
    practiceFinished,
    practiceRate: share(practiceFinished, practiceStarted),
    practiceReach,
    scores: bandSpread(counts.buckets('practice.done', id)),
    jumps: counts.get('video.jump', id),
    errors: counts.get('video.error', id),
    bonus: counts.get('bonus', id),
  }
}

/** Every lesson id with anything counted, in the source's figures. */
function lessonIdsIn(counts: Counts, report: AnalyticsReport, source: Source): Set<string> {
  if (source === 'accounts') return new Set(Object.keys(report.learners.lessons))
  const ids = new Set<string>()
  for (const m of ['lesson.open', 'lesson.view', 'video.reach', 'video.sec', 'practice.reach', 'practice.done', 'video.jump', 'video.error', 'bonus']) {
    for (const k of counts.keys(m)) ids.add(k)
  }
  return ids
}

export interface LessonGroup {
  /** a unit id, or null for "Not in this dashboard build" */
  unitId: string | null
  title: string
  lessons: LessonStats[]
}

/**
 * Lessons grouped by the unit that lists them in the bundled course (so a lesson whose id names
 * another unit sits where the site shows it), every published lesson included, then any counted
 * lesson this build doesn't know.
 */
export function lessonGroups(counts: Counts, report: AnalyticsReport, source: Source, unitFilter: string | null, o: Outline = outline()): LessonGroup[] {
  const groups: LessonGroup[] = []
  for (const u of o.units) {
    if (unitFilter && u.id !== unitFilter) continue
    groups.push({ unitId: u.id, title: unitName(u), lessons: u.lessons.map((l) => lessonStats(l.id, counts, report, source, o)) })
  }
  if (!unitFilter) {
    const unknown = [...lessonIdsIn(counts, report, source)].filter((id) => !o.lessons.has(id)).sort()
    if (unknown.length > 0) groups.push({ unitId: null, title: NOT_IN_BUILD, lessons: unknown.map((id) => lessonStats(id, counts, report, source, o)) })
  }
  return groups
}

export const NOT_IN_BUILD = 'Not in this dashboard build'

/** Browsers per unit that played any video in it (`unit.reach` 1), and the other unit steps. */
export const UNIT_STEPS = ['Opened a lesson', 'Played a video', 'Started practice', 'Finished a set', 'Started its test', 'Handed one in'] as const

// ---------------------------------------------------------------------------
// Unit tests and the exam
// ---------------------------------------------------------------------------

export interface TimedStats {
  /** browsers (Everyone, first start in these dates) or accounts that started it */
  started: number
  /** tests started, every start and retake (Everyone only) */
  sessions: number | null
  /** browsers or accounts whose answered share reached 25, 50, 75 and 100 % while the test ran (Everyone only) */
  running: number[] | null
  /** hand-ins, retakes included (Everyone), or accounts with a hand-in */
  handedIn: number
  timedOut: number
  /**
   * Everyone: tests started minus tests handed in, both counted per test taken (so retakes don't
   * mix with once-per-browser starts). Account holders: accounts that started it and never handed
   * one in.
   */
  abandoned: number
  /** answered share at hand-in: 0, 25, 50, 75, 100 % (Everyone only) */
  answered: number[] | null
  scores: Spread
}

export interface UnitTestStats {
  id: string
  name: string
  known: boolean
  timed: TimedStats
  untimed: { started: number; finished: number; reach: { bucket: number; value: number }[] | null; scores: Spread | null }
  /** KU, APP, TH, COM (Everyone only) */
  categories: Record<string, Spread> | null
}

function timedEveryone(counts: Counts, area: 'test' | 'exam', key: string): TimedStats {
  const reach = reachCurve(bucketValues(counts.buckets(`${area}.reach`, key), QUARTERS))
  const sessions = counts.sum(`${area}.start`, key)
  const handedIn = counts.sum(`${area}.done`, key)
  return {
    started: reach[0],
    sessions,
    running: reach.slice(1),
    handedIn,
    timedOut: counts.get(`${area}.timeout`, key),
    abandoned: Math.max(0, sessions - handedIn),
    answered: bucketValues(counts.buckets(`${area}.answered`, key), QUARTERS),
    scores: bandSpread(counts.buckets(`${area}.done`, key)),
  }
}

function categoryScores(counts: Counts, metric: 'test.cat' | 'exam.cat', prefix: string): Record<string, Spread> {
  const out: Record<string, Spread> = {}
  for (const cat of CATEGORIES) out[cat] = bandSpread(counts.buckets(metric, `${prefix}:${cat}`))
  return out
}

export function unitTestStats(id: string, counts: Counts, report: AnalyticsReport, source: Source, o: Outline = outline()): UnitTestStats {
  const known = o.unitById.has(id)
  const name = unitTitle(id, o)
  if (source === 'accounts') {
    const f = report.learners.units[id]
    return {
      id,
      name,
      known,
      timed: {
        started: f?.timed.started ?? 0,
        sessions: null,
        running: null,
        handedIn: f?.timed.handedIn ?? 0,
        timedOut: f?.timed.timedOut ?? 0,
        abandoned: f?.timed.abandoned ?? 0,
        answered: null,
        scores: spreadOfHidden(f?.timed.bands),
      },
      untimed: { started: f?.untimed.started ?? 0, finished: f?.untimed.finished ?? 0, reach: null, scores: null },
      categories: null,
    }
  }
  const reach = kReach(counts.buckets('utest.reach', id))
  return {
    id,
    name,
    known,
    timed: timedEveryone(counts, 'test', id),
    untimed: {
      started: reach[0]?.value ?? 0,
      finished: reach[reach.length - 1]?.value ?? 0,
      reach,
      scores: bandSpread(counts.buckets('utest.done', id)),
    },
    categories: categoryScores(counts, 'test.cat', id),
  }
}

export interface ExamStats {
  id: string
  name: string
  timed: TimedStats
  /** per unit, one exam part per unit (Everyone only) */
  parts: { unitId: string; name: string; scores: Spread }[] | null
  categories: Record<string, Spread> | null
}

export function examStats(courseId: string, counts: Counts, report: AnalyticsReport, source: Source, o: Outline = outline()): ExamStats {
  const name = courseTitle(courseId, o)
  if (source === 'accounts') {
    const f = report.learners.exam[courseId]
    return {
      id: courseId,
      name,
      timed: {
        started: f?.started ?? 0,
        sessions: null,
        running: null,
        handedIn: f?.handedIn ?? 0,
        timedOut: f?.timedOut ?? 0,
        abandoned: Math.max(0, (f?.started ?? 0) - (f?.handedIn ?? 0)),
        answered: null,
        scores: spreadOfHidden(f?.bands),
      },
      parts: null,
      categories: null,
    }
  }
  const unitIds = o.units.filter((u) => u.courseId === courseId).map((u) => u.id)
  for (const k of counts.keys('exam.part')) if (!unitIds.includes(k)) unitIds.push(k)
  return {
    id: courseId,
    name,
    timed: timedEveryone(counts, 'exam', courseId),
    parts: unitIds.map((unitId) => ({ unitId, name: unitTitle(unitId, o), scores: bandSpread(counts.buckets('exam.part', unitId)) })),
    categories: categoryScores(counts, 'exam.cat', courseId),
  }
}

/** Unit ids for the tests tab: the outline's (filtered), then any counted unit this build doesn't know. */
export function testUnitIds(counts: Counts, report: AnalyticsReport, unitFilter: string | null, o: Outline = outline()): string[] {
  const ids = o.units.filter((u) => !unitFilter || u.id === unitFilter).map((u) => u.id)
  if (unitFilter) return ids
  const counted = new Set([
    ...Object.keys(report.learners.units),
    ...['test.reach', 'test.start', 'test.done', 'utest.reach', 'utest.done'].flatMap((m) => counts.keys(m)),
  ])
  return [...ids, ...[...counted].filter((id) => !o.unitById.has(id)).sort()]
}

// ---------------------------------------------------------------------------
// Skills, answers and mistakes
// ---------------------------------------------------------------------------

export const MODE_LABELS: Record<number, string> = {
  [MODE.practice]: 'Practice',
  [MODE.skill]: 'Skill practice',
  [MODE.review]: 'Review',
  [MODE.challenge]: 'Challenge',
  [MODE.utest]: 'Untimed test',
  [MODE.test]: 'Unit test',
  [MODE.exam]: 'Exam',
}
export const MODES = Object.keys(MODE_LABELS).map(Number)

export interface Tally {
  n: number
  correct: number
}
export const accuracy = (t: Tally): number | null => share(t.correct, t.n)

/** An `answer` bucket: mode × 100 + difficulty × 10 + correct. */
export function decodeAnswer(bucket: number): { mode: number; difficulty: number; correct: boolean } {
  return { mode: Math.floor(bucket / 100), difficulty: Math.floor(bucket / 10) % 10, correct: bucket % 10 === 1 }
}

export interface SkillStats {
  id: string
  name: string
  lessonId: string | null
  lessonName: string
  known: boolean
  /** first tries */
  all: Tally
  /** difficulty 1, 2, 3 */
  byDifficulty: [Tally, Tally, Tally]
  byMode: Record<number, Tally>
  secPerAnswer: number | null
  hints: number
  blanks: number
  /** browsers that reached familiar, proficient, mastered (null: hidden, a cell held 1 to 4) */
  mastery: [number | null, number | null, number | null]
  /** account holders: not started, attempted, familiar, proficient, mastered (small cells hidden) */
  accounts: (number | null)[] | null
}

export function skillStats(counts: Counts, report: AnalyticsReport, o: Outline = outline()): SkillStats[] {
  const ids = new Set<string>([...o.skills.keys()])
  for (const m of ['answer', 'answer.sec', 'hint', 'blank', 'mastery']) for (const k of counts.keys(m)) ids.add(k)
  for (const k of Object.keys(report.learners.skills)) ids.add(k)
  const out: SkillStats[] = []
  for (const id of ids) {
    const all: Tally = { n: 0, correct: 0 }
    const byDifficulty: [Tally, Tally, Tally] = [
      { n: 0, correct: 0 },
      { n: 0, correct: 0 },
      { n: 0, correct: 0 },
    ]
    const byMode: Record<number, Tally> = {}
    for (const [bucket, n] of counts.buckets('answer', id)) {
      const a = decodeAnswer(bucket)
      const c = a.correct ? n : 0
      all.n += n
      all.correct += c
      const d = byDifficulty[a.difficulty - 1]
      if (d) {
        d.n += n
        d.correct += c
      }
      const m = (byMode[a.mode] ??= { n: 0, correct: 0 })
      m.n += n
      m.correct += c
    }
    const info = o.skills.get(id)
    const lessonId = info?.lessonId ?? null
    out.push({
      id,
      name: skillTitle(id, o),
      lessonId,
      lessonName: lessonId ? lessonTitle(lessonId, o) : NOT_IN_BUILD,
      known: info !== undefined,
      all,
      byDifficulty,
      byMode,
      secPerAnswer: all.n > 0 ? counts.sum('answer.sec', id) / all.n : null,
      hints: counts.sum('hint', id),
      blanks: counts.sum('blank', id),
      mastery: masterySpread(counts.buckets('mastery', id)),
      accounts: Object.hasOwn(report.learners.skills, id) ? suppress(report.learners.skills[id]) : null,
    })
  }
  const order = (s: SkillStats) => (s.lessonId ? (o.lessons.get(s.lessonId)?.number ?? 9999) : 9999)
  return out.sort((a, b) => order(a) - order(b) || (a.known === b.known ? 0 : a.known ? -1 : 1) || a.name.localeCompare(b.name))
}

/** "forgot-chain-rule" → "Forgot chain rule". */
export function humanize(id: string): string {
  const words = id.replace(/[-_]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : id
}

const labelCache = new Map<string, string>()

/**
 * A mistake's label from the bundled skills: problems generated with that mistake as the target
 * carry its label. Falls back to the id in words when the skill doesn't produce it any more.
 */
export function mistakeLabel(skillId: string, misconceptionId: string): string {
  const key = `${skillId}:${misconceptionId}`
  const hit = labelCache.get(key)
  if (hit !== undefined) return hit
  let label: string | null = null
  for (const difficulty of [2, 1, 3] as const) {
    for (const seed of [1, 2, 3]) {
      try {
        const p = generateWith(skillId, seed, { difficulty, targetMisconception: misconceptionId })
        label = p.parts.flatMap((part) => part.misconceptions).find((m) => m.id === misconceptionId)?.label ?? null
      } catch {
        label = null
      }
      if (label) break
    }
    if (label) break
  }
  const out = label ?? humanize(misconceptionId)
  labelCache.set(key, out)
  return out
}

export interface MistakeRow {
  key: string
  skillId: string
  skillName: string
  label: string
  /** times made (Everyone: wrong parts counted; accounts: summed from their histories) */
  times: number
  /** accounts that made it (account holders only) */
  accounts: number | null
}

export interface MistakeOptions {
  /** labels a mistake (default mistakeLabel, which generates problems: only rows shown are labelled) */
  label?: (skillId: string, misconceptionId: string) => string
  o?: Outline
  /** most rows returned */
  limit?: number
  /** keeps only the mistakes of these skills (default every skill) */
  keep?: (skillId: string) => boolean
}

/** The most common mistakes, largest first: filtered and cut to `limit` before any is labelled. */
export function mistakeRows(counts: Counts, report: AnalyticsReport, source: Source, opts: MistakeOptions = {}): MistakeRow[] {
  const { label = mistakeLabel, o = outline(), limit = 30, keep } = opts
  const raw: [key: string, times: number, accounts: number | null][] =
    source === 'accounts' ? report.learners.mistakes.map(([k, t, a]) => [k, t, a]) : counts.keys('mistake').map((k) => [k, counts.sum('mistake', k), null])
  const split = (key: string) => {
    const i = key.indexOf(':')
    return i === -1 ? { skillId: key, mid: '' } : { skillId: key.slice(0, i), mid: key.slice(i + 1) }
  }
  return raw
    .filter(([key, t]) => t > 0 && (!keep || keep(split(key).skillId)))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, Math.max(0, limit))
    .map(([key, times, accounts]) => {
      const { skillId, mid } = split(key)
      return { key, skillId, skillName: skillTitle(skillId, o), label: label(skillId, mid), times, accounts }
    })
}

// ---------------------------------------------------------------------------
// Other practice modes: skill practice, review and the mastery challenge
// ---------------------------------------------------------------------------

export type OtherArea = 'skill' | 'review' | 'challenge'
export const OTHER_AREAS: readonly { area: OtherArea; label: string }[] = [
  { area: 'skill', label: 'Skill practice' },
  { area: 'review', label: 'Review' },
  { area: 'challenge', label: 'Mastery challenge' },
]

export interface AreaStats {
  area: OtherArea
  label: string
  /** sets started and finished, every set (`<area>.start`, `<area>.done`) */
  sets: number
  done: number
  /** browsers that started and finished, once per skill, lesson or course, first reached in these dates */
  started: number
  finished: number
  /** every skill, lesson or course together: [bucket, at least this far] (0 started, k answered, 100 finished) */
  reach: { bucket: number; value: number }[]
  /** scores of every finished set, small bands hidden */
  scores: Spread
  /** account holders that started and finished one (review and challenge; the report has no skill-practice field) */
  accounts: [started: number, finished: number] | null
}

/** One of the other practice modes, from the anonymous counts (and account facts where the report has them). */
export function areaStats(counts: Counts, report: AnalyticsReport, area: OtherArea): AreaStats {
  let started = 0
  let finished = 0
  for (const key of counts.keys(`${area}.reach`)) {
    const curve = kReach(counts.buckets(`${area}.reach`, key))
    started += curve[0]?.value ?? 0
    finished += curve[curve.length - 1]?.value ?? 0
  }
  const L = report.learners
  return {
    area,
    label: OTHER_AREAS.find((a) => a.area === area)?.label ?? area,
    sets: counts.sum(`${area}.start`),
    done: counts.sum(`${area}.done`),
    started,
    finished,
    reach: kReach(counts.bucketTotals(`${area}.reach`)),
    scores: combinedSpread(counts, `${area}.done`),
    accounts: area === 'review' ? L.review : area === 'challenge' ? L.challenge : null,
  }
}

// ---------------------------------------------------------------------------
// Visitors and the journey
// ---------------------------------------------------------------------------

export const JOURNEY_STEPS = [
  'Visited',
  'Opened a lesson',
  'Played a video',
  'Finished a video',
  'Started practice',
  'Finished a set',
  'Started a unit test',
  'Handed one in',
  'Started the exam',
  'Handed it in',
  'Has an account',
] as const

export function journey(counts: Counts): { label: string; value: number }[] {
  return JOURNEY_STEPS.map((label, i) => ({ label, value: counts.get('journey', '', i + 1) }))
}

export const RETURN_GAPS = ['1 day', '2 to 7 days', '8 to 30 days', '31 days or more'] as const

export function visitorMix(counts: Counts): { firstVisits: number; returning: number; gaps: number[] } {
  const gaps = [1, 2, 3, 4].map((b) => counts.get('visit.day', '', b))
  return { firstVisits: counts.get('visit.day', '', 0), returning: gaps.reduce((a, b) => a + b, 0), gaps }
}

export const DEVICE_LABELS: Record<string, string> = { phone: 'Phone', tablet: 'Tablet', desktop: 'Computer' }
export const SOURCE_LABELS: Record<string, string> = {
  direct: 'Direct or bookmark',
  search: 'Search engine',
  social: 'Social media',
  school: 'School tools',
  other: 'Another site',
}

export const PAGE_LABELS: Record<(typeof PAGE_KINDS)[number], string> = {
  home: 'Home',
  units: 'Units',
  unit: 'A unit',
  lesson: 'A lesson',
  practice: 'Practice',
  'skill-practice': 'Skill practice',
  test: 'Unit test',
  exam: 'Exam',
  challenge: 'Challenge',
  review: 'Review',
  progress: 'My progress',
  account: 'Account',
  settings: 'Settings',
  privacy: 'Privacy',
  worksheet: 'Worksheet (print)',
  'notes-print': 'Notes (print)',
  'unit-print': 'Unit (print)',
  'not-found': 'Page not found',
}
export const pageLabel = (kind: string): string => (Object.hasOwn(PAGE_LABELS, kind) ? PAGE_LABELS[kind as keyof typeof PAGE_LABELS] : humanize(kind))

/** Items of a keyed metric (bucket 0 or every bucket), largest first. */
export function keyed(counts: Counts, metric: string, label: (key: string) => string): { key: string; label: string; value: number }[] {
  return counts
    .keys(metric)
    .map((key) => ({ key, label: label(key), value: counts.sum(metric, key) }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

// ---------------------------------------------------------------------------
// Ranked lists (overview)
// ---------------------------------------------------------------------------

/** Fewest starts (or answers) a lesson or skill needs before it is ranked. */
export const RANK_MIN = 5

export interface Ranked {
  id: string
  name: string
  /** the figure ranked on, 0..1 */
  rate: number
  base: number
}

export function ranked(
  counts: Counts,
  report: AnalyticsReport,
  source: Source,
  o: Outline = outline(),
  top = 5,
): { dropOff: Ranked[]; lowAccuracy: Ranked[]; abandoned: Ranked[] } {
  const lessons = lessonGroups(counts, report, source, null, o).flatMap((g) => g.lessons)
  const dropOff = lessons
    .filter((l) => l.started >= RANK_MIN)
    .map((l) => ({ id: l.id, name: l.name, rate: 1 - (l.finishRate ?? 0), base: l.started }))
    .sort((a, b) => b.rate - a.rate || b.base - a.base)
    .slice(0, top)
  const abandoned = lessons
    .filter((l) => l.practiceStarted >= RANK_MIN)
    .map((l) => ({ id: l.id, name: l.name, rate: 1 - (l.practiceRate ?? 0), base: l.practiceStarted }))
    .sort((a, b) => b.rate - a.rate || b.base - a.base)
    .slice(0, top)
  const lowAccuracy = skillStats(counts, report, o)
    .filter((s) => s.all.n >= 4 * RANK_MIN)
    .map((s) => ({ id: s.id, name: s.name, rate: accuracy(s.all) ?? 0, base: s.all.n }))
    .sort((a, b) => a.rate - b.rate || b.base - a.base)
    .slice(0, top)
  return { dropOff, lowAccuracy, abandoned }
}

// ---------------------------------------------------------------------------
// What every tab receives (AnalyticsPage.tsx)
// ---------------------------------------------------------------------------

export interface TabContext {
  report: AnalyticsReport
  /** the range's counts */
  counts: Counts
  /** all-time counts */
  totals: Counts
  filters: Filters
  o: Outline
  /** a link to a tab (and a lesson of the lesson tab) with these filters, changed by `patch` */
  href: (tab: string, id?: string, patch?: Partial<Filters>) => string
  onAuthLost: () => void
}

// ---------------------------------------------------------------------------
// The report from the server
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** True when a parsed answer looks like an AnalyticsReport (version 1, with its main parts). */
export function isReport(v: unknown): v is AnalyticsReport {
  return (
    isRecord(v) &&
    v.v === 1 &&
    isRecord(v.range) &&
    Array.isArray(v.range.days) &&
    Array.isArray(v.rows) &&
    Array.isArray(v.totals) &&
    isRecord(v.daily) &&
    Array.isArray(v.hours) &&
    isRecord(v.uniques) &&
    isRecord(v.accounts) &&
    isRecord(v.learners) &&
    isRecord(v.system)
  )
}
