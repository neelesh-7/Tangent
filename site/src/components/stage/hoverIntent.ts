/**
 * Hover intent in the units section (docs/REDESIGN.md section 5): a mouse on its way from a lesson
 * row to that row's card, open in the array beside the list (its play button), crosses other rows,
 * the list's empty space and other cards of the array; none of them takes over on the way.
 *
 * The open card, and the hovered row with it, stay active while the pointer travels: while it heads
 * for the open card (at any speed, its way reaching the card's box or coming within
 * HOVER_INTENT.tolerance of it, as a hand's path bows or sags), and, over the array, while it moves
 * fast. Another row or card takes over once the pointer has stopped travelling for
 * HOVER_INTENT.switchMs: resting on it, or moving slowly within it, not towards the open card.
 * Moving along the list (up or down over its rows, anywhere along them) still changes the row at
 * once: there only a way that reaches the card's box itself heads for it, and none once the mouse is
 * walking the list (activeLesson.ts), as the array slides each row's card into place under it. The
 * keyboard, the scroll and touch never go through here.
 *
 * The mouse's motion is read over the last HOVER_INTENT.windowMs, by time, whatever the screen's
 * refresh rate (a 360 Hz screen reports six moves for each one a 60 Hz screen does).
 *
 * Pure: the engine (the array's cards, stageMath stepHover) and the units list (activeLesson.ts,
 * its rows) each keep a trail of the mouse and ask the same questions of it.
 */
import type { Rect } from './types'

export const HOVER_INTENT = {
  /** another row or card takes over once the pointer has stopped travelling this long (ms) */
  switchMs: 180,
  /** the pointer's motion is read over this long (ms) */
  windowMs: 80,
  /** a move the browser reports after a pause took at most this long (ms): the mouse rested until just before it */
  stepMs: 40,
  /** faster than this (px per ms) the pointer is passing over the array's cards, not choosing one */
  fast: 0.3,
  /** it must move at least this far over the window (px) to be heading anywhere (a hand's tremor is not) */
  minMove: 4,
  /** the open card's box is widened by this much (px) for the heading test: a hand's path bows a little */
  slack: 24,
  /** a mouse within this of the way to the card's box (radians, about 20 degrees) still heads for it: a hand's path to it bows or sags (not along the list) */
  tolerance: 0.35,
  /** a mouse this far outside the way to the card's box (radians, about 40 degrees) has turned away from the card: along the list, up, down or back */
  away: 0.7,
  /** over the list's rows, a mouse moving within this of straight up or down (radians, about 37 degrees) goes along the list: it heads for the card only where its way reaches the card's box itself, and never while walking the list */
  along: 0.65,
} as const

/** The mouse's last positions (px, viewport) and when (ms, performance.now()), newest at `head`. */
export interface PointerTrail {
  x: Float64Array
  y: Float64Array
  t: Float64Array
  /** how many are kept (up to the arrays' length) */
  n: number
  head: number
}

/** A trail keeps this many positions to begin with (120 ms at 260 Hz) ... */
const TRAIL = 32
/** ... and grows, by doubling, while the oldest is still within the window and a margin, up to this many (about 8 KB a coordinate) */
const TRAIL_MAX = 1024
/**
 * How long a position is kept (ms): the window and a margin, for a look a little before the newest
 * move (a frame's time is when the frame began, the move's when it was handled).
 */
const KEEP_MS = HOVER_INTENT.windowMs + 50

export function newPointerTrail(): PointerTrail {
  return { x: new Float64Array(TRAIL), y: new Float64Array(TRAIL), t: new Float64Array(TRAIL), n: 0, head: -1 }
}

/** Forgets the trail (the mouse left the window, or the page moved under it). */
export function clearPointerTrail(trail: PointerTrail): void {
  trail.n = 0
  trail.head = -1
}

/** Twice the room, the positions kept in order (oldest first). */
function growTrail(trail: PointerTrail): void {
  const size = trail.x.length
  const x = new Float64Array(size * 2)
  const y = new Float64Array(size * 2)
  const t = new Float64Array(size * 2)
  for (let k = 0; k < trail.n; k++) {
    const i = (trail.head - trail.n + 1 + k + size) % size
    x[k] = trail.x[i]
    y[k] = trail.y[i]
    t[k] = trail.t[i]
  }
  trail.x = x
  trail.y = y
  trail.t = t
  trail.head = trail.n - 1
}

/**
 * Adds where the mouse is now. A full trail drops its oldest position, unless the next one is still
 * within KEEP_MS (then the oldest is where the window's first move came from): it grows instead, so
 * a screen of any refresh rate keeps the whole window.
 */
export function pushPointer(trail: PointerTrail, x: number, y: number, t: number): void {
  const size = trail.x.length
  if (trail.n === size && size < TRAIL_MAX && trail.t[(trail.head + 2) % size] > t - KEEP_MS) growTrail(trail)
  const room = trail.x.length
  trail.head = (trail.head + 1) % room
  trail.x[trail.head] = x
  trail.y[trail.head] = y
  trail.t[trail.head] = t
  trail.n = Math.min(trail.n + 1, room)
}

/** What the mouse did over the last HOVER_INTENT.windowMs: where it is, where it went (dx, dy: from where it was), how far it went along its path. */
export interface PointerMotion {
  x: number
  y: number
  dx: number
  dy: number
  length: number
}

/**
 * The mouse's motion at `now`: its path over the window, from where it was when the window began
 * (on the move that led into it, taken as steady over that move, or over its last
 * HOVER_INTENT.stepMs for a move after a pause) to where it is, and the path's length. So the same
 * motion reads the same at any refresh rate. None once it has rested for the window.
 */
