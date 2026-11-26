/**
 * The ring's maths as plain functions (no three, no DOM): springs, the ring layout, which setting is
 * active, the card in front and where it lands on screen, the cover atlas grid. The engine
 * (engine.ts) copies these results into three's matrices; stageMath.test.ts checks them.
 *
 * Scene: the camera sits at (0, 0, CAMERA.z) looking down -z (no rotation), so "facing the screen"
 * is a card whose face points along +z. The ring lies in the x-z plane around the origin; every
 * card stands in a plane through the ring's axis (a rolodex), so cards at the ring's left and right
 * face the viewer and cards at its front and back are edge-on.
 */
import type { CoverSprite, Rect, StageConfig, StageSet } from './types'

// ---- Scene constants -----------------------------------------------------------------------

export const CAMERA = { z: 5, fovY: 35 } as const

/** Number of cards, ring radius, and one card's size (16:9, thin) in scene units. */
export const RING = { count: 45, radius: 1, cardW: 0.64, cardH: 0.36, cardT: 0.018 } as const

/** Springs for every number of a setting (overdamped: about a second to settle, no overshoot). */
export const SPRING = { stiffness: 50, damping: 20, mass: 1, maxDt: 0.05 } as const

/** Idle motion: radians a second per unit of `speed`, ring turns a second per unit of `spin`. */
export const IDLE = { turn: 0.1, twist: 0.05 } as const

// ---- Vectors and quaternions ---------------------------------------------------------------

export type Vec3 = [number, number, number]
/** x, y, z, w */
export type Quat = [number, number, number, number]

export interface Pose {
  /** centre */
  p: Vec3
  /** orientation */
  q: Quat
  /** uniform scale */
  s: number
}

export function newPose(): Pose {
  return { p: [0, 0, 0], q: [0, 0, 0, 1], s: 1 }
}

export function quatAxisAngle(x: number, y: number, z: number, angle: number, out: Quat = [0, 0, 0, 1]): Quat {
  const h = angle / 2
  const s = Math.sin(h)
  out[0] = x * s
  out[1] = y * s
  out[2] = z * s
  out[3] = Math.cos(h)
  return out
}

/** a * b (rotate by b, then by a). `out` may be a or b. */
export function quatMul(a: Quat, b: Quat, out: Quat = [0, 0, 0, 1]): Quat {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  out[0] = aw * bx + ax * bw + ay * bz - az * by
  out[1] = aw * by - ax * bz + ay * bw + az * bx
  out[2] = aw * bz + ax * by - ay * bx + az * bw
  out[3] = aw * bw - ax * bx - ay * by - az * bz
  return out
}

export function quatRotate(q: Quat, v: Vec3, out: Vec3 = [0, 0, 0]): Vec3 {
  const [qx, qy, qz, qw] = q
  const [vx, vy, vz] = v
  // t = 2 * cross(q.xyz, v); v' = v + w * t + cross(q.xyz, t)
  const tx = 2 * (qy * vz - qz * vy)
  const ty = 2 * (qz * vx - qx * vz)
  const tz = 2 * (qx * vy - qy * vx)
  out[0] = vx + qw * tx + (qy * tz - qz * ty)
  out[1] = vy + qw * ty + (qz * tx - qx * tz)
  out[2] = vz + qw * tz + (qx * ty - qy * tx)
  return out
}

/** Shortest-path spherical interpolation. `out` may be a. */
export function quatSlerp(a: Quat, b: Quat, t: number, out: Quat = [0, 0, 0, 1]): Quat {
  let [bx, by, bz, bw] = b
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw
  if (cos < 0) {
    cos = -cos
    bx = -bx
    by = -by
    bz = -bz
    bw = -bw
  }
  let k0: number
  let k1: number
  if (cos > 0.9995) {
    k0 = 1 - t
    k1 = t
  } else {
    const angle = Math.acos(Math.min(1, cos))
    const sin = Math.sin(angle)
    k0 = Math.sin((1 - t) * angle) / sin
    k1 = Math.sin(t * angle) / sin
  }
  const x = k0 * a[0] + k1 * bx
  const y = k0 * a[1] + k1 * by
  const z = k0 * a[2] + k1 * bz
  const w = k0 * a[3] + k1 * bw
  const len = Math.hypot(x, y, z, w) || 1
  out[0] = x / len
  out[1] = y / len
  out[2] = z / len
  out[3] = w / len
  return out
}

