/**
 * The local days a lesson video was played on (VideoProgress.days). Progress and the activity log
 * are kept from the first visit (owner, Nov 2026), so a day spent only watching keeps its square in
 * Days active and its row in the activity log when the same video plays again on a later day, here
 * or on another device. Pure helpers for the store (a play adds to its day), loading (state.ts), the
 * merge (merge.ts) and the selectors.
 */
import { dayKey } from './dates'
import type { VideoDay, VideoProgress } from './types'

/** Days kept per video at most, the newest: years of playing the same video every day. */
export const MAX_VIDEO_DAYS = 1000

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

const round1 = (n: number) => Math.round(n * 10) / 10

/** The newest MAX_VIDEO_DAYS days, oldest first ("YYYY-MM-DD" sorts by date). */
function newest(days: Record<string, VideoDay>): Record<string, VideoDay> {
  const out: Record<string, VideoDay> = {}
  for (const key of Object.keys(days).sort().slice(-MAX_VIDEO_DAYS)) out[key] = days[key]
  return out
}

/** One day; `total` marks its `sec` as a running total (VideoDay.total). */
const day = (at: number, sec: number, total: boolean | undefined): VideoDay => (total ? { at, sec, total: true } : { at, sec })

/**
 * The days a record was played on. A record saved before Dec 2026 (or by an older version of the
 * app, which drops the days) has none: it reads as played on the day of its last update, the way it
 * showed before, with its running total of time played (marked `total`, so the days before it that
 * another copy has are not counted twice).
 */
export function videoDays(v: Pick<VideoProgress, 'days' | 'watchedSec' | 'updatedAt'>): Record<string, VideoDay> {
  if (v.days) return v.days
  return v.watchedSec > 0 && v.updatedAt > 0 ? { [dayKey(v.updatedAt)]: day(v.updatedAt, v.watchedSec, true) } : {}
}

/** `days` with `sec` more seconds played at `at`, on that time's local day (a running total stays one). */
export function addVideoDay(days: Record<string, VideoDay>, at: number, sec: number): Record<string, VideoDay> {
  const key = dayKey(at)
  const cur = days[key]
  return newest({ ...days, [key]: day(Math.max(at, cur?.at ?? 0), round1((cur?.sec ?? 0) + sec), cur?.total) })
}

/**
 * Two copies' days together: every day either has, with its latest time and the larger time played
 * (the same day from two copies is one day, as the merge keeps the larger total). A day that is a
 * running total in either copy stays one, so it never counts the days before it again. Commutative
 * and idempotent, like the rest of the merge.
 */
export function mergeVideoDays(a: Record<string, VideoDay>, b: Record<string, VideoDay>): Record<string, VideoDay> {
  const out: Record<string, VideoDay> = { ...a }
  for (const [key, d] of Object.entries(b)) {
    const x = out[key]
    out[key] = x ? day(Math.max(x.at, d.at), Math.max(x.sec, d.sec), x.total || d.total) : d
  }
  return newest(out)
}

/**
 * The seconds played on each day, oldest first: a day's own `sec`, or for a running total (`total`)
 * what the days before it don't already count. So the minutes of the activity log add up without
 * counting any twice, also after a merge with a copy saved before Dec 2026 or by an older version of
 * the app (its total holds days this copy has on their own).
 */
export function videoDayShares(days: Record<string, VideoDay>): [key: string, day: VideoDay, sec: number][] {
  const out: [string, VideoDay, number][] = []
  let counted = 0
  for (const key of Object.keys(days).sort()) {
    const d = days[key]
    const sec = d.total ? Math.max(0, round1(d.sec - counted)) : d.sec
    counted = round1(counted + sec)
    out.push([key, d, sec])
  }
  return out
}

/**
 * Saved days, checked (the value comes from storage, the server or a file): a real day key, a time
 * that `isTime` accepts and seconds played (and whether they are a running total). Null when it isn't
 * a record of days at all.
 */
export function coerceVideoDays(v: unknown, isTime: (t: unknown) => t is number): Record<string, VideoDay> | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const out: Record<string, VideoDay> = {}
  for (const [key, d] of Object.entries(v)) {
    if (!DAY_KEY.test(key) || typeof d !== 'object' || d === null) continue
    const { at, sec, total } = d as { at?: unknown; sec?: unknown; total?: unknown }
    if (!isTime(at) || at <= 0 || typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) continue
    out[key] = day(at, sec, total === true)
  }
  return newest(out)
}