export function pointerMotion(trail: PointerTrail, now: number, out: PointerMotion = { x: 0, y: 0, dx: 0, dy: 0, length: 0 }): PointerMotion {
  out.dx = 0
  out.dy = 0
  out.length = 0
  if (trail.n === 0) {
    out.x = NaN
    out.y = NaN
    return out
  }
  const size = trail.x.length
  const h = trail.head
  out.x = trail.x[h]
  out.y = trail.y[h]
  const since = now - HOVER_INTENT.windowMs
  let fromX = out.x
  let fromY = out.y
  let newer = h
  for (let k = 1; k < trail.n; k++) {
    const at = trail.t[newer]
    if (!(at > since)) break
    const older = (h - k + size) % size
    const ex = trail.x[newer] - trail.x[older]
    const ey = trail.y[newer] - trail.y[older]
    // how much of this move falls within the window
    const took = Math.min(at - trail.t[older], HOVER_INTENT.stepMs)
    const share = took > 0 ? Math.min(1, (at - since) / took) : 1
    fromX = trail.x[newer] - share * ex
    fromY = trail.y[newer] - share * ey
    out.length += share * Math.hypot(ex, ey)
    if (share < 1) break
    newer = older
  }
  out.dx = out.x - fromX
  out.dy = out.y - fromY
  return out
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Whether a pointer at (x, y) moving along (dx, dy) heads for `box` (px, viewport) widened by
 * `slack`: within the box, towards its middle; outside it, its way reaches the box (within the
 * cone from the pointer to the box's corners), or with `tolerance` (radians) comes within that of
 * reaching it.
 */
export function headsFor(x: number, y: number, dx: number, dy: number, box: Rect, slack: number = HOVER_INTENT.slack, tolerance = 0): boolean {
  if (dx === 0 && dy === 0) return false
  const l = box.left - slack
  const t = box.top - slack
  const r = box.left + box.width + slack
  const b = box.top + box.height + slack
  const cx = (l + r) / 2 - x
  const cy = (t + b) / 2 - y
  if (x >= l && x <= r && y >= t && y <= b) return dx * cx + dy * cy > 0
  // the box seen from outside spans less than half a turn round the way to its middle, so the
  // corners' angles from that way do not wrap
  const base = Math.atan2(cy, cx)
  let lo = Infinity
  let hi = -Infinity
  for (const [px, py] of [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ]) {
    const a = wrap(Math.atan2(py - y, px - x) - base)
    if (a < lo) lo = a
    if (a > hi) hi = a
  }
  const at = wrap(Math.atan2(dy, dx) - base)
  return at >= lo - tolerance && at <= hi + tolerance
}

const scratch: PointerMotion = { x: 0, y: 0, dx: 0, dy: 0, length: 0 }

/** Which way the mouse is going as against the open card: towards it, away from it, or not clearly either. */
export type Course = 'towards' | 'away' | 'unsure'

/** The list's rows across the screen (px, viewport). */
export interface RowsSpan {
  left: number
  right: number
}

const moving = (m: PointerMotion) => m.length >= HOVER_INTENT.minMove && Math.hypot(m.dx, m.dy) >= HOVER_INTENT.minMove

/** Whether motion `m` goes along the list: over its rows in `rows`, within HOVER_INTENT.along of straight up or down. */
function alongTheList(m: PointerMotion, rows: RowsSpan | null): boolean {
  return rows !== null && moving(m) && m.x >= rows.left && m.x <= rows.right && Math.abs(m.dx) <= Math.abs(m.dy) * Math.tan(HOVER_INTENT.along)
}

/** Whether the mouse moves along the list at `now` (over its rows in `rows`, within HOVER_INTENT.along of straight up or down). */
export function movesAlongList(trail: PointerTrail, now: number, rows: RowsSpan | null): boolean {
  return alongTheList(pointerMotion(trail, now, scratch), rows)
}

/**
 * Where the mouse is going at `now` as against the open card in `box` (null: none), having moved at
 * least HOVER_INTENT.minMove: along the list (movesAlongList, over the list's rows in `rows`),
 * 'towards' the card only where its way reaches the card's box, and never while `walking` (the
 * mouse is walking the list, activeLesson.ts), else 'away'; otherwise 'towards' it where its way
 * reaches the card's box or comes within HOVER_INTENT.tolerance of it, 'away' well off it (up,
 * down or back, or there is no open card), 'unsure' a little off it. 'unsure' while it rests or
 * trembles.
 */
export function courseFor(trail: PointerTrail, now: number, box: Rect | null, rows: RowsSpan | null = null, walking = false): Course {
  const m = pointerMotion(trail, now, scratch)
  if (!moving(m)) return 'unsure'
  if (box === null) return 'away'
  if (alongTheList(m, rows)) return !walking && headsFor(m.x, m.y, m.dx, m.dy, box) ? 'towards' : 'away'
  if (headsFor(m.x, m.y, m.dx, m.dy, box, HOVER_INTENT.slack, HOVER_INTENT.tolerance)) return 'towards'
  return headsFor(m.x, m.y, m.dx, m.dy, box, HOVER_INTENT.slack, HOVER_INTENT.away) ? 'unsure' : 'away'
}

/**
 * Whether the pointer is travelling at `now`, so the open card (in `box`, null for none) and its
 * row stay: it heads for the open card (courseFor), or, with `fastCounts` (over the array's cards),
 * it moves faster than HOVER_INTENT.fast.
 */
export function travels(trail: PointerTrail, now: number, box: Rect | null, fastCounts: boolean): boolean {
  const m = pointerMotion(trail, now, scratch)
  if (m.length < HOVER_INTENT.minMove) return false
  if (fastCounts && m.length >= HOVER_INTENT.fast * HOVER_INTENT.windowMs) return true
  return box !== null && courseFor(trail, now, box) === 'towards'
}