/** Pose between a and b (t 0..1). `out` may be a. */
export function lerpPose(a: Pose, b: Pose, t: number, out: Pose = newPose()): Pose {
  for (let k = 0; k < 3; k++) out.p[k] = a.p[k] + (b.p[k] - a.p[k]) * t
  quatSlerp(a.q, b.q, t, out.q)
  out.s = a.s + (b.s - a.s) * t
  return out
}

// ---- Settings ------------------------------------------------------------------------------

/** The numbers of a setting, in the order the springs hold them. */
export const CONFIG_FIELDS = ['scale', 'position.x', 'position.y', 'rotation.x', 'rotation.y', 'speed', 'spin', 'tilt', 'dim'] as const

export type ConfigVector = number[]

export function configVector(c: StageConfig): ConfigVector {
  return [c.scale, c.position.x, c.position.y, c.rotation.x, c.rotation.y, c.speed, c.spin, c.tilt, c.dim]
}

/** The sprung numbers by name (what ringCardPose reads). */
export interface RingShape {
  scale: number
  x: number
  y: number
  roll: number
  pitch: number
  speed: number
  spin: number
  tilt: number
  dim: number
}

export function ringShape(v: ArrayLike<number>, out: RingShape = {} as RingShape): RingShape {
  out.scale = v[0]
  out.x = v[1]
  out.y = v[2]
  out.roll = v[3]
  out.pitch = v[4]
  out.speed = v[5]
  out.spin = v[6]
  out.tilt = v[7]
  out.dim = Math.min(1, Math.max(0, v[8]))
  return out
}

/**
 * How much smaller the ring is drawn on a narrow screen: settings are written for a landscape
 * screen, and with the camera's fixed vertical field of view a phone held upright sees less than a
 * third of the width. 1 from a 7:5 screen up, never below 0.5.
 */
export function viewportFit(vp: { width: number; height: number }): number {
  return Math.min(1, Math.max(0.5, vp.width / vp.height / 1.4))
}

/** A stable key for a setting (null: no ring), so equal settings written as new objects compare equal. */
export function configKey(c: StageConfig | null): string {
  if (!c) return 'null'
  const set = typeof c.set === 'object' ? { unit: c.set.unit } : c.set
  return JSON.stringify({
    set,
    scale: c.scale,
    position: { x: c.position.x, y: c.position.y },
    rotation: { x: c.rotation.x, y: c.rotation.y },
    speed: c.speed,
    spin: c.spin,
    tilt: c.tilt,
    dim: c.dim,
  })
}

export function sameSet(a: StageSet, b: StageSet): boolean {
  if (typeof a === 'object' || typeof b === 'object') {
    return typeof a === 'object' && typeof b === 'object' && a.unit === b.unit
  }
  return a === b
}

export interface StageTrigger<T> {
  /** the trigger element's top, px from the viewport's top */
  top: number
  /** registration order (a later one wins a tie) */
  order: number
  config: T
}

/**
 * The active setting: the trigger furthest down the page whose top is above the bottom of the
 * viewport (the last one the reader has reached), else the page's default.
 */
export function pickActiveConfig<T>(triggers: readonly StageTrigger<T>[], viewportBottom: number, fallback: T | null): T | null {
  let best: StageTrigger<T> | null = null
  for (const t of triggers) {
    if (!(t.top < viewportBottom)) continue
    if (!best || t.top > best.top || (t.top === best.top && t.order > best.order)) best = t
  }
  return best ? best.config : fallback
}

// ---- Springs -------------------------------------------------------------------------------

export interface SpringParams {
  stiffness: number
  damping: number
  mass: number
}

/**
 * One step of a damped spring pulling x towards target, solved exactly (any dt is stable).
 * Returns [x, velocity].
 */
