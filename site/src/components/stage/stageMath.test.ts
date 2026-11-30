import { describe, expect, it } from 'vitest'
import { paths } from '../course/courseHelpers'
import { getCourse } from '../../content'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { shortUnitTitle, stageGroups, stageLessons } from './lessons'
import { AFTER_BROWSE, BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from './presets'
import {
  ARRAY_EXPAND,
  ARRAY_HOVER,
  ARRAY_KEEP,
  arrayKeepShare,
  boxDistance,
  BROWSE_EDGE_SHOWN,
  BROWSE_EXPAND,
  BROWSE_FACE,
  BROWSE_LABEL_ROOM,
  boxQuadGap,
  browseGrowth,
  BROWSE_MIN_CARD_PX,
  BROWSE_TURN_MOST,
  browseTurn,
  CARD_SPRING,
  CardPoser,
  facingEnds,
  facingTurn,
  faceOn,
  fadeToward,
  fitShape,
  holdBack,
  keepInArray,
  keepInside,
  keepsOpen,
  LABEL_FADE,
  LABEL_HYSTERESIS,
  LABEL_TEXT_CLEAR,
  labelOn,
  newHoverState,
  OPEN_MIN_SHOWN,
  quatAngle,
  RING_GUTTER,
  ringFitScale,
  smoothstep,
  sectionHolds,
  SETTLED_MIN,
  stepHover,
  textClearance,
  unitsTextRight,
  wrapCentred,
  arrayCardPose,
  arrayFrame,
  arrayKeepZone,
  atlasCell,
  atlasLayout,
  atlasSprites,
  blendConfigs,
  BROWSE_MIN,
  browseZone,
  CAMERA,
  cardQuad,
  cardSlots,
  configKey,
  configVector,
  CONFIG_FIELDS,
  coverStem,
  cssAlpha,
  expandedFactor,
  expandPose,
  focusMargins,
  HELD_BACK_MOVE_PX,
  hoverAllowed,
  IDLE,
  lerpPose,
  lessonIndicesForSet,
  newPose,
  parseCssRgb,
  pickActiveConfig,
  pickPastHeld,
  placeCaption,
  poseNormal,
  projectPoint,
  quadArea,
  quadBounds,
  quadContains,
  quadDistance,
  quatRotate,
  readPrebuiltAtlas,
  rectInside,
  RING,
  RING_BRIGHT,
  RING_EXPAND,
  ringBright,
  ringCardPose,
  ringSlide,
  ringShape,
  sameSet,
  SHIFT_SPRING,
  slide,
  spread,
  springStep,
  SPRING,
  MORPH,
  morphRoom,
  newUnroll,
  unrollFrame,
  unrollPoint,
  stepSpring,
  stepSprings,
  transitionProgress,
  TRANSITION,
  TRANSITION_SPAN,
  TURN_EASE,
  twistAngle,
  TWIST_WINDOW,
  UNIT_GAP,
  viewportFit,
  type CaptionAvoid,
  type HeldBack,
  type HoverInput,
  type Pose,
  type Quat,
  type Vec3,
  type RingShape,
  type RingMotion,
  type SpringParams,
  type StageBlend,
  type StageTrigger,
  type Viewport,
} from './stageMath'
import type { Rect, StageConfig } from './types'

// units.css is read from disk (vitest hands css over empty); src is type-checked with vite/client's
// types only, so fs loads untyped (as in stageContrast.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const unitsCss = fs.readFileSync(new URL('../home/units.css', import.meta.url), 'utf8')

const still: RingMotion = { ringPhase: 0, twistPhase: 0, yaw: 0, pitchOffset: 0 }
const flat = ringShape(configVector({ ...STAGE_PRESETS.hero, scale: 1, position: { x: 0, y: 0 }, rotation: { x: 0, y: 0 }, tilt: 0 }))
const desktop = { width: 1440, height: 900 }
const laptop = { width: 1024, height: 768 }
const phone = { width: 375, height: 812 }

function close(a: number, b: number, eps = 1e-6) {
  expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(eps)
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height
}

/** Steps a spring from 0 to 1 at 60 fps: the value at `at` seconds, its highest value, and when it came within 1 percent. */
function run(params: SpringParams, at: number) {
  let x = 0
  let v = 0
  let max = 0
  let t = 0
  let atValue = 0
  let within = Infinity
  while (t < 4) {
    ;[x, v] = springStep(x, v, 1, 1 / 60, params)
    t += 1 / 60
    max = Math.max(max, x)
    if (Math.abs(t - at) < 1 / 120) atValue = x
    if (within === Infinity && Math.abs(1 - x) < 0.01) within = t
  }
  return { max, atValue, within, end: x }
}

describe('springs', () => {
  it('ease the sections’ settings critically damped, settling in about 1.5 to 2.5 s without overshoot', () => {
    close(SPRING.damping, 2 * Math.sqrt(SPRING.stiffness * SPRING.mass), 1e-12)
    const r = run(SPRING, 1)
    expect(r.max).toBeLessThanOrEqual(1 + 1e-9)
    // gentle: not there after a second, within 1 percent by about 1.5 s and settled by 2.5 s
    expect(r.atValue).toBeLessThan(0.97)
    expect(r.within).toBeGreaterThan(1.2)
    expect(r.within).toBeLessThan(1.8)
    expect(r.end).toBeGreaterThan(0.9999)
  })

  it('open a card and slide the array critically damped too, in under about a second and a half', () => {
    for (const params of [CARD_SPRING, SHIFT_SPRING]) {
      close(params.damping, 2 * Math.sqrt(params.stiffness * params.mass), 1e-9)
      const r = run(params, 0.3)
      expect(r.max).toBeLessThanOrEqual(1 + 1e-9)
      expect(r.within).toBeGreaterThan(0.5)
      expect(r.within).toBeLessThan(1.5)
    }
  })

  it('are solved exactly, so the frame rate does not change the motion', () => {
    let a: [number, number] = [0, 0]
    let b: [number, number] = [0, 0]
    for (let k = 0; k < 60; k++) a = springStep(a[0], a[1], 3, 1 / 60)
    for (let k = 0; k < 20; k++) b = springStep(b[0], b[1], 3, 1 / 20)
    close(a[0], b[0], 1e-9)
    close(a[1], b[1], 1e-9)
  })

  it('cap a long frame at 50 ms and snap onto the target once at rest', () => {
    const long = [0]
    const capped = [0]
    stepSprings(long, [0], [1], 1)
    stepSprings(capped, [0], [1], 0.05)
    expect(long[0]).toBe(capped[0])
    const values = [0, 5]
    const vel = [0, 0]
    let done = false
    for (let k = 0; k < 600 && !done; k++) done = stepSprings(values, vel, [2, -1], 1 / 60)
    expect(done).toBe(true)
    expect(values).toEqual([2, -1])
    expect(vel).toEqual([0, 0])
  })
})

interface HomeSection {
  name: string
  top: number
  height: number
  config: StageConfig
  from?: number
  span?: number
}

/**
 * The home page's sections as they sit on the page at 1440 x 900 for a new visitor (px from the
 * page's top, measured Nov 27, with each unit's block held while its lessons take turns).
 */
const HOME: HomeSection[] = [
  { name: 'units', top: 900, height: 4801, config: STAGE_PRESETS.array, ...UNITS_SECTION },
  { name: 'browse', top: 5701, height: 1125, config: STAGE_PRESETS.browse, ...BROWSE_SECTION },
  { name: 'tests', top: 6826, height: 1175, config: STAGE_PRESETS.mono, ...AFTER_BROWSE },
  { name: 'how', top: 8001, height: 850, config: { ...STAGE_PRESETS.quiet, set: 'mono' } },
  { name: 'quotes', top: 8850, height: 1429, config: STAGE_PRESETS.quiet },
  { name: 'account', top: 10279, height: 437, config: STAGE_PRESETS.quiet },
]
const PAGE_END = 10279

/** The same for a returning visitor: Keep going comes between the browse section and Tests and exam. */
const RETURNING: HomeSection[] = [
  ...HOME.slice(0, 2),
  { name: 'keep going', top: 6826, height: 780, config: STAGE_PRESETS.quiet, ...AFTER_BROWSE },
  ...HOME.slice(2).map((s) => ({ ...s, top: s.top + 780 })),
]

function homeTriggers(scrollY: number, page: HomeSection[] = HOME): StageTrigger<StageConfig>[] {
  return page.map((s, order) => ({ top: s.top - scrollY, order, config: s.config, from: s.from, span: s.span }))
}

/** The home page's sections laid out for a screen `vp.height` tall (the same shares of it as at 900 px). */
function homeAt(page: HomeSection[], vp: Viewport): HomeSection[] {
  return page.map((s) => ({ ...s, top: (s.top * vp.height) / 900, height: (s.height * vp.height) / 900 }))
}

/** The scroll position (px, rounded up) from which a section's setting has fully blended in. */
function holdsFrom(section: HomeSection, vp: Viewport): number {
  return Math.ceil(section.top - ((section.from ?? 1) - (section.span ?? TRANSITION_SPAN)) * vp.height)
}

/**
 * Walks the home page (laid out for `vp`) one pixel at a time from scroll position y0 to y1 and
 * back, the pure blend (no springs), the ring at 12 turns and the twist at 4 phases, closed cards,
 * the units array centred on the card `centre` (default: a little above the first unit's middle):
 * for every card, the most it turns in any 100 px of scroll (at 900 px tall; the same share of a
 * shorter screen), and how much further it turns than from where it starts to where it ends (a
 * swing out and back).
 */
function walkTurns(page: HomeSection[], y0: number, y1: number, vp: Viewport, centre?: number): { most: number; extra: number } {
  const cards = stageLessons()
  const slots = cardSlots(cards.map((c) => c.unitId))
  const n = cards.length
  const ones = new Float64Array(n).fill(1)
  const closed = new Float64Array(n)
  const window = Math.round((100 * vp.height) / 900)
  const frame = arrayFrame(vp)
  const shift = centre === undefined ? slots.groups[0].mid - 1 : slots.pos[centre]
  let most = 0
  let extra = 0
  for (let r = 0; r < 12; r++) {
    for (let tp = 0; tp < 4; tp++) {
      for (const dir of [1, -1]) {
        const poser = new CardPoser(slots)
        const motion: RingMotion = { ringPhase: (r / 12) * 2 * Math.PI, twistPhase: tp / 4, yaw: 0, pitchOffset: 0 }
        const turns: number[][] = Array.from({ length: n }, () => [])
        const first: Quat[] = []
        const last: Quat[] = []
        for (let k = 0; k <= y1 - y0; k++) {
          const y = dir > 0 ? y0 + k : y1 - k
          const blend = blendConfigs(homeTriggers(y, page), vp.height, STAGE_PRESETS.hero)
          if (!blend) throw new Error('no blend')
          const ends = facingEnds(blend.rest, blend.vector)
          const rest = ends.rest ? fitShape({ ...ends.rest }, vp) : null
          const faced = ends.faced ? fitShape({ ...ends.faced }, vp) : null
          poser.compute({ shape: fitShape(ringShape(blend.vector), vp), motion, frame, open: closed, emph: ones, shift, rest, faced }, 1 / 60)
          for (let i = 0; i < n; i++) {
            const q = poser.poses[i].q
            if (k === 0) first[i] = [q[0], q[1], q[2], q[3]]
            else turns[i].push(quatAngle(q, last[i]))
            last[i] = [q[0], q[1], q[2], q[3]]
          }
        }
        for (let i = 0; i < n; i++) {
          let sum = 0
          let path = 0
          for (let k = 0; k < turns[i].length; k++) {
            sum += turns[i][k]
            path += turns[i][k]
            if (k >= window) sum -= turns[i][k - window]
            most = Math.max(most, sum)
          }
          extra = Math.max(extra, path - quatAngle(first[i], last[i]))
        }
      }
    }
  }
  return { most, extra }
}

describe('the setting at a scroll position', () => {
  it('is the page default until a section’s top reaches the bottom of the viewport, and the section’s once its top is 35% down', () => {
    const vh = 900
    const fallback = STAGE_PRESETS.hero
    const at = (top: number) => blendConfigs([{ top, order: 0, config: STAGE_PRESETS.unit }], vh, fallback)
    expect(at(vh + 10)?.vector).toEqual(configVector(fallback))
    expect(at(vh)?.vector).toEqual(configVector(fallback))
    const done = at(TRANSITION.to * vh)?.vector ?? []
    configVector(STAGE_PRESETS.unit).forEach((v, k) => close(done[k], v, 1e-9))
    expect(at(-2000)?.dominant).toBe(STAGE_PRESETS.unit)
    expect(blendConfigs([], vh, null)).toBeNull()
    // half way through the zone, half of each
    close(transitionProgress(((TRANSITION.from + TRANSITION.to) / 2) * vh, vh), 0.5, 1e-9)
  })

  it('moves continuously with the scroll: one pixel of scroll never jumps any number, down or up', () => {
    const vh = 900
    const epsilon = 0.02
    const fields = CONFIG_FIELDS.length
    let prev = blendConfigs(homeTriggers(0), vh, STAGE_PRESETS.hero)
    let worst = 0
    for (let y = 1; y <= PAGE_END; y++) {
      const next = blendConfigs(homeTriggers(y), vh, STAGE_PRESETS.hero)
      if (!prev || !next) throw new Error('no blend')
      for (let k = 0; k < fields; k++) worst = Math.max(worst, Math.abs(next.vector[k] - prev.vector[k]))
      // the sets' shares move as smoothly, and always add up to the whole
      close(
        next.sets.reduce((sum, s) => sum + s.weight, 0),
        1,
        1e-9,
      )
      prev = next
    }
    expect(worst).toBeLessThan(epsilon)
    // and back up: the same values at the same places
    const down = blendConfigs(homeTriggers(2000), vh, STAGE_PRESETS.hero)
    const up = blendConfigs(homeTriggers(2000), vh, STAGE_PRESETS.hero)
    expect(up?.vector).toEqual(down?.vector)
  })

  it('morphs ring to array in the units section and back to a ring in the browse section', () => {
    const vh = 900
    const layout = CONFIG_FIELDS.indexOf('layout')
    const browse = CONFIG_FIELDS.indexOf('browse')
    const at = (y: number) => blendConfigs(homeTriggers(y), vh, STAGE_PRESETS.hero)?.vector ?? []
    expect(at(0)[layout]).toBe(0)
    expect(at(1500)[layout]).toBe(1)
    const mid = at(900 - 0.675 * vh)[layout]
    expect(mid).toBeGreaterThan(0.2)
    expect(mid).toBeLessThan(0.8)
    // the browse section holds the ring once its top is a little above the screen
    const section = HOME.find((s) => s.name === 'browse') as HomeSection
    expect(at(section.top + 0.15 * vh)[layout]).toBe(0)
    expect(at(section.top + 0.15 * vh)[browse]).toBe(1)
    // and its blend starts only once its top is 60% down the screen
    expect(at(section.top - 0.6 * vh)[browse]).toBe(0)
    expect(at(section.top - 0.6 * vh + 10)[browse]).toBeGreaterThan(0)
  })

  it('names the setting holding most of the blend', () => {
    const fallback = STAGE_PRESETS.hero
    const t = (top: number, config: StageConfig, order = 0) => ({ top, order, config })
    expect(blendConfigs([t(850, STAGE_PRESETS.unit)], 900, fallback)?.dominant).toBe(fallback)
    expect(blendConfigs([t(200, STAGE_PRESETS.unit)], 900, fallback)?.dominant).toBe(STAGE_PRESETS.unit)
    expect(pickActiveConfig([t(200, STAGE_PRESETS.unit)], 900, fallback)).toBe(STAGE_PRESETS.unit)
    expect(pickActiveConfig([t(850, STAGE_PRESETS.unit)], 900, fallback)).toBe(fallback)
  })

  it('compares by value', () => {
    const one: StageConfig = { ...STAGE_PRESETS.unit, set: { unit: 'derivatives' } }
    const two: StageConfig = JSON.parse(JSON.stringify(one))
    expect(configKey(one)).toBe(configKey(two))
    expect(configKey({ ...one, set: { unit: 'other' } })).not.toBe(configKey(one))
    expect(configKey({ ...one, layout: 'array' })).not.toBe(configKey(one))
    expect(configKey({ ...one, browse: true })).not.toBe(configKey(one))
    expect(configKey(null)).toBe('null')
    expect(sameSet({ unit: 'x' }, { unit: 'x' })).toBe(true)
    expect(sameSet({ unit: 'x' }, 'all')).toBe(false)
    expect(sameSet('mono', 'mono')).toBe(true)
  })

  it('presets keep every number in range; the array is the units list’s and only the browse section opens cards', () => {
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) {
      expect(configVector(preset).every(Number.isFinite), name).toBe(true)
      expect(preset.dim, name).toBeGreaterThanOrEqual(0)
      expect(preset.dim, name).toBeLessThan(1)
      expect(preset.scale, name).toBeGreaterThan(0)
      expect(preset.browse === true, name).toBe(name === 'browse')
    }
    expect(STAGE_PRESETS.mono.set).toBe('mono')
    expect(STAGE_PRESETS.array.layout).toBe('array')
    expect(STAGE_PRESETS.array.labels).toBe(true)
    expect(STAGE_PRESETS.browse.labels).toBe(true)
    expect(STAGE_PRESETS.hero.labels ?? false).toBe(false)
  })
})

