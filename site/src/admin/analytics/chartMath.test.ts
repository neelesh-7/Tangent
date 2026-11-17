import { describe, expect, it } from 'vitest'
import {
  EMPTY,
  allHidden,
  areaPath,
  fmtCount,
  fmtDay,
  fmtDuration,
  fmtHour,
  fmtPct,
  funnel,
  levelsOfBands,
  linePath,
  linePoints,
  nearestIndex,
  niceScale,
  reachCurve,
  reachLabel,
  share,
  sparseTicks,
  suppress,
} from './chartMath'

describe('scales and paths', () => {
  it('niceScale picks a clean top and steps of 1, 2 or 5', () => {
    expect(niceScale(0)).toEqual({ top: 1, step: 1, values: [0, 1] })
    expect(niceScale(4)).toEqual({ top: 4, step: 1, values: [0, 1, 2, 3, 4] })
    expect(niceScale(17)).toEqual({ top: 20, step: 5, values: [0, 5, 10, 15, 20] })
    expect(niceScale(1234).top).toBe(1500)
    expect(niceScale(1234).step).toBe(500)
    expect(niceScale(Number.NaN).top).toBe(1)
  })

  it('linePoints, linePath and areaPath', () => {
    const pts = linePoints([0, 5, 10], 10, 100, 50)
    expect(pts).toEqual([
      [0, 50],
      [50, 25],
      [100, 0],
    ])
    expect(linePath(pts)).toBe('M0 50 L50 25 L100 0')
    expect(areaPath(pts, 50)).toBe('M0 50 L50 25 L100 0 L100 50 L0 50 Z')
    expect(linePoints([3], 10, 100, 50)).toEqual([[50, 35]])
    expect(linePoints([20], 10, 100, 50)).toEqual([[50, 0]]) // clamped to the top
    expect(areaPath([], 50)).toBe('')
  })

  it('nearestIndex snaps to the closest point', () => {
    expect(nearestIndex(0, 1000, 30)).toBe(0)
    expect(nearestIndex(1000, 1000, 30)).toBe(29)
    expect(nearestIndex(500, 1000, 3)).toBe(1)
    expect(nearestIndex(-5, 1000, 3)).toBe(0)
    expect(nearestIndex(400, 1000, 1)).toBe(0)
  })

  it('sparseTicks keeps the first and last label', () => {
    expect(sparseTicks(0)).toEqual([])
    expect(sparseTicks(3)).toEqual([0, 1, 2])
    const t = sparseTicks(30)
    expect(t[0]).toBe(0)
    expect(t.at(-1)).toBe(29)
    expect(t.length).toBeLessThanOrEqual(6)
    expect(sparseTicks(400).at(-1)).toBe(399)
    // "Answered 10" and "Finished" (12 points, steps of 2) used to sit side by side
    expect(sparseTicks(12, 7)).toEqual([0, 2, 4, 6, 8, 11])
    for (let n = 2; n <= 120; n++) {
      const ticks = sparseTicks(n, 7)
      if (n > 7) expect((ticks.at(-1) ?? 0) - (ticks.at(-2) ?? 0), String(n)).toBeGreaterThan(1)
    }
  })
})

