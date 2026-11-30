/**
 * When a lesson video counts as watched (lesson "Complete", "Video watched" on My progress, the next
 * step): at least 90 % of it has really been played. Seeking ahead (to the end, say) and letting it
 * play counts the seconds that played, never the part jumped over, and a part played again is not
 * counted twice on the same browser.
 *
 * What is saved and synced (VideoProgress keeps its seven fields; the live server drops any other):
 * - `maxWatchedSec`: how much of the video has been played, in seconds of the video. Each report of
 *   the player adds the part it played that was not counted before (store.ts recordVideoProgress).
 *   So skips and seeks never freeze it, and seeking to the middle and playing the second half counts
 *   half.
 * - `watchedSec`: the real (wall-clock) playing time, for "time watched" and the analytics. Even at
 *   the player's fastest speed it bounds how much of the video can have been played, so
 *   `maxWatchedSec` is always kept within `watchedSec × MAX_PLAYBACK_RATE` and the length. Records
 *   saved before Nov 2026 held the furthest point reached instead, which seeking moved; loading
 *   brings them within that bound (state.ts coerceVideo).
 * - `completed`: set once the rule holds and then kept, through a replacement video of another length
 *   (videoOverride.ts), a reload and a merge. On load a saved flag is dropped only when it was earned
 *   the old way (seeking to the end and letting it play).
 *
 * What this browser keeps besides, not synced (store.ts PLAYED_KEY): the parts of each video it has
 * seen played, shared by its tabs and kept across reloads and days. A part already among them adds
 * nothing, and the video also counts as watched once they cover 90 % of it (after a longer
 * replacement video they can, while `maxWatchedSec` stays within the time played).
 *
 * Known limits, as the synced record holds only an amount:
 * - Parts played on another device (or saved before Nov 2026) are known only by their amount. The
 *   first report on a page puts that amount where it most likely was (`seedSpan`): before the resume
 *   point, and from the start at most. When it was played elsewhere in the video, playing it again
 *   here can count it twice, and the part wrongly taken as played counts nothing when played here
 *   (playing the real one again makes up for it).
 * - Two devices that play different parts without syncing in between keep only the larger amount
 *   when they merge (merge.ts), so that video still needs playing to count.
 * - The lesson player reports at both ends of every skip (components/video/useProgressReporter.ts),
 *   so each of its reports is one stretch of playback and counts exactly. Only a report that holds a
 *   jump (the first on a page opened at a `?t=` link, or a player that does not report its skips) is
 *   counted from the time played and the speed (`reportPart`). The speed comes from the page's media
 *   events (the lesson player always has them); without them a run of short skips, one in each such
 *   report, counts as playing at up to 2x would.
 */
import type { VideoProgress } from './types'

/** Share of the video that must have been played. */
export const VIDEO_COMPLETE_RATIO = 0.9
/** The player's fastest speed (components/video/prefs.ts PLAYBACK_RATES; store.test.ts checks they agree). */
export const MAX_PLAYBACK_RATE = 2
/** The slowest speed counted (the player's slowest is 0.75; the video element itself allows less). */
export const MIN_PLAYBACK_RATE = 0.5
/** Timing slack when deciding whether a report's playback ran on from the previous report's position. */
export const RAN_ON_SLACK_SEC = 1
/** Most parts kept per video (the two closest are joined beyond it). */
export const MAX_SPANS = 64
/** Parts closer than this are joined: reports' timing leaves gaps of a few hundredths of a second between them. */
export const JOIN_GAP_SEC = 0.2

type Played = Pick<VideoProgress, 'maxWatchedSec' | 'watchedSec'>

/** How much of the video has been played: the saved amount, but no more than the time played covers at the fastest speed. */
export function playedReachSec(v: Played): number {
  return Math.max(0, Math.min(v.maxWatchedSec, v.watchedSec * MAX_PLAYBACK_RATE))
}

/** `maxWatchedSec` as it is saved: within what the time played covers at the fastest speed, and within the length when that is known. */
export function boundedPlayedSec(v: Played & Pick<VideoProgress, 'durationSec'>): number {
  const reach = playedReachSec(v)
  return v.durationSec > 0 ? Math.min(reach, v.durationSec) : reach
}

/** True once at least 90 % of the video has been played. */
export function isVideoWatched(v: Played & Pick<VideoProgress, 'durationSec'>): boolean {
  return v.durationSec > 0 && playedReachSec(v) >= VIDEO_COMPLETE_RATIO * v.durationSec
}

/**
 * Whether a saved "watched" stands when progress is loaded. A record saved under this rule keeps
 * `maxWatchedSec` within `watchedSec × MAX_PLAYBACK_RATE`, so its flag stands whatever the length is
 * now (after a replacement video). An older record, whose `maxWatchedSec` was the furthest point
 * (moved by seeking), keeps its flag only if the time played backs it up: seeking to the end and
 * letting the last seconds play is dropped, watching it at 2x is kept.
 */
export function savedWatchedStands(v: Played & Pick<VideoProgress, 'durationSec'>): boolean {
  return v.maxWatchedSec <= v.watchedSec * MAX_PLAYBACK_RATE || isVideoWatched(v)
}

// ---------------------------------------------------------------------------
// Parts of a video's timeline (store.ts keeps the parts this browser has seen played)
// ---------------------------------------------------------------------------

/** Parts of one video's timeline, in seconds: sorted, not overlapping. */
export type Spans = readonly (readonly [number, number])[]