describe('the cards', () => {
  const course = getCourse(DEFAULT_COURSE_SLUG)
  const cards = stageLessons()

  it('are exactly the published lessons, each once, in course order, each linking through paths', () => {
    expect(course).toBeDefined()
    if (!course) return
    const lessons = course.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready' && l.video).map((l) => ({ unit: u, lesson: l })))
    expect(cards.map((c) => c.id)).toEqual(lessons.map((l) => l.lesson.id))
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length)
    expect(new Set(cards.map((c) => c.cover)).size).toBe(cards.length)
    cards.forEach((card, i) => {
      const { unit, lesson } = lessons[i]
      expect(card.href).toBe(paths.lesson(course, unit, lesson))
      expect(card.href.toLowerCase()).not.toMatch(/mcv4u/)
      expect(card.unitId).toBe(unit.id)
    })
  })

  it('never repeat a lesson, even if the course listed one twice', () => {
    if (!course) return
    const twice = { ...course, units: [course.units[0], course.units[0]] }
    const ids = stageLessons(twice).map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(course.units[0].lessons.filter((l) => l.status === 'ready' && l.video).map((l) => l.id))
  })

  it('say "Lesson N.M · M min" and nothing a student must not see', () => {
    expect(cards.length).toBeGreaterThan(0)
    for (const card of cards) {
      expect(card.meta).toMatch(/^Lesson \d+(\.\d+)? · \d+ min$/)
      expect(card.unitLabel).toMatch(/^Unit \d+(\.\d+)?$/)
      for (const text of [card.title, card.meta, card.unitShort]) {
        expect(text).not.toMatch(/—/)
        expect(text).not.toMatch(/MCV4U/i)
      }
      expect(card.cover).toMatch(/^\/media\/(covers|posters)\//)
      expect(card.poster).toMatch(/^\/media\/posters\//)
    }
  })

  it('come in one group per unit, each named "Unit N · short title"', () => {
    const groups = stageGroups(cards)
    expect(groups.map((g) => g.unitId)).toEqual(course?.units.filter((u) => u.lessons.some((l) => l.status === 'ready' && l.video)).map((u) => u.id))
    for (const g of groups) {
      expect(g.label).toMatch(/^Unit \d+(\.\d+)? · .+$/)
      expect(g.label.length).toBeLessThanOrEqual(40)
      for (let i = g.first; i <= g.last; i++) expect(cards[i].unitId).toBe(g.unitId)
    }
    expect(shortUnitTitle('Derivatives')).toBe('Derivatives')
    expect(shortUnitTitle('Derivatives of Exponential & Logarithmic Functions')).toBe('Exponential & Logarithmic')
  })

  it('sit with a clearly larger gap between units than between the cards of a unit', () => {
    const slots = cardSlots(cards.map((c) => c.unitId))
    expect(slots.pos).toHaveLength(cards.length)
    expect(UNIT_GAP).toBeGreaterThanOrEqual(2)
    expect(UNIT_GAP).toBeLessThanOrEqual(3)
    for (let i = 1; i < cards.length; i++) {
      const step = slots.pos[i] - slots.pos[i - 1]
      if (cards[i].unitId === cards[i - 1].unitId) close(step, 1, 1e-12)
      else close(step, UNIT_GAP, 1e-12)
    }
    // the ring closes with a unit gap too
    close(slots.ringLength - slots.pos[cards.length - 1], UNIT_GAP, 1e-12)
    expect(slots.groups).toHaveLength(stageGroups(cards).length)
    // three units of 5, 5 and 4: 14 cards, 3 gaps
    expect(cardSlots(['a', 'a', 'b', 'c', 'c']).pos).toEqual([0, 1, 1 + UNIT_GAP, 1 + 2 * UNIT_GAP, 2 + 2 * UNIT_GAP])
  })

  it('a set brings out its unit’s cards by id or slug, every card otherwise', () => {
    const lessons = [
      { unitId: 'u1', unitSlug: 'derivatives' },
      { unitId: 'u1', unitSlug: 'derivatives' },
      { unitId: 'u2', unitSlug: 'rates' },
    ]
    expect(lessonIndicesForSet(lessons, 'all')).toEqual([0, 1, 2])
    expect(lessonIndicesForSet(lessons, 'mono')).toEqual([0, 1, 2])
    expect(lessonIndicesForSet(lessons, { unit: 'u2' })).toEqual([2])
    expect(lessonIndicesForSet(lessons, { unit: 'derivatives' })).toEqual([0, 1])
    expect(lessonIndicesForSet(lessons, { unit: 'nope' })).toEqual([0, 1, 2])
  })
})

describe('the ring', () => {
  const n = 14
  const slots = cardSlots(['a', 'a', 'a', 'a', 'a', 'b', 'b', 'b', 'b', 'b', 'c', 'c', 'c', 'c'])

  it('puts every card on the ring, standing in a plane through its axis (rolodex)', () => {
    const shape = { ...flat, scale: 2 }
    for (let i = 0; i < n; i++) {
      const pose = ringCardPose(slots.pos[i], slots.ringLength, shape, still)
      close(Math.hypot(pose.p[0], pose.p[2]), 2 * RING.radius)
      close(pose.p[1], 0)
      const nrm = poseNormal(pose)
      // the face points along the ring, never at the centre
      close(nrm[0] * pose.p[0] + nrm[2] * pose.p[2], 0, 1e-9)
      close(nrm[1], 0, 1e-9)
    }
  })

  it('turns every card to face outwards as a carousel', () => {
    const shape = { ...flat, scale: 2, face: 1, twist: 0.1 }
    for (let i = 0; i < n; i++) {
      const pose = ringCardPose(slots.pos[i], slots.ringLength, shape, still)
      const nrm = poseNormal(pose)
      const r = Math.hypot(pose.p[0], pose.p[2])
      close(Math.abs(nrm[0] * pose.p[0] + nrm[2] * pose.p[2]) / r, 1, 1e-9)
    }
  })

  it('twists each card once around the ring at full twist, and never jumps as a reduced twist travels', () => {
    close(twistAngle(0, 1), -Math.PI)
    close(twistAngle(0.5, 1), 0)
    close(twistAngle(0.75, 1), Math.PI / 2)
    for (const k of [0, 0.1, 0.5, 0.9, 1]) {
      let prev = twistAngle(0, k)
      for (let f = 0.0005; f <= 1.0005; f += 0.0005) {
        const next = twistAngle(f, k)
        // equal rotations: compare modulo a full turn
        let d = Math.abs(next - prev) % (2 * Math.PI)
        d = Math.min(d, 2 * Math.PI - d)
        expect(d, `k ${k} at ${f}`).toBeLessThan(0.08)
        prev = next
      }
    }
    // reduced, the quick turn fits inside a unit gap: every card stays within +-k pi
    expect((TWIST_WINDOW * 0.9) / 2).toBeLessThan((UNIT_GAP / 2 - 0.25) / slots.ringLength)
    const gapMiddle = (slots.pos[n - 1] + UNIT_GAP / 2) / slots.ringLength
    for (let i = 0; i < n; i++) expect(Math.abs(twistAngle(slots.pos[i] / slots.ringLength - gapMiddle, 0.1))).toBeLessThanOrEqual(0.1 * Math.PI + 1e-9)
  })

  it('leans cards by tilt, and moves and turns the whole ring', () => {
    const tilted = ringCardPose(0, slots.ringLength, { ...flat, tilt: 0.5 }, still)
    close(Math.abs(poseNormal(tilted)[1]), Math.sin(0.5))
    const moved = ringCardPose(0, slots.ringLength, { ...flat, x: 0.3, y: -0.2 }, still)
    close(moved.p[0], 1.3)
    close(moved.p[1], -0.2)
    const rolled = ringCardPose(0, slots.ringLength, { ...flat, roll: Math.PI / 2 }, still)
    close(rolled.p[0], 0)
    close(rolled.p[1], 1)
  })

  it('makes room for an open card: neighbours move away from it, never past each other', () => {
    for (const amount of [0.8, 1.25]) {
      const sigma = 1.3
      expect(spread(1, amount, sigma)).toBeGreaterThan(0)
      expect(spread(-1, amount, sigma)).toBeLessThan(0)
      close(spread(sigma, amount, sigma), amount, 1e-9)
      expect(Math.abs(spread(8, amount, sigma))).toBeLessThan(0.01)
      let prev = -10 + spread(-10, amount, sigma)
      for (let d = -10 + 0.01; d <= 10; d += 0.01) {
        const next = d + spread(d, amount, sigma)
        expect(next).toBeGreaterThan(prev)
        prev = next
      }
    }
  })

  it('makes room in the array the same way, keeping the gaps between units as wide further out', () => {
    const slots = cardSlots(['a', 'a', 'a', 'b', 'b', 'b'])
    const open = 1
    const at = (i: number) => slots.pos[i] + (i === open ? 0 : slide(slots.pos[i] - slots.pos[open], 1.3, 1))
    // the open card's neighbours move away from it, and no card passes another
    expect(at(0)).toBeLessThan(slots.pos[0])
    expect(at(2)).toBeGreaterThan(slots.pos[2])
    for (let i = 1; i < 6; i++) expect(at(i)).toBeGreaterThan(at(i - 1))
    // the gap between the units, further down, stays wider than a unit's own spacing
    expect(at(3) - at(2)).toBeGreaterThan(UNIT_GAP - 0.1)
    expect(at(4) - at(3)).toBeLessThan(1.1)
    // order is kept for any amount
    let prev = -10 + slide(-10, 3, 1)
    for (let d = -10 + 0.01; d <= 10; d += 0.01) {
      const next = d + slide(d, 3, 1)
      expect(next).toBeGreaterThan(prev)
      prev = next
    }
  })

  it('draws smaller on a phone held upright, never below half size', () => {
    expect(viewportFit(desktop)).toBe(1)
    expect(viewportFit(laptop)).toBeCloseTo(0.952, 3)
    expect(viewportFit(phone)).toBe(0.5)
  })
})

describe('the units array', () => {
  it('runs down the right half from 768 px, so the open card stays clear of the text column', () => {
    for (const vp of [desktop, laptop, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
      const frame = arrayFrame(vp)
      expect(frame.narrow).toBe(false)
      const quad = new Float64Array(8)
      for (let d = -4; d <= 4; d += 0.5) {
        const open = d === 0 ? 1 : 0
        const pose = expandPose(arrayCardPose(d, frame), open, ARRAY_EXPAND)
        if (!cardQuad(pose, vp, quad)) continue
        const box = quadBounds(quad)
        if (box.top + box.height < 0 || box.top > vp.height) continue
        // the text column ends at about 52 percent of the width (units.css)
        expect(box.left, `${vp.width} at ${d}`).toBeGreaterThan(vp.width * 0.53)
        expect(box.left + box.width).toBeLessThan(vp.width + 1)
      }
    }
  })

  it('is a column down the middle, behind the text, on a phone', () => {
    const frame = arrayFrame(phone)
    expect(frame.narrow).toBe(true)
    close(projectPoint(arrayCardPose(0, frame).p, phone).x, phone.width / 2, 1)
  })

  it('goes down from the middle card, one card spacing at a time, the active card in the middle', () => {
    const frame = arrayFrame(desktop)
    const mid = projectPoint(arrayCardPose(0, frame).p, desktop)
    close(mid.y, desktop.height / 2, 1)
    const below = projectPoint(arrayCardPose(1, frame).p, desktop)
    const above = projectPoint(arrayCardPose(-1, frame).p, desktop)
    expect(below.y).toBeGreaterThan(mid.y)
    expect(above.y).toBeLessThan(mid.y)
  })

  it('unrolls from the ring into its line: on the ring at the start, in the array at the end, continuous, in course order, neighbours never closing in', () => {
    const cards = stageLessons()
    const slots = cardSlots(cards.map((c) => c.unitId))
    const n = slots.pos.length
    const mid = (slots.pos[0] + slots.pos[n - 1]) / 2
    for (const vp of [desktop, laptop, phone]) {
      const frame = arrayFrame(vp)
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.hero)), vp)
      for (let r = 0; r < 12; r++) {
        const motion: RingMotion = { ringPhase: (r / 12) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        const shift = slots.pos[r % n]
        const f = newUnroll()
        const at = (e: number, i: number): Vec3 => unrollPoint(unrollFrame(e, mid, slots.ringLength, shape, motion, frame, shift, f), slots.pos[i], slots.pos[i], [0, 0, 0])
        for (let i = 0; i < n; i++) {
          const ring = ringCardPose(slots.pos[i], slots.ringLength, shape, motion).p
          const arr = arrayCardPose(slots.pos[i] - shift, frame).p
          const start = at(0, i)
          const end = at(1, i)
          for (let k = 0; k < 3; k++) {
            close(start[k], ring[k], 1e-6)
            close(end[k], arr[k], 1e-6)
          }
        }
        // a thousand steps: no card jumps, and each card stays at least the nearer of the two
        // ends' spacings from the next (sent straight across, as before, they met mid-way)
        const ringStep = (2 * Math.PI * RING.radius * shape.scale) / slots.ringLength
        const arrayStep = Math.hypot(...frame.step)
        let prev: Vec3[] = []
        const steps: number[][] = Array.from({ length: n }, () => [])
        for (let k = 0; k <= 1000; k++) {
          const e = k / 1000
          const now = Array.from({ length: n }, (_, i) => at(e, i))
          for (let i = 0; i < n; i++) {
            if (k > 0) steps[i].push(Math.hypot(now[i][0] - prev[i][0], now[i][1] - prev[i][1], now[i][2] - prev[i][2]))
            if (i > 0) {
              const gap = Math.hypot(now[i][0] - now[i - 1][0], now[i][1] - now[i - 1][1], now[i][2] - now[i - 1][2])
              expect(gap, `${vp.width} r${r} e ${e} cards ${i - 1}-${i}`).toBeGreaterThan(0.9 * Math.min(ringStep, arrayStep) * (slots.pos[i] - slots.pos[i - 1]))
            }
          }
          prev = now
        }
        // no step of a thousandth of the morph moves a card more than 1% of its whole way
        for (let i = 0; i < n; i++) expect(Math.max(...steps[i])).toBeLessThan(0.01 * steps[i].reduce((a, b) => a + b, 0))
      }
    }
    // room in the middle of the morph, none at its ends
    expect(morphRoom(0)).toBe(0)
    expect(morphRoom(1)).toBe(0)
    expect(morphRoom(0.5)).toBe(1)
    expect(MORPH.stretch).toBeGreaterThan(0)
    expect(MORPH.dip).toBeLessThanOrEqual(0.3)
  })
})

