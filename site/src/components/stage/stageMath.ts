/**
 * The ring's maths as plain functions (no three, no DOM): springs, the cards' places (one card per
 * published lesson, in unit groups), the ring and the units section's array, a card growing in
 * place, how the settings of the page's sections blend with the scroll, where hovering may open a
 * card, where its caption goes, the cover atlas grid. The engine (engine.ts) copies these results
 * into three's matrices; stageMath.test.ts checks them.
 *
 * Scene: the camera sits at (0, 0, CAMERA.z) looking down -z (no rotation), so "facing the screen"
 * is a card whose face points along +z. The ring lies in the x-z plane around the origin. In the
 * rolodex arrangement (face 0) every card stands in a plane through the ring's axis, so cards at the
 * ring's left and right face the viewer and cards at its front and back are edge-on; in the carousel
 * arrangement (face 1) every card faces outwards.
 */
import type { CoverSprite, Rect, StageConfig, StageSet } from './types'

// ---- Scene constants -----------------------------------------------------------------------

export const CAMERA = { z: 5, fovY: 35 } as const

/** Ring radius, and one card's size (16:9, thin) in scene units at scale 1. */
export const RING = { radius: 1, cardW: 0.64, cardH: 0.36, cardT: 0.018 } as const

/**
 * The space between the last card of one unit and the first of the next, in card spacings (the
 * space between two cards of a unit is 1), so each unit reads as its own group.
 */
export const UNIT_GAP = 2.5

/** A card's size on the ring, times RING.cardW: big in the rolodex (face 0) so 14 cards fill it, small in the carousel (face 1) so neighbours never overlap. */
export const RING_CARD = { rolodex: 1.2, carousel: 0.6 } as const

/** Section settings ease towards the scroll's blend: critically damped, settled (99%) in about 1.5 s, never overshooting. */
export const SPRING = { stiffness: 20, damping: 2 * Math.sqrt(20), mass: 1, maxDt: 0.05 } as const

/** A card growing or going back, its neighbours making room: critically damped, settled in about 0.8 s. */
export const CARD_SPRING = { stiffness: 64, damping: 16, mass: 1 } as const

/** The array sliding its active card to the middle: critically damped, settled in about 1.2 s. */
export const SHIFT_SPRING = { stiffness: 30, damping: 2 * Math.sqrt(30), mass: 1 } as const

/** Idle motion: radians a second per unit of `speed`, ring turns a second per unit of `spin`. */
export const IDLE = { turn: 0.1, twist: 0.05 } as const

/**
 * Where a section's setting takes over from the one before: from when its top is at the bottom of
 * the viewport (100% of its height) to when it is 35% down (fractions of the viewport's height).
 */
export const TRANSITION = { from: 1, to: 0.35 } as const

// ---- Small helpers ---------------------------------------------------------------------------

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

export function smoothstep(x: number): number {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

/** a + (b - a) t */
export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** x wrapped into [-period / 2, period / 2). */
export function wrapCentred(x: number, period: number): number {
  return x - period * Math.floor(x / period + 0.5)
}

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

export function copyPose(from: Pose, to: Pose): Pose {
  to.p[0] = from.p[0]
  to.p[1] = from.p[1]
  to.p[2] = from.p[2]
  to.q[0] = from.q[0]
  to.q[1] = from.q[1]
  to.q[2] = from.q[2]
  to.q[3] = from.q[3]
  to.s = from.s
  return to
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
  const ax = a[0]
  const ay = a[1]
  const az = a[2]
  const aw = a[3]
  const bx = b[0]
  const by = b[1]
  const bz = b[2]
  const bw = b[3]
  out[0] = aw * bx + ax * bw + ay * bz - az * by
  out[1] = aw * by - ax * bz + ay * bw + az * bx
  out[2] = aw * bz + ax * by - ay * bx + az * bw
  out[3] = aw * bw - ax * bx - ay * by - az * bz
  return out
}

export function quatRotate(q: Quat, v: Vec3, out: Vec3 = [0, 0, 0]): Vec3 {
  const qx = q[0]
  const qy = q[1]
  const qz = q[2]
  const qw = q[3]
  const vx = v[0]
  const vy = v[1]
  const vz = v[2]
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
  let bx = b[0]
  let by = b[1]
  let bz = b[2]
  let bw = b[3]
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

/** Pose between a and b (t 0..1), turning the shortest way. `out` may be a. */
export function lerpPose(a: Pose, b: Pose, t: number, out: Pose = newPose()): Pose {
  for (let k = 0; k < 3; k++) out.p[k] = a.p[k] + (b.p[k] - a.p[k]) * t
  quatSlerp(a.q, b.q, t, out.q)
  out.s = a.s + (b.s - a.s) * t
  return out
}

export function copyQuat(from: ArrayLike<number>, out: Quat, at = 0): Quat {
  out[0] = from[at]
  out[1] = from[at + 1]
  out[2] = from[at + 2]
  out[3] = from[at + 3]
  return out
}

export function quatDot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
}

/** The angle (radians, 0..pi) of the turn that takes orientation a to orientation b (q and -q are the same orientation). */
export function quatAngle(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return 2 * Math.acos(Math.min(1, Math.abs(quatDot(a, b))))
}

/**
 * Interpolation along the great arc from a to b exactly as given, never changing b's sign: with
 * a · b < 0 this turns the long way round. `out` may be a or b.
 */
export function quatSlerpArc(a: Quat, b: Quat, t: number, out: Quat = [0, 0, 0, 1]): Quat {
  const cos = Math.max(-1, Math.min(1, quatDot(a, b)))
  let k0: number
  let k1: number
  if (cos > 0.9995) {
    k0 = 1 - t
    k1 = t
  } else {
    const angle = Math.acos(cos)
    const sin = Math.sin(angle)
    // a and b opposite: the same orientation, with no one arc between them; stay at a
    if (sin < 1e-6) return copyQuat(a, out)
    k0 = Math.sin((1 - t) * angle) / sin
    k1 = Math.sin(t * angle) / sin
  }
  const x = k0 * a[0] + k1 * b[0]
  const y = k0 * a[1] + k1 * b[1]
  const z = k0 * a[2] + k1 * b[2]
  const w = k0 * a[3] + k1 * b[3]
  const len = Math.hypot(x, y, z, w) || 1
  out[0] = x / len
  out[1] = y / len
  out[2] = z / len
  out[3] = w / len
  return out
}

/** The short way and the long way may swap without a visible jump once they are this close (radians). */
export const BRANCH_SNAP = 0.05

const _r1: Quat = [0, 0, 0, 1]
const _r2: Quat = [0, 0, 0, 1]
const _nb: Quat = [0, 0, 0, 1]

/**
 * Slerp from a to b by t that never jumps from one call to the next. There are two ways round from
 * one orientation to another; plain slerp takes the shorter, and the moment a and b pass half a turn
 * apart (the ring turns under the array, a section blends in) the shorter becomes the other one, so
 * a card halfway through would turn over in one frame. This keeps to the way nearest `prev` (the
 * result of the last call for the same card), and takes the short way whenever that is within
 * BRANCH_SNAP of it, which happens near t = 0 and t = 1, where both ways meet. `prev` null: the
 * short way. `out` may be a, b or prev.
 */
export function slerpContinuous(a: Quat, b: Quat, t: number, prev: ArrayLike<number> | null, out: Quat = [0, 0, 0, 1]): Quat {
  if (t <= 0) return copyQuat(a, out)
  if (t >= 1) return copyQuat(b, out)
  const sign = quatDot(a, b) < 0 ? -1 : 1
  for (let k = 0; k < 4; k++) _nb[k] = b[k] * sign
  quatSlerpArc(a, _nb, t, _r1)
  if (!prev || quatAngle(_r1, prev) <= BRANCH_SNAP) return copyQuat(_r1, out)
  for (let k = 0; k < 4; k++) _nb[k] = -_nb[k]
  quatSlerpArc(a, _nb, t, _r2)
  return copyQuat(quatAngle(_r2, prev) < quatAngle(_r1, prev) ? _r2 : _r1, out)
}

/** `from` turned towards `to` by at most `maxAngle` radians, the short way. `out` may be either. */
export function rotateTowards(from: ArrayLike<number>, to: Quat, maxAngle: number, out: Quat = [0, 0, 0, 1]): Quat {
  const angle = quatAngle(from, to)
  if (!(angle > maxAngle)) return copyQuat(to, out)
  copyQuat(from, _r2)
  return quatSlerp(_r2, to, maxAngle / angle, out)
}

/** The way a card's face points (its local +z). */
export function poseNormal(pose: Pose, out: Vec3 = [0, 0, 0]): Vec3 {
  return quatRotate(pose.q, [0, 0, 1], out)
}

// ---- Settings ------------------------------------------------------------------------------

/** The numbers of a setting, in the order the springs hold them (layout, labels and browse as 0..1). */
export const CONFIG_FIELDS = [
  'scale',
  'position.x',
  'position.y',
  'rotation.x',
  'rotation.y',
  'speed',
  'spin',
  'tilt',
  'dim',
  'twist',
  'face',
  'layout',
  'labels',
  'browse',
  'facing',
] as const

export type ConfigVector = number[]

export function configVector(c: StageConfig): ConfigVector {
  return [
    c.scale,
    c.position.x,
    c.position.y,
    c.rotation.x,
    c.rotation.y,
    c.speed,
    c.spin,
    c.tilt,
    c.dim,
    c.twist ?? 1,
    c.face ?? 0,
    c.layout === 'array' ? 1 : 0,
    c.labels ? 1 : 0,
    c.browse ? 1 : 0,
    c.facing ?? 0,
  ]
}

/** The sprung numbers by name. */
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
  twist: number
  face: number
  /** 0 ring .. 1 array */
  layout: number
  /** how much the unit labels show, 0..1 */
  labels: number
  /** how much this is the browse section, 0..1 */
  browse: number
  /** how far every card has turned to its pose on the browse section's ring, 0..1 (browseFacing) */
  facing: number
  /** the size of a card on the browse section's ring (times RING.cardW and `scale`): BROWSE_FACE.card, bigger on a phone (fitShape) */
  cardSize: number
  /** how much of the ring's own turn a card on the browse section's ring keeps (browseTurn): BROWSE_FACE.keep, less on a phone (fitShape) */
  keep: number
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
  out.dim = clamp01(v[8])
  out.twist = clamp01(v[9])
  out.face = clamp01(v[10])
  out.layout = clamp01(v[11])
  out.labels = clamp01(v[12])
  out.browse = clamp01(v[13])
  out.facing = clamp01(v[14])
  out.cardSize = BROWSE_FACE.card
  out.keep = BROWSE_FACE.keep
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
    layout: c.layout ?? 'ring',
    scale: c.scale,
    position: { x: c.position.x, y: c.position.y },
    rotation: { x: c.rotation.x, y: c.rotation.y },
    speed: c.speed,
    spin: c.spin,
    tilt: c.tilt,
    dim: c.dim,
    twist: c.twist ?? 1,
    face: c.face ?? 0,
    labels: c.labels ?? false,
    browse: c.browse ?? false,
    facing: c.facing ?? 0,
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
  /**
   * where its setting starts to blend in: its top this far down the viewport (a share of its
   * height; TRANSITION.from, the bottom, by default)
   */
  from?: number
  /** how far its top scrolls while it blends in (a share of the viewport's height; TRANSITION's by default) */
  span?: number
}

/** The TRANSITION's distance, a share of the viewport's height. */
export const TRANSITION_SPAN = TRANSITION.from - TRANSITION.to

/**
 * The setting that holds most of the blend: the trigger furthest down the page whose top is above
 * the middle of its transition (TRANSITION), else the page's default.
 */
export function pickActiveConfig<T>(triggers: readonly StageTrigger<T>[], viewportHeight: number, fallback: T | null): T | null {
  let best: StageTrigger<T> | null = null
  for (const t of triggers) {
    const line = ((t.from ?? TRANSITION.from) - (t.span ?? TRANSITION_SPAN) / 2) * viewportHeight
    if (!(t.top < line)) continue
    if (!best || t.top > best.top || (t.top === best.top && t.order > best.order)) best = t
  }
  return best ? best.config : fallback
}

// ---- Blending the sections' settings with the scroll ------------------------------------------

/**
 * How far a section's setting has taken over (0..1, smoothed), from its top's place in the
 * viewport: from when its top is `from` down the viewport (a share of its height) over `span` of
 * it (TRANSITION's, by default).
 */
export function transitionProgress(top: number, viewportHeight: number, from: number = TRANSITION.from, span: number = TRANSITION_SPAN): number {
  const px = span * viewportHeight
  if (!(px > 0)) return top < (from - span) * viewportHeight ? 1 : 0
  return smoothstep((from * viewportHeight - top) / px)
}

export interface SetWeight {
  set: StageSet
  weight: number
}

/** The blend of every setting on the page at one scroll position. */
export interface StageBlend {
  /** the numbers (CONFIG_FIELDS), blended */
  vector: ConfigVector
  /**
   * the same blend of the settings whose cards do not face the viewer, each by its share times
   * (1 - its facing), not divided out: what the cards turn from as they face the viewer
   * (restShape). Sums of shares, like `vector`, so the two spring alike.
   */
  rest: ConfigVector
  /** how much of each set the cards show, summing to 1 */
  sets: SetWeight[]
  /** the setting with the most weight (the page's colour of the moment: the fallback collage, reduced motion) */
  dominant: StageConfig
  /** the dominant setting's share (1: one section's setting holds the ring, no transition under way) */
  settled: number
}

function addSet(sets: SetWeight[], set: StageSet, weight: number) {
  for (const s of sets) {
    if (sameSet(s.set, set)) {
      s.weight += weight
      return
    }
  }
  sets.push({ set, weight })
}

/**
 * The ring's setting at this scroll position: the page's default, then each section's setting
 * blended in, in page order, by how far it has scrolled into its transition (transitionProgress),
 * so every number moves continuously with the scroll and never jumps from one setting to the next.
 * With no page default, the first section's setting is the base. Null: no ring.
 */
export function blendConfigs(triggers: readonly StageTrigger<StageConfig>[], viewportHeight: number, fallback: StageConfig | null): StageBlend | null {
  const sorted = [...triggers].sort((a, b) => a.top - b.top || a.order - b.order)
  const base = fallback ?? sorted[0]?.config ?? null
  if (!base) return null
  const vector = configVector(base)
  const sets: SetWeight[] = [{ set: base.set, weight: 1 }]
  // each setting's share of the result: its progress times what every later one leaves
  const shares: { config: StageConfig; weight: number }[] = [{ config: base, weight: 1 }]
  for (const t of sorted) {
    const p = transitionProgress(t.top, viewportHeight, t.from, t.span)
    if (p <= 0) continue
    const next = configVector(t.config)
    for (let k = 0; k < vector.length; k++) vector[k] += (next[k] - vector[k]) * p
    for (const s of sets) s.weight *= 1 - p
    addSet(sets, t.config.set, p)
    for (const s of shares) s.weight *= 1 - p
    shares.push({ config: t.config, weight: p })
  }
  let dominant = shares[0]
  for (const s of shares) if (s.weight >= dominant.weight) dominant = s
  const rest = vector.map(() => 0)
  for (const s of shares) {
    const v = configVector(s.config)
    const k = s.weight * (1 - clamp01(v[FACING]))
    for (let j = 0; j < rest.length; j++) rest[j] += v[j] * k
  }
  return { vector, rest, sets: sets.filter((s) => s.weight > 1e-6), dominant: dominant.config, settled: dominant.weight }
}

const FACING = CONFIG_FIELDS.indexOf('facing')

