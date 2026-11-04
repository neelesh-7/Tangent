import { describe, expect, it } from 'vitest'
import { demoLesson } from '../content/mcv4u/skills/demoLesson'
import type { Lesson } from '../content/types'
import type { Attempt, MasteryLevel, ProgressState, SkillProgress } from '../lib/progress/types'
import type { ProblemRef } from './api'
import { generateProblem } from './generate'
import { createRng } from './rng'
import { buildPracticeSet, buildQuiz, buildReviewSet, estimateMinutes, rampDifficulties } from './session'
import type { Difficulty } from './types'

const POWER = 'mcv4u.u1.l1.power-rule'
const SLOPE = 'mcv4u.u1.l1.tangent-slope'
const LINE = 'mcv4u.u1.l1.tangent-line'
const LESSON_ID = 'mcv4u.u1.l1'
const DAY = 86_400_000
const NOW = Date.UTC(2026, 10, 4, 12)

const lesson = (): Lesson => demoLesson

const fingerprint = (r: ProblemRef) => {
  const p = generateProblem(r)
  return `${p.stem}|${p.parts.map((x) => x.prompt).join('|')}`
}

// ---------------------------------------------------------------------------
// fixtures
// ---------------------------------------------------------------------------

let nextId = 0
interface AttemptSpec {
  skillId: string
  correct: boolean
  daysAgo?: number
  difficulty?: Difficulty
  misconceptionId?: string
  lessonId?: string
}

function attempt(spec: AttemptSpec): Attempt {
  nextId++
  return {
    id: `att-${nextId}`,
    ts: NOW - (spec.daysAgo ?? 0) * DAY - nextId, // strictly ordered
    sessionId: 'sess-1',
    mode: 'practice',
    lessonId: spec.lessonId ?? LESSON_ID,
    skillId: spec.skillId,
    seed: nextId,
    difficulty: spec.difficulty ?? 1,
    correct: spec.correct,
    timeSec: 40,
    parts: [
      {
        partId: 'a',
        promptSnapshot: 'Q',
        correct: spec.correct,
        response: null,
        responseLatex: '',
        correctLatex: '1',
        ...(spec.misconceptionId ? { misconceptionId: spec.misconceptionId, misconceptionLabel: 'label' } : {}),
      },
    ],
    stemSnapshot: 'Stem',
  }
}

function skill(skillId: string, level: MasteryLevel, open: string[] = [], counts: Record<string, number> = {}, streak = 0): SkillProgress {
  return { skillId, level, correct: 0, total: 0, streak, lastSeen: NOW, misconceptions: counts, openMisconceptions: open }
}

function state(attempts: Attempt[], skills: SkillProgress[] = []): ProgressState {
  return {
    schemaVersion: 1,
    deviceId: 'test',
    updatedAt: NOW,
    videos: {},
    attempts: [...attempts].sort((a, b) => a.ts - b.ts),
    sessions: [],
    skills: Object.fromEntries(skills.map((s) => [s.skillId, s])),
  }
}

const review = (s: ProgressState, opts: { lessonId?: string; max?: number } = {}) => buildReviewSet(s, { ...opts, now: NOW, rng: createRng(1) })
const countBy = (refs: ProblemRef[], key: (r: ProblemRef) => string) => refs.reduce<Record<string, number>>((acc, r) => ({ ...acc, [key(r)]: (acc[key(r)] ?? 0) + 1 }), {})

// ---------------------------------------------------------------------------
// practice & quiz
// ---------------------------------------------------------------------------

describe('rampDifficulties', () => {
  it('spreads counts across 1 → 3', () => {
    expect(rampDifficulties(1)).toEqual([1])
    expect(rampDifficulties(2)).toEqual([1, 2])
    expect(rampDifficulties(3)).toEqual([1, 2, 3])
    expect(rampDifficulties(4)).toEqual([1, 1, 2, 3])
    expect(rampDifficulties(6)).toEqual([1, 1, 2, 2, 3, 3])
    expect(rampDifficulties(0)).toEqual([])
  })
})