/** Seconds of the timeline the parts cover, within the length when one is given. */
export function coveredSec(spans: Spans, lengthSec = 0): number {
  let n = 0
  for (const [a, b] of spans) n += lengthSec > 0 ? Math.max(0, Math.min(b, lengthSec) - a) : b - a
  return n
}

/** Seconds of [from, to] not already in `spans`. */
export function uncoveredSec(spans: Spans, from: number, to: number): number {
  let left = Math.max(0, to - from)
  for (const [a, b] of spans) left -= Math.max(0, Math.min(b, to) - Math.max(a, from))
  return Math.max(0, left)
}

/** `spans` with [from, to] added. */
export function addSpan(spans: Spans, from: number, to: number): [number, number][] {
  if (!(to > from)) return spans.map(([a, b]) => [a, b])
  const out: [number, number][] = []
  let lo = from
  let hi = to
  for (const [a, b] of spans) {
    if (b < lo) out.push([a, b])
    else if (a > hi) out.push([a, b])
    else {
      lo = Math.min(lo, a)
      hi = Math.max(hi, b)
    }
  }
  out.push([lo, hi])
  return out.sort((x, y) => x[0] - y[0])
}

/** Both sets of parts together. */
export function joinSpans(a: Spans, b: Spans): [number, number][] {
  let out = a.map(([x, y]) => [x, y] as [number, number])
  for (const [x, y] of b) out = addSpan(out, x, y)
  return out
}

/** The parts on a timeline `k` times as long (a replacement video: the same share of it). */
export function scaleSpans(spans: Spans, k: number): [number, number][] {
  return spans.map(([a, b]) => [a * k, b * k])
}

/** Parts less than JOIN_GAP_SEC apart joined, and at most `max` of them: beyond it the two with the smallest gap between them are joined. */
export function compactSpans(spans: Spans, max = MAX_SPANS): [number, number][] {
  const out: [number, number][] = []
  for (const [a, b] of spans) {
    const last = out.at(-1)
    if (last && a - last[1] < JOIN_GAP_SEC) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  while (out.length > Math.max(1, max)) {
    let k = 1
    for (let i = 2; i < out.length; i++) if (out[i][0] - out[i - 1][1] < out[k][0] - out[k - 1][1]) k = i
    out[k - 1] = [out[k - 1][0], out[k][1]]
    out.splice(k, 1)
  }
  return out
}

/**
 * Where the part of a saved amount this browser has no parts for most likely is (another device's,
 * or saved before Nov 2026), or null when there is none to place. Taken to have been played up to
 * the resume point and from the start at most, it is the part both allow: from (resume − amount) to
 * the amount. Watching from the start and stopping, the usual case, gives all of it; opening at a
 * `?t=` link and playing on gives little or nothing, so nothing played since is held back wrongly.
 */
export function seedSpan(v: Played & Pick<VideoProgress, 'lastPositionSec' | 'durationSec'>, knownSec: number): [number, number] | null {
  const rest = playedReachSec(v) - knownSec
  if (!(rest > RAN_ON_SLACK_SEC)) return null
  const resume = v.durationSec > 0 ? Math.min(v.lastPositionSec, v.durationSec) : v.lastPositionSec
  const from = Math.max(0, resume - rest)
  const to = Math.min(rest, resume)
  return to > from ? [from, to] : null
}

// ---------------------------------------------------------------------------
// What one report of the player played (store.ts recordVideoProgress)
// ---------------------------------------------------------------------------

/**
 * The speed a report was played at, as far as the page knows it: `now` the speed at the report,
 * `high` the highest it was since the previous report (store.ts reads them from the page's media
 * 'playing' and 'ratechange' events). Not known, `high` is the fastest speed and `now` a guess.
 */
export interface Speed {
  now: number
  high: number
}

export interface ReportPart {
  /** the part of the video taken to have played */
  from: number
  to: number
  /** playback ran on from the previous report's position (the part is exact); otherwise it is an estimate */
  ranOn: boolean
}

export const clampRate = (r: number) => (Number.isFinite(r) ? Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, r)) : 1)

/**
 * The part of the video one report played. `prevSec` is where the previous report left off,
 * `positionSec` where this one is and `playedSec` the real time played in between.
 * - Playback ran on when the position moved on by no more than that time allows at the speed (up to
 *   RAN_ON_SLACK_SEC more, for timing): the part from the previous position to this one, at most
 *   that time at that speed.
 * - Otherwise the report holds a skip or a step back: the time played at the speed, ending at this
 *   position. So a skip never counts, whatever its size (apart from that slack). The lesson player
 *   reports where each skip starts and lands, so its reports run on and this is rare: the first
 *   report on a page opened at a `?t=` link, say.
 * Without a known speed the fastest is allowed, so a run of short skips, each within a report,
 * counts as playing that fast would; the bound by the time played still holds.
 */
export function reportPart(prevSec: number, positionSec: number, playedSec: number, speed: Speed): ReportPart {
  const advance = positionSec - prevSec
  const most = playedSec * clampRate(speed.high)
  if (advance >= -RAN_ON_SLACK_SEC && advance <= most + RAN_ON_SLACK_SEC) {
    return { from: Math.min(positionSec, Math.max(prevSec, positionSec - most)), to: positionSec, ranOn: true }
  }
  return { from: Math.max(0, positionSec - playedSec * clampRate(speed.now)), to: positionSec, ranOn: false }
}

/** The speed a report that ran on was played at, or null when it is too short to tell. */
export function reportRate(prevSec: number, positionSec: number, playedSec: number): number | null {
  return playedSec >= 2 && positionSec > prevSec ? clampRate((positionSec - prevSec) / playedSec) : null
}
