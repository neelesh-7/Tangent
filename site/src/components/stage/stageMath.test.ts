import { describe, expect, it } from 'vitest'
import { paths } from '../course/courseHelpers'
import { getCourse } from '../../content'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { stageLessons } from './lessons'
import { STAGE_PRESETS } from './presets'
import {
  assignBands,
  atlasCell,
  atlasLayout,
  atlasSprites,
  CAMERA,
  centreAwayFrom,
  placeInRoom,
  ROOM_MIN_WIDTH,
  configKey,
  configVector,
  coverStem,
  cssAlpha,
  facingCardRect,
  focusCardSize,
  focusMargins,
  HELD_BACK_MOVE_PX,
  lerpPose,
  lessonIndicesForSet,
  newPose,
  parseCssRgb,
  pickActiveConfig,
  pickPastHeld,
  placeRect,
  pointInRect,
  poseForRect,
  poseNormal,
  projectPoint,
  quatRotate,
  readPrebuiltAtlas,
  RING,
  ringCardPose,
  ringShape,
  sameSet,
  spriteBackground,
  spriteInner,
  springStep,
  stepSprings,
  tweenStep,
  tweenTo,
  viewportFit,
  type HeldBack,
  type RingMotion,
} from './stageMath'
import type { Rect, StageConfig } from './types'

const still: RingMotion = { ringPhase: 0, twistPhase: 0, yaw: 0, pitchOffset: 0 }
const flat = ringShape(configVector({ ...STAGE_PRESETS.hero, scale: 1, position: { x: 0, y: 0 }, rotation: { x: 0, y: 0 }, tilt: 0 }))

function close(a: number, b: number, eps = 1e-6) {
  expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(eps)
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height
}

describe('springs (stiffness 50, damping 20, mass 1)', () => {
  it('settle from 0 to 1 in about a second without overshoot', () => {
    let x = 0
    let v = 0
    let max = 0
    let t = 0
    let at12 = 0
    while (t < 2.5) {
      ;[x, v] = springStep(x, v, 1, 1 / 60)
      t += 1 / 60
      max = Math.max(max, x)
      if (Math.abs(t - 1.2) < 1 / 120) at12 = x
    }
    expect(max).toBeLessThanOrEqual(1 + 1e-9)
    expect(at12).toBeGreaterThan(0.95)
    expect(x).toBeGreaterThan(0.995)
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
    for (let k = 0; k < 400 && !done; k++) done = stepSprings(values, vel, [2, -1], 1 / 60)
    expect(done).toBe(true)
    expect(values).toEqual([2, -1])
    expect(vel).toEqual([0, 0])
  })
})

describe('the active setting', () => {
  const a = { name: 'a' }
  const b = { name: 'b' }
  const c = { name: 'c' }
  const fallback = { name: 'page' }

  it('is the page default until a trigger reaches the bottom of the viewport', () => {
    expect(pickActiveConfig([{ top: 900, order: 0, config: a }], 900, fallback)).toBe(fallback)
    expect(pickActiveConfig([{ top: 899, order: 0, config: a }], 900, fallback)).toBe(a)
    expect(pickActiveConfig([], 900, null)).toBeNull()
  })

  it('is the trigger furthest down the page that the reader has reached, in any registration order', () => {
    const triggers = [
      { top: 400, order: 2, config: b },
      { top: -1200, order: 0, config: a },
      { top: 1400, order: 1, config: c },
    ]
    expect(pickActiveConfig(triggers, 900, fallback)).toBe(b)
    expect(pickActiveConfig([{ top: 10, order: 0, config: a }, { top: 10, order: 3, config: b }], 900, fallback)).toBe(b)
  })

  it('compares by value', () => {
    const one: StageConfig = { ...STAGE_PRESETS.unit, set: { unit: 'derivatives' } }
    const two: StageConfig = JSON.parse(JSON.stringify(one))
    expect(configKey(one)).toBe(configKey(two))
    expect(configKey({ ...one, set: { unit: 'other' } })).not.toBe(configKey(one))
    expect(configKey(null)).toBe('null')
    expect(sameSet({ unit: 'x' }, { unit: 'x' })).toBe(true)
    expect(sameSet({ unit: 'x' }, 'all')).toBe(false)
    expect(sameSet('mono', 'mono')).toBe(true)
  })

  it('presets keep every number in range', () => {
    for (const [name, preset] of Object.entries(STAGE_PRESETS)) {
      expect(configVector(preset).every(Number.isFinite), name).toBe(true)
      expect(preset.dim, name).toBeGreaterThanOrEqual(0)
      expect(preset.dim, name).toBeLessThan(1)
      expect(preset.scale, name).toBeGreaterThan(0)
    }
    expect(STAGE_PRESETS.mono.set).toBe('mono')
  })
})

