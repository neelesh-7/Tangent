/**
 * No cover ever passes through another (docs/REDESIGN.md section 5): each card is a thin rectangle
 * in 3D (16:9, the card's own thickness), and no two may intersect at rest in any layout, at any
 * point of any transition between neighbouring settings (both ways, the ring turning), or while a
 * card opens, moves to another and closes, at several screen sizes. The check here is its own
 * (separating axes, exact for two boxes), not the engine's.
 */
import { describe, expect, it } from 'vitest'
import { stageLessons } from './lessons'
import { AFTER_BROWSE, BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from './presets'
import {
  arrayCardPose,
  arrayFrame,
  arrayKeepZone,
  blendConfigs,
  CARD_SPRING,
  CardPoser,
  cardSlots,
  CONFIG_FIELDS,
  configVector,
  facingEnds,
  fitShape,
  focusMargins,
  IDLE,
  quatRotate,
  quatSlerp,
  RING,
  ringCardPose,
  ringShape,
  SHIFT_SPRING,
  smoothstep,
  SPRING,
  stepSpring,
  stepSprings,
  type Pose,
  type RingMotion,
  type RingShape,
  type StageTrigger,
  type Viewport,
} from './stageMath'
import type { Rect, StageConfig } from './types'

// ---- two thin rectangles in 3D ---------------------------------------------------------------

type V = [number, number, number]

function axesOf(p: Pose): V[] {
  return [
    quatRotate(p.q, [1, 0, 0], [0, 0, 0]),
    quatRotate(p.q, [0, 1, 0], [0, 0, 0]),
    quatRotate(p.q, [0, 0, 1], [0, 0, 0]),
  ]
}

const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const crossV = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/**
 * Whether two cards intersect: each a box of the card's width, height and thickness (RING) at its
 * pose. Separating axes: the three faces' normals of each and every cross product of an edge of
 * one with an edge of the other; the boxes are apart exactly when one of those separates them.
 */
function intersect(a: Pose, b: Pose): boolean {
  const ea: V = [(RING.cardW * a.s) / 2, (RING.cardH * a.s) / 2, (RING.cardT * a.s) / 2]
  const eb: V = [(RING.cardW * b.s) / 2, (RING.cardH * b.s) / 2, (RING.cardT * b.s) / 2]
  const d: V = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]]
  if (Math.hypot(...d) > Math.hypot(...ea) + Math.hypot(...eb)) return false
  const A = axesOf(a)
  const B = axesOf(b)
  const axes: V[] = [...A, ...B]
  for (const x of A) for (const y of B) axes.push(crossV(x, y))
  for (const l of axes) {
    const len = Math.hypot(...l)
    if (len < 1e-9) continue
    const n: V = [l[0] / len, l[1] / len, l[2] / len]
    const ra = ea[0] * Math.abs(dot(A[0], n)) + ea[1] * Math.abs(dot(A[1], n)) + ea[2] * Math.abs(dot(A[2], n))
    const rb = eb[0] * Math.abs(dot(B[0], n)) + eb[1] * Math.abs(dot(B[1], n)) + eb[2] * Math.abs(dot(B[2], n))
    if (Math.abs(dot(d, n)) > ra + rb) return false
  }
  return true
}

/** Every pair of cards that intersects, as "i-j". */
function crossings(poses: readonly Pose[]): string[] {
  const out: string[] = []
  for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) if (intersect(poses[i], poses[j])) out.push(`${i}-${j}`)
  return out
}

// ---- the cards and the settings ---------------------------------------------------------------

const cards = stageLessons()
const slots = cardSlots(cards.map((c) => c.unitId))
const n = cards.length
const ones = new Float64Array(n).fill(1)
const unitSet = { unit: cards[0]?.unitId ?? 'u1' }
const UNIT = { ...STAGE_PRESETS.unit, set: unitSet }
const UNIT_LOWER = { ...STAGE_PRESETS.units, set: unitSet }

const SCREENS: Viewport[] = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 900, height: 900 },
  { width: 375, height: 812 },
  { width: 320, height: 568 },
]

/** Every layout a page shows. */
const LAYOUTS: [string, StageConfig][] = [
  ['hero', STAGE_PRESETS.hero],
  ['units array', STAGE_PRESETS.array],
  ['browse ring', STAGE_PRESETS.browse],
  ['units page ring', STAGE_PRESETS.units],
  ['unit page ring', UNIT],
  ['unit page, lower', UNIT_LOWER],
  ['tests and exam', STAGE_PRESETS.mono],
  ['how it works', STAGE_PRESETS.helix],
  ['the quote', STAGE_PRESETS.column],
  ['the account strip', STAGE_PRESETS.plates],
  ['quiet', STAGE_PRESETS.quiet],
]

