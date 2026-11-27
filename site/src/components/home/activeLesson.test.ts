/**
 * The active lesson in the units list (useActiveLesson): the row nearest the reading line, among
 * rows inside the reading band, none while the list is out of view; a hovered row only after the
 * mouse really moves; nothing while the units section does not hold the ring by itself; and on the
 * home page every row, the last one included, takes its turn on the reading line before the browse
 * section's setting starts to blend in.
 */
import { describe, expect, it } from 'vitest'
import { activeRow, centreRow, nearestRow, pastLastRow, READING_BAND, READING_LINE, realMove } from './activeLesson'
import { BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from '../stage/presets'
import { sectionHolds } from '../stage/stageMath'

const vh = 900
const band = { top: vh * READING_BAND.top, bottom: vh * READING_BAND.bottom }
const line = vh * READING_LINE
/** Rows 44 px tall, one after another from `top`. */
const rows = (top: number, n = 5) => Array.from({ length: n }, (_, i) => ({ id: `l${i}`, top: top + i * 44, bottom: top + (i + 1) * 44 }))

describe('the row the reading line makes active', () => {
  it('is the one whose middle is nearest the reading line', () => {
    expect(nearestRow(rows(line - 22 - 88), line, band)).toBe('l2')
    expect(nearestRow(rows(line - 10), line, band)).toBe('l0')
  })

  it('moves one row at a time as the list scrolls, in order', () => {
    const seen: string[] = []
    for (let top = vh; top > -400; top -= 4) {
      const id = nearestRow(rows(top), line, band)
      if (id && seen[seen.length - 1] !== id) seen.push(id)
    }
    expect(seen).toEqual(['l0', 'l1', 'l2', 'l3', 'l4'])
  })

  it('is none while the list is out of the reading band, or has no rows', () => {
    expect(nearestRow(rows(vh * 0.95), line, band)).toBeNull()
    expect(nearestRow(rows(-500), line, band)).toBeNull()
    expect(nearestRow([], line, band)).toBeNull()
    expect(nearestRow([{ id: 'flat', top: 400, bottom: 400 }], line, band)).toBeNull()
  })
})

describe('past the end of the list (the Units page down to its footer)', () => {
  it('knows when the list has scrolled past its last row', () => {
    expect(pastLastRow(rows(-400), band.top)).toBe(true)
    expect(pastLastRow(rows(line), band.top)).toBe(false)
    expect(pastLastRow(rows(vh), band.top)).toBe(false)
    expect(pastLastRow([], band.top)).toBe(false)
  })

  it('keeps the array where the last row left it, closed, never sliding back to the first unit', () => {
    let centre: string | null = null
    const seen: (string | null)[] = []
    for (let top = vh; top > -900; top -= 4) {
      const at = rows(top)
      const sources = { hovered: null, focused: null, scrolled: nearestRow(at, line, band), past: pastLastRow(at, band.top) }
      centre = centreRow(sources, centre)
      if (seen[seen.length - 1] !== centre) seen.push(centre)
      // past the end no row is active (none is on the reading line), its card closed
      if (sources.past) expect(activeRow(sources, true)).toBeNull()
    }
    // none before the list reaches the reading band, then each row in turn, and the last one stays
    expect(seen).toEqual([null, 'l0', 'l1', 'l2', 'l3', 'l4'])
    // above the list (scrolling back up to the page's top) the array goes back to its start
    expect(centreRow({ hovered: null, focused: null, scrolled: null, past: false }, 'l4')).toBeNull()
  })
})

describe('the last rows of the units list on the home page', () => {
  /**
   * The units list's last four lesson rows (page top, height) and the browse section's top, as the
   * home page lays them out (measured in the browser, Nov 27), for each screen.
   */
  const LAYOUTS: Record<string, { vh: number; rows: [number, number][]; browse: number }> = {
    '1440x900': { vh: 900, rows: [[2820, 44], [2864, 44], [2908, 44], [2952, 44]], browse: 3307 },
    '1280x720': { vh: 720, rows: [[2611, 44], [2655, 44], [2699, 44], [2743, 44]], browse: 3064 },
    '1920x1080': { vh: 1080, rows: [[3091, 44], [3135, 44], [3179, 44], [3223, 44]], browse: 3645 },
    '1024x768': { vh: 768, rows: [[2581, 44], [2625, 44], [2669, 61], [2730, 61]], browse: 3039 },
    '900x900': { vh: 900, rows: [[2580, 44], [2624, 44], [2668, 44], [2712, 59]], browse: 3015 },
    '414x896': { vh: 896, rows: [[2408, 44], [2452, 44], [2496, 54], [2551, 54]], browse: 2789 },
    '375x812': { vh: 812, rows: [[2366, 44], [2410, 44], [2454, 54], [2508, 54]], browse: 2735 },
    '375x667': { vh: 667, rows: [[2221, 44], [2265, 44], [2309, 54], [2363, 54]], browse: 2579 },
    '320x568': { vh: 568, rows: [[2157, 44], [2201, 44], [2245, 76], [2321, 76]], browse: 2544 },
  }

  it('each takes its turn on the reading line while the units section still holds the ring, the last one included', () => {
    for (const [name, { vh: h, rows: boxes, browse }] of Object.entries(LAYOUTS)) {
      const ids = boxes.map((_, i) => `row${i}`)
      const turns = new Map<string, number>()
      for (let y = browse - 2 * h; y <= browse; y++) {
        const triggers = [
          { top: boxes[0][0] - 1600 - y, order: 0, config: STAGE_PRESETS.array, ...UNITS_SECTION },
          { top: browse - y, order: 1, config: STAGE_PRESETS.browse, ...BROWSE_SECTION },
        ]
        if (!sectionHolds(triggers, 0, h)) continue
        const at = boxes.map(([top, height], i) => ({ id: ids[i], top: top - y, bottom: top + height - y }))
        const id = nearestRow(at, h * READING_LINE, { top: h * READING_BAND.top, bottom: h * READING_BAND.bottom })
        if (id) turns.set(id, (turns.get(id) ?? 0) + 1)
      }
      // every row is active for a good stretch of scroll (px) before the browse section starts to blend in
      for (const id of ids) expect(turns.get(id) ?? 0, `${name}: ${id}`).toBeGreaterThanOrEqual(40)
    }
  })
})

describe('which source wins', () => {
  it('is the hovered row, then the focused one, then the reading line’s', () => {
    expect(activeRow({ hovered: 'a', focused: 'b', scrolled: 'c' }, true)).toBe('a')
    expect(activeRow({ hovered: null, focused: 'b', scrolled: 'c' }, true)).toBe('b')
    expect(activeRow({ hovered: null, focused: null, scrolled: 'c' }, true)).toBe('c')
  })

  it('is none while the section does not hold the ring (the next section blending in), whatever the sources say', () => {
    expect(activeRow({ hovered: 'a', focused: 'b', scrolled: 'c' }, false)).toBeNull()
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
})
