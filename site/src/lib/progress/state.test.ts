import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, sessionWith } from './fixtures'
import { recomputeSkills } from './mastery'
import { capAttempts, compactSnapshots, createEmptyProgress, normalizeProgress } from './state'
import { MAX_ATTEMPTS } from './types'

describe('capAttempts', () => {
  it('returns the same array under the cap', () => {
    const list = [makeAttempt(), makeAttempt()]
    expect(capAttempts(list, 5)).toBe(list)
  })

  it('drops the oldest correct attempts first, keeping order', () => {
    const list = [
      makeAttempt({ id: 'w1', correct: false }),
      makeAttempt({ id: 'c1', correct: true }),
      makeAttempt({ id: 'w2', correct: false }),
      makeAttempt({ id: 'c2', correct: true }),
      makeAttempt({ id: 'c3', correct: true }),
    ]
    expect(capAttempts(list, 3).map((a) => a.id)).toEqual(['w1', 'w2', 'c3'])
  })

  it('then drops the oldest wrong ones', () => {
    const list = [
      makeAttempt({ id: 'w1', correct: false }),
      makeAttempt({ id: 'c1', correct: true }),
      makeAttempt({ id: 'w2', correct: false }),
      makeAttempt({ id: 'w3', correct: false }),
    ]
    expect(capAttempts(list, 2).map((a) => a.id)).toEqual(['w2', 'w3'])
  })

  it('defaults to MAX_ATTEMPTS', () => {
    const list = Array.from({ length: MAX_ATTEMPTS + 2 }, (_, i) => makeAttempt({ id: `a${i}`, correct: i % 2 === 0 }))
    const capped = capAttempts(list)
    expect(capped).toHaveLength(MAX_ATTEMPTS)
    expect(capped.map((a) => a.id).slice(0, 2)).toEqual(['a1', 'a3'])
  })
})

describe('compactSnapshots', () => {
  it('slims correct attempts beyond the newest `keep`, never wrong ones', () => {
    const list = [makeAttempt({ id: 'old', correct: true }), makeAttempt({ id: 'wrong', correct: false }), makeAttempt({ id: 'new', correct: true })]
    const out = compactSnapshots(list, 1)
    expect(out[0].stemSnapshot).toBe('')
    expect(out[0].parts[0].promptSnapshot).toBe('')
    expect(out[1]).toBe(list[1])
    expect(out[2]).toBe(list[2])
    expect(compactSnapshots(out, 1)).toBe(out)
  })
})

describe('normalizeProgress', () => {
  it('rejects things that are not progress', () => {
    expect(normalizeProgress(null)).toBeNull()
    expect(normalizeProgress('x')).toBeNull()
    expect(normalizeProgress({ schemaVersion: 2, deviceId: 'd' })).toBeNull()
    expect(normalizeProgress({ schemaVersion: 1, deviceId: '' })).toBeNull()
  })

  it('round-trips a valid state', () => {
    const h = sessionWith([{ correct: true }, { correct: false, misconceptionId: 'm1' }])
    const s = makeState({ attempts: h.attempts, sessions: [h.session], skills: recomputeSkills({ attempts: h.attempts, sessions: [h.session] }) })
    expect(normalizeProgress(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })

  it('fills missing collections and drops bad records', () => {
    const good = makeAttempt({ id: 'good' })
    const out = normalizeProgress({
      schemaVersion: 1,
      deviceId: 'd',
      attempts: [good, { id: 'bad' }, good, 7],
      sessions: [makeSession({ id: 's1' }), { id: 's2', mode: 'nope', startedAt: 1 }],
      videos: { L1: { maxWatchedSec: 5, durationSec: 10 }, L2: 'x' },
    })
    expect(out?.attempts.map((a) => a.id)).toEqual(['good'])
    expect(out?.sessions.map((x) => x.id)).toEqual(['s1'])
    expect(Object.keys(out?.videos ?? {})).toEqual(['L1'])
    expect(out?.videos.L1).toMatchObject({ lessonId: 'L1', maxWatchedSec: 5, watchedSec: 0, completed: false })
  })

  it('recomputes skills when the stored copy is unusable', () => {
    const a = makeAttempt({ correct: false, misconceptionId: 'm1' })
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: [a], skills: { S1: { level: 'wizard' } } })
    expect(out?.skills).toEqual(recomputeSkills({ attempts: [a], sessions: [] }))
  })

  it('recomputes skills when an attempt has no skill record', () => {
    const a = makeAttempt()
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: [a], skills: {} })
    expect(out?.skills.S1.total).toBe(1)
  })
})
