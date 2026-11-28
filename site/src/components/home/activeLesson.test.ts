/**
 * The active lesson in the units list (useActiveLesson): each unit's block held below the header
 * while its lessons take turns, a stretch of scroll each (trackRow), the next unit's first lesson
 * taking over half way between two holds; a hovered card or row only after the mouse really
 * moves; nothing while the units section does not hold the ring by itself; and on the home page
 * every lesson, the last one included, has its full stretch before the browse section's setting
 * starts to blend in.
 */
import { describe, expect, it } from 'vitest'
import { activeRow, centreRow, hoverAfterMove, READING_BAND, READING_LINE, realMove, trackRow, type UnitTrack } from './activeLesson'
import { BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from '../stage/presets'
import { sectionHolds } from '../stage/stageMath'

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
})