/**
 * The two ends of the cards' turn to face the viewer, while the browse section's setting blends with
 * its neighbours': `rest`, the blend of the other settings alone (StageBlend.rest, sprung like the
 * blend, divided by its share), what the cards turn from; and `faced`, the browse section's own
 * setting (the rest of the blend), where they face the viewer. Each stays put while the blend moves,
 * so each card turns along one arc, the short way, at a rate set by the scroll. Either is null
 * where it has (nearly) no share of the blend: it does not matter there.
 */
export function facingEnds(
  rest: ArrayLike<number>,
  vector: ArrayLike<number>,
  restOut: RingShape = {} as RingShape,
  facedOut: RingShape = {} as RingShape,
): { rest: RingShape | null; faced: RingShape | null } {
  const facing = clamp01(vector[FACING])
  const v = _restV
  let restShape: RingShape | null = null
  let facedShape: RingShape | null = null
  if (1 - facing >= 1e-4) {
    for (let k = 0; k < v.length; k++) v[k] = rest[k] / (1 - facing)
    restShape = ringShape(v, restOut)
  }
  if (facing >= 1e-4) {
    for (let k = 0; k < v.length; k++) v[k] = (vector[k] - rest[k]) / facing
    facedShape = ringShape(v, facedOut)
  }
  _ends.rest = restShape
  _ends.faced = facedShape
  return _ends
}

const _ends: { rest: RingShape | null; faced: RingShape | null } = { rest: null, faced: null }

const _restV: number[] = new Array(CONFIG_FIELDS.length).fill(0)

/** A lesson row's card opens only while one setting holds this much of the ring: all of it, no section blending in or out. */
export const SETTLED_MIN = 1 - 1e-6

/**
 * Whether the section at `index` of `triggers` (its top and order) holds the ring by itself: its
 * setting fully blended in and no later section's begun. A lesson list's active row (and its open
 * card) waits for this, so the card never opens, swells or lights up while the next section's text
 * comes in or the last one's goes.
 */
export function sectionHolds<T>(triggers: readonly StageTrigger<T>[], index: number, viewportHeight: number): boolean {
  const me = triggers[index]
  if (!me || transitionProgress(me.top, viewportHeight, me.from, me.span) < SETTLED_MIN) return false
  for (const t of triggers) {
    if (t === me || t.top < me.top || (t.top === me.top && t.order < me.order)) continue
    if (transitionProgress(t.top, viewportHeight, t.from, t.span) > 1 - SETTLED_MIN) return false
  }
  return true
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
  springInto(_spring, 0, x, v, target, dt, params)
  return [_spring[0], _spring[1]]
}

const _spring = new Float64Array(2)

/** springStep writing x and its velocity into out[at] and out[at + 1] (no allocation). */
function springInto(out: Float64Array, at: number, x: number, v: number, target: number, dt: number, params: SpringParams) {
  const y0 = x - target
  if (dt <= 0) {
    out[at] = x
    out[at + 1] = v
    return
  }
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
  out[at] = target + y
  out[at + 1] = vy
}

/**
 * Steps values[k] towards target (dt in seconds, capped at SPRING.maxDt), in place. A value that
 * has come to rest snaps onto its target. Returns true when it is at rest.
 */
export function stepSpring(values: Float64Array | number[], velocities: Float64Array | number[], k: number, target: number, dt: number, params: SpringParams = SPRING): boolean {
  const step = Math.min(Math.max(dt, 0), SPRING.maxDt)
  springInto(_spring, 0, values[k], velocities[k], target, step, params)
  const x = _spring[0]
  const v = _spring[1]
  const scale = Math.max(1, Math.abs(target))
  if (Math.abs(x - target) < 1e-4 * scale && Math.abs(v) < 1e-3 * scale) {
    values[k] = target
    velocities[k] = 0
    return true
  }
  values[k] = x
  velocities[k] = v
  return false
}

/** Steps every value towards its target (stepSpring). Returns true when all are at rest. */
export function stepSprings(values: number[] | Float64Array, velocities: number[] | Float64Array, targets: ArrayLike<number>, dt: number, params: SpringParams = SPRING): boolean {
  let settled = true
  for (let k = 0; k < values.length; k++) if (!stepSpring(values, velocities, k, targets[k], dt, params)) settled = false
  return settled
}

/** The load reveal's progress: cubic in and out. */
export function easeInOutCubic(p: number): number {
  const t = clamp01(p)
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

// ---- Covers, units and the cards' places ------------------------------------------------------

/** The lessons (indices into `lessons`) a set brings out. An unknown unit brings out every lesson. */
export function lessonIndicesForSet(lessons: readonly { unitId: string; unitSlug: string }[], set: StageSet): number[] {
  if (typeof set === 'object') {
    const mine = lessons.flatMap((l, i) => (l.unitId === set.unit || l.unitSlug === set.unit ? [i] : []))
    if (mine.length > 0) return mine
  }
  return lessons.map((_, i) => i)
}

export interface CardSlots {
  /** each card's place along the layout, in card spacings (UNIT_GAP between units) */
  pos: number[]
  /** the ring's length in card spacings: every card, and a unit gap after each unit (the last one too, as the ring closes) */
  ringLength: number
  /** each unit's first and last card, and its middle place */
  groups: { first: number; last: number; mid: number }[]
}

/** The cards' places for cards in unit order (`unitOf`: each card's unit, neighbours of a unit together). */
export function cardSlots(unitOf: readonly string[], gap = UNIT_GAP): CardSlots {
  const pos: number[] = []
  const groups: CardSlots['groups'] = []
  let at = 0
  unitOf.forEach((unit, i) => {
    if (i > 0) at += unit === unitOf[i - 1] ? 1 : gap
    pos.push(at)
    const last = groups[groups.length - 1]
    if (last && unitOf[last.last] === unit) last.last = i
    else groups.push({ first: i, last: i, mid: 0 })
  })
  for (const g of groups) g.mid = (pos[g.first] + pos[g.last]) / 2
  const ringLength = unitOf.length === 0 ? 1 : at + gap
  return { pos, ringLength, groups }
}

/**
 * How far a card is pushed along the layout, in card spacings, to make room for a card that has
 * grown by `amount` (0..1 of its full room) at `d` spacings from it: away from it, most at `sigma`
 * spacings, fading further out. Neighbours never pass each other while amount < 1.3 sigma.
 */
export function spread(d: number, amount: number, sigma: number): number {
  const u = d / sigma
  return amount * u * Math.exp(0.5 - 0.5 * u * u)
}

/**
 * The same on the browse section's ring, spread round the whole ring: the open card's nearest
 * neighbours (within one spacing) move by `amount`, each card further round a little less, down to
 * none opposite it (`length`: the ring's length in spacings), so every gap round the rest of the
 * ring narrows by the same small share instead of the cards piling up a few places away (a card
 * grown on the ring's side pushed its neighbours onto the next ones, which hid them by a third).
 * Order is kept for any amount below length / 2 - 1.
 */
export function ringSlide(d: number, amount: number, length: number): number {
  const half = length / 2
  const x = Math.abs(d)
  const t = x <= 1 ? x : Math.max(0, (half - x) / Math.max(1e-6, half - 1))
  return d < 0 ? -amount * t : amount * t
}

/**
 * The same in the units array, which has ends: the nearest cards move most and every card past
 * them by `amount`, so the gaps between units stay as wide around an open card. Order is kept for
 * any amount.
 */
export function slide(d: number, amount: number, sigma: number): number {
  return amount * Math.tanh(d / sigma)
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

/** Fraction of the ring over which the rest of a reduced twist's full turn happens. */
export const TWIST_WINDOW = 0.12

/**
 * A card's twist in its own plane at `f` (0..1) around the ring, for twist amount `k` (0..1).
 * k = 1: the plain sawtooth, -180 to +180 degrees once around the ring. Below 1, most of the ring
 * stays within +-180k degrees and the rest of the full turn happens inside a window around f = 0,
 * so as the twist travels a card turns quickly through that window but never jumps (a twist of a
 * whole turn around a ring cannot be undone without a jump; this keeps it inside the window).
 */
export function twistAngle(f: number, k: number): number {
  const fr = f - Math.floor(f)
  const kk = clamp01(k)
  const w = TWIST_WINDOW * (1 - kk)
  if (w <= 1e-9) return Math.PI * (2 * fr - 1)
  const half = w / 2
  if (fr >= half && fr <= 1 - half) return kk * Math.PI * (2 * ((fr - half) / (1 - w)) - 1)
  // inside the window: from +k pi on round to (2 - k) pi, which is -k pi
  const h = (fr + half - Math.floor(fr + half)) / w
  return kk * Math.PI + 2 * Math.PI * (1 - kk) * h
}

/** A card's size on the ring (times RING.cardW) between the rolodex and the carousel. */
export function ringCardScale(face: number): number {
  return mix(RING_CARD.rolodex, RING_CARD.carousel, clamp01(face))
}

const _dl: Vec3 = [0, 0, 0]
const _qf: Quat = [0, 0, 0, 1]
const _pf: Vec3 = [0, 0, 0]

/**
 * The browse section's ring (browseFacing): a deep ring seen a little from above, each card upright
 * and turned part way between the ring's own turn and the camera, so it keeps its perspective and
 * none is ever edge on.
 * - `keep`: how much of the ring's own turn (out of the ring in front, into it behind) a card near
 *   the front or the back keeps (browseTurn: at most about 43 degrees, at 60 degrees round the ring
 *   from the camera, none at the ring's sides, where the ring's own turn would be edge on);
 *   `phoneKeep` on a phone held upright, where the cards are tapped;
 * - `lean`: how far a card leans back towards the camera, as a share of the camera's height above
 *   or below it (the rest of that height shows as perspective);
 * - `card`: the cards' size (times RING.cardW and the ring's scale), `phoneCard` on a phone held
 *   upright (fitShape), where the ring runs past the screen's edges and its cards must be big enough
 *   to tap;
 * - `shade`: the brightness of the furthest card against the nearest (engine), for depth.
 */
export const BROWSE_FACE = { keep: 0.9, phoneKeep: 0.6, lean: 0.4, card: 0.47, phoneCard: 0.72, shade: 0.8 } as const

/**
 * The yaw a card on the browse section's ring keeps of the ring's own turn: `d` is the turn from
 * facing the camera to the ring's own (-pi/2..pi/2: out of the ring in front of it, into it behind
 * it, the face the camera sees), `keep` the share kept near the front and back. None at the ring's
 * sides (|d| = pi/2), where the ring's own turn would be edge on and the face the camera sees
 * changes, so it is continuous all the way round; at most about 0.84 keep, at |d| about 60 degrees.
 */
export function browseTurn(d: number, keep: number): number {
  const x = Math.abs(d)
  const u = (2 * x) / Math.PI
  const u2 = u * u
  const t = keep * x * Math.max(0, 1 - u2 * u2)
  return d < 0 ? -t : t
}

const _up: Vec3 = [0, 0, 0]
const _qu: Quat = [0, 0, 0, 1]

/**
 * The orientation of a card at `p` on the browse section's ring (`shape`, turned by `motion`): its
 * top up the screen, its face turned from the camera by browseTurn of the ring's own turn about the
 * vertical (out of the ring in front of it, into it behind it: a ring of covers in perspective, the
 * far side seen from inside) and leaned back towards the camera by BROWSE_FACE.lean of the camera's
 * height. Every card shows the face of its cover (its +z) to the camera, within about 45 degrees.
 * It depends on the card's place only, so it is continuous all the way round the ring and as the
 * ring turns.
 */
export function browseFacing(p: Vec3, shape: RingShape, motion: RingMotion, out: Quat = [0, 0, 0, 1]): Quat {
  let cx = -p[0]
  let cy = -p[1]
  let cz = CAMERA.z - p[2]
  const cl = Math.hypot(cx, cy, cz) || 1
  cx /= cl
  cy /= cl
  cz /= cl
  // the way out of the ring from its axis, at the card
  _up[0] = 0
  _up[1] = 1
  _up[2] = 0
  quatRotate(ringRotation(shape, motion, _qu), _up, _up)
  const ox = p[0] - shape.x
  const oy = p[1] - shape.y
  const oz = p[2]
  const along = ox * _up[0] + oy * _up[1] + oz * _up[2]
  const rx = ox - along * _up[0]
  const rz = oz - along * _up[2]
  // the turn about the vertical from the camera to the ring's own, to the face the camera sees
  const toCamera = Math.atan2(cx, cz)
  let d = wrapCentred(Math.atan2(rx, rz) - toCamera, 2 * Math.PI)
  if (d > Math.PI / 2) d -= Math.PI
  else if (d < -Math.PI / 2) d += Math.PI
  const yaw = toCamera + browseTurn(d, shape.keep)
  const lean = Math.asin(Math.max(-1, Math.min(1, cy))) * BROWSE_FACE.lean
  return faceQuat(Math.cos(lean) * Math.sin(yaw), Math.sin(lean), Math.cos(lean) * Math.cos(yaw), out)
}

/** The orientation whose face (+z) points along the unit vector z, its top (+y) up the screen. */
function faceQuat(zx: number, zy: number, zz: number, out: Quat): Quat {
  // x = up x z (up the screen), y = z x x
  let xx = zz
  let xz = -zx
  const xl = Math.hypot(xx, xz) || 1
  xx /= xl
  xz /= xl
  const yx = zy * xz
  const yy = zz * xx - zx * xz
  const yz = -zy * xx
  // the rotation whose columns are x, y, z, as a quaternion
  const m00 = xx
  const m11 = yy
  const m22 = zz
  const tr = m00 + m11 + m22
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    out[3] = 0.25 * s
    out[0] = (yz - zy) / s
    out[1] = (zx - xz) / s
    out[2] = (0 - yx) / s
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2
    out[3] = (yz - zy) / s
    out[0] = 0.25 * s
    out[1] = yx / s
    out[2] = (zx + xz) / s
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2
    out[3] = (zx - xz) / s
    out[0] = yx / s
    out[1] = 0.25 * s
    out[2] = (zy + yz) / s
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2
    out[3] = -yx / s
    out[0] = (zx + xz) / s
    out[1] = (zy + yz) / s
    out[2] = 0.25 * s
  }
  return out
}

/** The share of a turn at the scroll's pace (facingTurn) over which it starts and ends gently. */
export const TURN_EASE = 0.1

/**
 * How far a card has turned between two settings at the sprung share `facing` (0..1) of the later
 * one: to the browse section's ring, and between the ring and the units array. The scroll blends a
 * setting in with a smoothstep; this undoes it, so a card turns at the same rate all through the
 * scroll, its whole turn spread evenly over the transition (TRANSITION), but for the first and last
 * TURN_EASE of it, where it starts and stops gently (at most 1 / (1 - TURN_EASE) of the even rate),
 * so the turn never races at the very ends of a blend.
 */
export function facingTurn(facing: number): number {
  const f = clamp01(facing)
  if (f <= 0 || f >= 1) return f
  // the scroll's share of the transition (smoothstep undone)
  const p = 0.5 - Math.sin(Math.asin(1 - 2 * f) / 3)
  const top = 1 / (1 - TURN_EASE)
  if (p < TURN_EASE) return (top * p * p) / (2 * TURN_EASE)
  if (p > 1 - TURN_EASE) return 1 - (top * (1 - p) * (1 - p)) / (2 * TURN_EASE)
  return top * (p - TURN_EASE / 2)
}

/**
 * The card at place `u` (card spacings) on a ring `length` spacings round:
 * - its angle around the ring a = 2 pi u / length + ringPhase, at radius RING.radius;
 * - it stands in the plane through the ring's axis (rolodex; its width along the radius, its face
 *   along the ring), turned a further quarter turn to face outwards as `face` goes to 1 (carousel);
 * - within its plane it is twisted by twistAngle(u / length + twistPhase, twist);
 * - it leans by `tilt` about its own width;
 * - then the whole ring is scaled, turned (ringRotation) and moved to (x, y);
 * - with `facing` (the browse section), it turns from there to its pose on the browse section's
 *   ring (browseFacing) by facingTurn of the facing settings' share of the ring's (the array's
 *   setting has a ring that is never seen: from the array the cards morph straight to that pose),
 *   on one great arc, and takes the browse section's size. `rest` and `faced`:
 *   the settings it turns from and towards (facingEnds: the other settings of the blend, and the
 *   browse section's own), so the arc stays put while the browse section blends in or out; without
 *   them, the blended setting.
 *   `prev`: the card's orientation last frame, so the turn keeps to one way round when the ring
 *   turns half way through (slerpContinuous); without it, the short way.
 */
export function ringCardPose(
  u: number,
  length: number,
  shape: RingShape,
  motion: RingMotion,
  out: Pose = newPose(),
  prev: ArrayLike<number> | null = null,
  rest: RingShape | null = null,
  faced: RingShape | null = null,
): Pose {
  const e = u / length
  const a = 2 * Math.PI * e + motion.ringPhase

  _v[0] = RING.radius * Math.cos(a) * shape.scale
  _v[1] = 0
  _v[2] = -RING.radius * Math.sin(a) * shape.scale
  quatRotate(ringRotation(shape, motion, _qg), _v, out.p)
  out.p[0] += shape.x
  out.p[1] += shape.y

  // the card's own turn on the ring: from the setting the cards turn from where they face the viewer
  const r = shape.facing > 0 && rest ? rest : shape
  const f = faced ?? shape
  const g = ringRotation(r, motion, _qg)
  quatAxisAngle(0, 1, 0, a + (r.face * Math.PI) / 2, out.q)
  quatMul(out.q, quatAxisAngle(1, 0, 0, r.tilt, _qa), out.q)
  quatMul(out.q, quatAxisAngle(0, 0, 1, twistAngle(e + motion.twistPhase, r.twist), _qb), out.q)
  quatMul(g, out.q, out.q)
  out.s = shape.scale * ringCardScale(shape.face)
  // the share of the ring's settings (not the array's, whose ring is never seen) that face the viewer
  const facing = shape.facing <= 0 ? 0 : shape.layout >= 1 - 1e-4 ? 1 : clamp01(shape.facing / (1 - shape.layout))
  if (facing > 0) {
    // its pose from its place on the browse section's own ring
    if (f === shape) browseFacing(out.p, shape, motion, _qf)
    else {
      _v[0] = RING.radius * Math.cos(a) * f.scale
      _v[1] = 0
      _v[2] = -RING.radius * Math.sin(a) * f.scale
      quatRotate(ringRotation(f, motion, _qa), _v, _pf)
      _pf[0] += f.x
      _pf[1] += f.y
      browseFacing(_pf, f, motion, _qf)
    }
    const ft = facingTurn(facing)
    slerpContinuous(out.q, _qf, ft, prev, out.q)
    // the browse section's smaller cards, kept until most of the turn to or from the ring is done,
    // and smaller still in the middle of it (FACING_ROOM), so none passes through its neighbour
    const w = 1 - (1 - ft) ** FACING_ROOM.late
    out.s = mix(out.s, shape.scale * shape.cardSize, w) * (1 - FACING_ROOM.dip * smoothstep(ft / FACING_ROOM.edge) * smoothstep((1 - ft) / FACING_ROOM.edge))
  }
  return out
}

/**
 * Room for the cards while they turn between the browse section's ring and a neighbouring ring
 * (ringCardPose): they keep the browse section's smaller size until most of the turn is done (the
 * share of the size change is 1 - (1 - turn)^late), and are `dip` smaller still in the middle of
 * the turn, easing in and out over its first and last `edge`. Turned part way between facing the
 * viewer and their place on a rolodex, the larger ring cards used to cut through their neighbours
 * (Nov 27).
 */
export const FACING_ROOM = { late: 3, dip: 0.3, edge: 0.2 } as const

/** How squarely the camera sees a card: |cos| of the angle between its face's normal and the way to the camera (1 face on, 0 edge on). */
export function faceOn(pose: Pose): number {
  quatRotate(pose.q, [0, 0, 1], _dl)
  const dx = -pose.p[0]
  const dy = -pose.p[1]
  const dz = CAMERA.z - pose.p[2]
  const len = Math.hypot(dx, dy, dz) || 1
  return Math.abs(_dl[0] * dx + _dl[1] * dy + _dl[2] * dz) / len
}

/** Side gutter the browse ring keeps from the screen's edges where it fits (px). */
export const RING_GUTTER = 16

/** On a phone the browse ring's cards are at least this wide, the furthest one included (px): big enough to tap. */
export const BROWSE_MIN_CARD_PX = 64

/** A card's size on the ring (times RING.cardW and the scale), on the browse section's ring as it blends in. */
function ringCardSize(shape: RingShape): number {
  return mix(ringCardScale(shape.face), shape.cardSize, shape.facing)
}

/** The most browseTurn turns a card (radians) for keep 1: at |d| = (pi / 2) 5^(-1/4), about 60 degrees. */
export const BROWSE_TURN_MOST = (Math.PI / 2) * 5 ** -0.25 * 0.8

/**
 * The largest ring scale whose cards all fit across the screen, inside RING_GUTTER. Seen in
 * perspective, the ring's front half reaches further out than its sides: at scale s, with
 * k = s cos(pitch) / CAMERA.z, the ring reaches s / sqrt(1 - k^2) out (in units at its centre's
 * depth), where its card is 1 / (1 - k^2) its size there.
 */
export function ringFitScale(vp: Viewport, shape: RingShape): number {
  const halfW = (CAMERA.z * tanHalfFov() * vp.width) / Math.max(1, vp.height)
  const usable = 0.97 * halfW * Math.max(0, 1 - (2 * RING_GUTTER) / Math.max(1, vp.width))
  const half = (RING.cardW * ringCardSize(shape)) / 2
  const c = Math.abs(Math.cos(shape.pitch)) / CAMERA.z
  let lo = 0
  let hi = CAMERA.z / Math.max(1e-6, c * CAMERA.z)
  for (let k = 0; k < 32; k++) {
    const s = (lo + hi) / 2
    const k2 = Math.min(0.9, s * c) ** 2
    if (s * (RING.radius / Math.sqrt(1 - k2) + half / (1 - k2)) <= usable) lo = s
    else hi = s
  }
  return lo
}

/** On a screen held upright the browse ring may run past the screen's sides, but every cover keeps about this much of its width on screen (px; 25 or more measured at 320 to 414 px wide; a tap 20 px off a cover counts too, TAP_SLOP in the engine). */
export const BROWSE_EDGE_SHOWN = 28

/**
 * The largest ring scale at which every card keeps BROWSE_EDGE_SHOWN px on screen, the ring running
 * past the screen's sides (ringFitScale's perspective: at its widest the ring reaches
 * s / sqrt(1 - k^2) out and its card is 1 / (1 - k^2) its size there; the card's inner edge stays
 * that far inside the screen).
 */
export function ringReachScale(vp: Viewport, shape: RingShape): number {
  const halfW = (CAMERA.z * tanHalfFov() * vp.width) / Math.max(1, vp.height)
  const shown = (BROWSE_EDGE_SHOWN * 2 * halfW) / Math.max(1, vp.width)
  const half = (RING.cardW * ringCardSize(shape)) / 2
  const c = Math.abs(Math.cos(shape.pitch)) / CAMERA.z
  let lo = 0
  let hi = 8
  for (let k = 0; k < 32; k++) {
    const s = (lo + hi) / 2
    const k2 = Math.min(0.9, s * c) ** 2
    if (s * (RING.radius / Math.sqrt(1 - k2) - half / (1 - k2)) <= halfW - shown) lo = s
    else hi = s
  }
  return lo
}

/**
 * The smallest ring scale whose narrowest card is BROWSE_MIN_CARD_PX wide on this screen: a card
 * `a` round the ring from its front is cos(pitch) cos(a) nearer the camera (in ring radii) and
 * turned by browseTurn from facing it, so the narrowest is at the back or a little to its sides.
 */
export function browseMinScale(vp: Viewport, shape: RingShape): number {
  const pxPerUnit = vp.height / (2 * tanHalfFov())
  const cardPx = RING.cardW * ringCardSize(shape) * pxPerUnit
  const depth = Math.abs(Math.cos(shape.pitch)) * RING.radius
  let least = 0
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI
    // (a card at a turns by browseTurn of a, or of a - pi behind the ring's sides)
    const turned = Math.cos(browseTurn(a <= Math.PI / 2 ? a : a - Math.PI, shape.keep))
    const room = cardPx * turned + BROWSE_MIN_CARD_PX * depth * Math.cos(a)
    if (!(room > 0)) return Infinity
    least = Math.max(least, (CAMERA.z * BROWSE_MIN_CARD_PX) / room)
  }
  return least
}