describe('buildPracticeSet', () => {
  it('expands the lesson spec, easy to hard, skills interleaved', () => {
    const refs = buildPracticeSet(lesson(), { rng: createRng(7) })
    expect(countBy(refs, (r) => r.skillId)).toEqual({ [POWER]: 4, [SLOPE]: 3, [LINE]: 3 })
    const ds = refs.map((r) => r.difficulty)
    expect(ds).toEqual([...ds].sort((a, b) => a - b))
    expect(refs.slice(0, 3).map((r) => r.skillId)).toEqual([POWER, SLOPE, LINE])
    for (const r of refs) expect(r.targetMisconception).toBeUndefined()
  })

  it('targets about 20 minutes', () => {
    const minutes = estimateMinutes(buildPracticeSet(lesson(), { rng: createRng(1) }))
    expect(minutes).toBeGreaterThanOrEqual(16)
    expect(minutes).toBeLessThanOrEqual(25)
  })

  it('uses fresh seeds and never repeats a problem', () => {
    const a = buildPracticeSet(lesson())
    const b = buildPracticeSet(lesson())
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
    for (const refs of [a, b]) expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
  })

  it('is deterministic with an rng', () => {
    expect(buildPracticeSet(lesson(), { rng: createRng(3) })).toEqual(buildPracticeSet(lesson(), { rng: createRng(3) }))
  })

  it('respects fixed difficulties and skips unknown skills', () => {
    const custom: Lesson = {
      ...lesson(),
      practice: {
        targetMinutes: 5,
        items: [
          { skillId: POWER, count: 2, difficulty: 3 },
          { skillId: 'does.not.exist', count: 5 },
        ],
      },
    }
    const refs = buildPracticeSet(custom, { rng: createRng(1) })
    expect(refs).toHaveLength(2)
    expect(refs.every((r) => r.skillId === POWER && r.difficulty === 3)).toBe(true)
  })

  it('tops up short sets and trims long ones toward targetMinutes', () => {
    const base = lesson()
    const short: Lesson = { ...base, practice: { targetMinutes: 20, items: [{ skillId: POWER, count: 2 }] } }
    const topped = buildPracticeSet(short, { rng: createRng(1) })
    expect(topped.length).toBeGreaterThan(2)
    const long: Lesson = {
      ...base,
      practice: {
        targetMinutes: 3,
        items: [
          { skillId: POWER, count: 8 },
          { skillId: LINE, count: 6 },
        ],
      },
    }
    const trimmed = buildPracticeSet(long, { rng: createRng(1) })
    expect(trimmed.length).toBeLessThan(14)
    expect(new Set(trimmed.map((r) => r.skillId))).toEqual(new Set([POWER, LINE]))
  })

  it('returns [] without a practice spec', () => {
    expect(buildPracticeSet({ ...lesson(), practice: undefined })).toEqual([])
  })
})

describe('buildQuiz', () => {
  it('uses the authored counts, shuffled, with fresh seeds', () => {
    const refs = buildQuiz(lesson(), { rng: createRng(11) })
    expect(countBy(refs, (r) => r.skillId)).toEqual({ [POWER]: 4, [SLOPE]: 3, [LINE]: 2 })
    expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
    const orders = new Set(Array.from({ length: 8 }, (_, i) => buildQuiz(lesson(), { rng: createRng(i) }).map((r) => r.skillId).join()))
    expect(orders.size).toBeGreaterThan(1)
    const a = buildQuiz(lesson())
    const b = buildQuiz(lesson())
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
  })

  it('avoids back-to-back repeats of a skill when it can', () => {
    for (let i = 0; i < 20; i++) {
      const refs = buildQuiz(lesson(), { rng: createRng(i) })
      const repeats = refs.filter((r, k) => k > 0 && refs[k - 1]?.skillId === r.skillId).length
      expect(repeats).toBe(0)
    }
  })

  it('returns [] without a quiz spec', () => {
    expect(buildQuiz({ ...lesson(), quiz: undefined })).toEqual([])
  })
})