/** Every pair of settings that blend into each other on a page, in page order (docs/REDESIGN.md section 5). */
const NEIGHBOURS: [string, StageConfig, StageConfig][] = [
  ['hero to the units array', STAGE_PRESETS.hero, STAGE_PRESETS.array],
  ['units array to the browse ring', STAGE_PRESETS.array, STAGE_PRESETS.browse],
  ['browse ring to tests and exam', STAGE_PRESETS.browse, STAGE_PRESETS.mono],
  ['browse ring to keep going', STAGE_PRESETS.browse, STAGE_PRESETS.quiet],
  ['keep going to tests and exam', STAGE_PRESETS.quiet, STAGE_PRESETS.mono],
  ['tests and exam to how it works', STAGE_PRESETS.mono, STAGE_PRESETS.helix],
  ['how it works to the quote', STAGE_PRESETS.helix, STAGE_PRESETS.column],
  ['the quote to the account strip', STAGE_PRESETS.column, STAGE_PRESETS.plates],
  ['units page ring to its array', STAGE_PRESETS.units, STAGE_PRESETS.array],
  ['unit page to its lower half', UNIT, UNIT_LOWER],
]

/** Which settings open a card where they hold the ring: a lesson row (the array, a unit page) or the pointer (the browse ring). */
const OPENS = new Set<StageConfig>([STAGE_PRESETS.array, STAGE_PRESETS.browse, UNIT])

/** The setting s (0..1) of the way from a to b, fitted to `vp`, with the two ends of the cards' turn to face the viewer, as the engine springs them. */
function blendOf(va: readonly number[], vb: readonly number[], s: number, vp: Viewport) {
  const facing = CONFIG_FIELDS.indexOf('facing')
  const vector = va.map((v, k) => v + (vb[k] - v) * s)
  const restVector = va.map((v, k) => (1 - s) * (1 - va[facing]) * v + s * (1 - vb[facing]) * vb[k])
  const ends = facingEnds(restVector, vector)
  const rest = ends.rest ? fitShape({ ...ends.rest }, vp) : null
  const faced = ends.faced ? fitShape({ ...ends.faced }, vp) : null
  return { shape: fitShape(ringShape(vector), vp), rest, faced }
}

/** The least each card is drawn smaller as a last resort to keep clear (CardPoser.squeeze) over a run. */
function leastSqueeze(poser: CardPoser, least: number): number {
  for (let i = 0; i < n; i++) least = Math.min(least, poser.squeeze[i])
  return least
}

/** Where the engine keeps a card open in the units array (right of the text column, below the header); none on a phone's band. */
function keepArrayFor(vp: Viewport): { vp: Viewport; zone: Rect } | null {
  return arrayFrame(vp).narrow ? null : { vp, zone: arrayKeepZone(vp, focusMargins(vp), 8) }
}