export function springStep(x: number, v: number, target: number, dt: number, params: SpringParams = SPRING): [number, number] {
  const y0 = x - target
  if (dt <= 0) return [x, v]
  const w0 = Math.sqrt(params.stiffness / params.mass)
  const zeta = params.damping / (2 * Math.sqrt(params.stiffness * params.mass))
  let y: number
  let vy: number
  if (zeta > 1 + 1e-9) {
    const root = Math.sqrt(zeta * zeta - 1)
    const r1 = -w0 * (zeta - root)
    const r2 = -w0 * (zeta + root)
    const c2 = (v - r1 * y0) / (r2 - r1)
    const c1 = y0 - c2
    const e1 = Math.exp(r1 * dt)
    const e2 = Math.exp(r2 * dt)
    y = c1 * e1 + c2 * e2
    vy = c1 * r1 * e1 + c2 * r2 * e2
  } else if (zeta < 1 - 1e-9) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    const a = y0
    const b = (v + zeta * w0 * y0) / wd
    const decay = Math.exp(-zeta * w0 * dt)
    const cos = Math.cos(wd * dt)
    const sin = Math.sin(wd * dt)
    y = decay * (a * cos + b * sin)
    vy = decay * ((b * wd - zeta * w0 * a) * cos - (a * wd + zeta * w0 * b) * sin)
  } else {
    const b = v + w0 * y0
    const decay = Math.exp(-w0 * dt)
    y = (y0 + b * dt) * decay
    vy = (b - w0 * (y0 + b * dt)) * decay
  }
  return [target + y, vy]
}

/**
 * Steps every value towards its target (dt in seconds, capped at SPRING.maxDt). Values that have
 * come to rest snap onto their target. Returns true when all are at rest.
 */
export function stepSprings(values: number[] | Float64Array, velocities: number[] | Float64Array, targets: ArrayLike<number>, dt: number): boolean {
  const step = Math.min(Math.max(dt, 0), SPRING.maxDt)
  let settled = true
  for (let k = 0; k < values.length; k++) {
    const [x, v] = springStep(values[k], velocities[k], targets[k], step)
    const scale = Math.max(1, Math.abs(targets[k]))
    if (Math.abs(x - targets[k]) < 1e-4 * scale && Math.abs(v) < 1e-3 * scale) {
      values[k] = targets[k]
      velocities[k] = 0
    } else {
      values[k] = x
      velocities[k] = v
      settled = false
    }
  }
  return settled
}

// ---- Tweens (the card coming forward) -------------------------------------------------------

export interface Tween {
  from: number
  to: number
  elapsed: number
  /** seconds; 0 jumps straight to `to` */
  duration: number
}

export function tweenAt(value: number): Tween {
  return { from: value, to: value, elapsed: 0, duration: 0 }
}

/** A tween from wherever `current` is now to `to`, so turning back half way never jumps. */
export function tweenTo(current: number, to: number, duration: number): Tween {
  return { from: current, to, elapsed: 0, duration }
}

export function tweenDone(tw: Tween): boolean {
  return tw.elapsed >= tw.duration
}

/** Advances the tween by dt and returns its eased value. */
export function tweenStep(tw: Tween, dt: number, ease: (p: number) => number): number {
  tw.elapsed = Math.min(tw.duration, tw.elapsed + Math.max(0, dt))
  return tweenValue(tw, ease)
}

export function tweenValue(tw: Tween, ease: (p: number) => number): number {
  if (tw.duration <= 0 || tw.elapsed >= tw.duration) return tw.to
  return tw.from + (tw.to - tw.from) * ease(tw.elapsed / tw.duration)
}