/** Room kept above the browse ring's topmost card for its unit's label (px). */
export const BROWSE_LABEL_ROOM = 40

/**
 * The browse ring at scale `s` on screen, from above (y, its centre's height, scene units): where it
 * reaches up to (its furthest card's top, BROWSE_LABEL_ROOM above it kept for the label) and down to
 * (its nearest card's bottom), px from the screen's top. Seen from above, the furthest card is the
 * highest on screen and the nearest the lowest, each smaller or bigger by its distance.
 */
function browseReach(vp: Viewport, shape: RingShape, s: number, y: number): { top: number; bottom: number } {
  const px = vp.height / (2 * CAMERA.z * tanHalfFov())
  const up = Math.sin(shape.pitch) * RING.radius * s
  const deep = Math.abs(Math.cos(shape.pitch)) * RING.radius * s
  const half = (RING.cardH * ringCardSize(shape) * s) / 2
  const back = CAMERA.z / (CAMERA.z + deep)
  const front = CAMERA.z / Math.max(0.2, CAMERA.z - deep)
  return {
    // (and a little more each way: the nearest cards, turned and leaned, reach a few px further)
    top: vp.height / 2 - px * ((y + up) * back + half * back) - BROWSE_LABEL_ROOM - 4,
    bottom: vp.height / 2 - px * ((y - up) * front - half * front) + 8,
  }
}

/**
 * The browse ring's height (its centre's y) that puts it, its labels' room included, in the middle
 * of the screen between the header and the bottom (focusMargins), at scale `s`. browseReach is
 * linear in y, so this solves it in one step.
 */
export function browseCentre(vp: Viewport, shape: RingShape, s: number): number {
  const m = focusMargins(vp)
  const a = browseReach(vp, shape, s, 0)
  const b = browseReach(vp, shape, s, 1)
  // top(y) - m.top = (vp.height - m.bottom) - bottom(y), with top and bottom linear in y
  const room = a.top - m.top - (vp.height - m.bottom - a.bottom)
  const slope = b.top - a.top + (b.bottom - a.bottom)
  return Math.abs(slope) > 1e-9 ? -room / slope : 0
}

/** The largest scale at which the browse ring, centred (browseCentre), fits between the header and the bottom, its labels' room included. */
export function ringHeightScale(vp: Viewport, shape: RingShape): number {
  const m = focusMargins(vp)
  let lo = 0
  let hi = 8
  for (let k = 0; k < 28; k++) {
    const s = (lo + hi) / 2
    const r = browseReach(vp, shape, s, browseCentre(vp, shape, s))
    if (r.bottom - r.top <= vp.height - m.top - m.bottom) lo = s
    else hi = s
  }
  return lo
}

/**
 * The setting fitted to the screen (in place): smaller on a narrow screen (viewportFit). The
 * browse section's ring (blended in with `browse`) is seen more from above on a screen held
 * upright, so it is rounder and taller; it is as big as the preset draws it, or as fits across the
 * screen inside its gutters and between the header and the bottom with room for its labels, where
 * its cards can still be tapped, and sits in the middle of that room (browseCentre). On a screen
 * held upright (a phone) it may run past the screen's sides as long as every cover keeps
 * BROWSE_EDGE_SHOWN px on screen (ringReachScale), so it uses the section's height and its covers
 * are bigger; and it is never so small that a card is narrower than BROWSE_MIN_CARD_PX (the page
 * never scrolls sideways, the canvas is fixed).
 */
export function fitShape(shape: RingShape, vp: Viewport): RingShape {
  const fit = viewportFit(vp)
  shape.scale *= fit
  shape.x *= fit
  // the browse section's cards are bigger on a phone held upright (viewportFit 0.5), and turned less
  const wide = clamp01((fit - 0.5) * 2)
  shape.cardSize = mix(BROWSE_FACE.phoneCard, BROWSE_FACE.card, wide)
  shape.keep = mix(BROWSE_FACE.phoneKeep, BROWSE_FACE.keep, wide)
  if (shape.browse > 0) {
    shape.pitch += shape.browse * (1 - fit) * BROWSE_UPRIGHT_PITCH
    // a screen held upright lets the ring run past its sides (a square or wider one keeps it inside its gutters)
    const upright = (1 - wide) * clamp01((vp.height / Math.max(1, vp.width) - 1) / 0.3)
    const across = upright > 0 ? mix(ringFitScale(vp, shape), Math.max(ringFitScale(vp, shape), ringReachScale(vp, shape)), upright) : ringFitScale(vp, shape)
    const size = Math.max(Math.min(shape.scale, across, ringHeightScale(vp, shape)), browseMinScale(vp, shape))
    shape.y = mix(shape.y, browseCentre(vp, shape, size), shape.browse)
    shape.scale = mix(shape.scale, size, shape.browse)
  }
  return shape
}

/** Extra pitch (radians) for the browse ring on a screen held upright, at the smallest viewportFit (0.5): seen nearly from above there, so the ring is about as tall as it is wide. */
export const BROWSE_UPRIGHT_PITCH = 1.7

/** The ring's axis on screen (its "up"), for labels above the cards. */
export function ringUp(shape: RingShape, motion: RingMotion, out: Vec3 = [0, 0, 0]): Vec3 {
  return quatRotate(ringRotation(shape, motion, _qg), [0, 1, 0], out)
}

// ---- The units section's array ----------------------------------------------------------------

export interface ArrayFrame {
  /** where the card in the middle of the array sits */
  x: number
  y: number
  z: number
  /** one card spacing along the array, downwards */
  step: Vec3
  /** each card's orientation: turned about the vertical, leaned back, rolled; `fan` more yaw per spacing */
  yaw: number
  pitch: number
  roll: number
  fan: number
  /** card scale */
  s: number
  /** a narrow screen: the array is a dimmed band behind the text */
  narrow: boolean
}

/** Below this width the units text fills the screen and the array is a band behind it. */
export const ARRAY_NARROW_PX = 768

/**
 * Where the units section's text column ends, px from the screen's left (units.css
 * `.tg-units-column`: it starts at the page padding and ends at 60vw from 768 px, at 52vw less 1rem
 * from 1024 px; stageMath.test.ts reads units.css to keep the two in step).
 */
export function unitsTextRight(width: number): number {
  return width >= 1024 ? 0.52 * width - 16 : 0.6 * width
}

/** Space kept between the units text and any card of the array, the open one at its full size included (px). */
export const ARRAY_TEXT_GAP = 28

/**
 * Where a card open in the units array stays (keepInside; the engine, a lesson row's card or one the
 * mouse opened there): right of the text column by ARRAY_TEXT_GAP, `pad` px inside the room between
 * the header and the bottom margin (`m`, focusMargins), and the side margin.
 */