describe('covers on the ring', () => {
  const lessons = [
    { unitId: 'u1', unitSlug: 'derivatives' },
    { unitId: 'u1', unitSlug: 'derivatives' },
    { unitId: 'u2', unitSlug: 'rates' },
  ]

  it('a set picks its lessons by unit id or slug, and every lesson otherwise', () => {
    expect(lessonIndicesForSet(lessons, 'all')).toEqual([0, 1, 2])
    expect(lessonIndicesForSet(lessons, 'mono')).toEqual([0, 1, 2])
    expect(lessonIndicesForSet(lessons, { unit: 'u2' })).toEqual([2])
    expect(lessonIndicesForSet(lessons, { unit: 'derivatives' })).toEqual([0, 1])
    expect(lessonIndicesForSet(lessons, { unit: 'nope' })).toEqual([0, 1, 2])
  })

  it('cards show the lessons in bands of neighbours, each lesson about as often', () => {
    const bands = assignBands(RING.count, [3, 7, 9, 11])
    expect(bands).toHaveLength(RING.count)
    let changes = 0
    for (let i = 1; i < bands.length; i++) if (bands[i] !== bands[i - 1]) changes++
    expect(changes).toBe(3)
    for (const lesson of [3, 7, 9, 11]) {
      const n = bands.filter((b) => b === lesson).length
      expect(n).toBeGreaterThanOrEqual(Math.floor(RING.count / 4))
      expect(n).toBeLessThanOrEqual(Math.ceil(RING.count / 4))
    }
    expect(assignBands(3, [])).toEqual([0, 0, 0])
  })
})

describe('the ring layout', () => {
  it('puts every card on the ring, standing in a plane through its axis', () => {
    const shape = { ...flat, scale: 2 }
    for (let i = 0; i < RING.count; i++) {
      const pose = ringCardPose(i, RING.count, shape, still)
      close(Math.hypot(pose.p[0], pose.p[2]), 2 * RING.radius)
      close(pose.p[1], 0)
      const n = poseNormal(pose)
      // the face points along the ring, never at the centre
      close(n[0] * pose.p[0] + n[2] * pose.p[2], 0, 1e-9)
      close(n[1], 0, 1e-9)
    }
  })

  it('shows its sides face on and its front edge on', () => {
    const right = ringCardPose(0, RING.count, flat, still)
    close(right.p[0], 1)
    close(Math.abs(poseNormal(right)[2]), 1)
    const quarter = ringCardPose(0, RING.count, flat, { ...still, ringPhase: -Math.PI / 2 })
    close(quarter.p[2], 1) // nearest the camera
    close(Math.abs(poseNormal(quarter)[0]), 1)
  })

  it('twists each card once around the ring, upright half way round, and the twist travels', () => {
    // the card's up (local y) against the ring's axis, for card i of 4
    const up = (i: number, motion = still) => quatRotate(ringCardPose(i, 4, flat, motion).q, [0, 1, 0])[1]
    close(up(0), -1) // e = 0: half a turn, upside down
    close(up(1), 0, 1e-9) // a quarter turn
    close(up(2), 1) // e = 0.5: upright
    // moving the twist by a quarter of the ring moves the upright card back a quarter of the way
    close(up(1, { ...still, twistPhase: 0.25 }), 1)
    close(up(2, { ...still, twistPhase: 0.25 }), 0, 1e-9)
  })

  it('leans cards by tilt, and moves and turns the whole ring', () => {
    const tilted = ringCardPose(0, RING.count, { ...flat, tilt: 0.5 }, still)
    close(Math.abs(poseNormal(tilted)[1]), Math.sin(0.5))
    const moved = ringCardPose(0, RING.count, { ...flat, x: 0.3, y: -0.2 }, still)
    close(moved.p[0], 1.3)
    close(moved.p[1], -0.2)
    const rolled = ringCardPose(0, RING.count, { ...flat, roll: Math.PI / 2 }, still)
    close(rolled.p[0], 0)
    close(rolled.p[1], 1)
  })
})