describe('reach, funnel and spreads', () => {
  it('reachCurve never rises, even when a bucket was skipped', () => {
    // 10 started, 8 got to 10 %, nobody sent 20 %, 6 reached 30 %, 2 reached 40 %
    expect(reachCurve([10, 8, 0, 6, 2])).toEqual([10, 8, 6, 6, 2])
    expect(reachCurve([])).toEqual([])
  })

  it('funnel gives the share of the first step and of the step before', () => {
    expect(
      funnel([
        { label: 'Visited', value: 200 },
        { label: 'Opened a lesson', value: 100 },
        { label: 'Played a video', value: 80 },
      ]),
    ).toEqual([
      { label: 'Visited', value: 200, ofFirst: 1, ofPrev: null },
      { label: 'Opened a lesson', value: 100, ofFirst: 0.5, ofPrev: 0.5 },
      { label: 'Played a video', value: 80, ofFirst: 0.4, ofPrev: 0.8 },
    ])
    expect(
      funnel([
        { label: 'Visited', value: 0 },
        { label: 'Next', value: 0 },
      ])[1],
    ).toMatchObject({ ofFirst: null, ofPrev: null })
    expect(share(1, 0)).toBeNull()
  })

  it('suppress hides a whole spread when any cell holds 1 to 4, as the server does', () => {
    const hidden = (n: number) => Array<null>(n).fill(null)
    expect(suppress([1, 2, 1])).toEqual(hidden(3))
    expect(suppress([0, 6, 0])).toEqual([0, 6, 0])
    expect(suppress([5, 5])).toEqual([5, 5])
    expect(suppress([0, 6, 2, 7])).toEqual(hidden(4))
    expect(suppress([3, 4, 9])).toEqual(hidden(3))
    expect(suppress([0, 0, 0])).toEqual([0, 0, 0]) // nothing counted, nothing to hide
    // the cases the old rule gave away: with "finished 12" shown, two hidden cells adding up to 2 were each 1
    expect(suppress([1, 1, 10, 0, 0, 0, 0])).toEqual(hidden(7))
    expect(suppress([20, 1, 1, 1, 0])).toEqual(hidden(5))
    // partly hidden already (an older server): hidden whole
    expect(suppress([null, 6, 0])).toEqual(hidden(3))
    expect(allHidden([null, null])).toBe(true)
    expect(allHidden([null, 0])).toBe(false)
    expect(allHidden([])).toBe(false)
  })

  it('suppress never leaves a cell that the shown ones and the total could pin down', () => {
    // every spread of up to 4 cells with values 0 to 7: either all shown, or all hidden
    for (let code = 0; code < 8 ** 4; code++) {
      const cells = [0, 1, 2, 3].map((i) => Math.floor(code / 8 ** i) % 8)
      const out = suppress(cells)
      const shown = out.filter((v) => v !== null).length
      expect(shown === 0 || shown === cells.length, JSON.stringify(cells)).toBe(true)
      if (shown === cells.length) expect(cells.every((c) => c === 0 || c >= 5)).toBe(true)
    }
  })

  it('levelsOfBands folds score bands into R and levels 1 to 4', () => {
    // bands: under 50, 50s, 60s, 70s, 80s, 90s, 100
    expect(levelsOfBands([1, 2, 3, 4, 5, 6, 7])).toEqual([1, 2, 3, 4, 18])
    expect(levelsOfBands([0, 0, 5, 0, 6, null, 0])).toEqual([0, 0, 5, 0, null])
    expect(levelsOfBands([null, null, null, null, null, null, null])).toEqual([null, null, null, null, null])
  })
})

describe('formats', () => {
  it('counts, shares and durations', () => {
    expect(fmtCount(1284)).toBe('1,284')
    expect(fmtCount(12_900)).toBe('12.9K')
    expect(fmtCount(null)).toBe(EMPTY)
    expect(fmtPct(0.4567)).toBe('46%')
    expect(fmtPct(0.045)).toBe('4.5%')
    expect(fmtPct(0)).toBe('0%')
    expect(fmtPct(1)).toBe('100%')
    expect(fmtPct(null)).toBe('–')
    expect(fmtDuration(42)).toBe('42 s')
    expect(fmtDuration(720)).toBe('12 min')
    expect(fmtDuration(3600 * 3.44)).toBe('3.4 h')
    expect(fmtDuration(3600 * 1250)).toBe('1,250 h')
    expect(fmtDuration(null)).toBe(EMPTY)
  })

  it('days, hours and reach labels, with no em dash', () => {
    expect(fmtDay('2026-11-17')).toBe('Nov 17')
    expect(fmtDay('2026-11-17', true)).toBe('Tue, Nov 17, 2026')
    expect(fmtDay('soon')).toBe('soon')
    expect([0, 9, 12, 17, 23].map(fmtHour)).toEqual(['12 a.m.', '9 a.m.', '12 p.m.', '5 p.m.', '11 p.m.'])
    expect([0, 4, 100].map(reachLabel)).toEqual(['Started', 'Answered 4', 'Finished'])
    expect(EMPTY).not.toBe('—')
  })
})