/** The load reveal's progress: cubic in and out. */
export function easeInOutCubic(p: number): number {
  const t = Math.min(1, Math.max(0, p))
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

// ---- Covers on the ring ---------------------------------------------------------------------

/** The lessons (indices into `lessons`) a set shows. An unknown unit shows every lesson. */
export function lessonIndicesForSet(lessons: readonly { unitId: string; unitSlug: string }[], set: StageSet): number[] {
  if (typeof set === 'object') {
    const mine = lessons.flatMap((l, i) => (l.unitId === set.unit || l.unitSlug === set.unit ? [i] : []))
    if (mine.length > 0) return mine
  }
  return lessons.map((_, i) => i)
}

/** Each card's lesson: the lessons in order, in bands of neighbouring cards (imdday's image bands). */
export function assignBands(cardCount: number, lessonIndices: readonly number[]): number[] {
  if (lessonIndices.length === 0) return Array.from({ length: cardCount }, () => 0)
  return Array.from({ length: cardCount }, (_, i) => lessonIndices[Math.floor((i * lessonIndices.length) / cardCount)])
}

// ---- The ring's layout -----------------------------------------------------------------------

export interface RingMotion {
  /** radians the ring has turned */
  ringPhase: number
  /** ring turns the twist has travelled */
  twistPhase: number
  /** pointer parallax, radians about the vertical and horizontal axes */
  yaw: number
  pitchOffset: number
}

const _qa: Quat = [0, 0, 0, 1]
const _qb: Quat = [0, 0, 0, 1]
const _qg: Quat = [0, 0, 0, 1]
const _v: Vec3 = [0, 0, 0]

/** The ring's overall turn: parallax yaw, then pitch, then roll (applied to a card in that order from the right). */
export function ringRotation(shape: RingShape, motion: RingMotion, out: Quat = [0, 0, 0, 1]): Quat {
  quatAxisAngle(0, 1, 0, motion.yaw, out)
  quatMul(out, quatAxisAngle(1, 0, 0, shape.pitch + motion.pitchOffset, _qa), out)
  quatMul(out, quatAxisAngle(0, 0, 1, shape.roll, _qa), out)
  return out
}

/**
 * Card i of n on the ring:
 * - its angle around the ring a = 2 pi i / n + ringPhase, at radius RING.radius;
 * - it stands in the plane through the ring's axis (its width along the radius, its height along
 *   the axis, its face along the ring), which is a turn of a about the vertical;
 * - within that plane it is twisted by pi (2e - 1), e = frac(i / n + twistPhase), so the twist runs
 *   from -180 to +180 degrees once around the ring and travels as twistPhase grows;
 * - it leans by `tilt` about its own radius;
 * - then the whole ring is scaled, turned (ringRotation) and moved to (x, y).
 */
export function ringCardPose(i: number, n: number, shape: RingShape, motion: RingMotion, out: Pose = newPose()): Pose {
  const e = i / n
  const a = 2 * Math.PI * e + motion.ringPhase
  const twistE = e + motion.twistPhase
  const twist = Math.PI * (2 * (twistE - Math.floor(twistE)) - 1)

  // local orientation: turn about the vertical by a, lean about the radius, twist about the face normal
  quatAxisAngle(0, 1, 0, a, out.q)
  quatMul(out.q, quatAxisAngle(1, 0, 0, shape.tilt, _qa), out.q)
  quatMul(out.q, quatAxisAngle(0, 0, 1, twist, _qb), out.q)

  // ring-local centre
  _v[0] = RING.radius * Math.cos(a) * shape.scale
  _v[1] = 0
  _v[2] = -RING.radius * Math.sin(a) * shape.scale

  const g = ringRotation(shape, motion, _qg)
  quatRotate(g, _v, out.p)
  out.p[0] += shape.x
  out.p[1] += shape.y
  quatMul(g, out.q, out.q)
  out.s = shape.scale
  return out
}

/** The way a card's face points (its local +z). */
export function poseNormal(pose: Pose, out: Vec3 = [0, 0, 0]): Vec3 {
  return quatRotate(pose.q, [0, 0, 1], out)
}

// ---- Screen projection ---------------------------------------------------------------------

export interface Viewport {
  width: number
  height: number
}

function tanHalfFov(): number {
  return Math.tan(((CAMERA.fovY / 2) * Math.PI) / 180)
}

/** A scene point on screen (CSS px from the top left) and its distance in front of the camera. */
export function projectPoint(p: Vec3, vp: Viewport): { x: number; y: number; depth: number } {
  const depth = CAMERA.z - p[2]
  const halfH = Math.max(depth, 1e-6) * tanHalfFov()
  const halfW = halfH * (vp.width / vp.height)
  return { x: ((p[0] / halfW + 1) / 2) * vp.width, y: ((1 - p[1] / halfH) / 2) * vp.height, depth }
}

/** The screen rectangle of a card facing the screen (a plane parallel to the screen projects to a true rectangle). */
export function facingCardRect(pose: Pose, vp: Viewport): Rect {
  const c = projectPoint(pose.p, vp)
  const halfH = c.depth * tanHalfFov()
  const pxPerUnit = vp.height / (2 * halfH)
  const width = RING.cardW * pose.s * pxPerUnit
  const height = RING.cardH * pose.s * pxPerUnit
  return { left: c.x - width / 2, top: c.y - height / 2, width, height }
}

/** The pose that shows a card facing the screen exactly on `rect` (16:9), `distance` in front of the camera. */
export function poseForRect(rect: Rect, vp: Viewport, distance: number, out: Pose = newPose()): Pose {
  const halfH = distance * tanHalfFov()
  const halfW = halfH * (vp.width / vp.height)
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  out.p[0] = ((cx / vp.width) * 2 - 1) * halfW
  out.p[1] = -((cy / vp.height) * 2 - 1) * halfH
  out.p[2] = CAMERA.z - distance
  out.q[0] = 0
  out.q[1] = 0
  out.q[2] = 0
  out.q[3] = 1
  out.s = ((rect.width / vp.width) * 2 * halfW) / RING.cardW
  return out
}

export interface Margins {
  top: number
  bottom: number
  side: number
}

/** What covers the bottom of the canvas, in px (the engine measures both). */
export interface BottomChrome {
  /**
   * How far the canvas reaches below the visible viewport: the canvas is 100lvh tall, so while a
   * phone's toolbar shows, its bottom is hidden behind the toolbar.
   */
  belowVisible: number
  /** The fixed bar at the bottom of the visible viewport: the phone tab bar (--app-tabbar-h), 0 when hidden. */
  bar: number
}

/** The phone tab bar when nothing is measured: 64 px and its 1 px top border (MobileTabBar), below 768 px. */
export function defaultBottomChrome(vp: Viewport): BottomChrome {
  return { belowVisible: 0, bar: vp.width < 768 ? 65 : 0 }
}

/** Space kept between the card in front and the tab bar (or the visible bottom). */
const BOTTOM_GAP = 16

/** Room kept clear around the card in front: the header above, the tab bar and anything hidden below. */
export function focusMargins(vp: Viewport, chrome: BottomChrome = defaultBottomChrome(vp)): Margins {
  const covered = Math.max(0, chrome.belowVisible) + Math.max(0, chrome.bar)
  return { top: 76, bottom: Math.max(24, covered + BOTTOM_GAP), side: Math.max(16, vp.width * 0.03) }
}

/** The card in front: about 40 vw wide (wider on phones), 16:9, and never taller than the room between the margins. */
export function focusCardSize(vp: Viewport, m: Margins = focusMargins(vp)): { width: number; height: number } {
  let width = Math.max(vp.width * 0.4, Math.min(vp.width * 0.86, 360))
  width = Math.min(width, vp.width - 2 * m.side)
  const maxHeight = Math.max(90, (vp.height - m.top - m.bottom) * 0.9)
  if ((width * 9) / 16 > maxHeight) width = (maxHeight * 16) / 9
  width = Math.max(width, 160)
  return { width, height: (width * 9) / 16 }
}

function clampSpan(start: number, size: number, min: number, max: number): number {
  if (max - min < size) return min + (max - min - size) / 2
  return Math.min(Math.max(start, min), max - size)
}

/** A card of `size` centred on `centre`, moved inside the margins. */
export function placeRect(centre: { x: number; y: number }, size: { width: number; height: number }, vp: Viewport, m: Margins = focusMargins(vp)): Rect {
  return {
    left: clampSpan(centre.x - size.width / 2, size.width, m.side, vp.width - m.side),
    top: clampSpan(centre.y - size.height / 2, size.height, m.top, vp.height - m.bottom),
    width: size.width,
    height: size.height,
  }
}

/**
 * Where a card brought forward from outside goes: the side of `anchor` (the lesson link with focus)
 * with the most room for it, so it never covers that link when there is room elsewhere. With no
 * anchor, the middle of the screen.
 */
export function centreAwayFrom(anchor: Rect | null, size: { width: number; height: number }, vp: Viewport, m: Margins = focusMargins(vp)): { x: number; y: number } {
  const area = { left: m.side, top: m.top, right: vp.width - m.side, bottom: vp.height - m.bottom }
  if (!anchor) return { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 }
  const gap = 16
  const aRight = anchor.left + anchor.width
  const aBottom = anchor.top + anchor.height
  const regions = [
    { left: area.left, top: area.top, right: anchor.left - gap, bottom: area.bottom },
    { left: aRight + gap, top: area.top, right: area.right, bottom: area.bottom },
    { left: area.left, top: area.top, right: area.right, bottom: anchor.top - gap },
    { left: area.left, top: aBottom + gap, right: area.right, bottom: area.bottom },
  ]
  let best = regions[0]
  let bestFit = -Infinity
  for (const r of regions) {
    const fit = Math.min((r.right - r.left) / size.width, (r.bottom - r.top) / size.height)
    if (fit > bestFit + 1e-9) {
      best = r
      bestFit = fit
    }
  }
  const anchorX = anchor.left + anchor.width / 2
  const anchorY = anchor.top + anchor.height / 2
  // keep close to the link along the free side: beside it at its height, or above or below it in line
  const sideways = best === regions[0] || best === regions[1]
  return {
    x: sideways ? (best.left + best.right) / 2 : Math.min(Math.max(anchorX, best.left + size.width / 2), best.right - size.width / 2),
    y: sideways ? Math.min(Math.max(anchorY, best.top + size.height / 2), best.bottom - size.height / 2) : (best.top + best.bottom) / 2,
  }
}

/** The narrowest card worth placing in a room beside a list; a narrower room gets no card. */
export const ROOM_MIN_WIDTH = 260

/**
 * A card brought forward into `room`: the empty space a list leaves beside its items (the units
 * list: between the longest lesson title and the minutes column), so the card covers none of the
 * list's text. As wide as the room allows, up to the usual size and 16:9; centred across the room;
 * level with `anchor` (the focused link) but kept inside the room and the margins. Null when the
 * visible part of the room is too small for a card ROOM_MIN_WIDTH wide.
 */
export function placeInRoom(room: Rect, anchor: Rect | null, vp: Viewport, m: Margins = focusMargins(vp)): Rect | null {
  const gap = 16
  const left = Math.max(room.left, m.side) + gap
  const right = Math.min(room.left + room.width, vp.width - m.side) - gap
  const top = Math.max(room.top, m.top)
  const bottom = Math.min(room.top + room.height, vp.height - m.bottom)
  const width = Math.min(focusCardSize(vp, m).width, right - left, ((bottom - top) * 16) / 9)
  if (!(width >= ROOM_MIN_WIDTH)) return null
  const height = (width * 9) / 16
  const wantY = anchor ? anchor.top + anchor.height / 2 : (top + bottom) / 2
  return {
    left: (left + right - width) / 2,
    top: Math.min(Math.max(wantY - height / 2, top), bottom - height),
    width,
    height,
  }
}

export function pointInRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.left - pad && x <= r.left + r.width + pad && y >= r.top - pad && y <= r.top + r.height + pad
}