export function arrayKeepZone(vp: Viewport, m: Margins, pad: number, out: Rect = { left: 0, top: 0, width: 0, height: 0 }): Rect {
  out.left = unitsTextRight(vp.width) + ARRAY_TEXT_GAP
  out.top = m.top + pad
  out.width = Math.max(1, vp.width - m.side - out.left)
  out.height = Math.max(1, vp.height - m.bottom - pad - out.top)
  return out
}

const _fitPose = newPose()
const _fitGrown = newPose()
const _fitQuad = new Float64Array(8)
const _fitBox: Rect = { left: 0, top: 0, width: 0, height: 0 }

/**
 * The array's cards on screen around its middle: the leftmost edge of any card in view, and the
 * open card's (fully grown, at the middle) left and right edges.
 */
function arrayExtent(frame: ArrayFrame, vp: Viewport): { minLeft: number; openLeft: number; openRight: number } {
  let minLeft = Infinity
  let openLeft = Infinity
  let openRight = -Infinity
  for (let d = -8; d <= 8; d += 0.5) {
    arrayCardPose(d, frame, _fitPose)
    for (const grown of d === 0 ? [false, true] : [false]) {
      const pose = grown ? expandPose(_fitPose, 1, ARRAY_EXPAND, _fitGrown) : _fitPose
      if (!cardQuad(pose, vp, _fitQuad)) continue
      const box = quadBounds(_fitQuad, _fitBox)
      if (box.top + box.height < 0 || box.top > vp.height) continue
      minLeft = Math.min(minLeft, box.left)
      if (grown) {
        openLeft = box.left
        openRight = box.left + box.width
      }
    }
  }
  return { minLeft, openLeft, openRight }
}

/**
 * The array for this viewport (imdday's "Getting there": a long tilted column of covers fanned down
 * the right half, in perspective). From 768 px: in the space right of the units text column
 * (unitsTextRight), its covers turned towards the text, each lower one nearer and a little further
 * right; drawn smaller and moved right as needed so that every card in view, and the open card
 * grown to the full (ARRAY_EXPAND), stays ARRAY_TEXT_GAP clear of the text and the open card stays
 * on screen. Narrower: a column down the middle, behind the text.
 */
export function arrayFrame(vp: Viewport): ArrayFrame {
  const halfH = CAMERA.z * tanHalfFov()
  const halfW = (halfH * vp.width) / Math.max(1, vp.height)
  if (vp.width < ARRAY_NARROW_PX) {
    const s = (halfW * 1.15) / RING.cardW
    const h = RING.cardH * s
    return { x: 0, y: 0, z: -0.4, step: [0.04 * h, -1.02 * h, 0.06 * h], yaw: -0.42, pitch: 0.1, roll: -0.05, fan: 0.03, s, narrow: true }
  }
  const s = (halfW * 0.38) / RING.cardW
  const h = RING.cardH * s
  const frame: ArrayFrame = { x: halfW * 0.5, y: 0, z: 0, step: [0.12 * h, -0.56 * h, 0.3 * h], yaw: -0.9, pitch: 0.32, roll: -0.14, fan: 0.05, s, narrow: false }
  const left = unitsTextRight(vp.width) + ARRAY_TEXT_GAP
  const right = vp.width - Math.max(16, vp.width * 0.03)
  const worldPerPx = (2 * halfW) / vp.width
  for (let pass = 0; pass < 12; pass++) {
    const { minLeft, openLeft, openRight } = arrayExtent(frame, vp)
    const lo = Math.min(minLeft, openLeft)
    const span = openRight - lo
    if (span > right - left) {
      // too wide for the room: smaller cards, closer together
      const k = ((right - left) / span) * 0.98
      frame.s *= k
      for (let i = 0; i < 3; i++) frame.step[i] *= k
      continue
    }
    const dx = lo < left ? left - lo : openRight > right ? right - openRight : 0
    if (Math.abs(dx) < 0.5) break
    frame.x += dx * worldPerPx
  }
  return frame
}

/**
 * How far along the array (card spacings) its fan keeps turning the cards: further out, past the
 * screen's edges, it turns them no more (so the cards far up or down the array do not end up edge
 * on and have to turn a long way into the browse section's ring).
 */
export const ARRAY_FAN_REACH = 9

/** The card `d` spacings below the middle of the array (negative: above it). */
export function arrayCardPose(d: number, frame: ArrayFrame, out: Pose = newPose()): Pose {
  out.p[0] = frame.x + d * frame.step[0]
  out.p[1] = frame.y + d * frame.step[1]
  out.p[2] = frame.z + d * frame.step[2]
  quatAxisAngle(0, 1, 0, frame.yaw + ARRAY_FAN_REACH * Math.tanh(d / ARRAY_FAN_REACH) * frame.fan, out.q)
  quatMul(out.q, quatAxisAngle(1, 0, 0, frame.pitch, _qa), out.q)
  quatMul(out.q, quatAxisAngle(0, 0, 1, frame.roll, _qa), out.q)
  out.s = frame.s
  return out
}

// ---- The ring unrolling into the array ---------------------------------------------------------

/**
 * How the ring becomes the units array and back (CardPoser, unrollPoint): the ring's circle opens at
 * the gap after the last unit and unrolls into the array's straight line, its curvature easing out,
 * its turn easing from the ring's plane to the array's direction, so the cards keep their order
 * along one curve and each keeps its distance from the next (sent straight from its place on the
 * ring to its place in the array, as before, neighbours closed in on each other mid-way and cut
 * through each other while they turned, Nov 27). In the middle of the morph the line is up to
 * `stretch` times longer and the cards up to `dip` smaller than where they start and end, easing in
 * and out over the first and last `edge` of it (morphRoom), so while they turn between their two
 * orientations they have room: no card ever passes through another (stageCollide.test.ts).
 */
export const MORPH = { stretch: 1, dip: 0.3, edge: 0.2 } as const

/** How much of the morph's extra room (MORPH: the longer line, the smaller cards) there is at `e` (0 ring .. 1 array). */
export function morphRoom(e: number): number {
  return easeOutQuad(e / MORPH.edge) * easeOutQuad((1 - e) / MORPH.edge)
}

/** 0 at 0 rising at twice the even rate, 1 from 1 on (and its slope there 0). */
function easeOutQuad(x: number): number {
  const u = 1 - clamp01(x)
  return 1 - u * u
}

/** The unrolling curve for one frame (unrollFrame): its anchor, tangent and inward normal, spacing and curvature. */
interface Unroll {
  /** the place along the course (card spacings) the anchor is at */
  u: number
  /** the anchor */
  a: Vec3
  /** the curve's way along the course at the anchor, and towards its centre of curvature */
  t: Vec3
  nIn: Vec3
  /** scene units per card spacing along the curve */
  spacing: number
  /** curvature (1 / radius) */
  k: number
  /** the morph, 0 ring .. 1 array */
  e: number
  shift: number
}

const _ua: Vec3 = [0, 0, 0]
const _ut: Vec3 = [0, 0, 0]
const _un: Vec3 = [0, 0, 0]
const _uq: Quat = [0, 0, 0, 1]
const _uv: Vec3 = [0, 0, 0]

/**
 * The curve the cards lie on at morph `e` (0: the ring of `shape`, turned by `motion`; 1: the
 * array's line, `frame`, centred on the place `shift`), anchored at the middle of the course
 * (`mid`, card spacings) with the ring `length` spacings round, written into `out`.
 */
export function unrollFrame(e: number, mid: number, length: number, shape: RingShape, motion: RingMotion, frame: ArrayFrame, shift: number, out: Unroll): Unroll {
  const rho = RING.radius * shape.scale
  const at = (2 * Math.PI * mid) / length + motion.ringPhase
  const g = ringRotation(shape, motion, _uq)
  // on the ring: the anchor, the way along the course (the angle grows with the place) and inwards
  _uv[0] = rho * Math.cos(at)
  _uv[1] = 0
  _uv[2] = -rho * Math.sin(at)
  quatRotate(g, _uv, _ua)
  _ua[0] += shape.x
  _ua[1] += shape.y
  _uv[0] = -Math.sin(at)
  _uv[1] = 0
  _uv[2] = -Math.cos(at)
  quatRotate(g, _uv, _ut)
  _uv[0] = -Math.cos(at)
  _uv[1] = 0
  _uv[2] = Math.sin(at)
  quatRotate(g, _uv, _un)
  // in the array: the line down its cards, longer in the middle of the morph
  const step = Math.hypot(frame.step[0], frame.step[1], frame.step[2]) || 1
  const tx = frame.step[0] / step
  const ty = frame.step[1] / step
  const tz = frame.step[2] / step
  const stretch = 1 + MORPH.stretch * morphRoom(e)
  // the curve's turn from the ring's way to the line's, the short way (the two are never opposite:
  // the line runs down the screen, across the plane of every ring the array meets)
  let ax = _ut[1] * tz - _ut[2] * ty
  let ay = _ut[2] * tx - _ut[0] * tz
  let az = _ut[0] * ty - _ut[1] * tx
  const al = Math.hypot(ax, ay, az)
  const cos = Math.max(-1, Math.min(1, _ut[0] * tx + _ut[1] * ty + _ut[2] * tz))
  if (al > 1e-9) {
    ax /= al
    ay /= al
    az /= al
  } else {
    ax = _un[0]
    ay = _un[1]
    az = _un[2]
  }
  quatAxisAngle(ax, ay, az, Math.acos(cos) * e, _uq)
  quatRotate(_uq, _ut, out.t)
  quatRotate(_uq, _un, out.nIn)
  const ringSpacing = (rho * 2 * Math.PI) / length
  out.spacing = (ringSpacing + (step - ringSpacing) * e) * stretch
  // the curve's angle per spacing goes from the ring's to none, however long the line grows (so the
  // opening ring never wraps past itself)
  out.k = ((1 - e) * 2 * Math.PI) / length / out.spacing
  const lineAt = stretch * (mid - shift)
  for (let k = 0; k < 3; k++) out.a[k] = _ua[k] + (frame.step[k] * lineAt + (k === 0 ? frame.x : k === 1 ? frame.y : frame.z) - _ua[k]) * e
  out.u = mid
  out.e = e
  out.shift = shift
  return out
}

/**
 * A card's place on the unrolling curve (unrollFrame): `ring` its place round the ring and `array`
 * its place along the array (card spacings, before the array's slide), blended by the morph.
 */
export function unrollPoint(f: Unroll, ring: number, array: number, out: Vec3): Vec3 {
  const w = ring + (array - ring) * f.e - f.u
  const arc = f.spacing * w
  const ks = f.k * arc
  const along = Math.abs(ks) < 1e-6 ? arc : Math.sin(ks) / f.k
  const inward = Math.abs(ks) < 1e-6 ? (f.k * arc * arc) / 2 : (1 - Math.cos(ks)) / f.k
  for (let k = 0; k < 3; k++) out[k] = f.a[k] + f.t[k] * along + f.nIn[k] * inward
  return out
}

/** A fresh unrolling curve to write into. */
export function newUnroll(): Unroll {
  return { u: 0, a: [0, 0, 0], t: [1, 0, 0], nIn: [0, 1, 0], spacing: 1, k: 0, e: 0, shift: 0 }
}

// ---- A card growing in place -------------------------------------------------------------------

export interface ExpandOptions {
  /** scale at full (2 is twice the size) */
  grow: number
  /** how far it comes towards the camera at full, as a share of its distance (it stays where it is on screen) */
  pull: number
  /** how far it turns towards facing the screen upright at full (0..1) */
  turn: number
}

/** The ring's hovered card, the array's active card, and a card focused from a list on the ring. */
export const RING_EXPAND: ExpandOptions = { grow: 1.6, pull: 0.12, turn: 0.72 }
export const ROLODEX_EXPAND: ExpandOptions = { grow: 1.45, pull: 0.1, turn: 0.5 }
export const ARRAY_EXPAND: ExpandOptions = { grow: 1.55, pull: 0.12, turn: 0.55 }
export const NARROW_EXPAND: ExpandOptions = { grow: 1.22, pull: 0.06, turn: 0.35 }

/**
 * A card opened on the browse section's ring: it comes towards the camera (`pull`) and grows on
 * screen to grow / (1 - pull), about twice its size, and a card further back to about the size a
 * card at the ring's front is drawn (browseGrowth), never more than `most` times its size (a far
 * card grown to a third of the screen hid its small neighbours by half and more); it turns to the
 * camera but for `keep` of its turn on the ring (about the vertical, at most `mostTurn` radians)
 * and leans its top back `lean` radians from the camera, so it keeps a little of its angle and
 * stays a card in the ring's perspective, not a flat picture (kept inside the section by
 * keepInside).
 */
export const BROWSE_EXPAND = { grow: 1.6, pull: 0.18, most: 2.4, keep: 0.3, mostTurn: 0.3, lean: 0.13 } as const

/**
 * How much a card opened on the browse section's ring grows on screen (its scale and its pull
 * towards the camera): about twice its size (BROWSE_EXPAND's grow / (1 - pull)), or, further back,
 * to about the size of a card at the ring's front (`depth` its distance from the camera, `front`
 * that of the ring's nearest point: the two sizes' ratio), never more than BROWSE_EXPAND.most.
 */
export function browseGrowth(depth: number, front: number): number {
  const least = BROWSE_EXPAND.grow / (1 - BROWSE_EXPAND.pull)
  return Math.min(BROWSE_EXPAND.most, Math.max(least, depth / Math.max(0.2, front)))
}

/** How much a card's on-screen size grows at full (its scale and its pull towards the camera). */
export function expandedFactor(o: ExpandOptions): number {
  return o.grow / (1 - o.pull)
}

const Q_FRONT: Quat = [0, 0, 0, 1]
const Q_BACK: Quat = [0, 1, 0, 0]
const _n: Vec3 = [0, 0, 0]
const Z_AXIS: Vec3 = [0, 0, 1]

/**
 * `pose` grown by `x` (0..1) of `o`, in place on screen and still in perspective: scaled, pulled
 * along its line of sight towards the camera, and turned part way towards facing the screen upright
 * (whichever of its faces is towards the camera stays so). `out` may be `pose`.
 */
export function expandPose(pose: Pose, x: number, o: ExpandOptions, out: Pose = newPose()): Pose {
  if (out !== pose) copyPose(pose, out)
  if (!(x > 0)) return out
  const pull = o.pull * x
  out.p[0] = pose.p[0] * (1 - pull)
  out.p[1] = pose.p[1] * (1 - pull)
  out.p[2] = pose.p[2] + (CAMERA.z - pose.p[2]) * pull
  poseNormal(pose, _n)
  const towards = _n[0] * -pose.p[0] + _n[1] * -pose.p[1] + _n[2] * (CAMERA.z - pose.p[2])
  quatSlerp(pose.q, towards >= 0 ? Q_FRONT : Q_BACK, o.turn * x, out.q)
  out.s = pose.s * (1 + (o.grow - 1) * x)
  return out
}

// ---- Every card's pose, frame after frame ----------------------------------------------------

/**
 * Neighbours making room for an open card, in card spacings: on a ring, in the array, in the phone's
 * band; on the browse section's ring by `share` of what the open card has grown on screen (in card
 * widths, as spacings) and `amount` more, at most `most`, spread round the whole ring (ringSlide).
 */
export const PUSH = {
  ring: { amount: 0.8, sigma: 1.3 },
  browse: { amount: 0.25, share: 0.5, most: 1 },
  array: { amount: 1.3, sigma: 1 },
  band: { amount: 0.35, sigma: 1 },
} as const

/** A card outside the unit a page brings out is drawn this much smaller. */
export const RECEDE_SCALE = 0.74

