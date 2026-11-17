/**
 * What this browser has already counted, so once-per-browser and once-per-day counts are sent once.
 * Kept in localStorage under "tangent.stats.v1" (through safeStorage). It holds no id, no name and
 * no answers: only days, ISO weeks and months, and which metric, key and bucket were sent.
 *
 * `gate` is pure: it takes candidate counts, drops the ones already sent and returns the new marks.
 * When the marks can't be saved (storage refused), only `count`, `sum` and `live` metrics go out,
 * so a browser without storage is never counted as new on every page.
 */
import { bucketList, isoWeek, metricSpec, monthOf, type Device, type MetricSpec, type Source, type StatsTuple } from './contract'
import { parseJson, type SafeStorage } from '../progress/storage'

export const MARKS_KEY = 'tangent.stats.v1'

export interface Marks {
  v: 1
  /** the first Eastern day this browser was counted (visit.day bucket 0), or null */
  first: string | null
  /** the last Eastern day visit.day was counted */
  day: string | null
  /** the ISO week visit.week was last counted ('2026-W47') */
  week: string | null
  /** the month visit.month was last counted ('2026-11') */
  month: string | null
  /** furthest bucket counted, by "metric|key", for the `once` metrics that only go up (the reach metrics, mastery, lesson.open) */
  reach: Record<string, number>
  /** buckets counted as a bit mask (1 << bucket), by "metric|key", for unit.reach (its steps can come in any order) */
  bits: Record<string, number>
  /** the journey steps counted, as a bit mask (1 << step) */
  journey: number
  /** the daily metrics counted today, as "metric|key" */
  today: { day: string; keys: string[] }
}

export function emptyMarks(): Marks {
  return { v: 1, first: null, day: null, week: null, month: null, reach: {}, bits: {}, journey: 0, today: { day: '', keys: [] } }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const dayOrNull = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const strOrNull = (v: unknown, re: RegExp): string | null => (typeof v === 'string' && re.test(v) ? v : null)

function numberMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!isRecord(v)) return out
  for (const [k, n] of Object.entries(v)) {
    if (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && k.length <= 200) out[k] = n
  }
  return out
}

/** Marks from storage, with anything malformed dropped (never throws). */
export function parseMarks(raw: unknown): Marks {
  if (!isRecord(raw) || raw.v !== 1) return emptyMarks()
  const today = isRecord(raw.today) ? raw.today : {}
  return {
    v: 1,
    first: dayOrNull(raw.first),
    day: dayOrNull(raw.day),
    week: strOrNull(raw.week, /^\d{4}-W\d{2}$/),
    month: strOrNull(raw.month, /^\d{4}-\d{2}$/),
    reach: numberMap(raw.reach),
    bits: numberMap(raw.bits),
    journey: typeof raw.journey === 'number' && Number.isSafeInteger(raw.journey) && raw.journey >= 0 ? raw.journey : 0,
    today: {
      day: dayOrNull(today.day) ?? '',
      keys: Array.isArray(today.keys) ? today.keys.filter((k): k is string => typeof k === 'string').slice(0, 2000) : [],
    },
  }
}

export function loadMarks(storage: SafeStorage): Marks {
  return parseMarks(parseJson(storage.get(MARKS_KEY)))
}

/** False when the browser refused to keep them. */
export function saveMarks(storage: SafeStorage, marks: Marks): boolean {
  return storage.set(MARKS_KEY, JSON.stringify(marks))
}

/** The journey steps that are about visiting, not progress: 1 visited, 11 has an account. */
const VISIT_JOURNEY = (1 << 1) | (1 << 11)

/**
 * After a progress reset ("start over" in Settings): forget what progress was counted, so the next
 * learner on this browser counts as starting fresh. Visit marks stay.
 */
export function clearProgressMarks(marks: Marks): Marks {
  return { ...marks, reach: {}, bits: {}, journey: marks.journey & VISIT_JOURNEY }
}

const DAY_MS = 86_400_000
function dayNumber(day: string): number {
  return Math.round(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / DAY_MS)
}

/** visit.day's bucket: 0 first visit ever, 1 = 1 day since the last one, 2 = 2-7 days, 3 = 8-30, 4 = 31 or more. */
export function returnGap(marks: Marks, day: string): number {
  if (marks.first === null || marks.day === null) return 0
  const gap = dayNumber(day) - dayNumber(marks.day)
  if (gap <= 1) return 1
  if (gap <= 7) return 2
  if (gap <= 30) return 3
  return 4
}

export interface VisitEnv {
  device: Device
  /** where this tab came from, only on the first page of a tab (else null) */
  source: Source | null
  /** an account hint is present (signed in on this browser) */
  account: boolean
}