// ---- Cover atlas ---------------------------------------------------------------------------

export interface AtlasLayout {
  cols: number
  rows: number
  cellW: number
  cellH: number
  /** px of copied edge around each cell, so blurred (mipmapped) samples at a card's border stay in its own cover */
  gutter: number
  width: number
  height: number
}

/** A roughly square grid of `count` 16:9 cells, shrunk to fit `maxSize`. */
export function atlasLayout(count: number, opts: { cellW: number; cellH: number; gutter: number; maxSize: number }): AtlasLayout {
  const n = Math.max(1, count)
  let { cellW, cellH, gutter } = opts
  const pitchRatio = (cellH + 2 * gutter) / (cellW + 2 * gutter)
  const cols = Math.max(1, Math.round(Math.sqrt(n * pitchRatio)))
  const rows = Math.ceil(n / cols)
  const width = cols * (cellW + 2 * gutter)
  const height = rows * (cellH + 2 * gutter)
  const over = Math.max(width, height) / opts.maxSize
  if (over > 1) {
    cellW = Math.floor(cellW / over)
    cellH = Math.floor(cellH / over)
    gutter = Math.max(2, Math.floor(gutter / over))
    while ((cols * (cellW + 2 * gutter) > opts.maxSize || rows * (cellH + 2 * gutter) > opts.maxSize) && cellW > 32) {
      cellW -= 2
      cellH = Math.floor((cellW * 9) / 16)
    }
  }
  return { cols, rows, cellW, cellH, gutter, width: cols * (cellW + 2 * gutter), height: rows * (cellH + 2 * gutter) }
}