describe('a card opening in place', () => {
  const vp = desktop

  it('grows where it is on screen, comes forward and turns towards the viewer', () => {
    const slots = cardSlots(['a', 'a', 'a', 'b', 'b'])
    for (const shape of [{ ...flat, scale: 2 }, { ...flat, scale: 1.8, face: 1, twist: 0.1, pitch: 0.36 }]) {
      for (let i = 0; i < 5; i++) {
        const rest = ringCardPose(slots.pos[i], slots.ringLength, shape, { ...still, ringPhase: 0.4 })
        const grown = expandPose(rest, 1, RING_EXPAND)
        const a = projectPoint(rest.p, vp)
        const b = projectPoint(grown.p, vp)
        close(a.x, b.x, 1e-6)
        close(a.y, b.y, 1e-6)
        expect(b.depth).toBeLessThan(a.depth)
        close(grown.s, rest.s * RING_EXPAND.grow, 1e-9)
        // turned towards the camera: its visible face looks more at the viewer
        const facing = (pose: typeof rest) => {
          const n = poseNormal(pose)
          const dx = -pose.p[0]
          const dy = -pose.p[1]
          const dz = CAMERA.z - pose.p[2]
          return Math.abs(n[0] * dx + n[1] * dy + n[2] * dz) / Math.hypot(dx, dy, dz)
        }
        expect(facing(grown)).toBeGreaterThanOrEqual(facing(rest) - 1e-9)
        // closed, it is the card at rest
        expect(expandPose(rest, 0, RING_EXPAND).p).toEqual(rest.p)
      }
    }
    expect(expandedFactor(RING_EXPAND)).toBeGreaterThan(1.6)
    expect(expandedFactor(RING_EXPAND)).toBeLessThan(2.1)
  })

  it('projects a card facing the screen to a 16:9 quad, and finds a point inside it', () => {
    const pose = newPose()
    pose.p = [0, 0, 0]
    pose.s = 2
    const q = new Float64Array(8)
    expect(cardQuad(pose, vp, q)).toBe(true)
    const box = quadBounds(q)
    close(box.width / box.height, 16 / 9, 1e-6)
    close(box.left + box.width / 2, vp.width / 2, 1e-6)
    expect(quadContains(q, vp.width / 2, vp.height / 2)).toBe(true)
    expect(quadContains(q, 5, 5)).toBe(false)
    close(quadArea(q), box.width * box.height, 1e-3)
    // seen edge on, it covers nothing
    const edge = { ...pose, q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] as [number, number, number, number] }
    cardQuad(edge, vp, q)
    expect(quadArea(q)).toBeLessThan(1)
    const c = projectPoint([0, 0, 0], vp)
    close(c.x, 720)
    close(c.y, 450)
    close(c.depth, CAMERA.z)
  })

  it('shows its caption beside it, never over it, inside the margins', () => {
    const m = focusMargins(vp)
    const size = { width: 260, height: 110 }
    for (const card of [
      { left: 300, top: 300, width: 480, height: 270 },
      { left: 900, top: 400, width: 480, height: 270 },
      { left: 100, top: 120, width: 1240, height: 300 },
      { left: 600, top: 700, width: 400, height: 180 },
    ]) {
      const at = placeCaption(card, size, vp, m)
      const rect = { left: at.left, top: at.top, ...size }
      expect(overlaps(rect, card), JSON.stringify(card)).toBe(false)
      expect(rect.left).toBeGreaterThanOrEqual(m.side - 1e-9)
      expect(rect.left + rect.width).toBeLessThanOrEqual(vp.width - m.side + 1e-9)
      expect(rect.top).toBeGreaterThanOrEqual(m.top - 1e-9)
      expect(rect.top + rect.height).toBeLessThanOrEqual(vp.height - m.bottom + 1e-9)
    }
    expect(placeCaption({ left: 300, top: 300, width: 480, height: 270 }, size, vp, m).side).toBe('right')
    expect(placeCaption({ left: 900, top: 300, width: 480, height: 270 }, size, vp, m).side).toBe('left')
  })
})

describe('where a card may open', () => {
  const vh = 900
  const m = focusMargins(desktop)
  const card = (left: number, top: number): Rect => ({ left, top, width: 300, height: 170 })

  it('never in a section with text: no preset but the browse section opens a card, wherever it is', () => {
    const zone = { left: 0, top: m.top, width: desktop.width, height: vh - m.top - m.bottom }
    const browse = CONFIG_FIELDS.indexOf('browse')
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) {
      const b = configVector(preset)[browse]
      expect(hoverAllowed(b, zone, card(500, 300)), name).toBe(name === 'browse')
    }
    expect(hoverAllowed(BROWSE_MIN - 0.01, zone, card(500, 300))).toBe(false)
  })

  it('never while the text of another section takes more than a fifth of the screen, at any scroll position', () => {
    const browse = CONFIG_FIELDS.indexOf('browse')
    const section = HOME.find((s) => s.name === 'browse')
    if (!section) throw new Error('no browse section')
    const usable = vh - m.top - m.bottom
    let opened = 0
    for (let y = 0; y <= PAGE_END; y += 5) {
      const blend = blendConfigs(homeTriggers(y), vh, STAGE_PRESETS.hero)
      const zone = browseZone({ left: 0, top: section.top - y, width: desktop.width, height: section.height }, desktop, m)
      const allowed = hoverAllowed(blend?.vector[browse] ?? 0, zone, card(560, 380))
      if (!allowed) continue
      opened++
      // every other section shows less than a fifth of the screen, and none of it inside the zone
      for (const other of HOME) {
        if (other === section) continue
        const top = Math.max(other.top - y, m.top)
        const bottom = Math.min(other.top + other.height - y, vh - m.bottom)
        expect(Math.max(0, bottom - top), `${other.name} at ${y}`).toBeLessThanOrEqual(0.2 * usable + 1e-9)
        if (zone && bottom > top) expect(overlaps(zone, { left: 0, top, width: desktop.width, height: bottom - top })).toBe(false)
      }
    }
    // and it does open while the browse section fills the screen
    expect(opened).toBeGreaterThan(0)
  })

  it('any card that shows in the browse section, also one at the screen’s edge, and it grows only as far as the section allows', () => {
    const zone = browseZone({ left: 0, top: 120, width: desktop.width, height: 1035 }, desktop, m)
    expect(zone).not.toBeNull()
    expect(hoverAllowed(1, zone, card(600, 400))).toBe(true)
    // near the top, or mostly past the screen's side: it still opens, moved in
    expect(hoverAllowed(1, zone, card(600, 130))).toBe(true)
    expect(hoverAllowed(1, zone, card(-300 + OPEN_MIN_SHOWN, 400))).toBe(true)
    // a sliver at the edge, or a card outside the section, does not
    expect(hoverAllowed(1, zone, card(-300 + OPEN_MIN_SHOWN - 2, 400))).toBe(false)
    expect(hoverAllowed(1, zone, card(600, 120 - 170 + OPEN_MIN_SHOWN - 2))).toBe(false)
    expect(browseZone({ left: 0, top: 600, width: desktop.width, height: 1035 }, desktop, m)).toBeNull()
    expect(browseZone(null, desktop, m)).toBeNull()

    // grown to the full, a card at any place on screen is kept inside the zone, no smaller than it rests
    const keepZone = { left: m.side, top: 128, width: desktop.width - 2 * m.side, height: 700 }
    const q = new Float64Array(8)
    for (const [x, y] of [
      [0, 0],
      [-3, 0.4],
      [3.2, -0.9],
      [0.5, 1.4],
    ]) {
      const rest: Pose = { p: [x, y, 0.5], q: [0, 0, 0, 1], s: 1.1 }
      const grown = expandPose(rest, 1, RING_EXPAND)
      keepInside(grown, rest.s, desktop, keepZone)
      expect(cardQuad(grown, desktop, q)).toBe(true)
      const box = quadBounds(q)
      expect(rectInside(box, keepZone, 0.5), `${x}, ${y}`).toBe(true)
      expect(grown.s).toBeGreaterThanOrEqual(rest.s - 1e-9)
    }
    // keeping it in never moves a card that fits
    const fits = expandPose({ p: [0, 0, 0.5], q: [0, 0, 0, 1], s: 1.1 }, 1, RING_EXPAND)
    const before = { p: [...fits.p], s: fits.s }
    keepInside(fits, 1.1, desktop, keepZone)
    expect(fits.p).toEqual(before.p)
    expect(fits.s).toBe(before.s)
  })

  it('a tap a little off a card counts as on it', () => {
    const q = [100, 100, 200, 100, 200, 160, 100, 160]
    expect(quadDistance(q, 150, 130)).toBe(0)
    expect(quadDistance(q, 210, 130)).toBeCloseTo(10, 9)
    expect(quadDistance(q, 150, 90)).toBeCloseTo(10, 9)
    expect(quadDistance(q, 203, 164)).toBeCloseTo(5, 9)
  })
})

describe('cover atlas', () => {
  it('fits every cover in its own cell, with room for the blurred edges', () => {
    const layout = atlasLayout(14, { cellW: 512, cellH: 288, gutter: 16, maxSize: 4096 })
    expect(layout.cols * layout.rows).toBeGreaterThanOrEqual(14)
    expect(Math.max(layout.width, layout.height)).toBeLessThanOrEqual(4096)
    const cells = Array.from({ length: 14 }, (_, i) => atlasCell(layout, i))
    for (const cell of cells) {
      expect(cell.left).toBeGreaterThanOrEqual(layout.gutter)
      expect(cell.left + cell.width).toBeLessThanOrEqual(layout.width - layout.gutter)
      expect(cell.top + cell.height).toBeLessThanOrEqual(layout.height - layout.gutter)
    }
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) expect(overlaps(cells[i], cells[j])).toBe(false)
  })

  it('shrinks its cells to fit a small texture limit', () => {
    const layout = atlasLayout(120, { cellW: 512, cellH: 288, gutter: 16, maxSize: 2048 })
    expect(layout.width).toBeLessThanOrEqual(2048)
    expect(layout.height).toBeLessThanOrEqual(2048)
    expect(layout.cols * layout.rows).toBeGreaterThanOrEqual(120)
    expect(layout.cellW).toBeGreaterThan(64)
  })
})

