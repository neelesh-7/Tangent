import { describe, expect, it } from 'vitest'
import { MAX_PLAYBACK_RATE, MAX_SPANS, addSpan, compactSpans, coveredSec, joinSpans, reportPart, seedSpan, uncoveredSec } from './videoRule'

const record = (maxWatchedSec: number, watchedSec: number, lastPositionSec: number, durationSec = 600) => ({ maxWatchedSec, watchedSec, lastPositionSec, durationSec })

describe('reportPart (one report of the player)', () => {
  const known = (rate: number) => ({ now: rate, high: rate })
  const unknown = { now: 1, high: MAX_PLAYBACK_RATE }

  it('playback that ran on counts from the previous position, at most the time played at the speed', () => {
    expect(reportPart(100, 105, 5, known(1))).toEqual({ from: 100, to: 105, ranOn: true })
    expect(reportPart(100, 110, 5, known(2))).toEqual({ from: 100, to: 110, ranOn: true })
    // up to a second over, for timing, but only the time played at the speed counts
    expect(reportPart(100, 105.8, 5, known(1))).toEqual({ from: 100.8, to: 105.8, ranOn: true })
  })

  it('with the speed known, a skip inside a report counts only the time played', () => {
    // 2.5 s played, "Forward 5 seconds", 2.5 s played: 10 s on, 5 s of it played
    expect(reportPart(100, 110, 5, known(1))).toEqual({ from: 105, to: 110, ranOn: false })
    // sped up from 1x to 2x during the report: the highest speed allows it
    expect(reportPart(100, 108, 5, { now: 2, high: 2 }).ranOn).toBe(true)
  })

  it('without a known speed, the fastest is allowed', () => {
    expect(reportPart(100, 110, 5, unknown)).toEqual({ from: 100, to: 110, ranOn: true })
    expect(reportPart(100, 140, 5, unknown)).toEqual({ from: 135, to: 140, ranOn: false })
  })

  it('going back during a report counts the time played before the new position', () => {
    expect(reportPart(300, 4, 5, known(1))).toEqual({ from: 0, to: 4, ranOn: false })
  })
})

describe('parts of a timeline', () => {
  it('adds, joins and measures parts', () => {
    const a = addSpan(addSpan([], 0, 10), 20, 30)
    expect(a).toEqual([
      [0, 10],
      [20, 30],
    ])
    expect(coveredSec(a)).toBe(20)
    expect(coveredSec(a, 25)).toBe(15)
    expect(uncoveredSec(a, 5, 25)).toBe(10)
    expect(joinSpans(a, [[8, 22]])).toEqual([[0, 30]])
  })

  it('keeps at most MAX_SPANS parts, joining the closest', () => {
    // parts 10 s apart, 5 s long, except six followed by gaps of 0.1 to 0.6 s
    const close = [3, 13, 23, 33, 43, 53]
    let spans: [number, number][] = []
    for (let i = 0; i < MAX_SPANS + 6; i++) {
      const k = close.indexOf(i)
      spans = addSpan(spans, i * 10, i * 10 + (k >= 0 ? 10 - 0.1 * (k + 1) : 5))
    }
    const out = compactSpans(spans)
    expect(out.length).toBe(MAX_SPANS)
    for (const i of close) expect(out).toContainEqual([i * 10, i * 10 + 15])
    expect(coveredSec(out)).toBeGreaterThanOrEqual(coveredSec(spans))
  })

  it('joins the hundredths of a second that reports leave between parts', () => {
    expect(
      compactSpans([
        [0, 10],
        [10.04, 20],
        [20.5, 30],
      ]),
    ).toEqual([
      [0, 20],
      [20.5, 30],
    ])
  })
})

describe('seedSpan (a saved amount this browser has no parts for)', () => {
  it('watched from the start and stopped: all of it', () => {
    expect(seedSpan(record(300, 300, 300), 0)).toEqual([0, 300])
  })

  it('opened at ?t=300 and played to the end: next to nothing, so the first half still counts later', () => {
    expect(seedSpan(record(301, 301, 601, 601), 0)).toEqual([300, 301])
  })

  it('played the first half, then moved ahead while paused: only a part that was played', () => {
    const seed = seedSpan(record(300, 300, 450), 0)
    expect(seed).toEqual([150, 300])
  })

  it('only what the browser has no parts for, and only what the time played covers', () => {
    expect(seedSpan(record(300, 300, 300), 300)).toBeNull()
    expect(seedSpan(record(300, 300, 300), 100)).toEqual([100, 200])
    // an old record (the furthest point, reached by seeking): 4 s played cover 8 s at most
    expect(seedSpan(record(600, 4, 600), 0)).toBeNull()
    expect(seedSpan(record(100, 4, 8), 0)).toEqual([0, 8])
  })
})