/** The px rectangle of cell `slot` (without its gutter). */
export function atlasCell(layout: AtlasLayout, slot: number): Rect {
  const col = slot % layout.cols
  const row = Math.floor(slot / layout.cols)
  return {
    left: col * (layout.cellW + 2 * layout.gutter) + layout.gutter,
    top: row * (layout.cellH + 2 * layout.gutter) + layout.gutter,
    width: layout.cellW,
    height: layout.cellH,
  }
}

// ---- The prebuilt atlas (media/covers/atlas.webp and atlas.json, scripts/make-teasers.mjs) ----

/** media/covers/atlas.json, checked: the image, its size, and each cover's cell by its stem. */
export interface PrebuiltAtlas {
  image: string
  version: string | null
  width: number
  height: number
  cellWidth: number
  cellHeight: number
  cells: Map<string, { x: number; y: number }>
}

const isSize = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0

/** atlas.json as make-teasers.mjs writes it, or null when it is not that (cells outside the image are left out). */
export function readPrebuiltAtlas(json: unknown): PrebuiltAtlas | null {
  if (typeof json !== 'object' || json === null) return null
  const j = json as Record<string, unknown>
  if (typeof j.image !== 'string' || j.image === '' || !Array.isArray(j.cells)) return null
  if (!isSize(j.width) || !isSize(j.height) || !isSize(j.cellWidth) || !isSize(j.cellHeight)) return null
  const cells = new Map<string, { x: number; y: number }>()
  for (const c of j.cells as unknown[]) {
    if (typeof c !== 'object' || c === null) continue
    const { stem, x, y } = c as Record<string, unknown>
    if (typeof stem !== 'string' || typeof x !== 'number' || typeof y !== 'number') continue
    if (x < 0 || y < 0 || x + j.cellWidth > j.width || y + j.cellHeight > j.height) continue
    cells.set(stem, { x, y })
  }
  const version = typeof j.version === 'string' && j.version !== '' ? j.version : null
  return { image: j.image, version, width: j.width, height: j.height, cellWidth: j.cellWidth, cellHeight: j.cellHeight, cells }
}

