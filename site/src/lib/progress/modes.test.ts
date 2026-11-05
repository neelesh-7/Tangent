// Mastery rules for the assessment modes that replaced lesson quizzes (PARITY_PLAN WP4.2 + owner decisions).
import { describe, expect, it } from 'vitest'
import { makeState, sessionWith } from './fixtures'
import { DAY_MS, applySessionEnd, emptySkill, recomputeSkills, replayProgress, sessionRule } from './mastery'
import { mergeProgress } from './merge'
import { normalizeProgress } from './state'
import type { Attempt, MasteryLevel, ProgressState, SessionRecord, SkillProgress } from './types'

const at = (level: MasteryLevel, skillId = 'S1', over: Partial<SkillProgress> = {}): Record<string, SkillProgress> => ({
  [skillId]: { ...emptySkill(skillId), level, total: 1, ...over },
})

type Opts = Parameters<typeof sessionWith>[1]

function end(skills: Record<string, SkillProgress>, results: { skillId?: string; correct: boolean }[], opts: Opts): Record<string, SkillProgress> {
  const { session, attempts } = sessionWith(results, opts)
  return applySessionEnd(skills, session, attempts)
}

const levelAfter = (from: MasteryLevel, results: boolean[], opts: Opts, skillId = 'S1') =>
  end(at(from, skillId), results.map((correct) => ({ skillId, correct })), opts)[skillId].level

const timedTest: Opts = { mode: 'unit-test', variant: 'timed', scope: { kind: 'unit', id: 'U1' }, lessonId: 'L1' }
const exam: Opts = { mode: 'exam', scope: { kind: 'course', id: 'C' } }
const challenge: Opts = { mode: 'challenge', scope: { kind: 'course', id: 'C' } }

describe('sessionRule', () => {
  it('maps every mode and variant to its rule', () => {
    const rule = (mode: SessionRecord['mode'], variant?: SessionRecord['variant']) => sessionRule({ mode, variant })
    expect(rule('practice')).toBe('practice')
    expect(rule('quiz')).toBe('timed')
    expect(rule('unit-test', 'timed')).toBe('timed')
    expect(rule('unit-test')).toBe('timed')
    expect(rule('unit-test', 'untimed')).toBe('none')
    expect(rule('exam')).toBe('timed')
    expect(rule('exam', 'untimed')).toBe('none')
    expect(rule('challenge')).toBe('challenge')
    expect(rule('review')).toBe('review')
    expect(rule('teacher-thing' as SessionRecord['mode'])).toBe('none')
  })
})

describe('practice and skill practice', () => {
  it('can reach Proficient but never Mastered', () => {
    expect(levelAfter('attempted', [true, true], {})).toBe('proficient')
    expect(levelAfter('proficient', [true, true, true], {})).toBe('proficient')
  })

  it('4-question skill practice: 3 right → Familiar, 4 right → Proficient', () => {
    const skill: Opts = { scope: { kind: 'skill', id: 'S1' } }
    expect(levelAfter('attempted', [true, true, true, false], skill)).toBe('familiar')
    expect(levelAfter('attempted', [true, true, true, true], skill)).toBe('proficient')
  })

  it('never lowers a level', () => {
    expect(levelAfter('mastered', [false, false], {})).toBe('mastered')
  })
})