describe('estimateMinutes', () => {
  it('sums estSeconds', () => {
    const refs: ProblemRef[] = [
      { skillId: POWER, seed: 2, difficulty: 2 },
      { skillId: LINE, seed: 2, difficulty: 3 },
    ]
    const expected = (generateProblem(refs[0] as ProblemRef).estSeconds + generateProblem(refs[1] as ProblemRef).estSeconds) / 60
    expect(estimateMinutes(refs)).toBeCloseTo(expected)
    expect(estimateMinutes([])).toBe(0)
    expect(estimateMinutes([{ skillId: 'missing', seed: 1, difficulty: 1 }])).toBe(1.5)
  })
})

// ---------------------------------------------------------------------------
// personalised review
// ---------------------------------------------------------------------------

describe('buildReviewSet', () => {
  it('is empty for a brand-new learner', () => {
    expect(review(state([]))).toEqual([])
  })

  it('ignores attempts on skills that no longer exist', () => {
    expect(review(state([attempt({ skillId: 'old.skill', correct: false })]))).toEqual([])
  })

  it('targets the misconception the learner made, at the difficulty they missed', () => {
    const s = state([attempt({ skillId: POWER, correct: false, difficulty: 2, misconceptionId: 'kept-exponent' })], [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 1 })])
    const refs = review(s)
    expect(refs.length).toBeGreaterThanOrEqual(2)
    for (const r of refs) {
      expect(r.skillId).toBe(POWER)
      expect(r.targetMisconception).toBe('kept-exponent')
      expect(r.difficulty).toBe(2)
      const problem = generateProblem(r)
      expect(problem.targetMisconception).toBe('kept-exponent')
    }
  })

  it('round-robins over open misconceptions, most pressing first', () => {
    const s = state(
      [
        attempt({ skillId: POWER, correct: false, misconceptionId: 'constant-not-zero', daysAgo: 6 }),
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent', daysAgo: 1 }),
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
      ],
      [skill(POWER, 'attempted', ['constant-not-zero', 'kept-exponent'], { 'kept-exponent': 2, 'constant-not-zero': 1 })],
    )
    const targets = review(s).map((r) => r.targetMisconception)
    expect(targets[0]).toBe('kept-exponent')
    expect(targets).toContain('constant-not-zero')
  })

  it('drops back one difficulty after two misses, then climbs back', () => {
    const s = state(
      [
        attempt({ skillId: POWER, correct: false, difficulty: 3, misconceptionId: 'kept-exponent', daysAgo: 1 }),
        attempt({ skillId: POWER, correct: false, difficulty: 3, misconceptionId: 'kept-exponent' }),
      ],
      [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 2 })],
    )
    const refs = review(s)
    expect(refs[0]?.difficulty).toBe(2)
    expect(refs.at(-1)?.difficulty).toBe(3)
  })

  it('does not drop difficulty when a correct answer came after the misses', () => {
    const s = state([
      attempt({ skillId: POWER, correct: false, difficulty: 3, daysAgo: 3 }),
      attempt({ skillId: POWER, correct: true, difficulty: 3, daysAgo: 2 }),
      attempt({ skillId: POWER, correct: false, difficulty: 3, daysAgo: 1 }),
    ])
    expect(review(s).every((r) => r.difficulty === 3)).toBe(true)
  })

  it('weights recent mistakes above old ones (3-day half-life)', () => {
    const s = state([
      attempt({ skillId: SLOPE, correct: false, daysAgo: 12 }),
      attempt({ skillId: SLOPE, correct: false, daysAgo: 12 }),
      attempt({ skillId: LINE, correct: false, daysAgo: 0 }),
      attempt({ skillId: LINE, correct: false, daysAgo: 0 }),
    ])
    const refs = review(s)
    expect(refs[0]?.skillId).toBe(LINE)
    const counts = countBy(refs, (r) => r.skillId)
    expect(counts[LINE] ?? 0).toBeGreaterThanOrEqual(counts[SLOPE] ?? 0)
  })

  it('prioritises low mastery over high mastery for the same mistakes', () => {
    const s = state(
      [attempt({ skillId: SLOPE, correct: false }), attempt({ skillId: LINE, correct: false })],
      [skill(SLOPE, 'mastered'), skill(LINE, 'attempted')],
    )
    expect(review(s)[0]?.skillId).toBe(LINE)
  })

  it('spreads across skills and interleaves them', () => {
    const s = state([
      attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
      attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
      attempt({ skillId: POWER, correct: false }),
      attempt({ skillId: SLOPE, correct: false }),
      attempt({ skillId: LINE, correct: false, daysAgo: 2 }),
    ])
    const refs = review(s, { max: 10 })
    expect(new Set(refs.map((r) => r.skillId))).toEqual(new Set([POWER, SLOPE, LINE]))
    expect(new Set(refs.slice(0, 3).map((r) => r.skillId)).size).toBe(3)
    expect(refs[0]?.skillId).toBe(POWER)
  })

  it('caps the set at max and never repeats a problem', () => {
    const many = Array.from({ length: 30 }, (_, i) => attempt({ skillId: [POWER, SLOPE, LINE][i % 3] as string, correct: false, misconceptionId: i % 3 === 0 ? 'kept-exponent' : undefined }))
    const s = state(many, [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 10 })])
    expect(review(s).length).toBeLessThanOrEqual(10)
    expect(review(s, { max: 3 })).toHaveLength(3)
    expect(review(s, { max: 0 })).toEqual([])
    const refs = review(s)
    expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
  })

  it('falls back to the weakest skills when nothing is wrong', () => {
    const s = state(
      [attempt({ skillId: POWER, correct: true, difficulty: 2 }), attempt({ skillId: SLOPE, correct: true, difficulty: 1 })],
      [skill(POWER, 'mastered', [], {}, 5), skill(SLOPE, 'familiar', [], {}, 1)],
    )
    const refs = review(s)
    expect(refs.length).toBeGreaterThan(0)
    expect(refs[0]?.skillId).toBe(SLOPE)
    expect(refs.every((r) => r.targetMisconception === undefined)).toBe(true)
  })

  it('narrows to one lesson', () => {
    const s = state([attempt({ skillId: POWER, correct: false, lessonId: LESSON_ID })])
    expect(review(s, { lessonId: 'mcv4u.u2.l1' })).toEqual([])
    expect(review(s, { lessonId: LESSON_ID }).length).toBeGreaterThan(0)
  })

  it('ignores stale misconception ids', () => {
    const s = state([attempt({ skillId: POWER, correct: false, misconceptionId: 'renamed-id' })], [skill(POWER, 'attempted', ['renamed-id'])])
    const refs = review(s)
    expect(refs.length).toBeGreaterThan(0)
    expect(refs.every((r) => r.targetMisconception === undefined)).toBe(true)
  })

  it('uses recent misconceptions from attempts when the store has none open', () => {
    const s = state([attempt({ skillId: LINE, correct: false, misconceptionId: 'forgot-y-coordinate' })])
    expect(review(s).map((r) => r.targetMisconception)).toContain('forgot-y-coordinate')
  })

  it('is deterministic with an rng and fresh without one', () => {
    const s = state([attempt({ skillId: POWER, correct: false })])
    expect(review(s)).toEqual(review(s))
    const a = buildReviewSet(s, { now: NOW })
    const b = buildReviewSet(s, { now: NOW })
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
  })
})
