import { describe, expect, it } from 'vitest'
import { makeAttempt, sessionWith } from './fixtures'
import {
  applyAttempt,
  applyAttemptToSkills,
  applySessionEnd,
  atLeast,
  averagePoints,
  emptySkill,
  lowestLevel,
  recomputeSkills,
  stepLevel,
} from './mastery'
import type { Attempt, MasteryLevel, SessionRecord, SkillProgress } from './types'

const withLevel = (level: MasteryLevel, skillId = 'S1'): Record<string, SkillProgress> => ({
  [skillId]: { ...emptySkill(skillId), level, total: 1 },
})

function endOf(
  skills: Record<string, SkillProgress>,
  results: { skillId?: string; correct: boolean }[],
  opts: Parameters<typeof sessionWith>[1] = {},
): Record<string, SkillProgress> {
  const { session, attempts } = sessionWith(results, opts)
  return applySessionEnd(skills, session, attempts)
}

describe('level helpers', () => {
  it('atLeast raises but never lowers', () => {
    expect(atLeast('attempted', 'familiar')).toBe('familiar')
    expect(atLeast('mastered', 'familiar')).toBe('mastered')
  })

  it('stepLevel clamps to the bounds', () => {
    expect(stepLevel('proficient', 1)).toBe('mastered')
    expect(stepLevel('mastered', 1)).toBe('mastered')
    expect(stepLevel('attempted', -1, { min: 'attempted' })).toBe('attempted')
    expect(stepLevel('familiar', -1, { min: 'attempted' })).toBe('attempted')
  })

  it('lowestLevel and averagePoints', () => {
    expect(lowestLevel([])).toBe('not-started')
    expect(lowestLevel(['mastered', 'familiar', 'proficient'])).toBe('familiar')
    expect(averagePoints([])).toBe(0)
    expect(averagePoints(['familiar', 'mastered'])).toBe(75)
    expect(averagePoints(['attempted', 'not-started'])).toBe(0)
  })
})

describe('applyAttempt', () => {
  it('moves not-started to attempted and counts the answer', () => {
    const next = applyAttempt(undefined, makeAttempt({ correct: true, ts: 5_000 }))
    expect(next).toMatchObject({ skillId: 'S1', level: 'attempted', correct: 1, total: 1, streak: 1, lastSeen: 5_000 })
  })

  it('never changes a level above attempted', () => {
    const prev = withLevel('mastered').S1
    expect(applyAttempt(prev, makeAttempt({ correct: false })).level).toBe('mastered')
  })

  it('tracks the streak of consecutive correct answers', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: true }))
    sk = applyAttempt(sk, makeAttempt({ correct: true }))
    expect(sk.streak).toBe(2)
    sk = applyAttempt(sk, makeAttempt({ correct: false }))
    expect(sk.streak).toBe(0)
  })

  it('counts misconceptions and opens them on a wrong answer in any mode', () => {
    for (const mode of ['practice', 'quiz', 'review'] as const) {
      const sk = applyAttempt(undefined, makeAttempt({ mode, correct: false, misconceptionId: 'm1' }))
      expect(sk.misconceptions).toEqual({ m1: 1 })
      expect(sk.openMisconceptions).toEqual(['m1'])
    }
  })

  it('keeps open misconceptions unique, most recent last', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    expect(sk.openMisconceptions).toEqual(['m2', 'm1'])
    expect(sk.misconceptions).toEqual({ m1: 2, m2: 1 })
  })

  it('a generic mistake (no misconception) opens nothing', () => {
    const sk = applyAttempt(undefined, makeAttempt({ correct: false }))
    expect(sk.openMisconceptions).toEqual([])
    expect(sk.misconceptions).toEqual({})
  })

  it('a correct answer on a targeted misconception closes it', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    sk = applyAttempt(sk, makeAttempt({ mode: 'review', correct: true, targetMisconception: 'm1' }))
    expect(sk.openMisconceptions).toEqual(['m2'])
    expect(sk.misconceptions).toEqual({ m1: 1, m2: 1 })
  })

  it('a correct answer without a target leaves open misconceptions alone', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: true }))
    expect(sk.openMisconceptions).toEqual(['m1'])
  })

  it('a wrong targeted answer keeps the target open and adds the new mistake', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ mode: 'review', correct: false, targetMisconception: 'm1', misconceptionId: 'm2' }))
    expect(sk.openMisconceptions).toEqual(['m1', 'm2'])
  })

  it('counts one misconception per wrong part', () => {
    const a = makeAttempt({ correct: false, misconceptionId: 'm1' })
    const twoParts: Attempt = { ...a, parts: [a.parts[0], { ...a.parts[0], partId: 'b' }] }
    const sk = applyAttempt(undefined, twoParts)
    expect(sk.misconceptions).toEqual({ m1: 2 })
    expect(sk.openMisconceptions).toEqual(['m1'])
  })

  it('does not mutate its input', () => {
    const prev = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    const frozen = structuredClone(prev)
    applyAttempt(prev, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    expect(prev).toEqual(frozen)
  })
})

