/**
 * The local days a lesson video was played on: each play adds to its own day, two copies keep every
 * day either has, saved days are checked, and a record saved before Dec 2026 (no days) reads as
 * played on its last day.
 */
import { describe, expect, it } from 'vitest'
import { dayKey } from './dates'
import type { VideoDay } from './types'
import { MAX_VIDEO_DAYS, addVideoDay, coerceVideoDays, mergeVideoDays, videoDayShares, videoDays } from './videoDays'

const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h).getTime()
const anyTime = (t: unknown): t is number => typeof t === 'number' && Number.isFinite(t) && t >= 0

describe('videoDays', () => {
  it('reads a record saved before Dec 2026 as played on its last update’s day, with its running total; one never played has none', () => {
    expect(videoDays({ watchedSec: 300, updatedAt: at(4, 1) })).toEqual({ '2026-04-01': { at: at(4, 1), sec: 300, total: true } })
    expect(videoDays({ watchedSec: 0, updatedAt: at(4, 1) })).toEqual({})
    expect(videoDays({ watchedSec: 30, updatedAt: 0 })).toEqual({})
    const days = { '2026-04-02': { at: at(4, 2), sec: 5 } }
    expect(videoDays({ watchedSec: 300, updatedAt: at(4, 9), days })).toBe(days)
  })
})

describe('addVideoDay', () => {
  it('adds to the local day of the time played, keeping the latest time', () => {
    let days = addVideoDay({}, at(4, 1, 9), 30)
    days = addVideoDay(days, at(4, 1, 21), 12.34)
    days = addVideoDay(days, at(4, 4, 8), 60)
    expect(days).toEqual({ '2026-04-01': { at: at(4, 1, 21), sec: 42.3 }, '2026-04-04': { at: at(4, 4, 8), sec: 60 } })
  })

  it('keeps a running total one when more is played on its day, and starts a plain day after it', () => {
    let days = videoDays({ watchedSec: 300, updatedAt: at(4, 1, 9) })
    days = addVideoDay(days, at(4, 1, 21), 40)
    days = addVideoDay(days, at(4, 4, 8), 60)
    expect(days).toEqual({ '2026-04-01': { at: at(4, 1, 21), sec: 340, total: true }, '2026-04-04': { at: at(4, 4, 8), sec: 60 } })
  })

  it('keeps the newest days past the cap', () => {
    let days: Record<string, VideoDay> = {}
    const start = new Date(2023, 0, 1, 12)
    for (let i = 0; i <= MAX_VIDEO_DAYS; i++) days = addVideoDay(days, new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12).getTime(), 10)
    const keys = Object.keys(days)
    expect(keys).toHaveLength(MAX_VIDEO_DAYS)
    expect(keys).not.toContain(dayKey(start.getTime()))
  })
})

describe('mergeVideoDays', () => {
  const a = { '2026-04-01': { at: at(4, 1), sec: 120 }, '2026-04-02': { at: at(4, 2, 9), sec: 10 } }
  const b = { '2026-04-02': { at: at(4, 2, 20), sec: 8 }, '2026-04-10': { at: at(4, 10), sec: 200 } }

  it('keeps every day either copy has; a shared day takes the latest time and the larger time played', () => {
    expect(mergeVideoDays(a, b)).toEqual({
      '2026-04-01': { at: at(4, 1), sec: 120 },
      '2026-04-02': { at: at(4, 2, 20), sec: 10 },
      '2026-04-10': { at: at(4, 10), sec: 200 },
    })
  })

  it('is commutative and idempotent', () => {
    const m = mergeVideoDays(a, b)
    expect(mergeVideoDays(b, a)).toEqual(m)
    expect(mergeVideoDays(m, m)).toEqual(m)
    expect(mergeVideoDays(m, a)).toEqual(m)
  })

  it('a day that is a running total in either copy stays one', () => {
    const total = { '2026-04-02': { at: at(4, 2, 22), sec: 130, total: true as const } }
    const m = mergeVideoDays(a, total)
    expect(m['2026-04-02']).toEqual({ at: at(4, 2, 22), sec: 130, total: true })
    expect(mergeVideoDays(total, a)).toEqual(m)
    expect(mergeVideoDays(m, a)).toEqual(m)
  })
})

describe('videoDayShares', () => {
  it('gives each plain day its own seconds, oldest first', () => {
    expect(videoDayShares({ '2026-04-10': { at: at(4, 10), sec: 200 }, '2026-04-01': { at: at(4, 1), sec: 120 } }).map(([k, , s]) => [k, s])).toEqual([
      ['2026-04-01', 120],
      ['2026-04-10', 200],
    ])
  })

  it('gives a running total only what the days before it do not already count', () => {
    // 1 April (100 s) and 5 April (200 s) on this device; a copy from an older app version has 350 s up to 9 April
    const days = { '2026-04-01': { at: at(4, 1), sec: 100 }, '2026-04-05': { at: at(4, 5), sec: 200 }, '2026-04-09': { at: at(4, 9), sec: 350, total: true as const } }
    expect(videoDayShares(days).map(([k, , s]) => [k, s])).toEqual([
      ['2026-04-01', 100],
      ['2026-04-05', 200],
      ['2026-04-09', 50],
    ])
    // the same total on the latest plain day's own date: that day had 300 - 100 = 200 s, not 300
    const sameDay = mergeVideoDays({ '2026-04-01': { at: at(4, 1), sec: 100 }, '2026-04-05': { at: at(4, 5), sec: 200 } }, { '2026-04-05': { at: at(4, 5), sec: 300, total: true } })
    expect(videoDayShares(sameDay).map(([k, , s]) => [k, s])).toEqual([
      ['2026-04-01', 100],
      ['2026-04-05', 200],
    ])
    // a total smaller than what is already counted adds nothing (never below zero)
    expect(videoDayShares({ '2026-04-01': { at: at(4, 1), sec: 600 }, '2026-04-03': { at: at(4, 3), sec: 300, total: true } }).map(([, , s]) => s)).toEqual([600, 0])
  })
})

describe('coerceVideoDays', () => {
  it('keeps real days with a time and seconds played, and is null for anything that is not a record of days', () => {
    expect(coerceVideoDays({ '2026-04-01': { at: at(4, 1), sec: 120 }, '2026-4-1': { at: at(4, 1), sec: 1 }, '2026-04-02': { at: -1, sec: 1 }, '2026-04-03': { at: at(4, 3), sec: -1 }, '2026-04-04': 'x' }, anyTime)).toEqual({
      '2026-04-01': { at: at(4, 1), sec: 120 },
    })
    expect(coerceVideoDays({}, anyTime)).toEqual({})
    // a running total is kept as one; any other value of the mark is dropped
    expect(coerceVideoDays({ '2026-04-01': { at: at(4, 1), sec: 120, total: true }, '2026-04-02': { at: at(4, 2), sec: 5, total: 'yes' } }, anyTime)).toEqual({
      '2026-04-01': { at: at(4, 1), sec: 120, total: true },
      '2026-04-02': { at: at(4, 2), sec: 5 },
    })
    for (const junk of [undefined, null, 'x', 5, []]) expect(coerceVideoDays(junk, anyTime)).toBeNull()
  })
})
