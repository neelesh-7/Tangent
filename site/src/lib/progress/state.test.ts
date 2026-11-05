import { describe, expect, it } from 'vitest'
import { makeAttempt, makeSession, makeState, sessionWith } from './fixtures'
import { DAY_MS, emptySkill, recomputeSkills } from './mastery'
import { capAttempts, coerceMarks, compactSnapshots, createEmptyProgress, normalizeProgress } from './state'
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

  it('round-trips quiz marks, bonus redemptions and review schedules', () => {
    const quiz = sessionWith([{ correct: true }, { correct: true }], {
      mode: 'quiz',
      start: 1_000,
      marks: { earned: 5, possible: 6, byCategory: { KU: { earned: 2, possible: 3 }, TH: { earned: 3, possible: 3 } } },
    })
    const practice = sessionWith([{ correct: true }, { correct: false }, { correct: true }], { start: 2_000, bonusRedeemed: true })
    const attempts = [...quiz.attempts, ...practice.attempts]
    const sessions = [quiz.session, practice.session]
    const s = makeState({ attempts, sessions, skills: recomputeSkills({ attempts, sessions }) })
    expect(s.skills.S1.reviewStage).toBe(1)
    const out = normalizeProgress(JSON.parse(JSON.stringify(s)))
    expect(out).toEqual(s)
    expect(out?.sessions[0].marks?.byCategory.KU).toEqual({ earned: 2, possible: 3 })
    expect(out?.sessions[1].bonusRedeemed).toBe(true)
  })

  it('drops malformed marks, bonus flags and schedules', () => {
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      sessions: [
        { ...makeSession({ id: 'q1', mode: 'quiz' }), marks: { earned: 'x', possible: 5 }, bonusRedeemed: 'yes' },
        { ...makeSession({ id: 'q2', mode: 'quiz' }), marks: { earned: 9, possible: 4, byCategory: { KU: { earned: -1, possible: 2 }, XX: { earned: 1, possible: 1 } } } },
      ],
      skills: {
        S1: { ...emptySkill('S1'), level: 'familiar', reviewStage: 7, nextReviewAt: 5 },
        S2: { ...emptySkill('S2'), level: 'familiar', reviewStage: 2 },
      },
    })
    expect(out?.sessions[0].marks).toBeUndefined()
    expect(out?.sessions[0].bonusRedeemed).toBeUndefined()
    expect(out?.sessions[1].marks).toEqual({ earned: 4, possible: 4, byCategory: { KU: { earned: 0, possible: 2 } } })
    expect(out?.skills.S1.reviewStage).toBeUndefined()
    expect(out?.skills.S2.reviewStage).toBeUndefined()
    expect(coerceMarks(null)).toBeNull()
  })

  it('rebuilds skills saved before review schedules existed', () => {
    const h = sessionWith([{ correct: true }, { correct: true }], { start: 5_000 })
    const legacy = { ...emptySkill('S1'), level: 'proficient' as const, correct: 2, total: 2, streak: 2, lastSeen: 5_002 }
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: h.attempts, sessions: [h.session], skills: { S1: legacy } })
    expect(out?.skills.S1).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: (h.session.finishedAt as number) + DAY_MS })
  })
})
