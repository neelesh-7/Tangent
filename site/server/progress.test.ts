import { describe, expect, it } from 'vitest'
import { sanitizeProgressState } from './progress.ts'

const state = {
  schemaVersion: 1,
  deviceId: 'phone',
  updatedAt: 1_764_000_000_000,
  videos: {},
  attempts: [],
  sessions: [],
  skills: {},
}

describe('sanitizeProgressState', () => {
  it('keeps the synced first visit as it is', () => {
    const firstVisit = 1_761_955_200_123
    expect(sanitizeProgressState({ ...state, firstVisit })).toEqual({ ...state, firstVisit })
  })

  it('leaves out a first visit that is not a time above 0, and still saves the rest', () => {
    for (const firstVisit of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, '1761955200123', null, true, { at: 1 }]) {
      const clean = sanitizeProgressState({ ...state, firstVisit })
      expect(clean, String(firstVisit)).toEqual(state)
      expect(clean, String(firstVisit)).not.toHaveProperty('firstVisit')
    }
  })

  it('keeps each video as sent, with the days it was played on and their running-total flag', () => {
    const videos = {
      'calc.u1.power-rule': {
        lessonId: 'calc.u1.power-rule',
        maxWatchedSec: 150,
        watchedSec: 420.5,
        lastPositionSec: 150,
        durationSec: 300,
        completed: true,
        updatedAt: 1_764_000_000_000,
        days: {
          // a record saved before Dec 2026: its running total, marked
          '2026-10-31': { at: 1_761_967_800_000, sec: 300.5, total: true },
          '2026-11-24': { at: 1_764_000_000_000, sec: 120 },
        },
      },
      // saved before Dec 2026: no days
      'calc.u1.chain-rule': { lessonId: 'calc.u1.chain-rule', maxWatchedSec: 10, watchedSec: 10, lastPositionSec: 10, durationSec: 300, completed: false, updatedAt: 1 },
    }
    const clean = sanitizeProgressState({ ...state, videos })
    expect(clean).toStrictEqual({ ...state, videos })
    // and the same through the JSON the database stores
    expect(JSON.parse(JSON.stringify(clean)) as unknown).toStrictEqual({ ...state, videos })
  })

  it('still drops fields it does not know', () => {
    expect(sanitizeProgressState({ ...state, firstVisit: 5, extra: 'x' })).toEqual({ ...state, firstVisit: 5 })
  })
})