describe('practice session end', () => {
  const r = (n: number, correct: number) => Array.from({ length: n }, (_, i) => ({ correct: i < correct }))

  it('70 % or better → at least familiar', () => {
    expect(endOf(withLevel('attempted'), r(10, 7)).S1.level).toBe('familiar')
  })

  it('below 70 % changes nothing', () => {
    expect(endOf(withLevel('attempted'), r(10, 6)).S1.level).toBe('attempted')
  })

  it('100 % with at least 2 questions → at least proficient', () => {
    expect(endOf(withLevel('attempted'), r(2, 2)).S1.level).toBe('proficient')
  })

  it('100 % on a single question is only familiar', () => {
    expect(endOf(withLevel('attempted'), r(1, 1)).S1.level).toBe('familiar')
  })

  it('never lowers a level', () => {
    expect(endOf(withLevel('mastered'), r(4, 1)).S1.level).toBe('mastered')
    expect(endOf(withLevel('proficient'), r(10, 8)).S1.level).toBe('proficient')
  })

  it('judges each skill separately', () => {
    const skills = { ...withLevel('attempted', 'S1'), ...withLevel('attempted', 'S2') }
    const next = endOf(skills, [
      { skillId: 'S1', correct: true },
      { skillId: 'S1', correct: true },
      { skillId: 'S2', correct: false },
      { skillId: 'S2', correct: true },
    ])
    expect(next.S1.level).toBe('proficient')
    expect(next.S2.level).toBe('attempted')
  })

  it('treats a skill missing from the map as attempted', () => {
    expect(endOf({}, r(2, 2)).S1.level).toBe('proficient')
  })
})

describe('quiz session end', () => {
  const quiz = (skills: Record<string, SkillProgress>, results: boolean[], opts: Parameters<typeof sessionWith>[1] = {}) =>
    endOf(
      skills,
      results.map((correct) => ({ correct })),
      { mode: 'quiz', ...opts },
    ).S1.level

  it('all correct → up one level', () => {
    expect(quiz(withLevel('attempted'), [true, true])).toBe('familiar')
    expect(quiz(withLevel('familiar'), [true, true])).toBe('proficient')
    expect(quiz(withLevel('proficient'), [true, true])).toBe('mastered')
  })

  it('mastered is the ceiling', () => {
    expect(quiz(withLevel('mastered'), [true])).toBe('mastered')
  })

  it('any wrong → down one level', () => {
    expect(quiz(withLevel('mastered'), [true, false])).toBe('proficient')
    expect(quiz(withLevel('proficient'), [false])).toBe('familiar')
    expect(quiz(withLevel('familiar'), [false, true])).toBe('attempted')
  })

  it('never drops below attempted', () => {
    expect(quiz(withLevel('attempted'), [false, false])).toBe('attempted')
  })

  it('no level-up when the quiz ended with unanswered questions', () => {
    expect(quiz(withLevel('familiar'), [true, true], { total: 5, timedOut: true })).toBe('familiar')
    expect(quiz(withLevel('familiar'), [true, false], { total: 5, timedOut: true })).toBe('attempted')
  })
})

describe('review session end', () => {
  it('does not change levels', () => {
    const skills = withLevel('familiar')
    expect(endOf(skills, [{ correct: true }, { correct: true }], { mode: 'review' })).toBe(skills)
  })
})

describe('recomputeSkills', () => {
  function incremental(sessions: { session: SessionRecord; attempts: Attempt[] }[]): Record<string, SkillProgress> {
    let skills: Record<string, SkillProgress> = {}
    for (const { session, attempts } of sessions) {
      for (const a of attempts) skills = applyAttemptToSkills(skills, a)
      if (session.finishedAt !== null) skills = applySessionEnd(skills, session, attempts)
    }
    return skills
  }

  it('replays to the same result as applying rules as they happened', () => {
    const history = [
      sessionWith([{ correct: true }, { correct: true }, { correct: false, misconceptionId: 'm1' }], { start: 10_000 }),
      sessionWith([{ correct: true }, { correct: true }, { skillId: 'S2', correct: false, misconceptionId: 'm9' }], {
        mode: 'quiz',
        start: 20_000,
      }),
      sessionWith([{ correct: true, targetMisconception: 'm1' }], { mode: 'review', start: 30_000 }),
      sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 40_000 }),
    ]
    const expected = incremental(history)
    const shuffledAttempts = history.flatMap((h) => h.attempts).reverse()
    const sessions = history.map((h) => h.session).reverse()
    expect(recomputeSkills({ attempts: shuffledAttempts, sessions })).toEqual(expected)
    // practice 2/3 (no change) → quiz all correct (attempted → familiar) → review closes m1
    expect(expected.S1).toMatchObject({ level: 'familiar', openMisconceptions: [] })
    expect(expected.S2).toMatchObject({ level: 'proficient', openMisconceptions: ['m9'] })
  })

  it('ignores unfinished sessions for level rules', () => {
    const { session, attempts } = sessionWith([{ correct: true }, { correct: true }], { finished: false })
    expect(recomputeSkills({ attempts, sessions: [session] }).S1.level).toBe('attempted')
  })

  it('returns an empty map for a brand-new learner', () => {
    expect(recomputeSkills({ attempts: [], sessions: [] })).toEqual({})
  })
})
