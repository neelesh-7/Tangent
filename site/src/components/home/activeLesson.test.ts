/**
 * The active lesson in the units list (useActiveLesson): each unit's block held below the header
 * while its lessons take turns, a stretch of scroll each (trackRow), the next unit's first lesson
 * taking over half way between two holds; a hovered card or row only after the mouse really
 * moves; nothing while the units section does not hold the ring by itself; and on the home page
 * every lesson, the last one included, has its full stretch before the browse section's setting
 * starts to blend in.
 */
import { describe, expect, it } from 'vitest'
import { activeRow, centreRow, hoverAfterMove, READING_BAND, READING_LINE, realMove, rowAfterMove, trackRow, travelledAfterMove, walkingAfterMove, type UnitTrack } from './activeLesson'
import { overlayMetrics } from '../stage/cardOverlay'
import { courseFor, HOVER_INTENT, movesAlongList, newPointerTrail, pushPointer, travels } from '../stage/hoverIntent'
import { stageLessons } from '../stage/lessons'
import { BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from '../stage/presets'
import {
  arrayFrame,
  arrayKeepZone,
  CARD_SPRING,
  CardPoser,
  cardQuad,
  cardSlots,
  CONFIG_FIELDS,
  configVector,
  facingEnds,
  fitShape,
  focusMargins,
  HOVER,
  hoverAllowed,
  keepsOpen,
  newHoverState,
  quadBounds,
  quadContains,
  ringShape,
  sectionHolds,
  SHIFT_SPRING,
  stepHover,
  stepSpring,
  type HoverInput,
  type Viewport,
} from '../stage/stageMath'
import type { Rect } from '../stage/types'

/** units.css: a stretch of scroll per lesson, as a share of the screen's height (--tg-dwell: 19svh). */
const DWELL = 0.19

/**
 * A unit's track laid out on the page (px from the page's top): the track's top and height, its
 * block's height and hold (its sticky top), and each row's top and height inside the block.
 */
interface TrackLayout {
  top: number
  height: number
  block: number
  hold: number
  rows: [number, number][]
}

/**
 * The tracks on screen with the page scrolled to `y`, the blocks where sticky positioning puts
 * them: with its track until the track's top reaches the hold, then held, then with the track's
 * bottom.
 */
function tracksAt(layout: readonly TrackLayout[], y: number, ids: string[][]): UnitTrack[] {
  return layout.map((t, u) => {
    const top = t.top - y
    const bottom = top + t.height
    const blockTop = Math.min(Math.max(t.hold, top), bottom - t.block)
    return { top, bottom, hold: t.hold, block: t.block, rows: t.rows.map(([at, h], k) => ({ id: ids[u][k], top: blockTop + at, bottom: blockTop + at + h })) }
  })
}

/** Rows 44 px tall in a block of `n` lessons, 120 px of heading above them. */
function track(n: number, top: number, vh = 900, hold = 92): TrackLayout {
  const block = 120 + 44 * n + 20
  return { top, height: block + Math.round(n * DWELL * vh), block, hold, rows: Array.from({ length: n }, (_, k) => [120 + 44 * k, 44]) }
}

const ids = (layout: readonly TrackLayout[]) => layout.map((t, u) => t.rows.map((_, k) => `${u + 1}.${k + 1}`))

/** Walks y from y0 to y1 a pixel at a time: each lesson's turns, in the order they came, and how many px each had. */
function walk(layout: readonly TrackLayout[], vh: number, y0: number, y1: number, holds: (y: number) => boolean = () => true) {
  const names = ids(layout)
  const order: (string | null)[] = []
  const px = new Map<string, number>()
  let past = false
  for (let y = y0; y <= y1; y++) {
    const turn = trackRow(tracksAt(layout, y, names), vh * READING_LINE, vh * READING_BAND.top)
    past = turn.past
    const id = holds(y) ? turn.id : null
    if (order[order.length - 1] !== id) order.push(id)
    if (id) px.set(id, (px.get(id) ?? 0) + 1)
  }
  return { order, px, past }
}

describe('each unit in turn, its block held while its lessons take turns', () => {
  const vh = 900
  const layout = [track(5, 2000), track(5, 0), track(4, 0)]
  layout[1].top = layout[0].top + layout[0].height
  layout[2].top = layout[1].top + layout[1].height
  const dwell = DWELL * vh

  it('takes every lesson once, in course order, from the first reaching the reading line to the last leaving the reading band', () => {
    const { order, past } = walk(layout, vh, 0, layout[2].top + layout[2].height + vh)
    expect(order).toEqual([null, '1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '2.3', '2.4', '2.5', '3.1', '3.2', '3.3', '3.4', null])
    expect(past).toBe(true)
  })

  it('gives each lesson in the middle of a unit its stretch of scroll exactly, and the first and last of each more', () => {
    const { px } = walk(layout, vh, 0, layout[2].top + layout[2].height + vh)
    for (const id of ['1.2', '1.3', '1.4', '2.2', '2.3', '2.4', '3.2', '3.3']) expect(Math.abs((px.get(id) ?? 0) - dwell), id).toBeLessThanOrEqual(2)
    for (const id of ['1.1', '1.5', '2.1', '2.5', '3.1', '3.4']) expect(px.get(id) ?? 0, id).toBeGreaterThan(dwell)
  })

  it('hands over half way between two holds: the leaving unit’s last lesson until the next block is half way up', () => {
    const names = ids(layout)
    // the first unit's hold ends when its track's bottom reaches the hold plus its block
    const end = layout[0].top + layout[0].height - layout[0].block - layout[0].hold
    const travel = layout[1].top - layout[1].hold - end
    expect(trackRow(tracksAt(layout, end, names), vh * READING_LINE, vh * READING_BAND.top).id).toBe('1.5')
    expect(trackRow(tracksAt(layout, end + travel / 2 - 2, names), vh * READING_LINE, vh * READING_BAND.top).id).toBe('1.5')
    expect(trackRow(tracksAt(layout, end + travel / 2 + 2, names), vh * READING_LINE, vh * READING_BAND.top).id).toBe('2.1')
  })

  it('is none before the list reaches the reading line, or with no rows', () => {
    expect(trackRow(tracksAt(layout, 0, ids(layout)), vh * READING_LINE, vh * READING_BAND.top)).toEqual({ id: null, past: false })
    expect(trackRow([], vh * READING_LINE, vh * READING_BAND.top)).toEqual({ id: null, past: false })
  })
})

describe('past the end of the list (the Units page down to its footer)', () => {
  it('keeps the array where the last lesson left it, closed, never sliding back to the first unit', () => {
    const vh = 900
    const layout = [track(5, 1200), track(4, 0)]
    layout[1].top = layout[0].top + layout[0].height
    const names = ids(layout)
    let centre: string | null = null
    const seen: (string | null)[] = []
    for (let y = 0; y < layout[1].top + layout[1].height + 2 * vh; y += 4) {
      const turn = trackRow(tracksAt(layout, y, names), vh * READING_LINE, vh * READING_BAND.top)
      const sources = { hovered: null, focused: null, scrolled: turn.id, past: turn.past }
      centre = centreRow(sources, centre)
      if (seen[seen.length - 1] !== centre) seen.push(centre)
      // past the end no lesson is active, its card closed
      if (sources.past) expect(activeRow(sources, true)).toBeNull()
    }
    expect(seen).toEqual([null, '1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '2.3', '2.4'])
    // above the list (scrolling back up to the page's top) the array goes back to its start
    expect(centreRow({ hovered: null, focused: null, scrolled: null, past: false }, '2.4')).toBeNull()
  })
})

describe('every lesson of the units list on the home page', () => {
  /**
   * The units section's top, the browse section's top, and each unit's track (its top and height,
   * its block's height and hold, its rows' tops and heights in the block), as the home page lays
   * them out (measured in the browser, Nov 27), for each screen.
   */
  const PAGES: Record<string, { vh: number; units: number; browse: number; tracks: TrackLayout[] }> = {
    '1440x900': { vh: 900, units: 900, browse: 5701, tracks: [
      { top: 1726, height: 1287, block: 432, hold: 92, rows: [[163, 44], [207, 44], [251, 44], [295, 44], [339, 44]] },
      { top: 3013, height: 1287, block: 432, hold: 92, rows: [[163, 44], [207, 44], [251, 44], [295, 44], [339, 44]] },
      { top: 4300, height: 1115, block: 431, hold: 92, rows: [[206, 44], [250, 44], [294, 44], [338, 44]] }] },
    '1280x720': { vh: 720, units: 720, browse: 4979, tracks: [
      { top: 1551, height: 1104, block: 420, hold: 92, rows: [[156, 44], [200, 44], [244, 44], [288, 44], [332, 44]] },
      { top: 2655, height: 1104, block: 420, hold: 92, rows: [[156, 44], [200, 44], [244, 44], [288, 44], [332, 44]] },
      { top: 3759, height: 964, block: 416, hold: 92, rows: [[196, 44], [240, 44], [284, 44], [328, 44]] }] },
    '1920x1080': { vh: 1080, units: 1080, browse: 6518, tracks: [
      { top: 1928, height: 1484, block: 458, hold: 92, rows: [[177, 44], [221, 44], [265, 44], [309, 44], [353, 44]] },
      { top: 3413, height: 1484, block: 458, hold: 92, rows: [[177, 44], [221, 44], [265, 44], [309, 44], [353, 44]] },
      { top: 4897, height: 1280, block: 459, hold: 92, rows: [[222, 44], [266, 44], [310, 44], [354, 44]] }] },
    '1024x768': { vh: 768, units: 768, browse: 5082, tracks: [
      { top: 1558, height: 1131, block: 401, hold: 92, rows: [[143, 44], [187, 44], [231, 44], [275, 44], [319, 44]] },
      { top: 2689, height: 1148, block: 418, hold: 92, rows: [[143, 44], [187, 44], [231, 44], [275, 61], [336, 44]] },
      { top: 3837, height: 1010, block: 427, hold: 92, rows: [[179, 44], [223, 44], [267, 61], [328, 61]] }] },
    '900x900': { vh: 900, units: 900, browse: 5409, tracks: [
      { top: 1600, height: 1247, block: 392, hold: 92, rows: [[137, 44], [181, 44], [225, 44], [269, 44], [313, 44]] },
      { top: 2847, height: 1247, block: 392, hold: 92, rows: [[137, 44], [181, 44], [225, 44], [269, 44], [313, 44]] },
      { top: 4095, height: 1081, block: 397, hold: 92, rows: [[171, 44], [215, 44], [259, 44], [303, 59]] }] },
    '414x896': { vh: 896, units: 896, browse: 5172, tracks: [
      { top: 1510, height: 1208, block: 357, hold: 76, rows: [[114, 44], [158, 44], [202, 44], [246, 44], [290, 44]] },
      { top: 2718, height: 1229, block: 378, hold: 76, rows: [[114, 44], [158, 44], [202, 44], [246, 54], [301, 54]] },
      { top: 3947, height: 1040, block: 359, hold: 76, rows: [[140, 44], [184, 44], [228, 54], [282, 54]] }] },
    '375x812': { vh: 812, units: 812, browse: 4895, tracks: [
      { top: 1442, height: 1136, block: 365, hold: 76, rows: [[113, 54], [168, 44], [212, 44], [256, 44], [300, 44]] },
      { top: 2579, height: 1167, block: 396, hold: 76, rows: [[113, 54], [168, 44], [212, 54], [266, 54], [320, 54]] },
      { top: 3746, height: 974, block: 357, hold: 76, rows: [[138, 44], [182, 44], [226, 54], [281, 54]] }] },
    '375x667': { vh: 667, units: 667, browse: 4353, tracks: [
      { top: 1297, height: 999, block: 365, hold: 76, rows: [[113, 54], [168, 44], [212, 44], [256, 44], [300, 44]] },
      { top: 2296, height: 1030, block: 396, hold: 76, rows: [[113, 54], [168, 44], [212, 54], [266, 54], [320, 54]] },
      { top: 3326, height: 863, block: 357, hold: 76, rows: [[138, 44], [182, 44], [226, 54], [281, 54]] }] },
    '320x568': { vh: 568, units: 568, browse: 4055, tracks: [
      { top: 1240, height: 902, block: 362, hold: 76, rows: [[112, 54], [166, 44], [210, 44], [254, 44], [298, 44]] },
      { top: 2142, height: 933, block: 393, hold: 76, rows: [[112, 54], [166, 44], [210, 54], [265, 54], [319, 54]] },
      { top: 3075, height: 829, block: 397, hold: 76, rows: [[137, 44], [181, 44], [225, 76], [301, 76]] }] },
  }

  it('each holds for its own stretch of scroll (about 170 px at 900 px tall, the same share of any screen), in order, while the units section still holds the ring, the last one included', () => {
    for (const [name, page] of Object.entries(PAGES)) {
      const { vh, units, browse, tracks } = page
      const holds = (y: number) => {
        const triggers = [
          { top: units - y, order: 0, config: STAGE_PRESETS.array, ...UNITS_SECTION },
          { top: browse - y, order: 1, config: STAGE_PRESETS.browse, ...BROWSE_SECTION },
        ]
        return sectionHolds(triggers, 0, vh)
      }
      const { order, px } = walk(tracks, vh, 0, browse, holds)
      const all = ids(tracks).flat()
      // every lesson once, in course order
      expect(order.filter((id) => id !== null), name).toEqual(all)
      const dwell = DWELL * vh
      for (const [u, t] of tracks.entries()) {
        t.rows.forEach((_, k) => {
          const id = `${u + 1}.${k + 1}`
          const got = px.get(id) ?? 0
          // about 2.5 to 4 times a row's own height of scroll (it used to be about that height, 44 to 76 px)
          expect(got, `${name}: lesson ${id}`).toBeGreaterThanOrEqual(dwell - 2)
          if (k > 0 && k < t.rows.length - 1) expect(got, `${name}: lesson ${id}`).toBeLessThanOrEqual(dwell + 2)
        })
      }
      // and the browse section's setting starts to blend in only after the last unit's hold has ended
      const last = tracks[tracks.length - 1]
      const holdEnds = last.top + last.height - last.block - last.hold
      const browseBegins = browse - (BROWSE_SECTION.from ?? 1) * vh
      expect(holdEnds, name).toBeLessThan(browseBegins)
      // at 900 px tall, 150 to 200 px each
      if (vh === 900) expect(dwell).toBeGreaterThanOrEqual(150)
      if (vh === 900) expect(dwell).toBeLessThanOrEqual(200)
    }
  })
})

describe('which source wins', () => {
  it('is the card hovered in the array, then the hovered row, then the focused one, then the scroll’s', () => {
    expect(activeRow({ pointed: 'p', hovered: 'a', focused: 'b', scrolled: 'c' }, true)).toBe('p')
    expect(activeRow({ hovered: 'a', focused: 'b', scrolled: 'c' }, true)).toBe('a')
    expect(activeRow({ hovered: null, focused: 'b', scrolled: 'c' }, true)).toBe('b')
    expect(activeRow({ hovered: null, focused: null, scrolled: 'c' }, true)).toBe('c')
  })

  it('is none while the section does not hold the ring (the next section blending in), whatever the sources say', () => {
    expect(activeRow({ pointed: 'p', hovered: 'a', focused: 'b', scrolled: 'c' }, false)).toBeNull()
    // the array still centres on that row's card, closed, so it does not slide away as it morphs
    expect(centreRow({ hovered: null, focused: null, scrolled: 'c' })).toBe('c')
  })

  it('counts a mouse move only when the mouse is somewhere new, not a move the browser reports after a scroll', () => {
    const seen = { x: NaN, y: NaN }
    expect(realMove(seen, 300, 400)).toBe(true)
    // the page scrolled under the resting mouse: same place
    expect(realMove(seen, 300, 400)).toBe(false)
    expect(realMove(seen, 301, 400)).toBe(true)
  })

  it('keeps a hovered row while the mouse goes right of the list to its card, and lets go anywhere else off the rows', () => {
    const right = 730
    // onto a row, then another
    expect(hoverAfterMove('a', null, 300, right)).toBe('a')
    expect(hoverAfterMove('b', 'a', 300, right)).toBe('b')
    // off the rows towards the array beside the list: still that row (its card stays open to be clicked)
    expect(hoverAfterMove(null, 'b', 760, right)).toBe('b')
    expect(hoverAfterMove(null, 'b', 1200, right)).toBe('b')
    // off the rows anywhere else (the text column, the margin): the scroll's row again
    expect(hoverAfterMove(null, 'b', 500, right)).toBeNull()
    expect(hoverAfterMove(null, 'b', 40, right)).toBeNull()
    // right of the list with no row hovered before: nothing
    expect(hoverAfterMove(null, null, 900, right)).toBeNull()
  })

  it('keeps the hovered row while the mouse heads for its card, and lets the next take over HOVER_INTENT.switchMs after it last did', () => {
    // headed for the card at 1000 ms: another row under the mouse waits
    expect(rowAfterMove('b', 'a', 1100, 1000)).toEqual({ row: 'a', recheckAt: 1000 + HOVER_INTENT.switchMs })
    expect(rowAfterMove(null, 'a', 1100, 1000)).toEqual({ row: 'a', recheckAt: 1000 + HOVER_INTENT.switchMs })
    // rested that long since
    expect(rowAfterMove('b', 'a', 1000 + HOVER_INTENT.switchMs, 1000).row).toBe('b')
    // never headed for it, or no row hovered: at once
    expect(rowAfterMove('b', 'a', 1100, -Infinity).row).toBe('b')
    expect(rowAfterMove('b', null, 1100, 1000).row).toBe('b')
    expect(rowAfterMove('a', 'a', 1100, 1000)).toEqual({ row: 'a', recheckAt: NaN })
  })
})

// ---- hover intent: from a lesson row to its card's play button ------------------------------------

const LESSONS = stageLessons()
/** each unit's lessons (ids), in order, as the units list shows them */
const UNIT_IDS: string[][] = []
for (const l of LESSONS) {
  const last = UNIT_IDS[UNIT_IDS.length - 1]
  if (last && LESSONS.find((m) => m.id === last[0])?.unitId === l.unitId) last.push(l.id)
  else UNIT_IDS.push([l.id])
}

/** The list's rows with a unit's block held (measured in the browser, Nov 28): their left and right, and each row's top and bottom. */
interface RowsOnScreen {
  left: number
  right: number
  rows: [number, number][]
}

const ROWS_1440: RowsOnScreen = { left: 142, right: 733, rows: [255, 299, 343, 387, 431].map((t): [number, number] => [t, t + 44]) }
/** (measured Nov 29, Unit 1 held at 1280x800) */
const ROWS_1280: RowsOnScreen = { left: 123, right: 650, rows: [248, 292, 336, 380, 424].map((t): [number, number] => [t, t + 44]) }
const ROWS_1024_U1: RowsOnScreen = { left: 91, right: 516, rows: [235, 279, 323, 367, 411].map((t): [number, number] => [t, t + 44]) }
const ROWS_1024_U2: RowsOnScreen = {
  left: 91,
  right: 516,
  rows: [
    [235, 279],
    [279, 323],
    [323, 367],
    [367, 428],
    [428, 472],
  ],
}

/**
 * The units array as the engine draws it (engine.ts computePoses, each frame): every card's quad as
 * drawn and where it rests (what a resting mouse picks, the topmost first), and where an open card
 * is growing to; each card's opening and the array's slide to the active row's card spring as the
 * engine's do (CARD_SPRING, SHIFT_SPRING), from `card` open and the array slid to it.
 */
class ArrayOnPage {
  readonly n = LESSONS.length
  readonly slots = cardSlots(LESSONS.map((l) => l.unitId))
  readonly poser = new CardPoser(this.slots)
  readonly open = new Float64Array(this.n)
  readonly openV = new Float64Array(this.n)
  readonly shift = [0]
  readonly shiftV = [0]
  readonly quads = new Float64Array(this.n * 8)
  readonly restQuads = new Float64Array(this.n * 8)
  readonly fullQuads = new Float64Array(this.n * 8)
  readonly fullOk = new Uint8Array(this.n)
  restOrder: number[] = []
  readonly vp: Viewport
  readonly zone: Rect
  private readonly input: Parameters<CardPoser['compute']>[0]

  constructor(vp: Viewport, card: number) {
    this.vp = vp
    const v = configVector(STAGE_PRESETS.array)
    const facing = CONFIG_FIELDS.indexOf('facing')
    const ends = facingEnds(
      v.map((x) => (1 - v[facing]) * x),
      v,
    )
    this.open[card] = 1
    this.shift[0] = this.slots.pos[card]
    this.zone = arrayKeepZone(vp, focusMargins(vp), 8)
    const rest = ends.rest ? fitShape({ ...ends.rest }, vp) : null
    const faced = ends.faced ? fitShape({ ...ends.faced }, vp) : null
    const motion = { ringPhase: 0, twistPhase: 0.3, yaw: 0, pitchOffset: 0 }
    this.input = { shape: fitShape(ringShape(v), vp), motion, frame: arrayFrame(vp), open: this.open, emph: new Float64Array(this.n).fill(1), shift: this.shift[0], rest, faced, keepArray: { vp, zone: this.zone } }
    this.pose(Infinity)
  }

  /** The cards' poses this frame (`dt`: seconds since the last one). */
  pose(dt: number): void {
    this.input.shift = this.shift[0]
    this.poser.compute(this.input, dt)
    for (let i = 0; i < this.n; i++) {
      expect(cardQuad(this.poser.poses[i], this.vp, this.quads, i * 8)).toBe(true)
      expect(cardQuad(this.poser.bases[i], this.vp, this.restQuads, i * 8)).toBe(true)
      this.fullOk[i] = this.poser.fullOk[i] && cardQuad(this.poser.full[i], this.vp, this.fullQuads, i * 8) ? 1 : 0
    }
    this.restOrder = Array.from({ length: this.n }, (_, i) => i).sort((a, b) => this.poser.bases[b].p[2] - this.poser.bases[a].p[2])
  }

  /** After a frame: `card` opens and the others close, and the array slides to it unless `holdShift` (a card the mouse opened there). */
  step(dt: number, card: number, holdShift: boolean): void {
    for (let i = 0; i < this.n; i++) stepSpring(this.open, this.openV, i, i === card ? 1 : 0, dt, CARD_SPRING)
    if (!holdShift) stepSpring(this.shift, this.shiftV, 0, this.slots.pos[card], dt, SHIFT_SPRING)
  }

  /** As engine.ts openCardBox: `card`'s box as drawn and where it is growing to, in `out`; false while it is (nearly) closed. */
  openBox(card: number, out: Rect): boolean {
    if (card < 0 || !(this.open[card] > 0.02)) return false
    quadBounds(this.quads, out, card * 8)
    if (this.fullOk[card]) {
      const f = quadBounds(this.fullQuads, undefined, card * 8)
      const right = Math.max(out.left + out.width, f.left + f.width)
      const bottom = Math.max(out.top + out.height, f.top + f.height)
      out.left = Math.min(out.left, f.left)
      out.top = Math.min(out.top, f.top)
      out.width = right - out.left
      out.height = bottom - out.top
    }
    return true
  }
}

/**
 * The units array with `card` open (a lesson row's, the array slid to it, kept right of the text
 * column): each card's quad as drawn and where it rests, the open card's box, and its play button's
 * middle (cardOverlay: its padding and half its disc in from the bottom left).
 */
function arrayScene(vp: Viewport, card: number) {
  const a = new ArrayOnPage(vp, card)
  const { n, quads, restQuads, restOrder, zone } = a
  const box = quadBounds(quads, undefined, card * 8)
  const o = card * 8
  const w = Math.hypot(quads[o + 2] - quads[o], quads[o + 3] - quads[o + 1])
  const h = Math.hypot(quads[o + 6] - quads[o], quads[o + 7] - quads[o + 1])
  const m = overlayMetrics(w)
  const u = (m.pad + m.disc / 2) / w
  const s = (m.pad + m.disc / 2) / h
  const at = (k: number) => (1 - u) * (1 - s) * quads[o + k] + u * (1 - s) * quads[o + 2 + k] + u * s * quads[o + 4 + k] + (1 - u) * s * quads[o + 6 + k]
  const play: [number, number] = [Math.round(at(0)), Math.round(at(1))]
  return { vp, n, card, quads, restQuads, restOrder, box, play, zone }
}

type Scene = ReturnType<typeof arrayScene>
interface Move {
  t: number
  x: number
  y: number
}

/** The mouse's way, `steps` moves over `ms`: straight, eased like a hand (minimum jerk), or bowed up a little. */
function pathTo(shape: 'straight' | 'eased' | 'bowed', from: [number, number], to: [number, number], steps = 30, ms = 1000): Move[] {
  const out: Move[] = []
  for (let k = 1; k <= steps; k++) {
    const t = k / steps
    const s = shape === 'eased' ? 10 * t ** 3 - 15 * t ** 4 + 6 * t ** 5 : t
    const x = from[0] + (to[0] - from[0]) * s
    let y = from[1] + (to[1] - from[1]) * s
    if (shape === 'bowed') y -= Math.sin(Math.PI * s) * 0.12 * Math.hypot(to[0] - from[0], to[1] - from[1])
    out.push({ t: t * ms, x: Math.round(x), y: Math.round(y) })
  }
  return out
}

/**
 * The mouse's way sagging below the straight line (at right angles to it, at most `amount` of its
 * length half way), `steps` moves over `ms`, straight or eased like a hand.
 */
function saggingTo(from: [number, number], to: [number, number], amount: number, eased: boolean, steps = 60, ms = 1000): Move[] {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1])
  const nx = -(to[1] - from[1]) / len
  const ny = (to[0] - from[0]) / len
  return pathTo(eased ? 'eased' : 'straight', from, to, steps, ms).map((p, k) => {
    const t = (k + 1) / steps
    const s = eased ? 10 * t ** 3 - 15 * t ** 4 + 6 * t ** 5 : t
    const off = Math.sin(Math.PI * s) * amount * len
    return { t: p.t, x: Math.round(from[0] + (to[0] - from[0]) * s + nx * off), y: Math.round(from[1] + (to[1] - from[1]) * s + ny * off) }
  })
}

/** Where the mouse rests on a row before it sets off: a little right of the row's middle. */
function onRow(layout: RowsOnScreen, row: number): [number, number] {
  return [Math.round(layout.left + (layout.right - layout.left) * 0.55), (layout.rows[row][0] + layout.rows[row][1]) / 2]
}

/**
 * The units list and the engine together, as on the page, while the mouse moves through `moves`
 * after resting on row `start` of `unit` (at `startAt`, its card open in `scene`): the list's hover
 * as useActiveLesson does it on each move (the list's rows across the screen as `layout` has them),
 * the engine's hover in the array as it does it every frame (60 a second), and the active row (the
 * card the mouse opened in the array, else the hovered row, else the scroll's: the unit's first).
 * The array slides to the active row's card and opens it as the engine does (ArrayOnPage), so the
 * open card's box the list and the engine look at moves as on the page. `intent` false: the rules
 * before hover intent. Returns each active row in turn and when it took over (ms), and the lesson a
 * click where the mouse ends opens (the open card as drawn there, the array not having slid to
 * another row's card).
 */
function hoverJourney(scene: Scene, layout: RowsOnScreen, unit: string[], start: number, moves: Move[], intent = true, restMs = 400, startAt = onRow(layout, start)) {
  const rowAt = (x: number, y: number) => {
    if (x < layout.left || x > layout.right) return null
    const k = layout.rows.findIndex(([t, b]) => y >= t && y < b)
    return k >= 0 ? unit[k] : null
  }
  const scrolled = unit[0]
  const array = new ArrayOnPage(scene.vp, scene.card)
  // the list
  const listTrail = newPointerTrail()
  const span = { left: layout.left, right: layout.right }
  const list = { hovered: unit[start] as string | null, travelledAt: -Infinity, walking: false, recheckAt: NaN, under: null as string | null, x: 0, right: 0 }
  // the engine
  const engineTrail = newPointerTrail()
  const hover = newHoverState()
  const tmp: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const boxNow: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const activeId = () => (hover.open >= 0 ? LESSONS[hover.open].id : (list.hovered ?? scrolled))
  const shown = () => (hover.open >= 0 ? hover.open : cardOf(activeId()))
  const openBox = () => (array.openBox(shown(), boxNow) ? boxNow : null)
  const pointer = { x: startAt[0], y: startAt[1] }
  pushPointer(listTrail, startAt[0], startAt[1], -1300)
  pushPointer(engineTrail, startAt[0], startAt[1], -1300)

  const decide = (now: number) => {
    const next = hoverAfterMove(list.under, list.hovered, list.x, list.right)
    const r = intent ? rowAfterMove(next, list.hovered, now, list.travelledAt) : { row: next, recheckAt: NaN }
    list.recheckAt = r.recheckAt
    list.hovered = r.row
  }
  const onMove = (now: number, x: number, y: number) => {
    pointer.x = x
    pointer.y = y
    pushPointer(listTrail, x, y, now)
    pushPointer(engineTrail, x, y, now)
    list.under = rowAt(x, y)
    list.x = x
    list.right = layout.right
    const before = list.hovered
    if (!intent || before === null) {
      list.walking = false
      decide(now)
      return
    }
    const along = movesAlongList(listTrail, now, span)
    const course = courseFor(listTrail, now, openBox(), span, list.walking && along)
    list.travelledAt = travelledAfterMove(list.travelledAt, course, now)
    decide(now)
    list.walking = walkingAfterMove(list.walking, along, course, list.hovered !== before)
  }
  const restingAt = (x: number, y: number) => {
    for (const i of array.restOrder) if (quadContains(array.restQuads, x, y, i * 8)) return i
    return -1
  }
  const frame = (now: number) => {
    if (Number.isFinite(list.recheckAt) && now >= list.recheckAt) decide(now)
    array.pose(1 / 60)
    // over the list's text the ring is not picked; in the array the open card as drawn comes first
    const active = rowAt(pointer.x, pointer.y) === null
    let under = active ? restingAt(pointer.x, pointer.y) : -1
    const card = shown()
    if (active && array.open[card] > 0.02 && quadContains(array.quads, pointer.x, pointer.y, card * 8)) under = card
    const b = hover.open >= 0 ? quadBounds(array.quads, tmp, hover.open * 8) : null
    const inside = b !== null && pointer.x >= b.left - 10 && pointer.x <= b.left + b.width + 10 && pointer.y >= b.top - 10 && pointer.y <= b.top + b.height + 10
    const input: HoverInput = {
      now,
      active,
      inside: true,
      intent: true,
      x: pointer.x,
      y: pointer.y,
      under,
      overOpen: keepsOpen(hover.open, under, inside),
      holding: false,
      canOpen: (c) => hoverAllowed(1, array.zone, quadBounds(array.restQuads, tmp, c * 8)),
      travelling: intent && active && travels(engineTrail, now, openBox(), true),
      dwellMs: intent ? HOVER_INTENT.switchMs : HOVER.dwellMs,
    }
    stepHover(hover, input)
    array.step(1 / 60, shown(), hover.open >= 0)
  }

  const actives: string[] = []
  const times: number[] = []
  const note = (t: number) => {
    const now = activeId()
    if (actives[actives.length - 1] === now) return
    actives.push(now)
    times.push(t)
  }
  note(0)
  const end = (moves[moves.length - 1]?.t ?? 0) + restMs
  let m = 0
  for (let f = 0; f * (1000 / 60) <= end; f++) {
    const now = f * (1000 / 60)
    while (m < moves.length && moves[m].t <= now) {
      onMove(moves[m].t, moves[m].x, moves[m].y)
      note(moves[m].t)
      m++
    }
    frame(now)
    note(now)
  }
  const card = shown()
  const clicked = actives.length === 1 && quadContains(array.quads, pointer.x, pointer.y, card * 8) ? LESSONS[card].id : null
  return { actives, times, clicked }
}

const short = (id: string | null) => (id ?? 'none').split('.').pop()
const cardOf = (id: string) => LESSONS.findIndex((l) => l.id === id)

describe('hover intent: from a lesson row to its card’s play button', () => {
  // (screen, rows, unit, row): Lessons 1.2, 1.4, 1.5 and 2.3, as checked in the browser
  const CASES: [Viewport, RowsOnScreen, number, number][] = [
    [{ width: 1440, height: 900 }, ROWS_1440, 0, 1],
    [{ width: 1440, height: 900 }, ROWS_1440, 0, 3],
    [{ width: 1440, height: 900 }, ROWS_1440, 0, 4],
    [{ width: 1440, height: 900 }, ROWS_1440, 1, 2],
    [{ width: 1024, height: 768 }, ROWS_1024_U1, 0, 1],
    [{ width: 1024, height: 768 }, ROWS_1024_U1, 0, 3],
    [{ width: 1024, height: 768 }, ROWS_1024_U1, 0, 4],
    [{ width: 1024, height: 768 }, ROWS_1024_U2, 1, 2],
  ]

  it('keeps the hovered row and its card active all the way, so the click opens that lesson (30 moves, straight, eased or bowed, over one or two seconds)', () => {
    for (const [vp, layout, u, row] of CASES) {
      const unit = UNIT_IDS[u]
      const scene = arrayScene(vp, cardOf(unit[row]))
      for (const shape of ['straight', 'eased', 'bowed'] as const) {
        for (const ms of [1000, 2000]) {
          const run = hoverJourney(scene, layout, unit, row, pathTo(shape, onRow(layout, row), scene.play, 30, ms))
          const at = `${vp.width}x${vp.height}, Lesson ${u + 1}.${row + 1}, ${shape} over ${ms} ms to (${scene.play.join(', ')})`
          expect(run.actives.map(short), at).toEqual([short(unit[row])])
          expect(short(run.clicked), at).toBe(short(unit[row]))
        }
      }
    }
  })

  it('keeps it too when the way sags below the straight line (up to 10% of its length), from 30% or 55% along any row of Unit 1 and the rows above, at 1440, 1280 and 1024', () => {
    // in the browser (Nov 29) a way sagging 10% from 55% along, or 8% from 30%, opened the next lesson
    // when only a way reaching the card's box itself counted as heading for it
    const all: [Viewport, RowsOnScreen, number, number][] = [...CASES]
    for (const [vp, layout] of [
      [{ width: 1440, height: 900 }, ROWS_1440],
      [{ width: 1280, height: 800 }, ROWS_1280],
      [{ width: 1024, height: 768 }, ROWS_1024_U1],
    ] as const) {
      for (let row = 0; row < 5; row++) if (!all.some(([v, l, u, r]) => v.width === vp.width && l === layout && u === 0 && r === row)) all.push([vp, layout, 0, row])
    }
    for (const [vp, layout, u, row] of all) {
      const unit = UNIT_IDS[u]
      const scene = arrayScene(vp, cardOf(unit[row]))
      const y = (layout.rows[row][0] + layout.rows[row][1]) / 2
      for (const along of [0.3, 0.55]) {
        const from: [number, number] = [Math.round(layout.left + (layout.right - layout.left) * along), y]
        for (const amount of [0.04, 0.08, 0.1]) {
          for (const eased of [false, true]) {
            const run = hoverJourney(scene, layout, unit, row, saggingTo(from, scene.play, amount, eased), true, 400, from)
            const at = `${vp.width}x${vp.height}, Lesson ${u + 1}.${row + 1} from ${Math.round(along * 100)}% along, sagging ${amount * 100}%${eased ? ', eased' : ''}`
            expect(run.actives.map(short), at).toEqual([short(unit[row])])
            expect(short(run.clicked), at).toBe(short(unit[row]))
          }
        }
      }
    }
  })

  it('fixes what the rules before it did on those paths: another row or card took over', () => {
    let changed = 0
    for (const [vp, layout, u, row] of CASES) {
      const unit = UNIT_IDS[u]
      const scene = arrayScene(vp, cardOf(unit[row]))
      if (hoverJourney(scene, layout, unit, row, pathTo('straight', onRow(layout, row), scene.play), false).actives.length > 1) changed++
    }
    expect(changed).toBeGreaterThanOrEqual(CASES.length - 2)
  })

  it('still follows the mouse down the list at once (not heading for the card)', () => {
    const unit = UNIT_IDS[0]
    const scene = arrayScene({ width: 1440, height: 900 }, cardOf(unit[0]))
    // from 1.1 straight down to 1.5 in half a second
    const moves = Array.from({ length: 15 }, (_, k) => ({ t: (k + 1) * 33, x: 400, y: 277 + Math.round(((k + 1) * 176) / 15) }))
    const run = hoverJourney(scene, ROWS_1440, unit, 0, moves, true, 50)
    expect(run.actives.map(short)).toEqual(unit.map(short))
  })

  it('lets another row take over once the mouse rests on it on its way (HOVER_INTENT.switchMs after it stops)', () => {
    const unit = UNIT_IDS[0]
    const scene = arrayScene({ width: 1440, height: 900 }, cardOf(unit[3]))
    // from 1.4 towards its card, stopping on 1.5's row, still in the text column
    const moves = pathTo('straight', onRow(ROWS_1440, 3), scene.play).filter((p) => p.y < 470 && p.x < 700)
    expect(moves[moves.length - 1].y).toBeGreaterThanOrEqual(431)
    const held = hoverJourney(scene, ROWS_1440, unit, 3, moves, true, HOVER_INTENT.switchMs - 40)
    expect(held.actives.map(short)).toEqual([short(unit[3])])
    const rested = hoverJourney(scene, ROWS_1440, unit, 3, moves, true, HOVER_INTENT.switchMs + 40)
    expect(rested.actives.map(short)).toEqual([short(unit[3]), short(unit[4])])
  })

  it('opens another card the mouse rests on in the array, a little after it stops, and none it sweeps across', () => {
    const unit = UNIT_IDS[0]
    const scene = arrayScene({ width: 1440, height: 900 }, cardOf(unit[3]))
    // a card resting below the open one, where only its own place is
    let target = -1
    let spot: [number, number] = [0, 0]
    for (const i of scene.restOrder) {
      if (i === scene.card || target >= 0) continue
      const b = quadBounds(scene.restQuads, undefined, i * 8)
      const p: [number, number] = [Math.round(b.left + b.width * 0.6), Math.round(b.top + b.height * 0.5)]
      if (p[1] < scene.box.top + scene.box.height + 30 || p[1] > 860) continue
      const top = scene.restOrder.find((j) => quadContains(scene.restQuads, p[0], p[1], j * 8))
      if (top === i && !quadContains(scene.quads, p[0], p[1], scene.card * 8)) {
        target = i
        spot = p
      }
    }
    expect(target).toBeGreaterThanOrEqual(0)
    // from the play button down to it, then resting there
    const run = hoverJourney(scene, ROWS_1440, unit, 3, pathTo('eased', scene.play, spot, 15, 400), true, HOVER_INTENT.switchMs + 150)
    expect(run.actives.map(short)).toEqual([short(unit[3]), short(LESSONS[target].id)])
    // sweeping fast down across it and on, without stopping on it: nothing opens
    const sweep = pathTo('straight', [spot[0], spot[1] - 60], [spot[0], spot[1] + 120], 10, 200)
    const fast = hoverJourney(scene, ROWS_1440, unit, 3, sweep, true, 0)
    expect(fast.actives.map(short)).toEqual([short(unit[3])])
  })

  it('lets the next row take over at once when the mouse turns from the card down the list', () => {
    const unit = UNIT_IDS[0]
    const scene = arrayScene({ width: 1440, height: 900 }, cardOf(unit[0]))
    // a nudge right on 1.1 (towards its card), then straight down through 1.2 and 1.3, 33 ms a move
    const moves: Move[] = [{ t: 33, x: 420, y: 277 }]
    for (let k = 1; k <= 6; k++) moves.push({ t: 33 + 33 * k, x: 420, y: 277 + 15 * k })
    const run = hoverJourney(scene, ROWS_1440, unit, 0, moves, true, 0)
    expect(run.actives.map(short)).toEqual(unit.slice(0, 3).map(short))
    // each row as soon as the mouse is on it, not HOVER_INTENT.switchMs after the nudge
    expect(travelledAfterMove(100, 'away', 150)).toBe(-Infinity)
    expect(travelledAfterMove(100, 'towards', 150)).toBe(150)
    expect(travelledAfterMove(100, 'unsure', 150)).toBe(100)
  })
})

describe('hover intent: down and up the list, anywhere along the rows', () => {
  const SCREENS: [Viewport, RowsOnScreen][] = [
    [{ width: 1440, height: 900 }, ROWS_1440],
    [{ width: 1280, height: 800 }, ROWS_1280],
    [{ width: 1024, height: 768 }, ROWS_1024_U1],
  ]
  // how far along the rows the walk sets off, and how far it drifts sideways over the walk (px);
  // among them the walks found to keep 1.1 or skip 1.2 (Nov 29): 92% at 1440 (x 686), 90% at 1280
  // (597) and 1024 (474) drifting 30 px right, 85% drifting 30 px, and 96% straight down
  const ALONG = [0.3, 0.45, 0.6, 0.75, 0.85, 0.9, 0.92, 0.96]
  const DRIFT = [-40, -30, -20, -10, 0, 10, 20, 30, 40]
  const mid = (layout: RowsOnScreen, k: number) => (layout.rows[k][0] + layout.rows[k][1]) / 2

  /**
   * The mouse walking the list from the middle of row `from` to the middle of row `to` in 15 moves
   * of 33 ms (half a second, from `t0`), setting off `along` of the way along the rows and drifting
   * `drift` px sideways, kept on the rows (2 px in from their ends).
   */
  function listWalk(layout: RowsOnScreen, from: number, to: number, along: number, drift: number, t0: number) {
    const x0 = Math.min(Math.max(Math.round(layout.left + (layout.right - layout.left) * along), layout.left + 2 + Math.max(0, -drift)), layout.right - 2 - Math.max(0, drift))
    const y0 = mid(layout, from)
    const y1 = mid(layout, to)
    const start: [number, number] = [x0, y0]
    const moves: Move[] = Array.from({ length: 15 }, (_, k) => ({ t: t0 + 33 * (k + 1), x: Math.round(x0 + (drift * (k + 1)) / 15), y: Math.round(y0 + ((y1 - y0) * (k + 1)) / 15) }))
    return { start, moves }
  }

  /** A short move towards the open card's play button ending at `at`: 18 px in three moves of 16 ms, from where it returns as `from`. */
  function nudge(scene: Scene, at: [number, number]) {
    const d = Math.hypot(scene.play[0] - at[0], scene.play[1] - at[1])
    const ux = (scene.play[0] - at[0]) / d
    const uy = (scene.play[1] - at[1]) / d
    const from: [number, number] = [Math.round(at[0] - 18 * ux), Math.round(at[1] - 18 * uy)]
    const moves: Move[] = [1, 2, 3].map((k) => ({ t: 16 * k, x: Math.round(at[0] - (18 - 6 * k) * ux), y: Math.round(at[1] - (18 - 6 * k) * uy) }))
    return { from, moves }
  }

  /**
   * The mouse walking the list from row `from` to row `to` of Unit 1 (15 moves of 33 ms, `along`,
   * `drift`), resting on the first row or just arrived there heading for its card: every row in
   * turn becomes active, each on the move that reaches it (just after heading for the card, by the
   * next move). The array slides each row's card into place as the row takes over (hoverJourney).
   */
  function walkTakesEachRow(vp: Viewport, layout: RowsOnScreen, from: number, to: number, along: number, drift: number, arrive: 'resting' | 'from its card') {
    const unit = UNIT_IDS[0]
    const scene = arrayScene(vp, cardOf(unit[from]))
    const step = from < to ? 1 : -1
    const rows: number[] = []
    for (let k = from; k !== to + step; k += step) rows.push(k)
    const order = rows.map((k) => short(unit[k]))
    const t0 = arrive === 'resting' ? 0 : 48
    const walk = listWalk(layout, from, to, along, drift, t0)
    let startAt = walk.start
    let moves = walk.moves
    if (arrive === 'from its card') {
      const n = nudge(scene, walk.start)
      const trail = newPointerTrail()
      pushPointer(trail, n.from[0], n.from[1], -1300)
      for (const m of n.moves) pushPointer(trail, m.x, m.y, m.t)
      expect(courseFor(trail, t0, scene.box, { left: layout.left, right: layout.right })).toBe('towards')
      startAt = n.from
      moves = [...n.moves, ...walk.moves]
    }
    const at = `${vp.width}x${vp.height}, ${short(unit[from])} to ${short(unit[to])} from x ${walk.start[0]} (${Math.round(along * 100)}% along), drifting ${drift} px, ${arrive}`
    const run = hoverJourney(scene, layout, unit, from, moves, true, 50, startAt)
    expect(run.actives.map(short), at).toEqual(order)
    // as soon as the mouse is on the row; just after heading for the card, by the next move
    for (let k = 1; k < rows.length; k++) {
      const row = layout.rows[rows[k]]
      const reached = walk.moves.find((m) => m.y >= row[0] && m.y < row[1])
      expect(reached, at).toBeDefined()
      expect(run.times[k] - (reached?.t ?? 0), `${at}: ${order[k]}`).toBeLessThanOrEqual(arrive === 'resting' ? 0 : 33)
    }
  }

  it('makes each row active in turn as the mouse reaches it, walking down or up anywhere along the rows (30% to 96%) and drifting up to 40 px either way, at 1440, 1280 and 1024', () => {
    let walks = 0
    for (const [vp, layout] of SCREENS) {
      for (const [from, to] of [
        [0, 4],
        [4, 0],
      ]) {
        for (const along of ALONG) {
          for (const drift of DRIFT) {
            for (const arrive of ['resting', 'from its card'] as const) {
              walkTakesEachRow(vp, layout, from, to, along, drift, arrive)
              walks++
            }
          }
        }
      }
    }
    expect(walks).toBe(SCREENS.length * 2 * ALONG.length * DRIFT.length * 2)
  })

  it('does so walking up past cards sliding into place: from 1.5 to 1.1 near the right end of the rows at 1280, drifting right (the array slides each row’s card in above and to the right)', () => {
    // found in the browser (Nov 29): 1.1 took over about 220 ms after the mouse reached it, as the
    // way up and to the right crossed 1.2's card sliding into place (705, 85, 394, 242)
    for (const along of [0.85, 0.92, 0.96]) {
      for (const drift of [20, 30, 40]) {
        for (const arrive of ['resting', 'from its card'] as const) walkTakesEachRow({ width: 1280, height: 800 }, ROWS_1280, 4, 0, along, drift, arrive)
      }
    }
  })

  it('does so walking two rows (1.1 to 1.3, 1.2 to 1.4, and back up from 1.4 and 1.5), drifting up to 40 px either way going up and up to 20 px going down', () => {
    // (a walk down drifting further towards the card over two rows, from the right end of the rows,
    // is on its way to the card's box: hoverIntent.test.ts)
    let walks = 0
    for (const [vp, layout] of SCREENS) {
      for (const [from, to] of [
        [0, 2],
        [1, 3],
        [3, 1],
        [4, 2],
      ]) {
        for (const along of [0.3, 0.6, 0.85, 0.92, 0.96]) {
          for (const drift of from < to ? [-40, -20, 0, 20] : [-40, -20, 0, 20, 30, 40]) {
            for (const arrive of ['resting', 'from its card'] as const) {
              walkTakesEachRow(vp, layout, from, to, along, drift, arrive)
              walks++
            }
          }
        }
      }
    }
    expect(walks).toBe(SCREENS.length * 5 * (2 * 4 + 2 * 6) * 2)
  })

  it('does so one row at a time, down or up, drifting up to 10 px either way', () => {
    for (const [vp, layout] of SCREENS) {
      for (let k = 0; k < 4; k++) {
        for (const [from, to] of [
          [k, k + 1],
          [k + 1, k],
        ]) {
          for (const along of [0.3, 0.6, 0.85, 0.96]) for (const drift of [-10, 0, 10]) walkTakesEachRow(vp, layout, from, to, along, drift, 'resting')
        }
      }
    }
  })

  it('knows the mouse walks the list once a move along it has brought it onto another row, until it turns or rests', () => {
    // a move along the list, away from the card, onto another row: walking
    expect(walkingAfterMove(false, true, 'away', true)).toBe(true)
    // the same move still on the row it set off from, or held there heading for the card: not yet
    expect(walkingAfterMove(false, true, 'away', false)).toBe(false)
    expect(walkingAfterMove(false, true, 'towards', false)).toBe(false)
    // walking on along the list, onto another row or not
    expect(walkingAfterMove(true, true, 'away', false)).toBe(true)
    expect(walkingAfterMove(true, true, 'away', true)).toBe(true)
    // turning (not along the list) or resting ends it
    expect(walkingAfterMove(true, false, 'towards', false)).toBe(false)
    expect(walkingAfterMove(true, false, 'unsure', false)).toBe(false)
    // onto another row not along the list (off the rows, sideways): not walking
    expect(walkingAfterMove(false, false, 'away', true)).toBe(false)
  })
})