/**
 * How fast an open card turns at most (radians a second): when the face nearer the viewer changes
 * while it is open (the ring turning it, a section blending in), or the short way to its open pose
 * changes side, it turns over in about half a second (0.1 radians a frame at 60 fps), never in one
 * frame.
 */
export const TURN_OVER_RATE = 6

/**
 * How a card grows at morph `t` (0 ring .. 1 array), between the ring's (rolodex or carousel, the
 * browse section's ring by `browse`, its share of the ring's settings) and the array's.
 */
export function expandOptionsAt(t: number, face: number, narrow: boolean, browse = 0, out: ExpandOptions = { grow: 1, pull: 0, turn: 0 }): ExpandOptions {
  const arr = narrow ? NARROW_EXPAND : ARRAY_EXPAND
  const rf = face >= 0.5 ? smoothstep((face - 0.5) * 2) : 0
  const b = clamp01(browse)
  const rg = mix(mix(ROLODEX_EXPAND.grow, RING_EXPAND.grow, rf), BROWSE_EXPAND.grow, b)
  const rp = mix(mix(ROLODEX_EXPAND.pull, RING_EXPAND.pull, rf), BROWSE_EXPAND.pull, b)
  // (its turn on the browse section's ring is browseOpen's, mixed in by openPose)
  const rt = mix(ROLODEX_EXPAND.turn, RING_EXPAND.turn, rf)
  out.grow = mix(rg, arr.grow, t)
  out.pull = mix(rp, arr.pull, t)
  out.turn = mix(rt, arr.turn, t)
  return out
}

/** What the cards' poses are worked out from, each frame. */
export interface PoseInput {
  shape: RingShape
  motion: RingMotion
  frame: ArrayFrame
  /** how open each card is (0..1) */
  open: ArrayLike<number>
  /** how much each card belongs to what the page brings out (below 1 it recedes) */
  emph: ArrayLike<number>
  /** the array's slide: the place (card spacings) at its middle */
  shift: number
  /** the settings the cards turn from and towards as they face the viewer (facingEnds; null or left out: `shape`) */
  rest?: RingShape | null
  faced?: RingShape | null
  /**
   * cards opened on the browse section's ring, kept inside `zone` (px on screen) however much they
   * have grown: drawn smaller and moved in as needed (keepInside), so every card opens, the ones at
   * the screen's edges too; every card open at all, the one closing as another opens included, so
   * none jumps back when it is no longer the open one
   */
  keep?: { vp: Viewport; zone: Rect } | null
  /**
   * cards open in the units array (a lesson row's, or one the mouse opened there), kept inside
   * `zone` the same way: right of the text column, below the header
   */
  keepArray?: { vp: Viewport; zone: Rect } | null
}

const _ringP = newPose()
const _arrP = newPose()
const _slotP = newPose()
const _turnQ: Quat = [0, 0, 0, 1]
const _openQ: Quat = [0, 0, 0, 1]
const _expandO: ExpandOptions = { grow: 1, pull: 0, turn: 0 }
const _keepQuad = new Float64Array(8)
const _keepBox: Rect = { left: 0, top: 0, width: 0, height: 0 }

/**
 * `pose` (an open card) drawn smaller and moved across the screen at its depth, in place, so that
 * its box on screen stays inside `zone`: first shrunk until it fits (never below its resting size
 * `rest`), then moved in by what still sticks out. Both change continuously with the pose, so a
 * card that grows past the zone's edge stops there instead of jumping.
 */
export function keepInside(pose: Pose, rest: number, vp: Viewport, zone: Rect): Pose {
  if (!cardQuad(pose, vp, _keepQuad)) return pose
  let box = quadBounds(_keepQuad, _keepBox)
  const fit = Math.min(1, zone.width / Math.max(1, box.width), zone.height / Math.max(1, box.height))
  if (fit < 1) {
    pose.s = Math.max(Math.min(rest, pose.s), pose.s * fit)
    if (!cardQuad(pose, vp, _keepQuad)) return pose
    box = quadBounds(_keepQuad, _keepBox)
  }
  const right = zone.left + zone.width
  const bottom = zone.top + zone.height
  let dx = 0
  if (box.left < zone.left) dx = Math.min(zone.left - box.left, right - box.left - box.width)
  else if (box.left + box.width > right) dx = Math.max(right - box.left - box.width, zone.left - box.left)
  let dy = 0
  if (box.top < zone.top) dy = Math.min(zone.top - box.top, bottom - box.top - box.height)
  else if (box.top + box.height > bottom) dy = Math.max(bottom - box.top - box.height, zone.top - box.top)
  if (dx === 0 && dy === 0) return pose
  // px to scene units at the card's depth
  const perPx = (2 * (CAMERA.z - pose.p[2]) * tanHalfFov()) / vp.height
  pose.p[0] += dx * perPx
  pose.p[1] -= dy * perPx
  // a turned card's edges are nearer or further than its centre and move a little more or less:
  // what still sticks out, once more
  if (!cardQuad(pose, vp, _keepQuad)) return pose
  box = quadBounds(_keepQuad, _keepBox)
  let ex = 0
  if (box.left < zone.left) ex = Math.min(zone.left - box.left, right - box.left - box.width)
  else if (box.left + box.width > right) ex = Math.max(right - box.left - box.width, zone.left - box.left)
  let ey = 0
  if (box.top < zone.top) ey = Math.min(zone.top - box.top, bottom - box.top - box.height)
  else if (box.top + box.height > bottom) ey = Math.max(bottom - box.top - box.height, zone.top - box.top)
  pose.p[0] += ex * perPx
  pose.p[1] -= ey * perPx
  return pose
}

/**
 * How much a card open in the units array is kept inside its zone (keepInArray) at morph `t` (0 ring
 * .. 1 array): all of it from `full` on, none below `from`, easing between, so a card open while the
 * array forms or unrolls (one the mouse opened as it formed, a row's closing as the page scrolls back
 * up) comes in or goes free gradually, never in one frame. The mouse opens a card only where it is
 * all of it (ARRAY_HOVER.layout, stageMath.test.ts).
 */
export const ARRAY_KEEP = { from: 0.85, full: 0.95 } as const

export function arrayKeepShare(t: number): number {
  return smoothstep((t - ARRAY_KEEP.from) / (ARRAY_KEEP.full - ARRAY_KEEP.from))
}

const _keepFree = newPose()
const _keepBase: Rect = { left: 0, top: 0, width: 0, height: 0 }
const _keepRoom: Rect = { left: 0, top: 0, width: 0, height: 0 }

/**
 * keepInside for a card `x` open in the units array (`base`: its pose before it opens), by `share`
 * (arrayKeepShare; below 1 its pose is mixed with where it would be free). Its box stays inside
 * `zone` grown on each side by (1 - x) of what its resting box already sticks out there: fully open,
 * inside the zone itself; less open, out at most as far as its resting place is, less what it has
 * grown. So a card closing as the array slides on glides from where it was kept back to its place
 * as it closes, and one opening at the zone's edge moves in as it grows, each as smoothly as it
 * opens or closes. (Kept fully while open at all, a closing card stayed at the zone's edge while its
 * place slid away, then jumped there in one frame as it finished closing, Nov 29.)
 */
export function keepInArray(pose: Pose, base: Pose, x: number, share: number, vp: Viewport, zone: Rect): Pose {
  if (!(share > 0)) return pose
  const free = share < 1 ? copyPose(pose, _keepFree) : null
  const loose = 1 - clamp01(x)
  const room = _keepRoom
  room.left = zone.left
  room.top = zone.top
  let right = zone.left + zone.width
  let bottom = zone.top + zone.height
  if (loose > 0 && cardQuad(base, vp, _keepQuad)) {
    const b = quadBounds(_keepQuad, _keepBase)
    room.left -= loose * Math.max(0, zone.left - b.left)
    room.top -= loose * Math.max(0, zone.top - b.top)
    right += loose * Math.max(0, b.left + b.width - right)
    bottom += loose * Math.max(0, b.top + b.height - bottom)
  }
  room.width = right - room.left
  room.height = bottom - room.top
  keepInside(pose, base.s, vp, room)
  if (free) {
    for (let k = 0; k < 3; k++) pose.p[k] = mix(free.p[k], pose.p[k], share)
    pose.s = mix(free.s, pose.s, share)
  }
  return pose
}

/**
 * When the mouse may open a card in the units array (the engine): once the array holds the ring
 * (the layout, by the scroll and as sprung, at least `layout` of the way from the ring) and the card
 * is within `slot` of its height of its place in the formed array at every corner (CardPoser
 * offSlot): the array has formed and only settles the last of the way. (It waited for the scroll to
 * end the whole blend, the Units title in the top quarter of the screen, Nov 29.)
 */
export const ARRAY_HOVER = { layout: 0.98, slot: 0.5 } as const

/**
 * The orientation of a card opened on the browse section's ring at `p` (its open place), from its
 * resting orientation `rest`: facing the camera but for BROWSE_EXPAND.keep of the turn it had on the
 * ring about the vertical (at most BROWSE_EXPAND.mostTurn), its top leaned back BROWSE_EXPAND.lean
 * from the camera: a card seen in perspective, a little turned, not a flat picture.
 */
export function browseOpen(p: Vec3, rest: Quat, out: Quat = [0, 0, 0, 1]): Quat {
  let cx = -p[0]
  let cy = -p[1]
  let cz = CAMERA.z - p[2]
  const cl = Math.hypot(cx, cy, cz) || 1
  cx /= cl
  cy /= cl
  cz /= cl
  quatRotate(rest, Z_AXIS, _n)
  const toCamera = Math.atan2(cx, cz)
  const turned = wrapCentred(Math.atan2(_n[0], _n[2]) - toCamera, 2 * Math.PI)
  const most = BROWSE_EXPAND.mostTurn
  const yaw = toCamera + Math.max(-most, Math.min(most, turned * BROWSE_EXPAND.keep))
  const lean = Math.asin(Math.max(-1, Math.min(1, cy))) + BROWSE_EXPAND.lean
  return faceQuat(Math.cos(lean) * Math.sin(yaw), Math.sin(lean), Math.cos(lean) * Math.cos(yaw), out)
}

// ---- Cards never pass through each other -------------------------------------------------------

/**
 * `pose` moved along its lines of sight from the camera to `k` times its distance and drawn `k`
 * times its size: it looks exactly the same on screen (every point of it moves straight towards or
 * away from the camera), only nearer or further than the cards around it.
 */
export function towardsCamera(pose: Pose, k: number): Pose {
  pose.p[0] *= k
  pose.p[1] *= k
  pose.p[2] = CAMERA.z - (CAMERA.z - pose.p[2]) * k
  pose.s *= k
  return pose
}

const _sa = new Float64Array(9)
const _sb = new Float64Array(9)
const _ha = new Float64Array(3)
const _hb = new Float64Array(3)

/** The card's own x, y and z (its width, its height, its face's normal) in the scene, from its orientation. */
function cardAxes(q: Quat, out: Float64Array) {
  const x = q[0]
  const y = q[1]
  const z = q[2]
  const w = q[3]
  out[0] = 1 - 2 * (y * y + z * z)
  out[1] = 2 * (x * y + w * z)
  out[2] = 2 * (x * z - w * y)
  out[3] = 2 * (x * y - w * z)
  out[4] = 1 - 2 * (x * x + z * z)
  out[5] = 2 * (y * z + w * x)
  out[6] = 2 * (x * z + w * y)
  out[7] = 2 * (y * z - w * x)
  out[8] = 1 - 2 * (x * x + y * y)
}

/** Edges this near parallel (the sine of their angle) count for less in cardClearance, down to nothing. */
const CLEAR_EDGE_PARALLEL = 0.05

/** How far apart the boxes `_sa`/`_ha` and `_sb`/`_hb`, `d` between their centres, are along the unit direction l, as a share of their reach along it. */
function clearAlong(dx: number, dy: number, dz: number, lx: number, ly: number, lz: number): number {
  let pa = 0
  let pb = 0
  for (let k = 0; k < 3; k++) {
    pa += _ha[k] * Math.abs(_sa[3 * k] * lx + _sa[3 * k + 1] * ly + _sa[3 * k + 2] * lz)
    pb += _hb[k] * Math.abs(_sb[3 * k] * lx + _sb[3 * k + 1] * ly + _sb[3 * k + 2] * lz)
  }
  return Math.abs(dx * lx + dy * ly + dz * lz) / Math.max(1e-9, pa + pb)
}

/**
 * How clear of each other two cards are, as boxes of the card's size and thickness: a factor both
 * could be drawn at (each about its own centre) and still not touch, so 1 or more means they do not
 * intersect. A lower bound from separating axes (the faces' normals and the edges' cross products,
 * the latter weighted down as two edges come parallel, where their cross product's direction is
 * arbitrary), so it changes continuously as the cards move and turn.
 */
export function cardClearance(a: Pose, b: Pose): number {
  _ha[0] = (RING.cardW * a.s) / 2
  _ha[1] = (RING.cardH * a.s) / 2
  _ha[2] = (RING.cardT * a.s) / 2
  _hb[0] = (RING.cardW * b.s) / 2
  _hb[1] = (RING.cardH * b.s) / 2
  _hb[2] = (RING.cardT * b.s) / 2
  const dx = b.p[0] - a.p[0]
  const dy = b.p[1] - a.p[1]
  const dz = b.p[2] - a.p[2]
  const reach = Math.hypot(_ha[0], _ha[1], _ha[2]) + Math.hypot(_hb[0], _hb[1], _hb[2])
  let best = Math.hypot(dx, dy, dz) / Math.max(1e-9, reach)
  if (best >= 1.5) return best
  cardAxes(a.q, _sa)
  cardAxes(b.q, _sb)
  for (let k = 0; k < 3; k++) {
    best = Math.max(best, clearAlong(dx, dy, dz, _sa[3 * k], _sa[3 * k + 1], _sa[3 * k + 2]), clearAlong(dx, dy, dz, _sb[3 * k], _sb[3 * k + 1], _sb[3 * k + 2]))
  }
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const ax = _sa[3 * i]
      const ay = _sa[3 * i + 1]
      const az = _sa[3 * i + 2]
      const bx = _sb[3 * j]
      const by = _sb[3 * j + 1]
      const bz = _sb[3 * j + 2]
      const lx = ay * bz - az * by
      const ly = az * bx - ax * bz
      const lz = ax * by - ay * bx
      const len = Math.hypot(lx, ly, lz)
      if (len < 1e-6) continue
      best = Math.max(best, clearAlong(dx, dy, dz, lx / len, ly / len, lz / len) * Math.min(1, len / CLEAR_EDGE_PARALLEL))
    }
  }
  return best
}

/**
 * Keeping cards apart (CardPoser keepApart), each moved only along its lines of sight from the
 * camera and drawn to scale (towardsCamera), so it looks just the same on screen:
 * - two cards that would intersect: one comes in front of the other wherever they overlap on
 *   screen, the later in course order where either needs a move of less than `fan` (neighbours side
 *   by side at the same distance, as on a phone's browse ring, whose covers are wider than their
 *   spacing, used to cut through each other: now they overlap like a fanned hand, none covered from
 *   both sides), else whichever needs the smaller move; pairs taken in course order, up to `passes`
 *   times, as one move can bring a card to a third;
 * - `front`: an open card comes towards the camera until it is in front of every card it would
 *   touch, wherever they overlap on screen, by this share at least (for the cards' thickness), so it
 *   grows over its neighbours instead of through them (the shader draws it over them too); a card
 *   moves no nearer than `nearest` of its distance in one go;
 * - `safe`: what is left (as a last resort, a card drawn a little smaller, about its own centre)
 *   keeps every two cards at least this factor of touching apart.
 */