describe('the card in front', () => {
  const desktop = { width: 1440, height: 900 }
  const phone = { width: 375, height: 812 }

  it('is about 40 vw wide on a desktop and wider on a phone, 16:9, inside the margins', () => {
    const d = focusCardSize(desktop)
    close(d.width, 576)
    close(d.height, (576 * 9) / 16)
    const p = focusCardSize(phone)
    expect(p.width).toBeGreaterThan(phone.width * 0.8)
    expect(p.width).toBeLessThanOrEqual(phone.width - 2 * focusMargins(phone).side)
    const short = focusCardSize({ width: 1600, height: 420 })
    const m = focusMargins({ width: 1600, height: 420 })
    expect(short.height).toBeLessThanOrEqual(420 - m.top - m.bottom)
  })

  it('lands exactly on its overlay rectangle', () => {
    for (const vp of [desktop, phone, { width: 1024, height: 1366 }]) {
      const size = focusCardSize(vp)
      const rect = placeRect({ x: vp.width * 0.7, y: vp.height * 0.4 }, size, vp)
      for (const distance of [1.5, 2.6, 4]) {
        const back = facingCardRect(poseForRect(rect, vp, distance), vp)
        close(back.left, rect.left, 1e-6)
        close(back.top, rect.top, 1e-6)
        close(back.width, rect.width, 1e-6)
        close(back.height, rect.height, 1e-6)
      }
    }
  })

  it('draws the ring smaller on a phone held upright, never below half size', () => {
    expect(viewportFit(desktop)).toBe(1)
    expect(viewportFit({ width: 1024, height: 768 })).toBeCloseTo(0.952, 3)
    expect(viewportFit(phone)).toBe(0.5)
  })

  it('projects the ring centre to the middle of the screen', () => {
    const c = projectPoint([0, 0, 0], desktop)
    close(c.x, 720)
    close(c.y, 450)
    close(c.depth, CAMERA.z)
  })

  it('stays inside the margins wherever its card was', () => {
    const size = focusCardSize(desktop)
    const m = focusMargins(desktop)
    for (const centre of [
      { x: 0, y: 0 },
      { x: 1440, y: 900 },
      { x: 720, y: 450 },
    ]) {
      const r = placeRect(centre, size, desktop)
      expect(r.left).toBeGreaterThanOrEqual(m.side - 1e-9)
      expect(r.top).toBeGreaterThanOrEqual(m.top - 1e-9)
      expect(r.left + r.width).toBeLessThanOrEqual(desktop.width - m.side + 1e-9)
      expect(r.top + r.height).toBeLessThanOrEqual(desktop.height - m.bottom + 1e-9)
    }
  })

  it('on a phone, stays above the tab bar and inside what the toolbar leaves visible', () => {
    // the canvas is 100lvh: with a phone's toolbar showing, its bottom is hidden; the tab bar
    // (64 px, its border, and a home indicator on some phones) sits on the visible bottom
    for (const chrome of [
      { belowVisible: 0, bar: 65 },
      { belowVisible: 56, bar: 65 },
      { belowVisible: 0, bar: 99 },
      { belowVisible: 80, bar: 99 },
    ]) {
      const m = focusMargins(phone, chrome)
      const barTop = phone.height - chrome.belowVisible - chrome.bar
      // a tap on a card right at the bottom of the screen
      const r = placeRect({ x: phone.width / 2, y: phone.height - 10 }, focusCardSize(phone, m), phone, m)
      expect(r.top + r.height, JSON.stringify(chrome)).toBeLessThanOrEqual(barTop - 8)
      expect(r.top).toBeGreaterThanOrEqual(m.top - 1e-9)
    }
    // nothing measured: the 65 px tab bar below 768 px, none above
    expect(focusMargins(phone).bottom).toBeGreaterThanOrEqual(65 + 8)
    expect(focusMargins(desktop).bottom).toBe(24)
    expect(focusMargins(desktop, { belowVisible: 0, bar: 0 }).bottom).toBe(24)
  })

  it('brought forward from a focused link, keeps clear of that link', () => {
    const size = focusCardSize(desktop)
    // a lesson link in the left column, a full-width lesson row, and one on a phone
    const cases: [typeof desktop, Rect][] = [
      [desktop, { left: 140, top: 380, width: 420, height: 60 }],
      [desktop, { left: 140, top: 300, width: 1160, height: 80 }],
      [phone, { left: 16, top: 500, width: 343, height: 56 }],
    ]
    for (const [vp, anchor] of cases) {
      const s = vp === desktop ? size : focusCardSize(vp)
      const rect = placeRect(centreAwayFrom(anchor, s, vp), s, vp)
      expect(overlaps(rect, anchor), JSON.stringify(anchor)).toBe(false)
    }
    const centred = centreAwayFrom(null, size, desktop)
    expect(pointInRect(centred.x, centred.y, { left: 600, top: 300, width: 240, height: 300 })).toBe(true)
  })

  it('brought forward into the room beside a list, stays inside it and level with the focused link', () => {
    // an open unit at 1440: titles end at 700, minutes start at 1190, five lessons from 300 to 540
    const room: Rect = { left: 700, top: 300, width: 490, height: 240 }
    const titles: Rect[] = [0, 1, 2, 3, 4].map((i) => ({ left: 398, top: 300 + i * 48, width: 300, height: 48 }))
    const minutes: Rect = { left: 1190, top: 300, width: 50, height: 240 }
    for (const link of titles) {
      const rect = placeInRoom(room, link, desktop)
      expect(rect).not.toBeNull()
      if (!rect) continue
      expect(rect.width).toBeGreaterThanOrEqual(ROOM_MIN_WIDTH)
      close(rect.width / rect.height, 16 / 9)
      expect(rect.left).toBeGreaterThanOrEqual(room.left)
      expect(rect.left + rect.width).toBeLessThanOrEqual(room.left + room.width)
      expect(rect.top).toBeGreaterThanOrEqual(room.top - 1e-9)
      expect(rect.top + rect.height).toBeLessThanOrEqual(room.top + room.height + 1e-9)
      for (const t of titles) expect(overlaps(rect, t)).toBe(false)
      expect(overlaps(rect, minutes)).toBe(false)
      expect(rect.width).toBeLessThanOrEqual(focusCardSize(desktop).width)
    }
  })

  it('brings no card into a room too small for one, or scrolled out of view', () => {
    expect(placeInRoom({ left: 700, top: 300, width: 200, height: 240 }, null, desktop)).toBeNull()
    expect(placeInRoom({ left: 700, top: 300, width: 490, height: 100 }, null, desktop)).toBeNull()
    expect(placeInRoom({ left: 700, top: -400, width: 490, height: 240 }, null, desktop)).toBeNull()
    expect(placeInRoom({ left: 700, top: desktop.height + 10, width: 490, height: 240 }, null, desktop)).toBeNull()
    expect(placeInRoom({ left: 700, top: 300, width: -20, height: 240 }, null, desktop)).toBeNull()
  })

  it('moves smoothly from the ring to the front', () => {
    const ring = ringCardPose(5, RING.count, flat, still)
    const front = poseForRect({ left: 100, top: 100, width: 576, height: 324 }, desktop, 2.6)
    const start = lerpPose(ring, front, 0)
    const end = lerpPose(ring, front, 1)
    expect(start.p).toEqual(ring.p.map((v) => expect.closeTo(v, 9)))
    expect(end.p).toEqual(front.p.map((v) => expect.closeTo(v, 9)))
    close(Math.abs(quatRotate(end.q, [0, 0, 1])[2]), 1)
    // half way it is between the two, not off somewhere else
    const mid = lerpPose(ring, front, 0.5, newPose())
    close(mid.s, (ring.s + front.s) / 2)
  })

  it('turns back from wherever it is without a jump', () => {
    const ease = (p: number) => 1 - 2 ** (-10 * p)
    const forward = tweenTo(0, 1, 0.6)
    const at = tweenStep(forward, 0.1, ease)
    const back = tweenTo(at, 0, 0.6)
    close(tweenStep(back, 0, ease), at)
    expect(tweenStep(back, 0.6, ease)).toBe(0)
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

describe('a hovered card that went back', () => {
  const held: HeldBack = { card: 7, x: 500, y: 400, moved: false }
  const at = { x: 500, y: 400 }
  const nudged = { x: 505, y: 404 }
  const away = { x: 500 + HELD_BACK_MOVE_PX + 1, y: 400 }

  it('picks nothing under a pointer that only rests or nudges, home or not', () => {
    for (const landed of [false, true]) {
      for (const card of [7, 3, -1]) {
        for (const p of [at, nudged]) {
          const r = pickPastHeld(held, p, card, landed)
          expect(r.card).toBe(-1)
          expect(r.held?.card).toBe(7)
        }
      }
    }
  })

  it('never comes forward again under the pointer until seen off after it is home', () => {
    // on its way home the card is never under the pointer (another card or none), and it stays held
    const flying = pickPastHeld(held, away, 3, false)
    expect(flying.card).toBe(3)
    expect(flying.held).toEqual({ ...held, moved: true })
    expect(pickPastHeld(held, away, -1, false).held?.moved).toBe(true)
    // home, and the pointer is over it
    const home = pickPastHeld({ ...held, moved: true }, away, 7, true)
    expect(home.card).toBe(-1)
    expect(home.held?.card).toBe(7)
    // the pointer leaves it: the hold ends, and what is under the pointer may come forward
    expect(pickPastHeld({ ...held, moved: true }, { x: 900, y: 100 }, 12, true)).toEqual({ card: 12, held: null })
    expect(pickPastHeld({ ...held, moved: true }, { x: 900, y: 100 }, -1, true)).toEqual({ card: -1, held: null })
  })

  it('counts a move away even after the pointer comes back', () => {
    const moved = pickPastHeld(held, away, -1, false).held
    expect(moved).not.toBeNull()
    if (!moved) return
    expect(pickPastHeld(moved, at, 3, false).card).toBe(3)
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

  it('shows a cell exactly over the overlay, less a pixel each side so no neighbour shows', () => {
    const atlas = readPrebuiltAtlas(json)
    if (!atlas) throw new Error('atlas')
    const sprite = atlasSprites(atlas, ['/media/covers/chain-rule.webp'])[0]
    if (!sprite) throw new Error('sprite')
    for (const [w, h] of [
      [576, 324],
      [322.5, 181.4],
    ]) {
      const { size, position } = spriteBackground(sprite, w, h)
      const s = size[0] / sprite.imageWidth
      close(size[1] / sprite.imageHeight, s)
      const inner = spriteInner(sprite)
      // the inner cell covers the box: its edges at or outside the box's
      expect(position[0] + inner.left * s).toBeLessThanOrEqual(1e-9)
      expect(position[1] + inner.top * s).toBeLessThanOrEqual(1e-9)
      expect(position[0] + (inner.left + inner.width) * s).toBeGreaterThanOrEqual(w - 1e-9)
      expect(position[1] + (inner.top + inner.height) * s).toBeGreaterThanOrEqual(h - 1e-9)
      // and the cell's outer pixel (where a neighbour could bleed in) stays outside the box
      expect(position[0] + sprite.x * s).toBeLessThanOrEqual(-s + 1e-9)
      expect(position[1] + sprite.y * s).toBeLessThanOrEqual(-s + 1e-9)
    }
  })
})

describe('the ring cards', () => {
  const course = getCourse(DEFAULT_COURSE_SLUG)
  const cards = stageLessons()

  it('are the published lessons in course order, each linking through paths', () => {
    expect(course).toBeDefined()
    if (!course) return
    const lessons = course.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready' && l.video).map((l) => ({ unit: u, lesson: l })))
    expect(cards.map((c) => c.id)).toEqual(lessons.map((l) => l.lesson.id))
    cards.forEach((card, i) => {
      const { unit, lesson } = lessons[i]
      expect(card.href).toBe(paths.lesson(course, unit, lesson))
      expect(card.href.toLowerCase()).not.toMatch(/mcv4u/)
      expect(card.unitId).toBe(unit.id)
    })
  })

  it('say "Lesson N.M · M min" and nothing a student must not see', () => {
    expect(cards.length).toBeGreaterThan(0)
    for (const card of cards) {
      expect(card.meta).toMatch(/^Lesson \d+(\.\d+)? · \d+ min$/)
      for (const text of [card.title, card.meta]) {
        expect(text).not.toMatch(/—/)
        expect(text).not.toMatch(/MCV4U/i)
      }
      expect(card.cover).toMatch(/^\/media\/(covers|posters)\//)
      expect(card.poster).toMatch(/^\/media\/posters\//)
    }
  })
})