describe('timed unit test and exam', () => {
  for (const [name, opts] of [
    ['unit test', timedTest],
    ['exam', exam],
  ] as const) {
    it(`${name}: all right → up one level, Proficient → Mastered allowed`, () => {
      expect(levelAfter('attempted', [true], opts)).toBe('familiar')
      expect(levelAfter('familiar', [true, true], opts)).toBe('proficient')
      expect(levelAfter('proficient', [true], opts)).toBe('mastered')
      expect(levelAfter('mastered', [true], opts)).toBe('mastered')
    })

    it(`${name}: all wrong → down one level, never below Attempted`, () => {
      expect(levelAfter('mastered', [false, false], opts)).toBe('proficient')
      expect(levelAfter('familiar', [false], opts)).toBe('attempted')
      expect(levelAfter('attempted', [false, false], opts)).toBe('attempted')
    })

    it(`${name}: a split (1 of 2) leaves the level where it is`, () => {
      expect(levelAfter('mastered', [true, false], opts)).toBe('mastered')
      expect(levelAfter('familiar', [false, true], opts)).toBe('familiar')
    })

    it(`${name}: a skill seen for the first time goes not-started → familiar when right`, () => {
      expect(end({}, [{ skillId: 'S7', correct: true }], opts).S7.level).toBe('familiar')
    })

    it(`${name}: judges each skill on its own`, () => {
      const skills = { ...at('proficient', 'A'), ...at('proficient', 'B'), ...at('proficient', 'C') }
      const out = end(
        skills,
        [
          { skillId: 'A', correct: true },
          { skillId: 'B', correct: true },
          { skillId: 'B', correct: false },
          { skillId: 'C', correct: false },
          { skillId: 'C', correct: false },
        ],
        opts,
      )
      expect(out.A.level).toBe('mastered')
      expect(out.B.level).toBe('proficient')
      expect(out.C.level).toBe('familiar')
    })

    it(`${name}: no level-up when answers are missing (the blanks can't be placed)`, () => {
      expect(levelAfter('familiar', [true, true], { ...opts, total: 3 })).toBe('familiar')
      expect(levelAfter('familiar', [true, false], { ...opts, total: 3 })).toBe('familiar')
      expect(levelAfter('familiar', [false, false], { ...opts, total: 3 })).toBe('attempted')
    })
  }

  it('untimed unit test (practice version) has no level effect', () => {
    const untimed: Opts = { ...timedTest, variant: 'untimed' }
    const skills = at('familiar')
    expect(end(skills, [{ correct: true }, { correct: true }], untimed)).toBe(skills)
    expect(end(skills, [{ correct: false }], untimed)).toBe(skills)
  })

  it('counts as a spaced review: due + all right advances the stage, a miss resets it', () => {
    const due = at('proficient', 'S1', { reviewStage: 1, nextReviewAt: 5 * DAY_MS, firstProficientAt: 1 })
    const ok = end(due, [{ correct: true }], { ...timedTest, start: 6 * DAY_MS })
    expect(ok.S1).toMatchObject({ level: 'mastered', reviewStage: 2 })
    const miss = end(at('mastered', 'S1', { reviewStage: 3, nextReviewAt: 9 * DAY_MS, firstProficientAt: 1 }), [{ correct: false }], {
      ...exam,
      start: 6 * DAY_MS,
    })
    expect(miss.S1).toMatchObject({ level: 'proficient', reviewStage: 1 })
    expect(miss.S1.nextReviewAt).toBe(6 * DAY_MS + 2 + DAY_MS)
  })
})

describe('mastery challenge', () => {
  it('2 of 2 → up one level, and can reach Mastered', () => {
    expect(levelAfter('familiar', [true, true], challenge)).toBe('proficient')
    expect(levelAfter('proficient', [true, true], challenge)).toBe('mastered')
    expect(levelAfter('mastered', [true, true], challenge)).toBe('mastered')
  })

  it('0 of 2 → down one level, never below Attempted', () => {
    expect(levelAfter('mastered', [false, false], challenge)).toBe('proficient')
    expect(levelAfter('familiar', [false, false], challenge)).toBe('attempted')
    expect(levelAfter('attempted', [false, false], challenge)).toBe('attempted')
  })

  it('1 of 2 → unchanged', () => {
    expect(levelAfter('proficient', [true, false], challenge)).toBe('proficient')
    expect(levelAfter('familiar', [false, true], challenge)).toBe('familiar')
  })

  it('3 skills × 2 in one challenge', () => {
    const skills = { ...at('familiar', 'A'), ...at('proficient', 'B'), ...at('proficient', 'C') }
    const results = [
      { skillId: 'A', correct: true },
      { skillId: 'B', correct: false },
      { skillId: 'C', correct: true },
      { skillId: 'A', correct: true },
      { skillId: 'B', correct: false },
      { skillId: 'C', correct: false },
    ]
    const out = end(skills, results, challenge)
    expect([out.A.level, out.B.level, out.C.level]).toEqual(['proficient', 'familiar', 'proficient'])
  })

  it('a 2 of 2 counts as a successful spaced review', () => {
    const due = at('proficient', 'S1', { reviewStage: 2, nextReviewAt: 3 * DAY_MS, firstProficientAt: 1 })
    expect(end(due, [{ correct: true }, { correct: true }], { ...challenge, start: 4 * DAY_MS }).S1).toMatchObject({ reviewStage: 3 })
  })
})

describe('legacy lesson quizzes in saved data', () => {
  it('follow the timed-test rule when replayed', () => {
    expect(levelAfter('proficient', [true, true], { mode: 'quiz' })).toBe('mastered')
    expect(levelAfter('proficient', [true, false], { mode: 'quiz' })).toBe('proficient')
    expect(levelAfter('proficient', [false], { mode: 'quiz' })).toBe('familiar')
    const quiz = sessionWith([{ correct: true }, { correct: true }], { mode: 'quiz', start: 1_000 })
    const practice = sessionWith([{ correct: true }, { correct: true }], { start: 2_000 })
    // quiz: not-started → familiar; practice 2/2 → proficient
    expect(recomputeSkills({ attempts: [...quiz.attempts, ...practice.attempts], sessions: [quiz.session, practice.session] }).S1.level).toBe('proficient')
  })
})