export const KEEP_APART = { passes: 4, fan: 0.03, front: 0.006, nearest: 0.2, safe: 0.98 } as const

const _fa = new Float64Array(8)
const _fb = new Float64Array(8)
const _poly = new Float64Array(48)
const _polyB = new Float64Array(48)
const _na: Vec3 = [0, 0, 0]
const _nbv: Vec3 = [0, 0, 0]
const Z_UNIT: Vec3 = [0, 0, 1]
const _ic: Vec3 = [0, 0, 0]
const _iw: Vec3 = [0, 0, 0]
const IMAGE_CORNERS: readonly [number, number][] = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
]

/**
 * One face of the card (`side` +1 its front, -1 its back, half its thickness off its middle) seen
 * from the camera: its corners as (x / distance, y / distance); false when one is behind it.
 */
function imageQuad(pose: Pose, side: number, out: Float64Array): boolean {
  for (let k = 0; k < 4; k++) {
    _ic[0] = IMAGE_CORNERS[k][0] * RING.cardW * pose.s
    _ic[1] = IMAGE_CORNERS[k][1] * RING.cardH * pose.s
    _ic[2] = (side * RING.cardT * pose.s) / 2
    quatRotate(pose.q, _ic, _iw)
    const depth = CAMERA.z - (pose.p[2] + _iw[2])
    if (depth < 0.05) return false
    out[2 * k] = (pose.p[0] + _iw[0]) / depth
    out[2 * k + 1] = (pose.p[1] + _iw[1]) / depth
  }
  return true
}

const _gc: Vec3 = [0, 0, 0]
const _ga: Vec3 = [0, 0, 0]
const _gb: Vec3 = [0, 0, 0]

/** How far apart the same corner of two cards is at most (scene units). */
export function poseCornerGap(a: Pose, b: Pose): number {
  let most = 0
  for (let k = 0; k < 4; k++) {
    _gc[0] = IMAGE_CORNERS[k][0] * RING.cardW * a.s
    _gc[1] = IMAGE_CORNERS[k][1] * RING.cardH * a.s
    _gc[2] = 0
    quatRotate(a.q, _gc, _ga)
    _gc[0] = IMAGE_CORNERS[k][0] * RING.cardW * b.s
    _gc[1] = IMAGE_CORNERS[k][1] * RING.cardH * b.s
    quatRotate(b.q, _gc, _gb)
    most = Math.max(most, Math.hypot(a.p[0] + _ga[0] - b.p[0] - _gb[0], a.p[1] + _ga[1] - b.p[1] - _gb[1], a.p[2] + _ga[2] - b.p[2] - _gb[2]))
  }
  return most
}

/** Which side of the edge a to b the point (x, y) is on, times `sign` (positive: inside). */
function edgeSide(ax: number, ay: number, bx: number, by: number, x: number, y: number, sign: number): number {
  return sign * ((bx - ax) * (y - ay) - (by - ay) * (x - ax))
}

/** The convex quad `a` clipped by the convex quad `b` (both 4 points), left in `_poly`; how many points. */
function overlapPolygon(a: Float64Array, b: Float64Array): number {
  let area = 0
  for (let k = 0; k < 4; k++) area += b[2 * k] * b[(2 * k + 3) % 8] - b[(2 * k + 2) % 8] * b[2 * k + 1]
  if (Math.abs(area) < 1e-12) return 0
  const sign = area > 0 ? 1 : -1
  for (let k = 0; k < 8; k++) _poly[k] = a[k]
  let n = 4
  let src = _poly
  let dst = _polyB
  for (let e = 0; e < 4 && n > 0; e++) {
    const ax = b[2 * e]
    const ay = b[2 * e + 1]
    const bx = b[(2 * e + 2) % 8]
    const by = b[(2 * e + 3) % 8]
    let m = 0
    for (let k = 0; k < n && m < 22; k++) {
      const px = src[2 * k]
      const py = src[2 * k + 1]
      const nx = src[2 * ((k + 1) % n)]
      const ny = src[2 * ((k + 1) % n) + 1]
      const sp = edgeSide(ax, ay, bx, by, px, py, sign)
      const sn = edgeSide(ax, ay, bx, by, nx, ny, sign)
      if (sp >= 0) {
        dst[2 * m] = px
        dst[2 * m + 1] = py
        m++
      }
      if ((sp >= 0) !== (sn >= 0)) {
        const t = sp / (sp - sn)
        dst[2 * m] = px + (nx - px) * t
        dst[2 * m + 1] = py + (ny - py) * t
        m++
      }
    }
    n = m
    const swap = src
    src = dst
    dst = swap
  }
  if (src !== _poly) for (let k = 0; k < 2 * n; k++) _poly[k] = src[k]
  return n
}

/**
 * The most `a` may be scaled towards the camera by (towardsCamera) and still be in front of `b`
 * wherever the two overlap on screen, KEEP_APART.front spare included; Infinity where they do not
 * overlap on screen. Each face of each (their thickness) is taken in turn, so a card seen nearly
 * edge on counts too. Two planes' distances along a line of sight differ most at a corner of their
 * overlap (each plane's 1 / distance is linear across the screen), so its corners are enough.
 */
export function frontOf(a: Pose, b: Pose): number {
  quatRotate(a.q, Z_UNIT, _na)
  quatRotate(b.q, Z_UNIT, _nbv)
  // each face's plane: n . (x - camera) = off; along the line of sight (u, v, -1) its distance is off / (n . (u, v, -1))
  const offA = _na[0] * a.p[0] + _na[1] * a.p[1] + _na[2] * (a.p[2] - CAMERA.z)
  const offB = _nbv[0] * b.p[0] + _nbv[1] * b.p[1] + _nbv[2] * (b.p[2] - CAMERA.z)
  const ta = (RING.cardT * a.s) / 2
  const tb = (RING.cardT * b.s) / 2
  let most = Infinity
  for (let fa = -1; fa <= 1; fa += 2) {
    if (!imageQuad(a, fa, _fa)) return Infinity
    for (let fb = -1; fb <= 1; fb += 2) {
      if (!imageQuad(b, fb, _fb)) return Infinity
      const count = overlapPolygon(_fa, _fb)
      for (let k = 0; k < count; k++) {
        const u = _poly[2 * k]
        const v = _poly[2 * k + 1]
        const da = _na[0] * u + _na[1] * v - _na[2]
        const db = _nbv[0] * u + _nbv[1] * v - _nbv[2]
        if (Math.abs(da) < 1e-9 || Math.abs(db) < 1e-9) continue
        const depthA = (offA + fa * ta) / da
        const depthB = (offB + fb * tb) / db
        if (!(depthA > 0)) continue
        most = Math.min(most, depthB / depthA)
      }
    }
  }
  return most * (1 - KEEP_APART.front)
}

/**
 * Every card's pose, one frame after another (the engine draws them; stageMath.test.ts steps it
 * through every transition): its place on the ring (on the browse section's ring there) and in the
 * array, with its neighbours making room for an open card, blended by the layout: its place on the
 * ring unrolling into the array's line (unrollFrame), its orientation all together at the scroll's
 * own pace (facingTurn), then grown in place by how open it is. Orientations never jump between frames: the turn to the browse
 * section's ring and the ring-to-array blend each keep to one way round (slerpContinuous) while
 * they are under way, and meet the short way at their ends; an open card turns to its open pose the
 * short way, turning over at TURN_OVER_RATE when that changes, so it never stays off its pose. No
 * allocation per frame.
 */
export class CardPoser {
  readonly n: number
  /** each card's pose this frame */
  readonly poses: Pose[]
  /** each card's pose before it opens (its place, a receding card's smaller size included) */
  readonly bases: Pose[]
  /**
   * each open card's pose once fully open (only for cards open at all, `fullOk`): where it is
   * growing to, so the unit labels step aside before it reaches them
   */
  readonly full: Pose[]
  readonly fullOk: Uint8Array
  /** each card's share of the ring-to-array morph */
  readonly morph: Float64Array
  /** each card's opacity: 1, every card shows (no card on the ring is ever faded out) */
  readonly alpha: Float64Array
  private readonly ringU: Float64Array
  private readonly arrayD: Float64Array
  private readonly prevRing: Quat[]
  private readonly prevBase: Quat[]
  private readonly prevOpen: Quat[]
  private readonly seen: Uint8Array
  private readonly seenRing: Uint8Array
  /** the browse section's share of the ring's settings this frame (its own push and open pose) */
  private browse = 0
  /** the ring unrolling into the array this frame (unrollFrame) */
  private readonly unroll = newUnroll()
  /** each card's unit's first card */
  private readonly first: Int32Array
  /** the open cards, least open first (keepApart) */
  private readonly openOrder: Int32Array
  /** how much smaller each card is drawn this frame to keep clear of the others, as a last resort (1: not at all) */
  readonly squeeze: Float64Array
  /** how far each card's neighbours move for it on the browse section's ring at full (spacings): as much as it grows on screen */
  private readonly room: Float64Array
  /**
   * how far each card's resting place is from its place in the formed array (its slide and the
   * room it makes for an open card included), at its furthest corner, in the card's heights there;
   * Infinity on a ring (ARRAY_HOVER)
   */
  readonly offSlot: Float64Array

  readonly slots: CardSlots

  constructor(slots: CardSlots) {
    this.slots = slots
    const n = slots.pos.length
    this.n = n
    this.poses = Array.from({ length: n }, newPose)
    this.bases = Array.from({ length: n }, newPose)
    this.full = Array.from({ length: n }, newPose)
    this.fullOk = new Uint8Array(n)
    this.morph = new Float64Array(n)
    this.alpha = new Float64Array(n).fill(1)
    this.ringU = new Float64Array(n)
    this.arrayD = new Float64Array(n)
    this.prevRing = Array.from({ length: n }, (): Quat => [0, 0, 0, 1])
    this.prevBase = Array.from({ length: n }, (): Quat => [0, 0, 0, 1])
    this.prevOpen = Array.from({ length: n }, (): Quat => [0, 0, 0, 1])
    this.seen = new Uint8Array(n)
    this.seenRing = new Uint8Array(n)
    this.room = new Float64Array(n).fill(PUSH.ring.amount)
    this.first = new Int32Array(n)
    for (const g of slots.groups) for (let i = g.first; i <= g.last; i++) this.first[i] = g.first
    this.openOrder = new Int32Array(n)
    this.squeeze = new Float64Array(n).fill(1)
    this.offSlot = new Float64Array(n).fill(Infinity)
  }

  /** Forget the last frame (after a jump: the page changed, reduced motion snapped): the next frame takes the short way. */
  reset(): void {
    this.seen.fill(0)
    this.seenRing.fill(0)
  }

  /** How far the card at place u is pushed along the ring (or the array) by the open cards other than `skip`. */
  pushAt(u: number, skip: number, ring: boolean, open: ArrayLike<number>, narrow: boolean): number {
    const { pos, ringLength } = this.slots
    const arrayPush = narrow ? PUSH.band : PUSH.array
    let d = 0
    for (let j = 0; j < this.n; j++) {
      const o = open[j]
      if (j === skip || !(o >= 0.001)) continue
      if (ring) {
        const dd = wrapCentred(u - pos[j], ringLength)
        const onRing = this.browse < 1 ? spread(dd, PUSH.ring.amount * o, PUSH.ring.sigma) : 0
        d += this.browse > 0 ? mix(onRing, ringSlide(dd, this.room[j] * o, ringLength), this.browse) : onRing
      }
      else d += slide(u - pos[j], arrayPush.amount * o, arrayPush.sigma)
    }
    return d
  }

  /** The poses for this frame; `dt`: seconds since the last one (Infinity: no turning over, jump straight there). */
  compute(input: PoseInput, dt: number): void {
    const { shape, motion, frame, open, emph, shift } = input
    const keep = input.keep ?? null
    const keepArray = input.keepArray ?? null
    const { pos, ringLength } = this.slots
    const n = this.n
    const layout = shape.layout
    // how far the ring's front is from the camera: a card opened on the browse section's ring comes
    // forward to about the size a card is drawn there (browseGrowth)
    const front = CAMERA.z - RING.radius * shape.scale * Math.abs(Math.cos(shape.pitch + motion.pitchOffset))
    // the browse section's share of the ring's settings (the array's ring is never seen)
    this.browse = shape.facing <= 0 ? 0 : layout >= 1 - 1e-4 ? 1 : clamp01(shape.facing / (1 - layout))
    for (let i = 0; i < n; i++) {
      this.ringU[i] = pos[i] + this.pushAt(pos[i], i, true, open, frame.narrow)
      this.arrayD[i] = pos[i] + this.pushAt(pos[i], i, false, open, frame.narrow) - shift
    }
    // between the ring and the array every card turns at the scroll's own pace (the blend's
    // smoothstep undone), all together, so none turns faster than its whole turn spread evenly over
    // the transition; and at the same pace the ring unrolls into the array's line (unrollFrame),
    // longer and with smaller cards in the middle of the morph (MORPH), so none passes through another
    const turn = layout <= 0 ? 0 : layout >= 1 ? 1 : facingTurn(layout)
    const t = turn
    const morphing = layout > 0 && layout < 1
    if (morphing) unrollFrame(t, (pos[0] + pos[n - 1]) / 2, ringLength, shape, motion, frame, shift, this.unroll)
    const dip = 1 - MORPH.dip * morphRoom(t)
    // how much a card open in the units array is kept inside its zone (none on a ring)
    const keepShare = keepArray && layout > 0 ? arrayKeepShare(t) : 0
    for (let i = 0; i < n; i++) {
      this.morph[i] = t
      const base = this.bases[i]
      const seen = this.seen[i] === 1
      if (layout < 1) {
        ringCardPose(this.ringU[i], ringLength, shape, motion, _ringP, this.seenRing[i] === 1 ? this.prevRing[i] : null, input.rest ?? null, input.faced ?? null)
        copyQuat(_ringP.q, this.prevRing[i])
        this.seenRing[i] = 1
      } else this.seenRing[i] = 0
      if (layout > 0) arrayCardPose(this.arrayD[i], frame, _arrP)
      if (!morphing && layout <= 0) {
        for (let k = 0; k < 3; k++) base.p[k] = _ringP.p[k]
        base.s = _ringP.s
      } else if (!morphing) {
        for (let k = 0; k < 3; k++) base.p[k] = _arrP.p[k]
        base.s = _arrP.s
      } else {
        unrollPoint(this.unroll, this.ringU[i], this.arrayD[i] + shift, base.p)
        base.s = (_ringP.s + (_arrP.s - _ringP.s) * t) * dip
      }
      if (turn <= 0) copyQuat(_ringP.q, base.q)
      else if (turn >= 1) copyQuat(_arrP.q, base.q)
      else slerpContinuous(_ringP.q, _arrP.q, turn, seen ? this.prevBase[i] : null, base.q)
      const recede = mix(RECEDE_SCALE, 1, Math.min(1, emph[i]))
      base.s *= recede
      copyQuat(base.q, this.prevBase[i])
      if (layout > 0) {
        copyPose(_arrP, _slotP)
        _slotP.s *= recede
        this.offSlot[i] = poseCornerGap(base, _slotP) / (RING.cardH * _slotP.s)
      } else this.offSlot[i] = Infinity

      const pose = this.poses[i]
      const browse = this.browse * (1 - t)
      const expand = expandOptionsAt(t, shape.face, frame.narrow, browse, _expandO)
      const grown = this.openPose(i, base, open[i], expand, browse, front, seen, dt, pose)
      // its neighbours on the browse section's ring make room for what it grows on screen: a share of
      // its growth in card widths, in spacings (a card's width is the same share of a spacing all round)
      if (grown > 0) this.room[i] = Math.min(PUSH.browse.most, PUSH.browse.amount + (PUSH.browse.share * (grown - 1) * shape.cardSize * RING.cardW * ringLength) / (2 * Math.PI * RING.radius))
      if (keep && browse > 0 && open[i] > 0) keepInside(pose, base.s, keep.vp, keep.zone)
      else if (keepArray && keepShare > 0 && open[i] > 0) keepInArray(pose, base, open[i], keepShare, keepArray.vp, keepArray.zone)
      copyQuat(pose.q, this.prevOpen[i])
      this.seen[i] = 1
      // where an open card is growing to (or was, closing): fully open, straight to its pose
      this.fullOk[i] = open[i] > 0.001 ? 1 : 0
      if (this.fullOk[i]) {
        this.openPose(i, base, 1, expand, browse, front, false, 0, this.full[i])
        if (keep && browse > 0) keepInside(this.full[i], base.s, keep.vp, keep.zone)
        else if (keepArray && keepShare > 0) keepInArray(this.full[i], base, 1, keepShare, keepArray.vp, keepArray.zone)
      }
    }
    this.keepApart(open)
  }