describe('colours', () => {
  it('reads the canvas token however the browser writes it', () => {
    expect(parseCssRgb('#6e6e6e')).toEqual([110 / 255, 110 / 255, 110 / 255])
    expect(parseCssRgb('#fff')).toEqual([1, 1, 1])
    expect(parseCssRgb('rgb(20, 20, 20)')).toEqual([20 / 255, 20 / 255, 20 / 255])
    expect(parseCssRgb('rgb(20 21 22 / 0.5)')).toEqual([20 / 255, 21 / 255, 22 / 255])
    expect(parseCssRgb('oklch(0.5 0 0)')).toBeNull()
    expect(cssAlpha('rgba(0, 0, 0, 0)')).toBe(0)
    expect(cssAlpha('rgb(110 110 110 / 0.8)')).toBe(0.8)
    expect(cssAlpha('rgb(1, 2, 3)')).toBe(1)
    expect(cssAlpha('transparent')).toBe(0)
  })

  it('reads the alpha of every colour function a browser computes (Tailwind bg-x/40 is oklab or color())', () => {
    expect(cssAlpha('oklab(0.485494 0.0000221431 0.00000974536 / 0.4)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('oklab(0.5 0 0 / 0.4)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('color(srgb 0.372549 0.372549 0.372549 / 0.4)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('color(srgb 0.4 0.4 0.4 / 0.4)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('oklch(0.5 0 0)')).toBe(1)
    expect(cssAlpha('oklch(0.5 0.1 240 / 40%)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('rgb(95 95 95 / 40%)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('rgba(95, 95, 95, 0.4)')).toBeCloseTo(0.4, 9)
    expect(cssAlpha('hsla(0, 0%, 37%, 0.25)')).toBeCloseTo(0.25, 9)
    expect(cssAlpha('hsl(0 0% 37% / 0)')).toBe(0)
    expect(cssAlpha('lab(40 0 0 / 1e-1)')).toBeCloseTo(0.1, 9)
    expect(cssAlpha('lch(40 0 0 / none)')).toBe(0)
    expect(cssAlpha('hwb(0 37% 63%)')).toBe(1)
    expect(cssAlpha('#5f5f5f66')).toBeCloseTo(0x66 / 255, 9)
    expect(cssAlpha('#5f5f5f')).toBe(1)
    // anything else that is not transparent is opaque, never see-through
    expect(cssAlpha('color-mix(in oklab, var(--color-surface-2) 40%, transparent)')).toBe(1)
    expect(cssAlpha('white')).toBe(1)
    expect(cssAlpha('')).toBe(0)
  })
})

describe('a hovered card sent back by Escape or a scroll', () => {
  const held: HeldBack = { card: 7, x: 500, y: 400, moved: false }
  const at = { x: 500, y: 400 }
  const nudged = { x: 505, y: 404 }
  const away = { x: 500 + HELD_BACK_MOVE_PX + 1, y: 400 }

  it('picks nothing under a pointer that only rests or nudges', () => {
    for (const card of [7, 3, -1]) {
      for (const p of [at, nudged]) {
        const r = pickPastHeld(held, p, card)
        expect(r.card).toBe(-1)
        expect(r.held?.card).toBe(7)
      }
    }
  })

  it('does not open again while the moved pointer stays on it, and lets go once the pointer is seen off it', () => {
    const still = pickPastHeld(held, away, 7)
    expect(still.card).toBe(-1)
    expect(still.held).toEqual({ ...held, moved: true })
    // seen off it (over another card, or over none): the hold ends at once
    expect(pickPastHeld({ ...held, moved: true }, away, 3)).toEqual({ card: 3, held: null })
    expect(pickPastHeld({ ...held, moved: true }, away, -1)).toEqual({ card: -1, held: null })
  })

  it('counts a move away even after the pointer comes back', () => {
    const moved = pickPastHeld(held, away, 7).held
    expect(moved?.moved).toBe(true)
    if (!moved) return
    expect(pickPastHeld(moved, at, 3).card).toBe(3)
  })
})

describe('the prebuilt cover atlas', () => {
  const json = {
    image: '/media/covers/atlas.webp',
    version: 'abc123',
    width: 1280,
    height: 720,
    cellWidth: 640,
    cellHeight: 360,
    cells: [
      { stem: 'power-rule', x: 0, y: 0 },
      { stem: 'chain-rule', x: 640, y: 360 },
      { stem: 'outside', x: 1280, y: 0 },
      { stem: 7, x: 0, y: 360 },
    ],
  }

  it('reads atlas.json, leaving out cells it cannot use, and refuses anything else', () => {
    const atlas = readPrebuiltAtlas(json)
    expect(atlas?.cells.size).toBe(2)
    expect(atlas?.cells.get('chain-rule')).toEqual({ x: 640, y: 360 })
    expect(readPrebuiltAtlas(null)).toBeNull()
    expect(readPrebuiltAtlas({ ...json, width: 0 })).toBeNull()
    expect(readPrebuiltAtlas({ ...json, cells: 'x' })).toBeNull()
    expect(readPrebuiltAtlas('atlas')).toBeNull()
  })

  it('maps each WebP cover to its cell by stem; posters and unknown stems load on their own', () => {
    expect(coverStem('/media/covers/power-rule.webp')).toBe('power-rule')
    expect(coverStem('/media/covers/atlas.webp')).toBeNull()
    expect(coverStem('/media/posters/power-rule.jpg')).toBeNull()
    const atlas = readPrebuiltAtlas(json)
    if (!atlas) throw new Error('atlas')
    const sprites = atlasSprites(atlas, ['/media/covers/chain-rule.webp', '/media/posters/chain-rule.jpg', '/media/covers/new-lesson.webp'])
    expect(sprites[0]).toEqual({ image: '/media/covers/atlas.webp?v=abc123', imageWidth: 1280, imageHeight: 720, x: 640, y: 360, width: 640, height: 360 })
    expect(sprites[1]).toBeNull()
    expect(sprites[2]).toBeNull()
  })

  it('finds every ring card with a WebP cover in the atlas the site ships', () => {
    const shipped = Object.values(import.meta.glob('../../../media/covers/atlas.json', { eager: true, import: 'default' }))[0]
    const atlas = readPrebuiltAtlas(shipped)
    expect(atlas).not.toBeNull()
    if (!atlas) return
    const cards = stageLessons()
    const sprites = atlasSprites(atlas, cards.map((c) => c.cover))
    expect(sprites.some((s) => s !== null)).toBe(true)
    cards.forEach((card, i) => {
      if (coverStem(card.cover) !== null) expect(sprites[i], card.id).not.toBeNull()
    })
  })
})

describe('turning the ring', () => {
  it('keeps a card on the ring while it turns', () => {
    const shape = { ...flat, scale: 2 }
    const p = ringCardPose(2, 18.5, shape, { ...still, ringPhase: 1.1 })
    close(Math.hypot(p.p[0], p.p[2]), 2)
    close(Math.abs(quatRotate(p.q, [0, 0, 1])[1]), 0, 1e-9)
  })
})

/**
 * The setting at `s` (0..1) of the way from a to b, fitted to `vp`, with the two ends of the cards'
 * turn to face the viewer (facingEnds), as the engine springs them.
 */
function blendOf(va: readonly number[], vb: readonly number[], s: number, vp: Viewport) {
  const facing = CONFIG_FIELDS.indexOf('facing')
  const vector = va.map((v, k) => v + (vb[k] - v) * s)
  const restVector = va.map((v, k) => (1 - s) * (1 - va[facing]) * v + s * (1 - vb[facing]) * vb[k])
  const ends = facingEnds(restVector, vector)
  const rest = ends.rest ? fitShape({ ...ends.rest }, vp) : null
  const faced = ends.faced ? fitShape({ ...ends.faced }, vp) : null
  return { shape: fitShape(ringShape(vector), vp), rest, faced }
}

describe('orientation through every transition', () => {
  // the pages' settings in the order their sections come (docs/REDESIGN.md section 5)
  const unitSet = { unit: stageLessons()[0]?.unitId ?? 'u1' }
  const SEQUENCES: { name: string; configs: StageConfig[] }[] = [
    {
      name: 'home',
      configs: [STAGE_PRESETS.hero, STAGE_PRESETS.array, STAGE_PRESETS.browse, STAGE_PRESETS.mono, { ...STAGE_PRESETS.quiet, set: 'mono' }, STAGE_PRESETS.quiet],
    },
    { name: 'home, returning', configs: [STAGE_PRESETS.browse, STAGE_PRESETS.quiet, STAGE_PRESETS.mono] },
    { name: 'units page', configs: [STAGE_PRESETS.units, STAGE_PRESETS.array] },
    { name: 'unit page', configs: [{ ...STAGE_PRESETS.unit, set: unitSet }, { ...STAGE_PRESETS.units, set: unitSet }] },
  ]
  const VIEWPORTS = [desktop, { width: 900, height: 900 }, phone]
  const cards = stageLessons()
  const slots = cardSlots(cards.map((c) => c.unitId))
  const n = cards.length
  const ones = new Float64Array(n).fill(1)
  /** steps per transition: 1/400 of the blend, about what one wheel notch moves it */
  const STEPS = 400
  /** the most any card may turn in one step (radians): the blend's own motion is a few hundredths */
  const MAX_TURN = 0.12

  /** Steps the blend from a to b and back, the ring turning a little each step; the largest turn of any card in one step. */
  function sweep(a: StageConfig, b: StageConfig, vp: Viewport, ringPhase: number, openCard: number, naive = false): number {
    const va = configVector(a)
    const vb = configVector(b)
    const frame = arrayFrame(vp)
    const poser = new CardPoser(slots)
    const open = new Float64Array(n)
    if (openCard >= 0) open[openCard] = 1
    const shift = openCard >= 0 ? slots.pos[openCard] : slots.groups[0].mid - 1
    const motion: RingMotion = { ringPhase, twistPhase: 0.3, yaw: 0, pitchOffset: 0 }
    const prev = Array.from({ length: n }, (): [number, number, number, number] => [0, 0, 0, 1])
    const base = newPose()
    const naivePose = newPose()
    let worst = 0
    for (let step = 0; step <= 2 * STEPS; step++) {
      const s = step <= STEPS ? step / STEPS : 2 - step / STEPS
      const { shape, rest, faced } = blendOf(va, vb, s, vp)
      motion.ringPhase += 0.002
      poser.compute({ shape, motion, frame, open, emph: ones, shift, rest, faced }, 1 / 60)
      for (let i = 0; i < n; i++) {
        let q = poser.poses[i].q
        if (naive) {
          // the old blend: plain shortest-way slerp between ring and array, then the stateless grow
          const t = shape.layout <= 0 ? 0 : shape.layout >= 1 ? 1 : smoothstep(shape.layout * 1.35 - (0.35 * i) / (n - 1))
          const ring = ringCardPose(slots.pos[i], slots.ringLength, shape, motion)
          const arr = arrayCardPose(slots.pos[i] - shift, frame)
          lerpPose(ring, arr, t, base)
          q = expandPose(base, open[i], ARRAY_EXPAND, naivePose).q
        }
        if (step > 0) worst = Math.max(worst, quatAngle(q, prev[i]))
        prev[i] = [q[0], q[1], q[2], q[3]]
      }
    }
    return worst
  }

  it('never turns a card more than a small angle for a small step of the blend, between any two neighbouring settings, both ways', () => {
    for (const seq of SEQUENCES) {
      for (let k = 1; k < seq.configs.length; k++) {
        for (const vp of VIEWPORTS) {
          for (let r = 0; r < 6; r++) {
            for (const openCard of [-1, 6]) {
              const worst = sweep(seq.configs[k - 1], seq.configs[k], vp, (r / 6) * 2 * Math.PI, openCard)
              expect(worst, `${seq.name}: setting ${k - 1} to ${k} at ${vp.width} px, ring at ${r}/6, open card ${openCard}`).toBeLessThanOrEqual(MAX_TURN)
            }
          }
        }
      }
    }
  })

  it('catches the flip the plain shortest-way blend made (the test can fail)', () => {
    let worst = 0
    for (let r = 0; r < 6; r++) worst = Math.max(worst, sweep(STAGE_PRESETS.hero, STAGE_PRESETS.array, desktop, (r / 6) * 2 * Math.PI, 6, true))
    expect(worst).toBeGreaterThan(1)
  })

  it('keeps cards steady while the ring turns a full circle half way through a blend', () => {
    for (const [a, b] of [
      [STAGE_PRESETS.hero, STAGE_PRESETS.array],
      [STAGE_PRESETS.array, STAGE_PRESETS.browse],
    ]) {
      const frame = arrayFrame(desktop)
      const poser = new CardPoser(slots)
      const open = new Float64Array(n)
      const vb = configVector(b)
      const shape = fitShape(ringShape(configVector(a).map((v, k) => v + (vb[k] - v) * 0.5)), desktop)
      const motion: RingMotion = { ringPhase: 0, twistPhase: 0.3, yaw: 0, pitchOffset: 0 }
      const prev = Array.from({ length: n }, (): [number, number, number, number] => [0, 0, 0, 1])
      let worst = 0
      for (let step = 0; step <= 1600; step++) {
        motion.ringPhase = wrapCentred((step / 1600) * 2 * Math.PI, 2 * Math.PI)
        poser.compute({ shape, motion, frame, open, emph: ones, shift: 0 }, 1 / 60)
        for (let i = 0; i < n; i++) {
          const q = poser.poses[i].q
          if (step > 0) worst = Math.max(worst, quatAngle(q, prev[i]))
          prev[i] = [q[0], q[1], q[2], q[3]]
        }
      }
      expect(worst).toBeLessThan(MAX_TURN)
    }
  })

  it('brings an open card to its own open pose the short way after any jump, and keeps it there', () => {
    // a jump from the hero straight to a units row: the scroll's blend holds the array at once, the
    // setting springs there from the hero's while the row's card opens. Whatever the ring's turn and
    // the twist's phase at the jump, the open card ends on its own pose (it used to keep to the long
    // way round, up to 162 degrees off, and whirl back when the browse section blended in)
    const frame = arrayFrame(desktop)
    const va = configVector(STAGE_PRESETS.hero)
    const vb = configVector(STAGE_PRESETS.array)
    const dt = 1 / 60
    let worst = 0
    for (const card of [0, 10, 13]) {
      for (let r = 0; r < 12; r++) {
        for (let tp = 0; tp < 6; tp++) {
          const poser = new CardPoser(slots)
          const values = Array.from(va)
          const velocities = va.map(() => 0)
          const open = new Float64Array(n)
          const openV = new Float64Array(n)
          const shift = [slots.groups[0].mid - 1]
          const shiftV = [0]
          const motion: RingMotion = { ringPhase: (r / 12) * 2 * Math.PI, twistPhase: tp / 6, yaw: 0, pitchOffset: 0 }
          let prev: number[] | null = null
          let step = 0
          for (let f = 0; f < 300; f++) {
            stepSprings(values, velocities, vb, dt)
            stepSpring(open, openV, card, 1, dt, CARD_SPRING)
            stepSpring(shift, shiftV, 0, slots.pos[card], dt, SHIFT_SPRING)
            const shape = fitShape(ringShape(values), desktop)
            motion.ringPhase += IDLE.turn * shape.speed * dt
            motion.twistPhase += IDLE.twist * shape.spin * dt
            poser.compute({ shape, motion, frame, open, emph: ones, shift: shift[0] }, dt)
            const q = poser.poses[card].q
            if (prev) step = Math.max(step, quatAngle(q, prev))
            prev = [q[0], q[1], q[2], q[3]]
          }
          worst = Math.max(worst, quatAngle(poser.poses[card].q, expandPose(poser.bases[card], 1, ARRAY_EXPAND).q))
          // and on the way it never turns faster than an open card turns over
          expect(step).toBeLessThanOrEqual(0.1 + 1e-9)
        }
      }
    }
    expect(worst).toBeLessThan(0.01)
  })

  it('turns every card calmly from the hero’s ring into the units array and back, at the scroll’s own pace', () => {
    const THIRTY_DEGREES = Math.PI / 6
    for (const vp of [desktop, { width: 1920, height: 1080 }, { width: 1280, height: 720 }, laptop, { width: 900, height: 900 }, phone]) {
      const page = homeAt(HOME, vp)
      const { most, extra } = walkTurns(page, 0, holdsFrom(page[0], vp), vp)
      const at = `hero to the units at ${vp.width}x${vp.height}`
      // no card turns more than 30 degrees in 100 px of scroll (on a 900 px tall screen; the same share of the screen on others)
      expect(most, at).toBeLessThanOrEqual(THIRTY_DEGREES)
      // nor further than it has to: no swing out and back
      expect(extra, at).toBeLessThan(0.1)
    }
    // the units section's setting takes a longer scroll for it
    expect(UNITS_SECTION.span).toBeGreaterThan(TRANSITION_SPAN)
  })

  it('takes the short way again at the ends: a card at rest in the array is exactly there', () => {
    const poser = new CardPoser(slots)
    const open = new Float64Array(n)
    const frame = arrayFrame(desktop)
    const arrayShape = fitShape(ringShape(configVector(STAGE_PRESETS.array)), desktop)
    poser.compute({ shape: arrayShape, motion: still, frame, open, emph: ones, shift: 0 }, 1 / 60)
    for (let i = 0; i < n; i++) expect(quatAngle(poser.poses[i].q, arrayCardPose(slots.pos[i], frame).q)).toBeLessThan(1e-6)
  })
})

describe('the browse ring', () => {
  const cards = stageLessons()
  const slots = cardSlots(cards.map((c) => c.unitId))
  const n = cards.length
  const ones = new Float64Array(n).fill(1)
  const closed = new Float64Array(n)
  const SCREENS: Viewport[] = [
    desktop,
    laptop,
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
    { width: 900, height: 900 },
    { width: 768, height: 1024 },
    { width: 414, height: 896 },
    phone,
    { width: 375, height: 667 },
    { width: 320, height: 640 },
    { width: 320, height: 568 },
  ]

  /** The share of card i's on-screen face that no nearer card covers (sampled on a grid). */
  function unhidden(i: number, quads: (Float64Array | null)[], nearer: number[], vp: Viewport): { shown: number; samples: number } {
    const q = quads[i]
    if (!q) return { shown: 0, samples: 0 }
    let samples = 0
    let shown = 0
    for (let sx = 0; sx < 12; sx++) {
      for (let sy = 0; sy < 7; sy++) {
        const u = (sx + 0.5) / 12
        const v = (sy + 0.5) / 7
        const x = (1 - v) * ((1 - u) * q[0] + u * q[2]) + v * ((1 - u) * q[6] + u * q[4])
        const y = (1 - v) * ((1 - u) * q[1] + u * q[3]) + v * ((1 - u) * q[7] + u * q[5])
        if (x < 0 || x > vp.width || y < 0 || y > vp.height) continue
        samples++
        if (!nearer.some((j) => j !== i && quads[j] !== null && quadContains(quads[j] as Float64Array, x, y))) shown++
      }
    }
    return { shown: samples ? shown / samples : 0, samples }
  }

  it('shows every cover all the time, turned part way to the viewer: none edge on, none faded, none mostly hidden, at every turn of the ring', () => {
    expect(STAGE_PRESETS.browse.facing).toBe(1)
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) if (name !== 'browse') expect(preset.facing ?? 0, name).toBe(0)
    // no card turned more than about 50 degrees from the camera: a cover, never a sliver
    const MOST = (50 * Math.PI) / 180
    for (const vp of SCREENS) {
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
      const m = focusMargins(vp)
      const poser = new CardPoser(slots)
      for (let r = 0; r < 24; r++) {
        const motion: RingMotion = { ringPhase: (r / 24) * 2 * Math.PI, twistPhase: r / 24, yaw: 0, pitchOffset: 0 }
        poser.compute({ shape, motion, frame: arrayFrame(vp), open: closed, emph: ones, shift: 0 }, 1 / 60)
        const nearFirst = [...poser.poses.keys()].sort((a, b) => poser.poses[b].p[2] - poser.poses[a].p[2])
        const quads = poser.poses.map((p) => {
          const q = new Float64Array(8)
          return cardQuad(p, vp, q) ? q : null
        })
        for (let i = 0; i < n; i++) {
          const at = `${vp.width}x${vp.height}, card ${i}, ring at ${r}/24`
          const pose = poser.poses[i]
          expect(poser.alpha[i], at).toBe(1)
          expect(Math.acos(Math.min(1, faceOn(pose))), at).toBeLessThanOrEqual(MOST)
          // the face it shows the camera is its cover's (+z), never its back
          const normal = poseNormal(pose)
          expect(normal[0] * -pose.p[0] + normal[1] * -pose.p[1] + normal[2] * (CAMERA.z - pose.p[2]), at).toBeGreaterThan(0)
          const q = quads[i]
          expect(q, at).not.toBeNull()
          const box = quadBounds(q as Float64Array)
          // inside the section's part of the screen top to bottom, on screen at least in part sideways
          expect(box.top, at).toBeGreaterThanOrEqual(m.top)
          expect(box.top + box.height, at).toBeLessThanOrEqual(vp.height - m.bottom)
          const across = Math.min(box.left + box.width, vp.width) - Math.max(box.left, 0)
          expect(across, at).toBeGreaterThanOrEqual(OPEN_MIN_SHOWN)
          // where it fits (a screen held sideways) the whole ring is on screen, inside its gutters
          if (vp.width >= 768 && vp.width >= vp.height) {
            expect(box.left, at).toBeGreaterThanOrEqual(RING_GUTTER - 1)
            expect(box.left + box.width, at).toBeLessThanOrEqual(vp.width - RING_GUTTER + 1)
          }
          // no card is mostly covered by its neighbours
          const seen = unhidden(i, quads, nearFirst.slice(0, nearFirst.indexOf(i)), vp)
          expect(seen.shown, at).toBeGreaterThan(0.6)
        }
      }
    }
    // without turning to the viewer, the same ring has cards seen exactly edge on
    const flatShape = fitShape(ringShape(configVector({ ...STAGE_PRESETS.browse, facing: 0, face: 1 })), desktop)
    let steepest = 1
    for (let r = 0; r < 48; r++) {
      const motion: RingMotion = { ringPhase: (r / 48) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
      for (let i = 0; i < n; i++) steepest = Math.min(steepest, faceOn(ringCardPose(slots.pos[i], slots.ringLength, flatShape, motion)))
    }
    expect(steepest).toBeLessThan(0.05)
    // its turn is continuous all the way round: the ring turns smoothly, also where the face the
    // camera sees changes, at the ring's sides
    const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), desktop)
    let prev = ringCardPose(0, slots.ringLength, shape, still).q
    for (let k = 1; k <= 2000; k++) {
      const q = ringCardPose(0, slots.ringLength, shape, { ...still, ringPhase: (k / 2000) * 2 * Math.PI }).q
      expect(quatAngle(q, prev)).toBeLessThan(0.02)
      prev = q
    }
    // none of the ring's own turn at its sides, the most a little before them
    expect(browseTurn(Math.PI / 2, 1)).toBeCloseTo(0, 12)
    expect(browseTurn(-Math.PI / 2, 1)).toBeCloseTo(0, 12)
    expect(browseTurn(0, 1)).toBe(0)
    let most = 0
    for (let d = 0; d <= Math.PI / 2; d += 0.001) most = Math.max(most, browseTurn(d, 1))
    expect(most).toBeCloseTo(BROWSE_TURN_MOST, 5)
  })

  it('is a deep ring in perspective, seen a little from above: front covers big, back ones about half that, turned with the ring', () => {
    const vp = desktop
    const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
    const m = focusMargins(vp)
    const q = new Float64Array(8)
    let widest = 0
    let narrowest = Infinity
    let turned = 0
    let top = Infinity
    let bottom = -Infinity
    for (let r = 0; r < 48; r++) {
      const motion: RingMotion = { ringPhase: (r / 48) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
      let near = { z: -Infinity, y: 0 }
      let far = { z: Infinity, y: 0 }
      for (let i = 0; i < n; i++) {
        const pose = ringCardPose(slots.pos[i], slots.ringLength, shape, motion)
        if (!cardQuad(pose, vp, q)) continue
        const box = quadBounds(q)
        widest = Math.max(widest, box.width)
        narrowest = Math.min(narrowest, box.width)
        top = Math.min(top, box.top)
        bottom = Math.max(bottom, box.top + box.height)
        turned = Math.max(turned, Math.acos(Math.min(1, faceOn(pose))))
        const y = projectPoint(pose.p, vp).y
        if (pose.p[2] > near.z) near = { z: pose.p[2], y }
        if (pose.p[2] < far.z) far = { z: pose.p[2], y }
      }
      // seen from above: the back of the ring higher on screen than its front
      expect(far.y).toBeLessThan(near.y - 200)
    }
    // the nearest covers 220 to 320 px wide at 1440, the furthest about half that
    expect(widest).toBeGreaterThanOrEqual(220)
    expect(widest).toBeLessThanOrEqual(320)
    expect(widest / narrowest).toBeGreaterThan(1.8)
    // turned with the ring, so they keep their perspective (not all flat to the screen)
    expect(turned).toBeGreaterThan((35 * Math.PI) / 180)
    // and the ring fills most of the section's height
    expect(bottom - top).toBeGreaterThan(0.75 * (vp.height - m.top - m.bottom))
  })

  /** The share of each card's face that a card drawn over it covers (the open card on top, then nearer ones), sampled on a grid. */
  function coveredShares(poses: Pose[], openCard: number, vp: Viewport): number[] {
    const quads = poses.map((p) => {
      const q = new Float64Array(8)
      return cardQuad(p, vp, q) ? q : null
    })
    const key = (i: number) => (i === openCard ? Infinity : poses[i].p[2])
    return poses.map((_, i) => {
      const q = quads[i]
      if (!q || i === openCard) return 0
      let samples = 0
      let covered = 0
      for (let sx = 0; sx < 12; sx++) {
        for (let sy = 0; sy < 7; sy++) {
          const u = (sx + 0.5) / 12
          const v = (sy + 0.5) / 7
          const x = (1 - v) * ((1 - u) * q[0] + u * q[2]) + v * ((1 - u) * q[6] + u * q[4])
          const y = (1 - v) * ((1 - u) * q[1] + u * q[3]) + v * ((1 - u) * q[7] + u * q[5])
          if (x < 0 || x > vp.width || y < 0 || y > vp.height) continue
          samples++
          if (poses.some((_, j) => j !== i && quads[j] !== null && key(j) > key(i) && quadContains(quads[j] as Float64Array, x, y))) covered++
        }
      }
      return samples ? covered / samples : 0
    })
  }

  it('opens a card towards the camera, about twice its size, a far one to about a front card’s size, a little turned, its neighbours easing apart, none of them more than about a quarter covered', () => {
    for (const vp of [desktop, laptop, { width: 1920, height: 1080 }]) {
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
      const m = focusMargins(vp)
      const zone = { left: m.side, top: m.top + 8, width: vp.width - 2 * m.side, height: vp.height - m.top - m.bottom - 16 }
      const frame = arrayFrame(vp)
      const q = new Float64Array(8)
      const centre = (pose: Pose) => projectPoint(pose.p, vp)
      for (const card of [0, 3, 5, 7, 10, 12]) {
        for (let r = 0; r < 8; r++) {
          const at = `${vp.width}x${vp.height}, card ${card}, ring at ${r}/8`
          const motion: RingMotion = { ringPhase: (r / 8) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
          const poser = new CardPoser(slots)
          poser.compute({ shape, motion, frame, open: closed, emph: ones, shift: 0 }, 1 / 60)
          cardQuad(poser.poses[card], vp, q)
          const rest = quadBounds(q)
          const restAt = centre(poser.poses[card])
          // the size a card is drawn at the ring's front, facing the camera
          const front = (RING.cardW * shape.scale * shape.cardSize * vp.height) / (2 * (CAMERA.z - RING.radius * shape.scale * Math.cos(shape.pitch)) * Math.tan(((CAMERA.fovY / 2) * Math.PI) / 180))
          const before = [card - 1, card + 1].filter((j) => j >= 0 && j < n).map((j) => centre(poser.poses[j]))
          // opened on the card's spring, every frame continuous
          const open = new Float64Array(n)
          let x = 0
          let v = 0
          let prev: number[] | null = null
          for (let f = 0; f < 120; f++) {
            ;[x, v] = springStep(x, v, 1, 1 / 60, CARD_SPRING)
            open[card] = x
            poser.compute({ shape, motion, frame, open, emph: ones, shift: 0, keep: { vp, zone } }, 1 / 60)
            const qq = poser.poses[card].q
            if (prev) expect(quatAngle(qq, prev), at).toBeLessThanOrEqual(0.1 + 1e-9)
            prev = [qq[0], qq[1], qq[2], qq[3]]
          }
          const pose = poser.poses[card]
          cardQuad(pose, vp, q)
          const grown = quadBounds(q)
          expect(grown.width, at).toBeGreaterThanOrEqual(Math.min(1.8 * rest.width, zone.width))
          // a far card comes forward to about a front card's size, no more (it used to grow 3.3 to 4.3
          // times, to a third of the screen, and hid its neighbours by half and more); no card opens
          // bigger than a front card does
          expect(grown.width, at).toBeLessThanOrEqual(1.05 * (BROWSE_EXPAND.grow / (1 - BROWSE_EXPAND.pull)) * front)
          expect(grown.width / rest.width, at).toBeLessThan(2.8)
          // (a card well behind the ring's middle: towards its back)
          if (poser.bases[card].p[2] < -0.6 * Math.max(...poser.bases.map((p) => p.p[2]))) {
            expect(grown.width, at).toBeGreaterThan(0.85 * front)
            expect(grown.width, at).toBeLessThan(1.3 * front)
          }
          expect(rectInside(grown, zone, 0.5), at).toBe(true)
          // nearer the camera than where it rests
          expect(pose.p[2], at).toBeGreaterThan(poser.bases[card].p[2])
          // turned most of the way to the viewer, with a little of its angle left (not flat)
          const angle = Math.acos(Math.min(1, faceOn(pose)))
          expect(angle, at).toBeGreaterThan((4 * Math.PI) / 180)
          expect(angle, at).toBeLessThan((25 * Math.PI) / 180)
          // its neighbours have moved away from where it rested
          const after = [card - 1, card + 1].filter((j) => j >= 0 && j < n).map((j) => centre(poser.poses[j]))
          after.forEach((p, k) => {
            const d0 = Math.hypot(before[k].x - restAt.x, before[k].y - restAt.y)
            expect(Math.hypot(p.x - restAt.x, p.y - restAt.y), at).toBeGreaterThan(d0 + 10)
          })
          // and none is more than about a quarter covered, by it or by a neighbour pushed onto it
          const shares = coveredShares(poser.poses, card, vp)
          for (let i = 0; i < n; i++) expect(shares[i], `${at}: card ${i} covered`).toBeLessThanOrEqual(0.25)
        }
      }
    }
    // the open pose grows a card about twice its size at least, and never more than BROWSE_EXPAND.most
    expect(BROWSE_EXPAND.grow / (1 - BROWSE_EXPAND.pull)).toBeGreaterThan(1.8)
    expect(BROWSE_EXPAND.grow / (1 - BROWSE_EXPAND.pull)).toBeLessThan(2.2)
    expect(browseGrowth(3, 3)).toBeCloseTo(BROWSE_EXPAND.grow / (1 - BROWSE_EXPAND.pull), 12)
    expect(browseGrowth(6.6, 3.3)).toBeCloseTo(2, 12)
    expect(browseGrowth(20, 3)).toBe(BROWSE_EXPAND.most)
    expect(BROWSE_EXPAND.most).toBeLessThan(2.5)
  })

  it('pushes the open card’s neighbours round the whole ring: the nearest move most, the gaps further round narrow evenly, nothing passes anything', () => {
    const length = slots.ringLength
    let prev = -Infinity
    for (let k = 1; k < 2000; k++) {
      const d = -length / 2 + (k / 2000) * length
      const at = d + ringSlide(d, 0.9, length)
      // in order: nothing passes anything
      expect(at).toBeGreaterThan(prev)
      prev = at
    }
    expect(ringSlide(1, 0.6, length)).toBeCloseTo(0.6, 12)
    expect(ringSlide(-1, 0.6, length)).toBeCloseTo(-0.6, 12)
    expect(ringSlide(length / 2, 0.6, length)).toBeCloseTo(0, 12)
    // the gap between the second and third neighbour narrows by only a small share
    expect(ringSlide(2, 0.6, length) - ringSlide(3, 0.6, length)).toBeLessThan(0.1)
  })

  it('knows where an open card is growing to: on its way it stays inside the box round where it is and where it ends, and ends there', () => {
    const vp = desktop
    const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
    const m = focusMargins(vp)
    const zone = { left: m.side, top: m.top + 8, width: vp.width - 2 * m.side, height: vp.height - m.top - m.bottom - 16 }
    const q = new Float64Array(8)
    const fq = new Float64Array(8)
    for (const card of [0, 5, 9, 12]) {
      for (let r = 0; r < 8; r++) {
        const motion: RingMotion = { ringPhase: (r / 8) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        const poser = new CardPoser(slots)
        const open = new Float64Array(n)
        const velocity = new Float64Array(n)
        const hulls: Rect[] = []
        for (let f = 0; f < 120; f++) {
          stepSpring(open, velocity, card, 1, 1 / 60, CARD_SPRING)
          poser.compute({ shape, motion, frame: arrayFrame(vp), open, emph: ones, shift: 0, keep: { vp, zone } }, 1 / 60)
          expect(poser.fullOk[card]).toBe(1)
          cardQuad(poser.poses[card], vp, q)
          cardQuad(poser.full[card], vp, fq)
          // from here on it stays inside the box round its quad now and its fully open quad (what the labels keep clear of)
          const now = quadBounds(q)
          const full = quadBounds(fq)
          const left = Math.min(now.left, full.left)
          const top = Math.min(now.top, full.top)
          const hull = { left, top, width: Math.max(now.left + now.width, full.left + full.width) - left, height: Math.max(now.top + now.height, full.top + full.height) - top }
          hulls.push(hull)
          for (const h of hulls) expect(rectInside(now, h, 6), `card ${card}, ring at ${r}/8, frame ${f}`).toBe(true)
        }
        // fully open, it is there
        expect(Math.hypot(...[0, 1, 2].map((k) => poser.poses[card].p[k] - poser.full[card].p[k]))).toBeLessThan(1e-3)
        // closed cards have none
        expect(poser.fullOk[(card + 1) % n]).toBe(0)
      }
    }
  })

  it('finds how far a label’s box is from an open card’s quad, never more than it really is', () => {
    const square = [100, 100, 200, 100, 200, 200, 100, 200]
    expect(boxQuadGap(120, 120, 20, 20, square)).toBe(0)
    expect(boxQuadGap(90, 90, 20, 20, square)).toBe(0)
    expect(boxQuadGap(100, 60, 50, 30, square)).toBeCloseTo(10, 9)
    expect(boxQuadGap(230, 150, 40, 10, square)).toBeCloseTo(30, 9)
    // a quad turned 45 degrees: a box beside its corner
    const diamond = [150, 100, 200, 150, 150, 200, 100, 150]
    expect(boxQuadGap(185, 100, 20, 10, diamond)).toBeCloseTo(25 / Math.SQRT2, 6)
    // a lower bound of the true distance, sampled
    for (let k = 0; k < 200; k++) {
      const left = 40 + ((k * 37) % 200)
      const top = 40 + ((k * 53) % 200)
      const gap = boxQuadGap(left, top, 30, 16, diamond)
      let truth = Infinity
      for (let a = 0; a <= 30; a++) for (let b = 0; b <= 16; b++) truth = Math.min(truth, quadContains(diamond, left + a, top + b) ? 0 : quadDistance(diamond, left + a, top + b))
      expect(gap).toBeLessThanOrEqual(truth + 1e-6)
      if (truth > 1.5) expect(gap).toBeGreaterThan(0)
    }
  })

  it('moves from one open card to another, and closes it, without a jump: every card eases there', () => {
    const vp = desktop
    const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
    const m = focusMargins(vp)
    const zone = { left: m.side, top: m.top + 8, width: vp.width - 2 * m.side, height: vp.height - m.top - m.bottom - 16 }
    const frame = arrayFrame(vp)
    let most = 0
    let turn = 0
    for (const [a, b] of [
      [12, 7],
      [11, 3],
      [0, 13],
    ]) {
      for (let r = 0; r < 8; r++) {
        const motion: RingMotion = { ringPhase: (r / 8) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        const poser = new CardPoser(slots)
        const open = new Float64Array(n)
        const velocity = new Float64Array(n)
        let prev: { x: number; y: number; q: number[] }[] | null = null
        // a opens, then b opens as a closes, then b closes: on the card spring, 60 frames a second
        for (let f = 0; f < 240; f++) {
          const want = f < 80 ? a : f < 160 ? b : -1
          for (let i = 0; i < n; i++) stepSpring(open, velocity, i, i === want ? 1 : 0, 1 / 60, CARD_SPRING)
          poser.compute({ shape, motion, frame, open, emph: ones, shift: 0, keep: { vp, zone } }, 1 / 60)
          const now = poser.poses.map((p) => ({ ...projectPoint(p.p, vp), q: [p.q[0], p.q[1], p.q[2], p.q[3]] }))
          if (prev) {
            for (let i = 0; i < n; i++) {
              most = Math.max(most, Math.hypot(now[i].x - prev[i].x, now[i].y - prev[i].y))
              turn = Math.max(turn, quatAngle(now[i].q, prev[i].q))
            }
          }
          prev = now
        }
      }
    }
    // (the old keep let the closing card jump back to where it would be outside the section, 60 px and more)
    expect(most).toBeLessThan(30)
    expect(turn).toBeLessThanOrEqual(0.1 + 1e-9)
  })

  it('draws its covers big enough to tap on a phone, the ring running past the screen’s sides there instead', () => {
    expect(BROWSE_MIN_CARD_PX).toBeGreaterThanOrEqual(64)
    for (const vp of SCREENS) {
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
      const q = new Float64Array(8)
      let narrowest = Infinity
      for (let r = 0; r < 48; r++) {
        const motion: RingMotion = { ringPhase: (r / 48) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        for (let i = 0; i < n; i++) {
          if (!cardQuad(ringCardPose(slots.pos[i], slots.ringLength, shape, motion), vp, q)) continue
          narrowest = Math.min(narrowest, quadBounds(q).width)
        }
      }
      expect(narrowest, `${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(BROWSE_MIN_CARD_PX - 4)
    }
    // the phone's covers are bigger than a wide screen's, for their ring, and turned less
    const onPhone: RingShape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), phone)
    const onDesktop: RingShape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), desktop)
    expect(onPhone.cardSize).toBe(BROWSE_FACE.phoneCard)
    expect(onDesktop.cardSize).toBe(BROWSE_FACE.card)
    expect(onPhone.keep).toBe(BROWSE_FACE.phoneKeep)
    expect(onDesktop.keep).toBe(BROWSE_FACE.keep)
    // a wide screen draws the ring about as big as the preset, as big as fits inside its gutters
    expect(onDesktop.scale).toBeGreaterThan(0.95 * STAGE_PRESETS.browse.scale)
    expect(onDesktop.scale).toBeLessThanOrEqual(STAGE_PRESETS.browse.scale)
  })

  it('uses the section’s height on a phone held upright: a taller ring seen nearly from above, bigger covers, each partly on screen, room kept for its labels', () => {
    // (before: a ring using about half the height, y 245 to 586 of 76 to 732 at 375x812, covers 65 to 75 px)
    const sizes: [Viewport, number][] = [
      [phone, 80],
      [{ width: 390, height: 844 }, 84],
      [{ width: 414, height: 896 }, 90],
      [{ width: 375, height: 667 }, 78],
    ]
    const q = new Float64Array(8)
    for (const [vp, least] of sizes) {
      const at = `${vp.width}x${vp.height}`
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
      const m = focusMargins(vp)
      let top = Infinity
      let bottom = -Infinity
      let narrowest = Infinity
      let across = Infinity
      for (let r = 0; r < 48; r++) {
        const motion: RingMotion = { ringPhase: (r / 48) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        for (let i = 0; i < n; i++) {
          if (!cardQuad(ringCardPose(slots.pos[i], slots.ringLength, shape, motion), vp, q)) continue
          const box = quadBounds(q)
          top = Math.min(top, box.top)
          bottom = Math.max(bottom, box.top + box.height)
          narrowest = Math.min(narrowest, box.width)
          across = Math.min(across, Math.min(box.left + box.width, vp.width) - Math.max(box.left, 0))
        }
      }
      expect(shape.pitch, at).toBeGreaterThan(1.3)
      expect(bottom - top, at).toBeGreaterThan(0.65 * (vp.height - m.top - m.bottom))
      expect(narrowest, at).toBeGreaterThanOrEqual(least)
      expect(across, at).toBeGreaterThanOrEqual(BROWSE_EDGE_SHOWN - 4)
      expect(top, at).toBeGreaterThanOrEqual(m.top + BROWSE_LABEL_ROOM - 4)
    }
    // the smallest phones keep their labels' room above the ring too
    for (const vp of [{ width: 320, height: 568 }, { width: 320, height: 640 }]) {
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.browse)), vp)
      const m = focusMargins(vp)
      for (let r = 0; r < 48; r++) {
        const motion: RingMotion = { ringPhase: (r / 48) * 2 * Math.PI, twistPhase: 0, yaw: 0, pitchOffset: 0 }
        for (let i = 0; i < n; i++) {
          if (!cardQuad(ringCardPose(slots.pos[i], slots.ringLength, shape, motion), vp, q)) continue
          expect(quadBounds(q).top, `${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(m.top + BROWSE_LABEL_ROOM - 4)
        }
      }
    }
    // a screen held sideways never lets it run past its sides
    expect(fitShape(ringShape(configVector(STAGE_PRESETS.browse)), { width: 900, height: 900 }).scale).toBeLessThanOrEqual(
      ringFitScale({ width: 900, height: 900 }, fitShape(ringShape(configVector(STAGE_PRESETS.browse)), { width: 900, height: 900 })) + 1e-9,
    )
  })

  it('turns its cards at the scroll’s own pace: the smoothstep of the blend undone, starting and stopping gently', () => {
    const top = 1 / (1 - TURN_EASE)
    let prev = 0
    for (let k = 1; k <= 1000; k++) {
      const x = k / 1000
      const turn = facingTurn(smoothstep(x))
      // never faster than the even pace by more than the gentle ends allow
      expect((turn - prev) * 1000).toBeLessThanOrEqual(top + 1e-6)
      // the even pace between the gentle ends
      if (x > TURN_EASE && x < 1 - TURN_EASE) expect(turn).toBeCloseTo(top * (x - TURN_EASE / 2), 9)
      prev = turn
    }
    expect(facingTurn(0)).toBe(0)
    expect(facingTurn(1)).toBe(1)
    expect(facingTurn(0.5)).toBeCloseTo(0.5, 9)
    // and finite against the blend itself at its very ends
    expect(facingTurn(0.001) / 0.001).toBeLessThan(3)
    expect((1 - facingTurn(0.999)) / 0.001).toBeLessThan(3)
  })

  it('turns every card calmly from the units array into the browse section and back, at the scroll’s own pace', () => {
    const THIRTY_DEGREES = Math.PI / 6
    for (const vp of [desktop, { width: 1920, height: 1080 }, { width: 1280, height: 720 }, laptop, { width: 900, height: 900 }, phone]) {
      const laid = homeAt(HOME, vp)
      const browse = laid.find((x) => x.name === 'browse') as HomeSection
      // the array keeps its place while the cards morph (the engine holds its slide): centred on the
      // last lesson's card (the reading line's last row) or on the first unit
      for (const centre of [n - 1, undefined]) {
        const { most, extra } = walkTurns(laid, Math.floor(browse.top - (browse.from ?? 1) * vp.height), holdsFrom(browse, vp), vp, centre)
        const at = `units to browse at ${vp.width}x${vp.height}, centred on ${centre ?? 'the first unit'}`
        expect(most, at).toBeLessThanOrEqual(THIRTY_DEGREES)
        expect(extra, at).toBeLessThan(0.1)
      }
    }
  })

  it('turns every card calmly between the browse section and the setting after it, the short way, both ways', () => {
    const THIRTY_DEGREES = Math.PI / 6
    for (const [page, next] of [
      [HOME, 'tests'],
      [RETURNING, 'keep going'],
    ] as const) {
      for (const vp of [desktop, { width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 900, height: 900 }, phone]) {
        const laid = homeAt(page, vp)
        const browse = laid.find((x) => x.name === 'browse') as HomeSection
        const after = laid.find((x) => x.name === next) as HomeSection
        const { most, extra } = walkTurns(laid, holdsFrom(browse, vp), holdsFrom(after, vp), vp)
        const at = `browse to ${next} at ${vp.width}x${vp.height}`
        // no card turns more than 30 degrees in 100 px of scroll (on a 900 px tall screen; the same share of the screen on others)
        expect(most, at).toBeLessThanOrEqual(THIRTY_DEGREES)
        // nor further than it has to: no swing out and back
        expect(extra, at).toBeLessThan(0.1)
      }
    }
  })
})

describe('the ring where no page text is on screen', () => {
  /**
   * The home page around the browse section for a new visitor (page y, measured in the browser
   * Nov 27, each unit's block held while its lessons take turns): the bottom of the last text above
   * it, the section's top and bottom, the top of the first text below it (Tests and exam).
   */
  const LAYOUTS: Record<string, { vh: number; above: number; browse: number; end: number; below: number }> = {
    '1440x900': { vh: 900, above: 5508, browse: 5701, end: 6826, below: 6922 },
    '1280x720': { vh: 720, above: 4808, browse: 4979, end: 5879, below: 5969 },
    '1920x1080': { vh: 1080, above: 6284, browse: 6518, end: 7868, below: 7983 },
    '1024x768': { vh: 768, above: 4922, browse: 5082, end: 6042, below: 6126 },
    '900x900': { vh: 900, above: 5246, browse: 5409, end: 6534, below: 6614 },
    '414x896': { vh: 896, above: 5035, browse: 5172, end: 6292, below: 6358 },
    '375x812': { vh: 812, above: 4767, browse: 4895, end: 5910, below: 5975 },
    '375x667': { vh: 667, above: 4236, browse: 4353, end: 5186, below: 5251 },
    '320x568': { vh: 568, above: 3949, browse: 4055, end: 4765, below: 4827 },
  }
  const BROWSE_K = CONFIG_FIELDS.indexOf('browse')

  it('sheds its dim only with no text on screen or within the margin, whatever the browse share', () => {
    for (let k = 0; k <= 100; k++) {
      const browse = k / 100
      for (let d = 0; d <= RING_BRIGHT.margin; d += 0.5) expect(ringBright(d, browse), `${d} px, browse ${browse}`).toBe(0)
      // and never before the browse section holds most of the ring
      if (browse <= RING_BRIGHT.from) expect(ringBright(1000, browse)).toBe(0)
    }
    expect(ringBright(RING_BRIGHT.margin + RING_BRIGHT.ramp, 1)).toBe(1)
    expect(ringBright(Infinity, 1)).toBe(1)
    // continuous: a pixel of scroll changes it a little at most
    for (let d = 0; d < 400; d++) expect(Math.abs(ringBright(d + 1, 1) - ringBright(d, 1))).toBeLessThan(0.03)
  })

  it('walks the home page a pixel at a time: never brightened with text on screen, fully for a stretch of the browse section at every size', () => {
    for (const [name, { vh, above, browse, end, below }] of Object.entries(LAYOUTS)) {
      let full = 0
      for (let y = browse - 2 * vh; y <= below; y++) {
        // how far the nearest text is from the screen (0: some is on it)
        const away = Math.max(0, Math.min(y - above, below - (y + vh)))
        const triggers: StageTrigger<StageConfig>[] = [
          { top: browse - 2600 - y, order: 0, config: STAGE_PRESETS.array, ...UNITS_SECTION },
          { top: browse - y, order: 1, config: STAGE_PRESETS.browse, ...BROWSE_SECTION },
          { top: end - y, order: 2, config: STAGE_PRESETS.mono, ...AFTER_BROWSE },
        ]
        const share = (blendConfigs(triggers, vh, STAGE_PRESETS.hero) as StageBlend).vector[BROWSE_K]
        const bright = ringBright(away, share)
        if (away <= RING_BRIGHT.margin) expect(bright, `${name} at ${y}`).toBe(0)
        if (bright > 0.98) full++
      }
      // the covers read as whiteboards for a good stretch of the section's own scroll
      expect(full, name).toBeGreaterThanOrEqual(40)
    }
  })
})

describe('the units array beside the text, at every desktop width', () => {
  it('knows where units.css ends the text column', () => {
    expect(unitsCss).toMatch(/@media \(min-width: 768px\)\s*\{\s*\.tg-units-column\s*\{\s*width: calc\(60vw - max\(var\(--pad\), \(100vw - 110rem\) \/ 2\)\);/)
    expect(unitsCss).toMatch(/@media \(min-width: 1024px\)\s*\{\s*\.tg-units-column\s*\{\s*width: calc\(52vw - 1rem - max\(var\(--pad\), \(100vw - 110rem\) \/ 2\)\);/)
    expect(unitsTextRight(900)).toBeCloseTo(540, 9)
    expect(unitsTextRight(1440)).toBeCloseTo(0.52 * 1440 - 16, 9)
  })

  it('keeps every card in view, and the open card grown to the full, right of the text and on screen', () => {
    for (const width of [768, 800, 900, 1000, 1023, 1024, 1100, 1200, 1280, 1440, 1920]) {
      for (const height of [700, 900, 1080]) {
        const vp = { width, height }
        const frame = arrayFrame(vp)
        expect(frame.narrow).toBe(false)
        const q = new Float64Array(8)
        const textEnd = unitsTextRight(width)
        for (let d = -8; d <= 8; d += 0.25) {
          const rest = arrayCardPose(d, frame)
          for (const pose of d === 0 ? [rest, expandPose(rest, 1, ARRAY_EXPAND)] : [rest]) {
            if (!cardQuad(pose, vp, q)) continue
            const box = quadBounds(q)
            if (box.top + box.height < 0 || box.top > height) continue
            expect(box.left, `${width}x${height} at ${d}`).toBeGreaterThanOrEqual(textEnd + 16)
          }
        }
        cardQuad(expandPose(arrayCardPose(0, frame), 1, ARRAY_EXPAND), vp, q)
        const open = quadBounds(q)
        expect(open.left + open.width, `${width}x${height}`).toBeLessThanOrEqual(width)
      }
    }
  })
})

describe('a card open in the units array, kept beside the text', () => {
  const cards = stageLessons()
  const slots = cardSlots(cards.map((c) => c.unitId))
  const n = slots.pos.length
  const ones = new Float64Array(n).fill(1)
  const dt = 1 / 60
  const q = new Float64Array(8)
  const boxOf = (p: Pose, vp: Viewport): Rect | null => (cardQuad(p, vp, q) ? { ...quadBounds(q) } : null)
  const edges = (b: Rect) => [b.left, b.top, b.left + b.width, b.top + b.height]
  const onScreen = (b: Rect, vp: Viewport) => b.left + b.width > 0 && b.left < vp.width && b.top + b.height > 0 && b.top < vp.height

  /**
   * Steps the array through `rows` (a lesson row's card, how long it stays active, s) at 60 frames a
   * second as the engine does (the card spring, the array sliding to the row's card) and returns the
   * largest move of any card on screen in one frame (px, any edge of its box), and the most any card
   * moved in one frame further than its resting place did (as the array slides its place moves too:
   * that is the array's own motion, the same for every card).
   */
  function scroll(vp: Viewport, rows: [number, number][]) {
    const frame = arrayFrame(vp)
    const shape = fitShape(ringShape(configVector(STAGE_PRESETS.array)), vp)
    const keepArray = { vp, zone: arrayKeepZone(vp, focusMargins(vp), 8) }
    const poser = new CardPoser(slots)
    const open = new Float64Array(n)
    const openV = new Float64Array(n)
    const shift = [slots.pos[rows[0][0]]]
    const shiftV = [0]
    let prev: (Rect | null)[] | null = null
    let prevBase: (Rect | null)[] | null = null
    let move = 0
    let beyond = 0
    const steps: number[] = []
    for (const [card, secs] of rows) for (let f = 0; f < Math.round(secs / dt); f++) steps.push(card)
    for (let f = 0; f < steps.length + 90; f++) {
      const row = steps[Math.min(f, steps.length - 1)]
      for (let i = 0; i < n; i++) stepSpring(open, openV, i, i === row ? 1 : 0, dt, CARD_SPRING)
      stepSpring(shift, shiftV, 0, slots.pos[row], dt, SHIFT_SPRING)
      poser.compute({ shape, motion: still, frame, open, emph: ones, shift: shift[0], keepArray }, dt)
      const now = poser.poses.map((p) => boxOf(p, vp))
      const base = poser.bases.map((p) => boxOf(p, vp))
      if (prev && prevBase) {
        for (let i = 0; i < n; i++) {
          const a = prev[i]
          const b = now[i]
          const ra = prevBase[i]
          const rb = base[i]
          if (!a || !b || !ra || !rb || (!onScreen(a, vp) && !onScreen(b, vp))) continue
          const ea = edges(a)
          const eb = edges(b)
          const pa = edges(ra)
          const pb = edges(rb)
          for (let k = 0; k < 4; k++) {
            move = Math.max(move, Math.abs(eb[k] - ea[k]))
            beyond = Math.max(beyond, Math.abs(eb[k] - ea[k]) - Math.abs(pb[k] - pa[k]))
          }
        }
      }
      prev = now
      prevBase = base
    }
    return { move, beyond }
  }

  // down the list and back up, a row every so often (a slow read, about 550 px a second, a fling)
  // and lingering at each unit's last row, as the page's rows are spaced
  const pass = (order: number[], each: number): [number, number][] => order.map((c, k) => [c, k === order.length - 1 || cards[c].unitId !== cards[order[k + 1]].unitId ? 2.5 : each])
  const down = Array.from({ length: n }, (_, i) => i)
  const up = [...down].reverse()

  it('glides back to its place as it closes, and comes in as it opens, never jumping in one frame, at every desktop size and scroll speed', () => {
    for (const vp of [desktop, laptop, { width: 900, height: 900 }, { width: 1920, height: 1080 }]) {
      for (const each of [0.4, 0.15, 0.06]) {
        for (const order of [down, up]) {
          const { move, beyond } = scroll(vp, pass(order, each))
          const at = `${vp.width}x${vp.height}, a row every ${each} s, ${order === down ? 'down' : 'up'}, ${move.toFixed(1)} px a frame at most`
          // further than its resting place, a card moves only as it grows or shrinks, and as it
          // comes into the zone or goes free, a few px a frame (measured Nov 29: at most 11 px, 20
          // in a fling at 1920 px; the old keep held a closing card at the zone's edge while its
          // place slid away, then let it jump there in one frame as it finished closing, 50 to
          // 1000 px here, and an opening card jumped into the zone as it started to open)
          expect(beyond, at).toBeLessThan(each >= 0.15 ? 12 : 24)
        }
      }
    }
  })

  it('opens a card the mouse rests on at the zone’s edge into the zone as it grows, never further out than it rests, all inside once open', () => {
    for (const vp of [desktop, laptop]) {
      const frame = arrayFrame(vp)
      const shape = fitShape(ringShape(configVector(STAGE_PRESETS.array)), vp)
      const zone = arrayKeepZone(vp, focusMargins(vp), 8)
      // the array still, slid so that the card rests across the zone's top, or its bottom, a fifth to
      // two thirds of it outside
      const across: number[] = []
      for (let d = -9; d <= 9; d += 0.25) {
        const b = boxOf(arrayCardPose(d, frame), vp)
        if (!b) continue
        const out = Math.max(zone.top - b.top, b.top + b.height - zone.top - zone.height)
        if (out > 0.2 * b.height && out < 0.67 * b.height) across.push(d)
      }
      expect(across.some((d) => d < 0) && across.some((d) => d > 0)).toBe(true)
      for (const card of [2, 7, 11]) {
        for (const off of across) {
          const poser = new CardPoser(slots)
          const open = new Float64Array(n)
          const openV = new Float64Array(n)
          const input = { shape, motion: still, frame, open, emph: ones, shift: slots.pos[card] - off, keepArray: { vp, zone } }
          poser.compute(input, dt)
          const rest = boxOf(poser.bases[card], vp)
          expect(rest).not.toBeNull()
          if (!rest) continue
          let prev: Rect | null = null
          for (let f = 0; f < 90; f++) {
            stepSpring(open, openV, card, 1, dt, CARD_SPRING)
            poser.compute(input, dt)
            const box = boxOf(poser.poses[card], vp)
            expect(box).not.toBeNull()
            if (!box) continue
            const at = `${vp.width}x${vp.height}, card ${card} ${off} spacings off the middle, frame ${f}`
            expect(box.top, at).toBeGreaterThanOrEqual(Math.min(zone.top, rest.top) - 0.5)
            expect(box.top + box.height, at).toBeLessThanOrEqual(Math.max(zone.top + zone.height, rest.top + rest.height) + 0.5)
            expect(box.left, at).toBeGreaterThanOrEqual(Math.min(zone.left, rest.left) - 0.5)
            // (growing on the card spring and coming in as it grows: an edge moves 16 px a frame at most,
            // a big card near the bottom held in the zone's corner growing all one way, Nov 29)
            if (prev) for (let k = 0; k < 4; k++) expect(Math.abs(edges(box)[k] - edges(prev)[k]), at).toBeLessThan(20)
            prev = box
          }
          // (the old keep jumped it in as it started to open, by all it rested outside)
          expect(prev && rectInside(prev, zone, 0.5), `${vp.width}x${vp.height}, card ${card} open`).toBe(true)
        }
      }
    }
  })

  it('is kept in fully open, and barely at all as it starts to open or finishes closing', () => {
    const vp = desktop
    const frame = arrayFrame(vp)
    const zone = arrayKeepZone(vp, focusMargins(vp), 8)
    // a card resting part way above the zone's top
    let d = 0
    while (d > -12 && (boxOf(arrayCardPose(d, frame), vp)?.top ?? 0) > zone.top - 30) d -= 0.25
    const base = arrayCardPose(d, frame)
    const box = boxOf(base, vp)
    expect(box && box.top < zone.top && box.top + box.height > zone.top).toBe(true)
    const full = expandPose(base, 1, ARRAY_EXPAND)
    const kept = keepInArray(expandPose(base, 1, ARRAY_EXPAND), base, 1, 1, vp, zone)
    expect(kept).toEqual(keepInside(expandPose(base, 1, ARRAY_EXPAND), base.s, vp, zone))
    expect(kept.p).not.toEqual(full.p)
    const barely = expandPose(base, 1e-4, ARRAY_EXPAND)
    const keptBarely = keepInArray(expandPose(base, 1e-4, ARRAY_EXPAND), base, 1e-4, 1, vp, zone)
    for (let k = 0; k < 3; k++) close(keptBarely.p[k], barely.p[k], 1e-3)
    // and not at all where it is not kept (on a ring), half where half is
    const half = keepInArray(expandPose(base, 1, ARRAY_EXPAND), base, 1, 0.5, vp, zone)
    for (let k = 0; k < 3; k++) close(half.p[k], (full.p[k] + kept.p[k]) / 2, 1e-9)
    expect(keepInArray(expandPose(base, 1, ARRAY_EXPAND), base, 1, 0, vp, zone)).toEqual(full)
  })

  it('lets the mouse open a card only where a card open there is kept in fully, once it is near its place', () => {
    // the array holding the ring that far into its blend: an open card kept inside the zone all the way
    expect(arrayKeepShare(facingTurn(ARRAY_HOVER.layout))).toBe(1)
    expect(arrayKeepShare(0)).toBe(0)
    expect(arrayKeepShare(ARRAY_KEEP.from)).toBe(0)
    // each card's distance from its place in the formed array: none there, less and less as the array forms
    const va = configVector(STAGE_PRESETS.hero)
    const vb = configVector(STAGE_PRESETS.array)
    const layout = CONFIG_FIELDS.indexOf('layout')
    for (const vp of [desktop, laptop]) {
      const frame = arrayFrame(vp)
      const poser = new CardPoser(slots)
      const open = new Float64Array(n)
      const shift = slots.groups[0].mid - 1
      let last = Infinity
      for (const s of [0, 0.5, 0.9, 0.97, 0.99, 0.999, 1]) {
        const v = va.map((x, k) => x + (vb[k] - x) * s)
        const shape = fitShape(ringShape(v), vp)
        poser.compute({ shape, motion: still, frame, open, emph: ones, shift }, Infinity)
        const off = poser.offSlot[0]
        if (v[layout] <= 0) expect(off).toBe(Infinity)
        else expect(off, `${vp.width} at ${s}`).toBeLessThanOrEqual(last)
        if (s === 1) expect(off).toBeLessThan(1e-9)
        // half way into the blend a card is far from its place: the mouse waits
        if (s === 0.5) expect(off).toBeGreaterThan(ARRAY_HOVER.slot)
        last = off
      }
    }
  })
})

describe('the caption beside the open card', () => {
  const vp = desktop
  const m = focusMargins(vp)
  const size = { width: 240, height: 110 }

  it('goes where it covers no other card when there is such a place, never over its own card', () => {
    const card = { left: 600, top: 350, width: 400, height: 225 }
    // neighbours pushed apart on the right, level with the card
    const boxes = [1030, 340, 1300, 520, 1040, 520, 1300, 700, 600, 350, 1000, 575]
    const avoid: CaptionAvoid = { boxes, count: 3, skip: 2, prev: -1 }
    const at = placeCaption(card, size, vp, m, undefined, avoid)
    const rect = { left: at.left, top: at.top, ...size }
    expect(overlaps(rect, card)).toBe(false)
    for (let k = 0; k < 2; k++) {
      const b = { left: boxes[k * 4], top: boxes[k * 4 + 1], width: boxes[k * 4 + 2] - boxes[k * 4], height: boxes[k * 4 + 3] - boxes[k * 4 + 1] }
      expect(overlaps(rect, b), `box ${k}`).toBe(false)
    }
    expect(at.side).toBe('left')
  })

  it('keeps its place from one frame to the next unless another covers clearly less', () => {
    const card = { left: 600, top: 350, width: 400, height: 225 }
    const avoid: CaptionAvoid = { boxes: [], count: 0, skip: -1, prev: 1 }
    // right, top-aligned stays (no cards to avoid, every place equal)
    expect(placeCaption(card, size, vp, m, undefined, avoid).slot).toBe(1)
  })
})

describe('the unit labels', () => {
  it('know how far a label’s box is from page text, in page coordinates', () => {
    // a line of text at 100..300 across, 1000..1030 down the page; the page scrolled 900 px
    const rects = new Float64Array([100, 1000, 300, 1030])
    expect(boxDistance(50, 100, 40, 20, rects, 1, 0, 900, 99)).toBeCloseTo(10, 9)
    expect(boxDistance(90, 105, 40, 20, rects, 1, 0, 900, 99)).toBe(0)
    expect(boxDistance(150, 140, 40, 20, rects, 1, 0, 900, 99)).toBeCloseTo(10, 9)
    expect(boxDistance(0, 400, 40, 20, rects, 1, 0, 900, 50)).toBe(50)
    expect(boxDistance(90, 105, 40, 20, rects, 0, 0, 900, 50)).toBe(50)
  })

  it('fade with that distance near text: gone before they touch it, whole a little way off, continuously', () => {
    expect(textClearance(0)).toBe(0)
    expect(textClearance(LABEL_TEXT_CLEAR.touch)).toBe(0)
    expect(textClearance(LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade)).toBe(1)
    let prev = 0
    for (let d = 0; d <= 60; d += 0.5) {
      const c = textClearance(d)
      expect(c).toBeGreaterThanOrEqual(prev)
      expect(c - prev).toBeLessThan(0.05)
      prev = c
    }
  })

  it('fade in and out over 150 to 250 ms, never in one frame', () => {
    for (const [from, to] of [
      [0, 1],
      [1, 0],
    ]) {
      let o = from
      let t = 0
      while (o !== to && t < 2) {
        const next = fadeToward(o, to, 1 / 60)
        expect(Math.abs(next - o)).toBeLessThan(0.15)
        o = next
        t += 1 / 60
      }
      expect(t).toBeGreaterThanOrEqual(0.14)
      expect(t).toBeLessThanOrEqual(0.26)
    }
    expect(LABEL_FADE.out).toBeLessThanOrEqual(LABEL_FADE.in)
  })

  it('rest either shown or hidden, never part way: on and off with hysteresis, only the change fades', () => {
    const clear = LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade + LABEL_HYSTERESIS.clear
    // a page parked half way through a morph, or a label half under the header: whatever it shows
    // it settles at 0 or 1, never in between
    for (let want = 0; want <= 1; want += 0.05) {
      for (const distance of [0, 10, 30, LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade, clear, 200]) {
        for (const was of [false, true]) {
          let o = was ? 1 : 0
          let on = was
          for (let f = 0; f < 60; f++) {
            on = labelOn(want, distance, on)
            o = fadeToward(o, on ? 1 : 0, 1 / 60)
          }
          const shown = Math.min(o, textClearance(distance))
          expect(shown === 0 || shown === 1, `want ${want.toFixed(2)} at ${distance} px, was ${was}: ${shown}`).toBe(true)
        }
      }
    }
    // it turns on above `on` and off below `off`, keeping what it was in between: no flicker at a threshold
    expect(labelOn(LABEL_HYSTERESIS.on + 0.01, clear, false)).toBe(true)
    expect(labelOn(0.5, clear, false)).toBe(false)
    expect(labelOn(0.5, clear, true)).toBe(true)
    expect(labelOn(LABEL_HYSTERESIS.off - 0.01, clear, true)).toBe(false)
    // near text: on only clear of it by the whole fade and a little more, off as soon as it comes into the fade
    expect(labelOn(1, clear - 1, false)).toBe(false)
    expect(labelOn(1, clear - 1, true)).toBe(true)
    expect(labelOn(1, LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade - 1, true)).toBe(false)
  })
})

describe('a lesson row’s card waits for its section to hold the ring', () => {
  const vh = 900
  it('holds the units section only between its own blend and the browse section’s', () => {
    const units = HOME.findIndex((s) => s.name === 'units')
    const browse = HOME.find((s) => s.name === 'browse')
    if (!browse) throw new Error('no browse section')
    let held = 0
    for (let y = 0; y <= PAGE_END; y += 5) {
      const triggers = homeTriggers(y)
      const holds = sectionHolds(triggers, units, vh)
      const blend = blendConfigs(triggers, vh, STAGE_PRESETS.hero)
      // it holds exactly while the blend is settled on the array, with no transition under way
      if (holds) {
        held++
        expect(blend?.settled).toBeGreaterThanOrEqual(SETTLED_MIN)
        expect(blend?.dominant).toBe(STAGE_PRESETS.array)
        expect(browse.top - y, `at ${y}`).toBeGreaterThanOrEqual((browse.from ?? 1) * vh)
      }
      // as soon as the browse section starts to blend in (its top 60% down the screen), it does not
      if (browse.top - y < (browse.from ?? 1) * vh - 1) expect(holds, `at ${y}`).toBe(false)
    }
    expect(held).toBeGreaterThan(100)
  })
})

describe('hover in the browse section', () => {
  /** Three cards side by side, 200 px wide, and a pointer moving across them; each frame 16 ms. */
  const cardsAt = [
    { left: 100, right: 300 },
    { left: 320, right: 520 },
    { left: 540, right: 740 },
  ]
  function world() {
    const s = newHoverState()
    let now = 1000
    const input: HoverInput = { now, active: true, inside: true, intent: true, x: 50, y: 300, under: -1, overOpen: false, holding: false, canOpen: () => true }
    const frame = (px: number, frames = 1) => {
      for (let f = 0; f < frames; f++) {
        now += 16
        input.now = now
        input.x = px
        input.under = cardsAt.findIndex((c) => px >= c.left && px <= c.right)
        const o = s.open >= 0 ? cardsAt[s.open] : null
        input.overOpen = !!o && px >= o.left - 10 && px <= o.right + 10
        stepHover(s, input)
      }
      return s.open
    }
    return { s, frame, input }
  }

  it('opens a card the mouse rests on, and closes it a moment after the mouse leaves it', () => {
    const { frame } = world()
    expect(frame(200, 3)).toBe(-1)
    expect(frame(200, 5)).toBe(0)
    expect(frame(60, 5)).toBe(0)
    expect(frame(60, 20)).toBe(-1)
  })

  it('opens again when the mouse comes back after it closed', () => {
    const { frame } = world()
    frame(200, 10)
    frame(60, 30)
    expect(frame(60)).toBe(-1)
    expect(frame(210, 8)).toBe(0)
  })

  it('opens again when the mouse comes back before it has finished closing', () => {
    const { frame } = world()
    frame(200, 10)
    // off it just long enough to close, then straight back (its close animation is still running)
    frame(60, 16)
    expect(frame(60)).toBe(-1)
    expect(frame(190, 8)).toBe(0)
  })

  it('opens the card whose resting place the mouse rests on, also where the open card has grown over it', () => {
    // card 1 opened and grew over card 2's resting place (540..740) up to 600
    const s = newHoverState()
    let now = 1000
    const rest = (px: number) => cardsAt.findIndex((c) => px >= c.left && px <= c.right)
    const grown = { left: 280, right: 600 }
    const input: HoverInput = { now, active: true, inside: true, intent: true, x: 420, y: 300, under: 1, overOpen: true, holding: false, canOpen: () => true }
    const frame = (px: number, frames = 1) => {
      for (let f = 0; f < frames; f++) {
        now += 16
        input.now = now
        input.x = px
        input.under = rest(px)
        input.overOpen = keepsOpen(s.open, input.under, s.open === 1 && px >= grown.left - 10 && px <= grown.right + 10)
        stepHover(s, input)
      }
      return s.open
    }
    expect(frame(420, 8)).toBe(1)
    // over its grown image away from any other card's place: it stays
    expect(frame(310, 30)).toBe(1)
    // glide onto card 2's place, still under card 1's grown image: card 2 opens once the mouse rests
    expect(frame(570, 8)).toBe(2)
    expect(keepsOpen(-1, 2, true)).toBe(false)
    expect(keepsOpen(1, 1, false)).toBe(true)
    expect(keepsOpen(1, 2, true)).toBe(false)
    expect(keepsOpen(1, -1, true)).toBe(true)
  })

  it('moves from card to card and back', () => {
    const { frame } = world()
    frame(200, 10)
    expect(frame(420, 8)).toBe(1)
    expect(frame(200, 8)).toBe(0)
    expect(frame(640, 8)).toBe(2)
    expect(frame(200, 8)).toBe(0)
  })

  it('keeps a card sent back by Escape from opening again under a resting mouse, until the mouse goes off it and back', () => {
    const { s, frame } = world()
    frame(200, 10)
    holdBack(s, 200, 300, true)
    expect(frame(200, 30)).toBe(-1)
    // moving on the same card does not reopen it
    expect(frame(260, 30)).toBe(-1)
    // off it and back: it opens
    frame(60, 3)
    expect(frame(200, 8)).toBe(0)
    expect(s.held).toBeNull()
  })

  it('does nothing without a moving mouse, and keeps the card open while its caption is held', () => {
    const { s, frame, input } = world()
    input.intent = false
    expect(frame(200, 20)).toBe(-1)
    input.intent = true
    frame(200, 10)
    input.holding = true
    expect(frame(900, 40)).toBe(0)
    input.holding = false
    expect(frame(900, 20)).toBe(-1)
    expect(s.leaveSince).toBe(0)
  })
})