describe('the covers never pass through each other', () => {
  it('at rest, in every layout, at every turn of the ring, at every screen size', () => {
    for (const vp of SCREENS) {
      const frame = arrayFrame(vp)
      for (const [name, config] of LAYOUTS) {
        const v = configVector(config)
        const { shape, rest, faced } = blendOf(v, v, 0, vp)
        for (let r = 0; r < 24; r++) {
          for (let tp = 0; tp < 4; tp++) {
            const poser = new CardPoser(slots)
            const motion: RingMotion = { ringPhase: (r / 24) * 2 * Math.PI, twistPhase: tp / 4, yaw: 0, pitchOffset: 0 }
            for (const shift of [slots.groups[0].mid - 1, slots.pos[7], slots.pos[n - 1]]) {
              poser.compute({ shape, motion, frame, open: new Float64Array(n), emph: ones, shift, rest, faced }, Infinity)
              expect(crossings(poser.poses), `${name} at ${vp.width}x${vp.height}, ring ${r}/24, twist ${tp}/4`).toEqual([])
              // the layouts themselves keep their covers apart: nothing is drawn smaller to do it
              expect(leastSqueeze(poser, 1), `${name} at ${vp.width}x${vp.height}, ring ${r}/24`).toBeGreaterThan(0.97)
            }
          }
        }
      }
    }
  })

  it('through every transition between neighbouring settings, both ways, 1/400 of the blend a step, the ring turning, a row’s card closing as it starts', () => {
    const STEPS = 400
    for (const vp of SCREENS) {
      const frame = arrayFrame(vp)
      for (const [name, a, b] of NEIGHBOURS) {
        const va = configVector(a)
        const vb = configVector(b)
        let least = 1
        for (let r = 0; r < 6; r++) {
          for (const tp of [0.15, 0.65]) {
            for (const dir of [1, -1]) {
              // the setting the page leaves may have a card open (a lesson row, the pointer): it
              // closes as the blend starts, on the card spring, the page scrolled through the whole
              // blend in half a second
              const from = dir > 0 ? a : b
              for (const openCard of OPENS.has(from) ? [-1, 6, 13] : [-1]) {
                const poser = new CardPoser(slots)
                const open = new Float64Array(n)
                const openV = new Float64Array(n)
                if (openCard >= 0) open[openCard] = 1
                const shift = openCard >= 0 ? slots.pos[openCard] : slots.groups[0].mid - 1
                const motion: RingMotion = { ringPhase: (r / 6) * 2 * Math.PI, twistPhase: tp, yaw: 0, pitchOffset: 0 }
                for (let step = 0; step <= STEPS; step++) {
                  const s = dir > 0 ? step / STEPS : 1 - step / STEPS
                  if (openCard >= 0) stepSpring(open, openV, openCard, 0, 0.5 / STEPS, CARD_SPRING)
                  motion.ringPhase += 0.002
                  const { shape, rest, faced } = blendOf(va, vb, s, vp)
                  poser.compute({ shape, motion, frame, open, emph: ones, shift, rest, faced, keepArray: keepArrayFor(vp) }, 1 / 60)
                  const at = `${name} at ${vp.width}x${vp.height}, ${dir > 0 ? 'forwards' : 'backwards'}, blend ${s.toFixed(4)}, ring ${r}/6, open card ${openCard}`
                  expect(crossings(poser.poses), at).toEqual([])
                  least = leastSqueeze(poser, least)
                }
              }
            }
          }
        }
        // the transitions keep the covers apart by their own paths (the ring unrolling into the
        // array, the browse ring's smaller cards, cards moving along their lines of sight): a card
        // is drawn smaller as a last resort by a few percent at most
        expect(least, `${name} at ${vp.width}x${vp.height}`).toBeGreaterThan(0.94)
      }
    }
  })

  it('while a card opens, moves to another and closes, in every layout that opens one: the array sliding to a row’s card, or still under the mouse', () => {
    const dt = 1 / 60
    for (const vp of SCREENS) {
      const frame = arrayFrame(vp)
      const keepArray = keepArrayFor(vp)
      for (const config of OPENS) {
        const v = configVector(config)
        const { shape, rest, faced } = blendOf(v, v, 0, vp)
        const name = config === UNIT ? 'unit page' : config === STAGE_PRESETS.browse ? 'browse ring' : 'units array'
        let least = 1
        // in the array a lesson row's card slides to the middle; one the mouse opens stays where it is
        // (the array still, a card a little off its middle), kept right of the text column
        for (const slides of config === STAGE_PRESETS.array ? [true, false] : [true]) {
          for (let r = 0; r < 12; r++) {
            for (const [a, b] of [
              [0, 1],
              [4, 5],
              [6, 7],
              [9, 2],
              [13, 12],
              [10, 3],
            ]) {
              const poser = new CardPoser(slots)
              const open = new Float64Array(n)
              const openV = new Float64Array(n)
              const shift = [slides ? slots.groups[0].mid - 1 : slots.pos[a] + (r % 3) - 1]
              const shiftV = [0]
              const motion: RingMotion = { ringPhase: (r / 12) * 2 * Math.PI, twistPhase: 0.3, yaw: 0, pitchOffset: 0 }
              for (let f = 0; f < 240; f++) {
                // open a, then b (a closing as b opens), then none
                const want = f < 80 ? a : f < 160 ? b : -1
                for (let i = 0; i < n; i++) stepSpring(open, openV, i, i === want ? 1 : 0, dt, CARD_SPRING)
                if (want >= 0 && slides) stepSpring(shift, shiftV, 0, slots.pos[want], dt, SHIFT_SPRING)
                motion.ringPhase += IDLE.turn * shape.speed * 0.15 * dt
                poser.compute({ shape, motion, frame, open, emph: ones, shift: shift[0], rest, faced, keepArray }, dt)
                const at = `${name}${slides ? '' : ' (mouse)'} at ${vp.width}x${vp.height}, ring ${r}/12, ${a} then ${b}, frame ${f}`
                expect(crossings(poser.poses), at).toEqual([])
                least = leastSqueeze(poser, least)
              }
            }
          }
        }
        // an open card comes in front of its neighbours towards the camera, looking the same: none
        // is drawn more than a few percent smaller for it
        expect(least, `${name} at ${vp.width}x${vp.height}`).toBeGreaterThan(0.94)
      }
    }
  })

  it('down the whole home page and back, every section blending and springing as on a fast scroll', () => {
    // the home page's sections for a returning visitor (px at 900 tall, measured Nov 27), scrolled at 1500 px a second
    const HOME = [
      { top: 900, config: STAGE_PRESETS.array, ...UNITS_SECTION },
      { top: 5701, config: STAGE_PRESETS.browse, ...BROWSE_SECTION },
      { top: 6826, config: STAGE_PRESETS.quiet, ...AFTER_BROWSE },
      { top: 7606, config: STAGE_PRESETS.mono, ...AFTER_BROWSE },
      { top: 8781, config: STAGE_PRESETS.helix },
      { top: 9630, config: STAGE_PRESETS.column },
      { top: 11059, config: STAGE_PRESETS.plates },
    ]
    const END = 11059
    const dt = 1 / 60
    for (const vp of [SCREENS[0], SCREENS[3]]) {
      const frame = arrayFrame(vp)
      const k = vp.height / 900
      const triggers = (y: number): StageTrigger<StageConfig>[] => HOME.map((s, order) => ({ top: s.top * k - y, order, config: s.config, from: s.from, span: s.span }))
      const start = blendConfigs(triggers(0), vp.height, STAGE_PRESETS.hero)
      if (!start) throw new Error('no blend')
      const values = [...start.vector]
      const velocities = values.map(() => 0)
      const restValues = [...start.rest]
      const restVelocities = restValues.map(() => 0)
      const poser = new CardPoser(slots)
      const motion: RingMotion = { ringPhase: 0.4, twistPhase: 0.2, yaw: 0, pitchOffset: 0 }
      for (const dir of [1, -1]) {
        for (let y = dir > 0 ? 0 : END * k; dir > 0 ? y <= END * k : y >= 0; y += (dir * 1500) / 60) {
          const blend = blendConfigs(triggers(y), vp.height, STAGE_PRESETS.hero)
          if (!blend) throw new Error('no blend')
          stepSprings(values, velocities, blend.vector, dt, SPRING)
          stepSprings(restValues, restVelocities, blend.rest, dt, SPRING)
          const ends = facingEnds(restValues, values)
          const rest: RingShape | null = ends.rest ? fitShape({ ...ends.rest }, vp) : null
          const faced: RingShape | null = ends.faced ? fitShape({ ...ends.faced }, vp) : null
          const shape = fitShape(ringShape(values), vp)
          motion.ringPhase += IDLE.turn * shape.speed * dt
          motion.twistPhase += IDLE.twist * shape.spin * dt
          poser.compute({ shape, motion, frame, open: new Float64Array(n), emph: ones, shift: slots.pos[4], rest, faced }, dt)
          expect(crossings(poser.poses), `home at ${vp.width}x${vp.height}, scrolled to ${Math.round(y)} px, ${dir > 0 ? 'down' : 'up'}`).toEqual([])
        }
      }
    }
  })

  it('catches the cut-through the old straight morph made (the test can fail)', () => {
    // the old way: each card sent straight from its place on the ring to its place in the array,
    // card by card, turning all together
    const vp = SCREENS[0]
    const frame = arrayFrame(vp)
    const va = configVector(STAGE_PRESETS.hero)
    const vb = configVector(STAGE_PRESETS.array)
    const motion: RingMotion = { ringPhase: 0, twistPhase: 0.25, yaw: 0, pitchOffset: 0 }
    let found = 0
    for (let step = 1; step < 100; step++) {
      const { shape } = blendOf(va, vb, step / 100, vp)
      const poses = slots.pos.map((u, i) => {
        const ring = ringCardPose(u, slots.ringLength, shape, motion)
        const arr = arrayCardPose(u - (slots.groups[0].mid - 1), frame)
        const t = smoothstep(shape.layout * 1.35 - (0.35 * i) / (n - 1))
        const p: Pose = { p: [0, 0, 0], q: [0, 0, 0, 1], s: ring.s + (arr.s - ring.s) * t }
        for (let k = 0; k < 3; k++) p.p[k] = ring.p[k] + (arr.p[k] - ring.p[k]) * t
        quatSlerp(ring.q, arr.q, shape.layout, p.q)
        return p
      })
      found += crossings(poses).length
    }
    expect(found).toBeGreaterThan(50)
  })
})