describe('sessions from a newer app version', () => {
  it('keep their answers but have no end-of-session effect', () => {
    const skills = at('familiar')
    expect(end(skills, [{ correct: true }, { correct: true }], { mode: 'brand-new-mode' as SessionRecord['mode'] })).toBe(skills)
  })

  it('survive normalize and merge instead of being dropped', () => {
    const future = sessionWith([{ correct: true }], { mode: 'brand-new-mode' as SessionRecord['mode'], start: 1_000 })
    const raw = { ...makeState(), attempts: future.attempts, sessions: [future.session] }
    const norm = normalizeProgress(JSON.parse(JSON.stringify(raw)))
    expect(norm?.sessions.map((s) => s.mode)).toEqual(['brand-new-mode'])
    expect(norm?.attempts.map((a) => a.mode)).toEqual(['brand-new-mode'])
    expect(norm?.skills.S1.level).toBe('attempted')
    const merged = mergeProgress(makeState(), norm as ProgressState)
    expect(merged.sessions.map((s) => s.id)).toEqual([future.session.id])
  })
})

// ---------------------------------------------------------------------------
// firstProficientAt and replays
// ---------------------------------------------------------------------------

function history(): ReturnType<typeof sessionWith>[] {
  return [
    sessionWith([{ correct: true }, { correct: false }], { start: 1_000 }), // S1 attempted
    sessionWith([{ correct: true }, { correct: true }], { start: 2_000 }), // S1 proficient (first)
    sessionWith([{ correct: false }], { ...timedTest, start: 3_000 }), // S1 familiar
    sessionWith([{ correct: true }, { correct: true }], { ...challenge, start: 4_000 }), // S1 proficient again
    sessionWith([{ skillId: 'S2', correct: true }], { ...exam, start: 5_000 }), // S2 familiar
  ]
}

function build(h: ReturnType<typeof sessionWith>[], deviceId = 'device-local'): ProgressState {
  const attempts = h.flatMap((x) => x.attempts)
  const sessions = h.map((x) => x.session)
  return makeState({ deviceId, attempts, sessions, skills: recomputeSkills({ attempts, sessions }) })
}

describe('firstProficientAt', () => {
  it('is set once, at the end of the first session that reaches Proficient', () => {
    const h = history()
    const s = build(h)
    expect(s.skills.S1.firstProficientAt).toBe(h[1].session.finishedAt)
    expect(s.skills.S1.level).toBe('proficient')
    expect(s.skills.S2.firstProficientAt).toBeUndefined()
  })

  it('is stable under recomputeSkills regardless of input order', () => {
    const h = history()
    const s = build(h)
    const shuffled = recomputeSkills({ attempts: [...s.attempts].reverse(), sessions: [...s.sessions].reverse() })
    expect(shuffled).toEqual(s.skills)
  })

  it('is stable when two devices merge', () => {
    const h = history()
    const phone = build(h.slice(0, 3), 'phone')
    const laptop = build([h[0], ...h.slice(3)], 'laptop')
    const a = mergeProgress(phone, laptop)
    const b = mergeProgress(laptop, phone)
    expect(a.skills).toEqual(b.skills)
    expect(a.skills.S1.firstProficientAt).toBe(h[1].session.finishedAt)
    expect(a.skills).toEqual(build(h).skills)
  })

  it('survives normalize, and old data without it is rebuilt', () => {
    const s = build(history())
    expect(normalizeProgress(JSON.parse(JSON.stringify(s)))?.skills).toEqual(s.skills)
    const legacy = JSON.parse(JSON.stringify(s)) as ProgressState
    delete legacy.skills.S1.firstProficientAt
    expect(normalizeProgress(legacy)?.skills.S1.firstProficientAt).toBe(s.skills.S1.firstProficientAt)
  })
})

describe('replayProgress level changes', () => {
  it('reports before (ahead of the first answer) and after (once the session ended) per skill', () => {
    const h = history()
    const { changes } = replayProgress(build(h))
    expect(changes.get(h[0].session.id)).toEqual([{ skillId: 'S1', before: 'not-started', after: 'attempted' }])
    expect(changes.get(h[1].session.id)).toEqual([{ skillId: 'S1', before: 'attempted', after: 'proficient' }])
    expect(changes.get(h[2].session.id)).toEqual([{ skillId: 'S1', before: 'proficient', after: 'familiar' }])
    expect(changes.get(h[3].session.id)).toEqual([{ skillId: 'S1', before: 'familiar', after: 'proficient' }])
    expect(changes.get(h[4].session.id)).toEqual([{ skillId: 'S2', before: 'not-started', after: 'familiar' }])
  })

  it('lists skills in the order they first came up, once each', () => {
    const x = sessionWith(
      [
        { skillId: 'B', correct: true },
        { skillId: 'A', correct: true },
        { skillId: 'B', correct: true },
      ],
      challenge,
    )
    const { changes } = replayProgress({ attempts: x.attempts, sessions: [x.session] })
    expect(changes.get(x.session.id)?.map((c) => c.skillId)).toEqual(['B', 'A'])
  })

  it('has nothing for unfinished sessions', () => {
    const x = sessionWith([{ correct: true }], { finished: false })
    expect(replayProgress({ attempts: x.attempts as Attempt[], sessions: [x.session] }).changes.size).toBe(0)
  })
})