/** The stem of a lesson cover the atlas can hold (/media/covers/<stem>.webp); null for a poster or anything else. */
export function coverStem(cover: string): string | null {
  const m = /^\/media\/covers\/([^/?#]+)\.webp$/.exec(cover)
  return m && m[1] !== 'atlas' ? m[1] : null
}

/** The atlas image's address: `image` from atlas.json, with its version so a new atlas is never an old cached one. */
export function prebuiltImageUrl(atlas: PrebuiltAtlas): string {
  if (!atlas.version || atlas.image.includes('?')) return atlas.image
  return `${atlas.image}?v=${encodeURIComponent(atlas.version)}`
}

/** Each cover's cell in the prebuilt atlas, or null for a cover it does not hold. */
export function atlasSprites(atlas: PrebuiltAtlas, covers: readonly string[]): (CoverSprite | null)[] {
  const image = prebuiltImageUrl(atlas)
  return covers.map((cover) => {
    const stem = coverStem(cover)
    const cell = stem === null ? undefined : atlas.cells.get(stem)
    if (!cell) return null
    return { image, imageWidth: atlas.width, imageHeight: atlas.height, x: cell.x, y: cell.y, width: atlas.cellWidth, height: atlas.cellHeight }
  })
}

/** A sprite's cell less `px` on each side: what is drawn, so a filtered edge never picks up the neighbouring cell. */
export function spriteInner(sprite: CoverSprite, px = 1): Rect {
  return { left: sprite.x + px, top: sprite.y + px, width: sprite.width - 2 * px, height: sprite.height - 2 * px }
}

/**
 * The CSS background size and position (px) that show a sprite's cell (spriteInner) covering a
 * box of `width` x `height`, centred, like object-fit: cover.
 */
export function spriteBackground(sprite: CoverSprite, width: number, height: number): { size: [number, number]; position: [number, number] } {
  const inner = spriteInner(sprite)
  const s = Math.max(width / inner.width, height / inner.height)
  return {
    size: [sprite.imageWidth * s, sprite.imageHeight * s],
    position: [(width - inner.width * s) / 2 - inner.left * s, (height - inner.height * s) / 2 - inner.top * s],
  }
}

// ---- Colours -------------------------------------------------------------------------------

/** "#rgb", "#rrggbb", "rgb(r g b)" or "rgb(r, g, b[, a])" as 0..1 channels (alpha ignored); null for anything else. */
export function parseCssRgb(value: string): [number, number, number] | null {
  const v = value.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255) as [number, number, number]
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(v)
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((c) => Math.min(255, Number(c)) / 255) as [number, number, number]
  return null
}

/** An alpha written as a number or a percentage, 0..1 ("none" is 0; anything unreadable counts as opaque). */
function alphaValue(text: string): number {
  const s = text.trim()
  if (s === 'none') return 0
  const percent = s.endsWith('%')
  const n = Number(percent ? s.slice(0, -1) : s)
  if (s === '' || !Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, percent ? n / 100 : n))
}