  /**
   * No card passes through another (KEEP_APART), each looking just as it would without
   * (towardsCamera: moved along its lines of sight, drawn to scale): of two cards that would
   * intersect, one comes in front of the other where they overlap (the later where both are nearly
   * side by side, else whichever needs the smaller move); then each open card comes in front of
   * every card it would touch (the least open first, so the most open is in front of all);
   * and as a last resort two cards still nearly touching are drawn a little smaller (`squeeze`).
   */
  private keepApart(open: ArrayLike<number>): void {
    const n = this.n
    const poses = this.poses
    for (let pass = 0; pass < KEEP_APART.passes; pass++) {
      let moved = false
      for (let i = 0; i < n; i++) {
        if (open[i] > 0.001) continue
        for (let j = i + 1; j < n; j++) {
          if (open[j] > 0.001 || cardClearance(poses[i], poses[j]) * KEEP_APART.safe >= 1) continue
          const iFront = frontOf(poses[i], poses[j])
          const jFront = frontOf(poses[j], poses[i])
          // the later card in front where either needs only a small move (neighbours side by side,
          // overlapping like a fanned hand, so none is covered from both sides), else the one that
          // needs the smaller move
          const later = Math.min(iFront, jFront) >= 1 - KEEP_APART.fan
          const front = later || jFront >= iFront ? j : i
          // (already in front where their faces overlap, but their edges still nearly touch: a little nearer)
          const k = Math.min(front === j ? jFront : iFront, 1 - 2 * KEEP_APART.front)
          if (k < KEEP_APART.nearest) continue
          // the front one comes nearer (so a row of them side by side, taken in course order, comes
          // forward a step each in one pass)
          towardsCamera(poses[front], k)
          moved = true
        }
      }
      if (!moved) break
    }
    // the open cards, least open first
    let count = 0
    for (let i = 0; i < n; i++) {
      if (!(open[i] > 0.001)) continue
      let at = count++
      while (at > 0 && open[this.openOrder[at - 1]] > open[i]) {
        this.openOrder[at] = this.openOrder[at - 1]
        at--
      }
      this.openOrder[at] = i
    }
    for (let r = 0; r < count; r++) {
      const a = this.openOrder[r]
      // in front of each card it would touch, nearer each time as it may then reach another
      for (let pass = 0; pass < KEEP_APART.passes; pass++) {
        let k = 1
        for (let j = 0; j < n; j++) {
          if (j === a || cardClearance(poses[a], poses[j]) * KEEP_APART.safe >= 1) continue
          // a more open card comes in front of this one in its turn
          let later = false
          for (let q = r + 1; q < count; q++) if (this.openOrder[q] === j) later = true
          if (!later) k = Math.min(k, frontOf(poses[a], poses[j]))
        }
        if (!(k < 1) || k < KEEP_APART.nearest) break
        towardsCamera(poses[a], k)
      }
    }
    this.squeeze.fill(1)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const c = cardClearance(poses[i], poses[j]) * KEEP_APART.safe
        if (c < 1) {
          if (c < this.squeeze[i]) this.squeeze[i] = c
          if (c < this.squeeze[j]) this.squeeze[j] = c
        }
      }
    }
    for (let i = 0; i < n; i++) if (this.squeeze[i] < 1) poses[i].s *= this.squeeze[i]
  }

  /**
   * expandPose, turning continuously: towards the face nearer the viewer, the short way, from last
   * frame's pose at most TURN_OVER_RATE (so it turns over in about half a second when that face or
   * the short way changes, and always ends on its open pose). On the browse section's ring
   * (`browse`, its share) it grows as browseGrowth says (`front`: the ring's front's distance from
   * the camera) and turns as browseOpen says.
   */
  private openPose(i: number, base: Pose, x: number, o: ExpandOptions, browse: number, front: number, seen: boolean, dt: number, out: Pose): number {
    copyPose(base, out)
    if (!(x > 0)) return 0
    const pull = o.pull * x
    out.p[0] = base.p[0] * (1 - pull)
    out.p[1] = base.p[1] * (1 - pull)
    out.p[2] = base.p[2] + (CAMERA.z - base.p[2]) * pull
    let grow = o.grow
    // how much it grows on screen at full (on the browse section's ring about twice, or to about a front card's size)
    let onScreen = o.grow / (1 - o.pull)
    if (browse > 0) {
      onScreen = mix(onScreen, browseGrowth(CAMERA.z - base.p[2], front), browse)
      grow = onScreen * (1 - o.pull)
    }
    out.s = base.s * (1 + (grow - 1) * x)
    poseNormal(base, _n)
    const towards = _n[0] * -base.p[0] + _n[1] * -base.p[1] + _n[2] * (CAMERA.z - base.p[2])
    // part way to upright, the face nearer the viewer to the screen; on the browse section's ring, as browseOpen says
    quatSlerp(base.q, towards >= 0 ? Q_FRONT : Q_BACK, o.turn * x, _turnQ)
    if (browse > 0) {
      browseOpen(out.p, base.q, _openQ)
      quatSlerp(base.q, _openQ, x, _openQ)
      quatSlerp(_turnQ, _openQ, browse, _turnQ)
    }
    const prev = seen ? this.prevOpen[i] : null
    if (prev) rotateTowards(prev, _turnQ, TURN_OVER_RATE * dt, out.q)
    else copyQuat(_turnQ, out.q)
    return onScreen
  }
}

// ---- Screen projection ---------------------------------------------------------------------

export interface Viewport {
  width: number
  height: number
}

function tanHalfFov(): number {
  return Math.tan(((CAMERA.fovY / 2) * Math.PI) / 180)
}

export interface ScreenPoint {
  x: number
  y: number
  depth: number
}

/** A scene point on screen (CSS px from the top left) and its distance in front of the camera. */
export function projectPoint(p: Vec3, vp: Viewport, out: ScreenPoint = { x: 0, y: 0, depth: 0 }): ScreenPoint {
  const depth = CAMERA.z - p[2]
  const halfH = Math.max(depth, 1e-6) * tanHalfFov()
  const halfW = halfH * (vp.width / vp.height)
  out.x = ((p[0] / halfW + 1) / 2) * vp.width
  out.y = ((1 - p[1] / halfH) / 2) * vp.height
  out.depth = depth
  return out
}

const _c: Vec3 = [0, 0, 0]
const _w: Vec3 = [0, 0, 0]
const CORNERS: readonly [number, number][] = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
]

/**
 * The card's face on screen: its four corners (x0, y0, ... x3, y3, CSS px) written into `out`.
 * False when a corner is behind the camera.
 */
export function cardQuad(pose: Pose, vp: Viewport, out: Float64Array | number[], at = 0): boolean {
  const t = tanHalfFov()
  for (let k = 0; k < 4; k++) {
    _c[0] = CORNERS[k][0] * RING.cardW * pose.s
    _c[1] = CORNERS[k][1] * RING.cardH * pose.s
    _c[2] = 0
    quatRotate(pose.q, _c, _w)
    const x = pose.p[0] + _w[0]
    const y = pose.p[1] + _w[1]
    const depth = CAMERA.z - (pose.p[2] + _w[2])
    if (depth < 0.05) return false
    const halfH = depth * t
    const halfW = halfH * (vp.width / vp.height)
    out[at + 2 * k] = ((x / halfW + 1) / 2) * vp.width
    out[at + 2 * k + 1] = ((1 - y / halfH) / 2) * vp.height
  }
  return true
}

/** Whether (x, y) is inside the quad at `at` in `q` (any winding); a quad seen edge on contains nothing. */
export function quadContains(q: ArrayLike<number>, x: number, y: number, at = 0): boolean {
  let sign = 0
  for (let k = 0; k < 4; k++) {
    const ax = q[at + 2 * k]
    const ay = q[at + 2 * k + 1]
    const bx = q[at + ((2 * k + 2) % 8)]
    const by = q[at + ((2 * k + 3) % 8)]
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax)
    if (Math.abs(cross) < 1e-9) continue
    const s = cross > 0 ? 1 : -1
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return sign !== 0
}

/**
 * How far (x, y) is from the quad at `at` in `q`, px: 0 inside it, else the distance to its
 * nearest edge (a tap this near a card counts as on it).
 */
export function quadDistance(q: ArrayLike<number>, x: number, y: number, at = 0): number {
  if (quadContains(q, x, y, at)) return 0
  let best = Infinity
  for (let k = 0; k < 4; k++) {
    const ax = q[at + 2 * k]
    const ay = q[at + 2 * k + 1]
    const bx = q[at + ((2 * k + 2) % 8)]
    const by = q[at + ((2 * k + 3) % 8)]
    const ex = bx - ax
    const ey = by - ay
    const len2 = ex * ex + ey * ey
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / len2)) : 0
    best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t))
  }
  return best
}

/**
 * How far apart a box on screen (px: left, top, width, height) and the quad at `at` in `q` are, px:
 * the widest gap between them along the box's sides and the quad's edges (they are both convex, so
 * a gap along one of those shows they do not touch). 0 where they touch or overlap. Never more
 * than their true distance (it is a little less where a corner faces a corner), so a label kept
 * this far from an open card is at least that far from it.
 */
export function boxQuadGap(left: number, top: number, width: number, height: number, q: ArrayLike<number>, at = 0): number {
  const right = left + width
  const bottom = top + height
  let qx0 = Infinity
  let qx1 = -Infinity
  let qy0 = Infinity
  let qy1 = -Infinity
  for (let k = 0; k < 4; k++) {
    const x = q[at + 2 * k]
    const y = q[at + 2 * k + 1]
    qx0 = Math.min(qx0, x)
    qx1 = Math.max(qx1, x)
    qy0 = Math.min(qy0, y)
    qy1 = Math.max(qy1, y)
  }
  let gap = Math.max(qx0 - right, left - qx1, qy0 - bottom, top - qy1)
  for (let k = 0; k < 4; k++) {
    const ax = q[at + 2 * k]
    const ay = q[at + 2 * k + 1]
    const bx = q[at + ((2 * k + 2) % 8)]
    const by = q[at + ((2 * k + 3) % 8)]
    // the edge's normal, unit length
    let nx = by - ay
    let ny = ax - bx
    const len = Math.hypot(nx, ny)
    if (len < 1e-9) continue
    nx /= len
    ny /= len
    let q0 = Infinity
    let q1 = -Infinity
    for (let j = 0; j < 4; j++) {
      const d = q[at + 2 * j] * nx + q[at + 2 * j + 1] * ny
      q0 = Math.min(q0, d)
      q1 = Math.max(q1, d)
    }
    const c0 = left * nx + top * ny
    const c1 = right * nx + top * ny
    const c2 = right * nx + bottom * ny
    const c3 = left * nx + bottom * ny
    const b0 = Math.min(c0, c1, c2, c3)
    const b1 = Math.max(c0, c1, c2, c3)
    gap = Math.max(gap, q0 - b1, b0 - q1)
  }
  return Math.max(0, gap)
}

/** The on-screen area (px squared) of the quad at `at` in `q`. */
export function quadArea(q: ArrayLike<number>, at = 0): number {
  let a = 0
  for (let k = 0; k < 4; k++) a += q[at + 2 * k] * q[at + ((2 * k + 3) % 8)] - q[at + ((2 * k + 2) % 8)] * q[at + 2 * k + 1]
  return Math.abs(a) / 2
}

/** The bounding box of the quad at `at` in `q`. */
export function quadBounds(q: ArrayLike<number>, out: Rect = { left: 0, top: 0, width: 0, height: 0 }, at = 0): Rect {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let k = 0; k < 4; k++) {
    minX = Math.min(minX, q[at + 2 * k])
    maxX = Math.max(maxX, q[at + 2 * k])
    minY = Math.min(minY, q[at + 2 * k + 1])
    maxY = Math.max(maxY, q[at + 2 * k + 1])
  }
  out.left = minX
  out.top = minY
  out.width = maxX - minX
  out.height = maxY - minY
  return out
}

/** `r` grown by `factor` about its centre. */
export function scaleRect(r: Rect, factor: number): Rect {
  const w = r.width * factor
  const h = r.height * factor
  return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h }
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

/** Space kept between what is placed on screen and the tab bar (or the visible bottom). */
const BOTTOM_GAP = 16

/** Room kept clear on screen: the header above, the tab bar and anything hidden below. */
export function focusMargins(vp: Viewport, chrome: BottomChrome = defaultBottomChrome(vp), out: Margins = { top: 0, bottom: 0, side: 0 }): Margins {
  const covered = Math.max(0, chrome.belowVisible) + Math.max(0, chrome.bar)
  out.top = 76
  out.bottom = Math.max(24, covered + BOTTOM_GAP)
  out.side = Math.max(16, vp.width * 0.03)
  return out
}

export function pointInRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.left - pad && x <= r.left + r.width + pad && y >= r.top - pad && y <= r.top + r.height + pad
}

/** Whether `inner` lies inside `outer`, give or take `tolerance` px. */
export function rectInside(inner: Rect, outer: Rect, tolerance = 0): boolean {
  return (
    inner.left >= outer.left - tolerance &&
    inner.top >= outer.top - tolerance &&
    inner.left + inner.width <= outer.left + outer.width + tolerance &&
    inner.top + inner.height <= outer.top + outer.height + tolerance
  )
}

// ---- Where a card may open: the browse section only --------------------------------------------

/** How much of the setting must be the browse section's before a card opens (0..1). */
export const BROWSE_MIN = 0.85

/** How much of the screen between the header and the bottom the browse section must fill. */
export const BROWSE_MIN_COVER = 0.8

/**
 * The part of the screen where a card may open: the browse section's visible part, once it fills
 * BROWSE_MIN_COVER of the screen between the margins; null otherwise (text from the sections around
 * it would be on screen).
 */
export function browseZone(section: Rect | null, vp: Viewport, m: Margins, out: Rect = { left: 0, top: 0, width: 0, height: 0 }): Rect | null {
  if (!section) return null
  const top = Math.max(section.top, m.top)
  const bottom = Math.min(section.top + section.height, vp.height - m.bottom)
  const usable = vp.height - m.top - m.bottom
  if (!(usable > 0) || bottom - top < BROWSE_MIN_COVER * usable) return null
  out.left = 0
  out.top = top
  out.width = vp.width
  out.height = bottom - top
  return out
}