/** The visit counts for a page view on `day` (the gate keeps the ones not yet sent today, this week, ...). */
export function visitEvents(marks: Marks, day: string, env: VisitEnv): StatsTuple[] {
  const out: StatsTuple[] = [
    ['visit.day', '', returnGap(marks, day), 1],
    ['visit.week', '', 0, 1],
    ['visit.month', '', 0, 1],
    ['visit.device', env.device, 0, 1],
    ['journey', '', 1, 1],
  ]
  if (env.account) out.push(['visit.acct', '', 0, 1], ['journey', '', 11, 1])
  if (env.source !== null) out.push(['visit.from', env.source, 0, 1])
  return out
}

/** practice.reach and friends: 0 started, k = answered k (1 to 99), 100 finished. */
function isKReach(spec: MetricSpec): boolean {
  return spec.buckets.length === 2 && spec.buckets[0] === 0 && spec.buckets[1] === 100
}

const PASS_THROUGH = new Set(['count', 'sum', 'live'])

export interface GateContext {
  /** today's Eastern day */
  day: string
  /** false when the marks can't be kept: only count, sum and live metrics pass */
  persistent: boolean
}

/**
 * Drops what this browser already counted and returns what to send plus the marks after sending it.
 * - once: unit.reach and journey once per bucket; the others (reach metrics, mastery, lesson.open)
 *   only go up, and each new furthest bucket also sends the ones skipped on the way (reaching 50 %
 *   of a video counts 10 to 50 too); a k-reach jump to 100 (finished) sends only 0 and 100;
 * - daily, weekly, monthly: once per Eastern day, ISO week or month;
 * - session, count, sum, live: always (the caller sends a session metric once per tab).
 */
export function gate(marks: Marks, events: readonly StatsTuple[], ctx: GateContext): { send: StatsTuple[]; marks: Marks; changed: boolean } {
  const send: StatsTuple[] = []
  const next: Marks = { ...marks, reach: { ...marks.reach }, bits: { ...marks.bits }, today: { day: marks.today.day, keys: [...marks.today.keys] } }
  if (next.today.day !== ctx.day) next.today = { day: ctx.day, keys: [] }
  let changed = false

  for (const t of events) {
    const [metric, key, bucket] = t
    const spec = metricSpec(metric)
    if (!spec) continue
    if (PASS_THROUGH.has(spec.kind)) {
      send.push(t)
      continue
    }
    if (!ctx.persistent) continue
    if (spec.kind === 'session') {
      send.push(t)
      continue
    }
    const mk = `${metric}|${key}`
    if (spec.kind === 'daily') {
      if (next.today.keys.includes(mk)) continue
      next.today.keys.push(mk)
      if (metric === 'visit.day') {
        next.day = ctx.day
        next.first ??= ctx.day
      }
      send.push([metric, key, bucket, 1])
      changed = true
      continue
    }
    if (spec.kind === 'weekly' || spec.kind === 'monthly') {
      const period = spec.kind === 'weekly' ? isoWeek(ctx.day) : monthOf(ctx.day)
      const field = spec.kind === 'weekly' ? 'week' : 'month'
      if (next[field] === period) continue
      next[field] = period
      send.push([metric, key, bucket, 1])
      changed = true
      continue
    }
    // once
    if (metric === 'journey') {
      const bit = 2 ** bucket
      if (Math.floor(next.journey / bit) % 2 === 1) continue
      next.journey += bit
      send.push([metric, key, bucket, 1])
      changed = true
      continue
    }
    if (metric === 'unit.reach') {
      const mask = next.bits[mk] ?? 0
      const bit = 2 ** bucket
      if (Math.floor(mask / bit) % 2 === 1) continue
      next.bits[mk] = mask + bit
      send.push([metric, key, bucket, 1])
      changed = true
      continue
    }
    const prev = next.reach[mk]
    if (prev !== undefined && bucket <= prev) continue
    if (isKReach(spec)) {
      if (prev === undefined && bucket > 0) send.push([metric, key, 0, 1])
      if (bucket === 100) send.push([metric, key, 100, 1])
      else for (let b = prev === undefined ? (bucket > 0 ? 1 : 0) : prev + 1; b <= bucket; b++) send.push([metric, key, b, 1])
    } else {
      for (const b of bucketList(spec)) if ((prev === undefined || b > prev) && b <= bucket) send.push([metric, key, b, 1])
    }
    next.reach[mk] = bucket
    changed = true
  }
  return { send, marks: changed ? next : marks, changed }
}