/**
 * The alpha of a CSS colour as getComputedStyle hands it back: "rgba(r, g, b, a)", "rgb(r g b / a)"
 * and every other colour function (hsl, hwb, lab, lch, oklab, oklch, color()), whose alpha follows
 * a "/" as a number or a percentage; 1 when it has none. Tailwind's opacity modifiers (bg-x/40)
 * come back as oklab(... / 0.4) or color(srgb ... / 0.4). 0 for "transparent" and an empty value;
 * anything else (a named colour, an unresolved color-mix()) counts as opaque.
 */
export function cssAlpha(value: string): number {
  const v = value.trim().toLowerCase()
  if (v === 'transparent' || v === '') return 0
  const hex = /^#(?:[0-9a-f]{3}([0-9a-f])?|[0-9a-f]{6}([0-9a-f]{2})?)$/.exec(v)
  if (hex) {
    const a = hex[1] ? hex[1] + hex[1] : hex[2]
    return a ? parseInt(a, 16) / 255 : 1
  }
  const fn = /^[a-z-]+\((.*)\)$/s.exec(v)
  if (!fn) return 1
  // the alpha is what follows a "/" outside any nested brackets, or the fourth of the old comma form
  const args = fn[1]
  let depth = 0
  let slash = -1
  const commas: number[] = []
  for (let i = 0; i < args.length; i++) {
    const ch = args[i]
    if (ch === '(') depth++
    else if (ch === ')') depth--
    else if (depth === 0 && ch === '/') slash = i
    else if (depth === 0 && ch === ',') commas.push(i)
  }
  if (slash >= 0) return alphaValue(args.slice(slash + 1))
  if (commas.length === 3) return alphaValue(args.slice(commas[2] + 1))
  return 1
}

// ---- Hover: a card that just went back stays back --------------------------------------------

/** The pointer moves this far from where it was when a card went back before any card is picked again. */
export const HELD_BACK_MOVE_PX = 24

/**
 * A hovered card that went back (Escape, a scroll, the pointer leaving it), kept from coming
 * straight forward again: the card in front is centred on its place on the ring, so the pointer
 * usually still rests over that place.
 */
export interface HeldBack {
  card: number
  /** where the pointer was when the card went back */
  x: number
  y: number
  /** the pointer has since moved HELD_BACK_MOVE_PX from there (or left the window) */
  moved: boolean
}

/**
 * Which card the pointer may pick while `held` is kept back (`card`: the card under the pointer,
 * -1 for none), and whether it still is:
 * - nothing is picked until the pointer has moved away from where it was, so neither the card on
 *   its way home nor the card behind it comes forward under a pointer that only nudged;
 * - the held card itself is never picked while held;
 * - the hold ends once the held card is back on the ring (`landed`) and the moved pointer is seen
 *   off it (over another card or none).
 */
export function pickPastHeld(held: HeldBack, pointer: { x: number; y: number }, card: number, landed: boolean): { card: number; held: HeldBack | null } {
  const moved = held.moved || Math.hypot(pointer.x - held.x, pointer.y - held.y) > HELD_BACK_MOVE_PX
  const next = moved === held.moved ? held : { ...held, moved }
  if (!moved || card === held.card) return { card: -1, held: next }
  return { card, held: landed ? null : next }
}