/**
 * Where no page text is on screen the ring needs no dimming (the browse section has none): its
 * covers are drawn near full brightness there (ringBright). Page text in <main> (obstacles.ts) must
 * be at least `margin` px off screen for any brightening, and `margin + ramp` for all of it, so the
 * ring is back at its preset's dim (white text at 4.5:1, stageContrast.test.ts) before any text
 * scrolls in (the margin covers a frame or two of a fast scroll, should the page move before the
 * ring is drawn again); and only once the browse section holds most of the ring (`from`, its
 * sprung share), so cards morphing in from the units array are not lit on the way.
 */
export const RING_BRIGHT = { margin: 48, ramp: 72, from: 0.75 } as const

/**
 * How much of the preset's dim the ring sheds (0..1): `textDistance` how far the nearest page text
 * is from the screen (px, 0 where any is on screen), `browse` the browse section's share of the
 * ring. 0 whenever text is on screen or within RING_BRIGHT.margin of it.
 */
export function ringBright(textDistance: number, browse: number): number {
  const clear = smoothstep((textDistance - RING_BRIGHT.margin) / RING_BRIGHT.ramp)
  return clear * smoothstep((browse - RING_BRIGHT.from) / (1 - RING_BRIGHT.from))
}

/** How much of a card must show inside the browse section for it to open (px, across and down). */
export const OPEN_MIN_SHOWN = 20

/**
 * Whether a card may open: only in the browse section (`browse`, its share of the setting, at least
 * BROWSE_MIN, and a zone from browseZone), and only a card that shows there (`rest`, its box on
 * screen where it rests, at least OPEN_MIN_SHOWN px of it inside the zone each way). Opening, it
 * is kept inside the zone however much it grows (keepInside), so it never opens over the text of
 * another section and a card at the screen's edge opens too, moved in.
 */
export function hoverAllowed(browse: number, zone: Rect | null, rest: Rect | null): boolean {
  if (!(browse >= BROWSE_MIN) || zone === null || rest === null) return false
  const across = Math.min(rest.left + rest.width, zone.left + zone.width) - Math.max(rest.left, zone.left)
  const down = Math.min(rest.top + rest.height, zone.top + zone.height) - Math.max(rest.top, zone.top)
  return across >= OPEN_MIN_SHOWN && down >= OPEN_MIN_SHOWN
}

// ---- The caption beside the open card -----------------------------------------------------------

/** Space between the card and its caption. */
export const CAPTION_GAP = 18

/** Where the caption of the open card goes, and which of placeCaption's places that is. */
export interface CaptionPlace {
  left: number
  top: number
  side: 'right' | 'left' | 'below' | 'above'
  /** the place's number in placeCaption's order (-1: no place clear of the card) */
  slot: number
}

/** The other cards on screen, for the caption to keep off: boxes as left, top, right, bottom (px). */
export interface CaptionAvoid {
  boxes: ArrayLike<number>
  count: number
  /** the open card's own box (index), not counted */
  skip: number
  /** the caption's place last frame (CaptionPlace.slot), kept unless another covers clearly less */
  prev: number
}

/** The caption keeps last frame's place unless another covers less of the other cards by this share of its own area. */
const CAPTION_STAY = 0.03

/** 12 places: right, left (level, top-aligned, bottom-aligned), below, above (centred, left-aligned, right-aligned). */
const CAPTION_SLOTS = 12
const CAPTION_SIDES: CaptionPlace['side'][] = ['right', 'left', 'below', 'above']

/** How much the caption covers of the avoided boxes (px squared). */
function coverage(left: number, top: number, w: number, h: number, avoid: CaptionAvoid | undefined): number {
  if (!avoid) return 0
  let sum = 0
  for (let k = 0; k < avoid.count; k++) {
    if (k === avoid.skip) continue
    const ox = Math.min(left + w, avoid.boxes[k * 4 + 2]) - Math.max(left, avoid.boxes[k * 4])
    const oy = Math.min(top + h, avoid.boxes[k * 4 + 3]) - Math.max(top, avoid.boxes[k * 4 + 1])
    if (ox > 0 && oy > 0) sum += ox * oy
  }
  return sum
}

/**
 * Where the caption of the open card goes, inside the margins and never over the card: beside it
 * (right, else left), else under it, else over it, in that order of preference, each aligned three
 * ways; with `avoid`, the place covering least of the other cards (the neighbours just pushed apart),
 * keeping last frame's place unless another covers clearly less, so it does not hop about.
 */
export function placeCaption(
  card: Rect,
  size: { width: number; height: number },
  vp: Viewport,
  m: Margins,
  out: CaptionPlace = { left: 0, top: 0, side: 'right', slot: -1 },
  avoid?: CaptionAvoid,
): CaptionPlace {
  const minTop = m.top
  const maxTop = Math.max(minTop, vp.height - m.bottom - size.height)
  const minLeft = m.side
  const maxLeft = Math.max(minLeft, vp.width - m.side - size.width)
  const clampTop = (t: number) => Math.min(Math.max(t, minTop), maxTop)
  const clampLeft = (l: number) => Math.min(Math.max(l, minLeft), maxLeft)
  let best = -1
  let bestScore = Infinity
  let bestLeft = 0
  let bestTop = 0
  let prevScore = Infinity
  let prevLeft = 0
  let prevTop = 0
  for (let slot = 0; slot < CAPTION_SLOTS; slot++) {
    const side = Math.floor(slot / 3)
    const align = slot % 3
    let left: number
    let top: number
    if (side < 2) {
      left = side === 0 ? card.left + card.width + CAPTION_GAP : card.left - CAPTION_GAP - size.width
      if (left < minLeft - 0.5 || left + size.width > vp.width - m.side + 0.5) continue
      top = clampTop(align === 0 ? card.top + card.height / 2 - size.height / 2 : align === 1 ? card.top : card.top + card.height - size.height)
    } else {
      top = side === 2 ? card.top + card.height + CAPTION_GAP : card.top - CAPTION_GAP - size.height
      if (top < minTop - 0.5 || top + size.height > vp.height - m.bottom + 0.5) continue
      left = clampLeft(align === 0 ? card.left + card.width / 2 - size.width / 2 : align === 1 ? card.left : card.left + card.width - size.width)
    }
    const score = coverage(left, top, size.width, size.height, avoid)
    if (score < bestScore - 1e-6) {
      best = slot
      bestScore = score
      bestLeft = left
      bestTop = top
    }
    if (avoid && slot === avoid.prev) {
      prevScore = score
      prevLeft = left
      prevTop = top
    }
  }
  if (best < 0) {
    const x = clampLeft(card.left + card.width / 2 - size.width / 2)
    out.left = x
    out.top = maxTop
    out.side = 'below'
    out.slot = -1
    return out
  }
  // last frame's place stays unless another covers clearly less of the other cards
  if (avoid && avoid.prev >= 0 && prevScore <= bestScore + CAPTION_STAY * size.width * size.height) {
    best = avoid.prev
    bestLeft = prevLeft
    bestTop = prevTop
  }
  out.left = bestLeft
  out.top = bestTop
  out.side = CAPTION_SIDES[Math.floor(best / 3)]
  out.slot = best
  return out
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

// ---- Hover in the browse section -----------------------------------------------------------------

/** The pointer moves this far from where it was when a card was sent back before any card is picked again. */
export const HELD_BACK_MOVE_PX = 24

/**
 * A hovered card sent back by Escape or a scroll, kept from opening straight again: it grows in
 * place, so the pointer usually still rests over it. (A card that closes because the pointer left
 * it is not held: coming back to it opens it again.)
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
 * - nothing is picked until the pointer has moved away from where it was, so neither the card going
 *   back nor the card behind it opens under a pointer that only nudged;
 * - the held card is not picked while the pointer stays on it;
 * - the hold ends as soon as the moved pointer is seen off the held card (over another card or none),
 *   so coming back to it opens it again.
 */
export function pickPastHeld(held: HeldBack, pointer: { x: number; y: number }, card: number): { card: number; held: HeldBack | null } {
  const moved = held.moved || Math.hypot(pointer.x - held.x, pointer.y - held.y) > HELD_BACK_MOVE_PX
  const next = moved === held.moved ? held : { ...held, moved }
  if (!moved || card === held.card) return { card: -1, held: next }
  return { card, held: null }
}

/** A resting mouse opens the card under it after this long (sweeping across the ring does nothing); the open card closes this long after the pointer leaves it (so a pointer that slips off for a moment can come back). */
export const HOVER = { dwellMs: 90, leaveGraceMs: 240 } as const

/** What hover is doing: the card it opened (-1 none), the card the mouse is resting on, a card held back. */
export interface HoverState {
  open: number
  candidate: number
  candidateSince: number
  /** when the pointer left the open card (0: it has not) */
  leaveSince: number
  held: HeldBack | null
}

export function newHoverState(): HoverState {
  return { open: -1, candidate: -1, candidateSince: 0, leaveSince: 0, held: null }
}

/** One frame of what the pointer is doing, as the engine sees it. */
export interface HoverInput {
  now: number
  /** a mouse over the ring where cards may open (the browse section, not over text or a control) */
  active: boolean
  /** the pointer is in the window */
  inside: boolean
  /** the mouse moved lately (not the page scrolling or the ring turning under a resting mouse) */
  intent: boolean
  x: number
  y: number
  /** the topmost card under the pointer, -1 for none */
  under: number
  /** the pointer is over the open card (with a little slack) */
  overOpen: boolean
  /** the pointer is over the caption, or it has keyboard focus: the open card stays */
  holding: boolean
  /** whether a card may open: grown to the full, it stays inside the browse section */
  canOpen(card: number): boolean
  /**
   * the pointer is travelling (the units array: heading for the open card, or moving fast;
   * hoverIntent.ts `travels`): the card under it does not count as rested on, its dwell starts again
   */
  travelling?: boolean
  /** how long the pointer rests on a card before it opens (HOVER.dwellMs unless given; the units array: HOVER_INTENT.switchMs) */
  dwellMs?: number
}

/** The open card closes once the pointer has been off it LEAVE grace; true while waiting. */
function closeAfterGrace(s: HoverState, inp: HoverInput): boolean {
  if (s.open < 0) return false
  if (inp.holding) {
    s.leaveSince = 0
    return false
  }
  if (!s.leaveSince) s.leaveSince = inp.now
  if (inp.now - s.leaveSince >= HOVER.leaveGraceMs) {
    s.open = -1
    s.leaveSince = 0
    return false
  }
  return true
}

/**
 * One frame of hover (in place, on `s`):
 * - a card opens once the moving mouse has rested on it HOVER.dwellMs (`dwellMs` if given), and
 *   moving onto another card opens that one instead; while the pointer is `travelling` (hover intent
 *   in the units array) no card counts as rested on, so the open card stays;
 * - the open card stays while the pointer is over it or its caption, and closes HOVER.leaveGraceMs
 *   after the pointer leaves it, without any hold: coming back to it opens it again, also while it
 *   is still closing, and so does going to another card and back;
 * - a card sent back by Escape or a scroll (holdBack) stays back as pickPastHeld says.
 * Returns true while it waits for something (a dwell, a grace).
 */
export function stepHover(s: HoverState, inp: HoverInput): boolean {
  if (s.held && !inp.inside) s.held = null
  if (!inp.active) {
    s.candidate = -1
    return closeAfterGrace(s, inp)
  }
  if (s.open >= 0 && (inp.overOpen || inp.holding)) {
    s.leaveSince = 0
    s.candidate = -1
    return false
  }
  let card = inp.intent ? inp.under : -1
  if (s.held) {
    const past = pickPastHeld(s.held, inp, inp.under)
    s.held = past.held
    if (past.card < 0) card = -1
  }
  if (card >= 0 && card !== s.open && !inp.canOpen(card)) card = -1
  if (card < 0 || card === s.open) {
    s.candidate = -1
    return closeAfterGrace(s, inp)
  }
  s.leaveSince = 0
  if (card !== s.candidate || inp.travelling) {
    s.candidate = card
    s.candidateSince = inp.now
  }
  if (inp.now - s.candidateSince >= (inp.dwellMs ?? HOVER.dwellMs)) {
    s.open = card
    s.candidate = -1
    return false
  }
  return true
}

/**
 * Whether the open card (`open`, -1 none) stays open under the pointer: while the pointer rests on
 * its own resting place (`resting`: the topmost card whose resting place is under the pointer, -1
 * none), or on its grown image (`overGrown`) away from every other card's resting place. Over
 * another card's resting place, also where the open card has grown over it, that card is the one
 * the pointer rests on, and it opens after the dwell (stepHover).
 */
export function keepsOpen(open: number, resting: number, overGrown: boolean): boolean {
  return open >= 0 && (resting === open || (resting < 0 && overGrown))
}

/** Sends the open card back and holds it (Escape, a scroll): see pickPastHeld. */
export function holdBack(s: HoverState, x: number, y: number, inside: boolean): void {
  if (s.open >= 0) s.held = { card: s.open, x, y, moved: !inside }
  s.open = -1
  s.candidate = -1
  s.leaveSince = 0
}

// ---- Unit labels -------------------------------------------------------------------------------

/**
 * How far the box (px: left, top, width, height, on screen) is from the nearest of `count` rects in
 * `rects` (left, top, right, bottom each, in page coordinates: on screen plus the scroll `sx`, `sy`),
 * up to `cap` (0: they touch or overlap).
 */
export function boxDistance(left: number, top: number, width: number, height: number, rects: ArrayLike<number>, count: number, sx: number, sy: number, cap: number): number {
  const l = left + sx
  const t = top + sy
  const r = l + width
  const b = t + height
  let best = cap
  for (let k = 0; k < count && best > 0; k++) {
    const o = k * 4
    const dx = Math.max(rects[o] - r, l - rects[o + 2], 0)
    const dy = Math.max(rects[o + 1] - b, t - rects[o + 3], 0)
    if (dx >= best || dy >= best) continue
    const d = Math.hypot(dx, dy)
    if (d < best) best = d
  }
  return best
}

/**
 * A unit label near page text fades with its distance from it: gone within `touch` px (so it never
 * shows over text, however fast the page scrolls), whole from `touch + fade` px.
 */
export const LABEL_TEXT_CLEAR = { touch: 4, fade: 40 } as const

/** How much of a label shows at `distance` px from the nearest page text (0..1). */
export function textClearance(distance: number): number {
  return smoothstep((distance - LABEL_TEXT_CLEAR.touch) / LABEL_TEXT_CLEAR.fade)
}

/**
 * A label is either shown or hidden, never left part way (a faint label over a card, with the
 * page at rest half way through a morph): it turns on once what it should show (`want`, 0..1: the
 * setting's labels, the morph, the edges of the screen, the open card) passes `on` and it is clear
 * of page text by LABEL_TEXT_CLEAR's whole fade and `clear` px more; it stays on until `want` drops
 * below `off` or it comes nearer the text than the whole fade. Between the two it keeps what it
 * was, so it never flickers at a threshold. Only the change fades (fadeToward).
 */
export const LABEL_HYSTERESIS = { on: 0.65, off: 0.35, clear: 12 } as const

/** Whether a label shows (see LABEL_HYSTERESIS), at `distance` px from the nearest page text, `was`: whether it showed. */
export function labelOn(want: number, distance: number, was: boolean): boolean {
  const whole = LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade
  if (was) return want > LABEL_HYSTERESIS.off && distance >= whole
  return want > LABEL_HYSTERESIS.on && distance >= whole + LABEL_HYSTERESIS.clear
}

/** A label's opacity eases towards its target: out in this long, in in this long (s, for a full change). */
export const LABEL_FADE = { out: 0.15, in: 0.22 } as const

/** One step of a label's opacity towards `target` (dt in seconds). */
export function fadeToward(current: number, target: number, dt: number): number {
  if (target < current) return Math.max(target, current - dt / LABEL_FADE.out)
  return Math.min(target, current + dt / LABEL_FADE.in)
}
