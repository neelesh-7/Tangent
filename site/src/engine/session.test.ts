import { beforeAll, describe, expect, it } from 'vitest'
import {
  APP_TANGENT,
  COM_NOTATION,
  KU_MC,
  KU_POWER,
  ontarioFixtureLesson,
  ontarioFixtureTestItems,
  registerOntarioFixtures,
  TH_FIND_AB,
} from '../components/problem/__fixtures__/ontarioQuiz'
import { courses, getSkill } from '../content/index'
import { demoLesson } from '../content/mcv4u/skills/demoLesson'
import { RELATED_RATES_CARTESIAN_SKILL_IDS as CARTESIAN } from '../content/mcv4u/skills/related-rates-cartesian'
import { RELATED_RATES_SPHERES_SKILL_IDS as SPHERES } from '../content/mcv4u/skills/related-rates-circles-spheres-squares'
import type { Course, Lesson, SetItem, Unit } from '../content/types'
import { dueSkills } from '../lib/progress/selectors'
import type { Attempt, MasteryLevel, ProgressState, SkillProgress } from '../lib/progress/types'
import type { ProblemRef } from './api'
import { generateProblem } from './generate'
import { heldBackSkillIds, heldBackSkillsOf, isAskableSkill, isHeldBackSkill, reviewDueSkills } from './heldBack'
import { createRng } from './rng'
import {
  buildPracticeSet,
  buildReviewSet,
  buildSectionedTest,
  DUE_PER_SKILL,
  estimateMinutes,
  quizSectionOf,
  QUIZ_SECTION_ORDER,
  rampDifficulties,
  slotsFromItems,
} from './session'
import type { AchievementCategory, Difficulty } from './types'

beforeAll(() => registerOntarioFixtures())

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

/** A skill scheduled for spaced review `daysAgo` days ago (due now when daysAgo >= 0). */
function dueSkill(skillId: string, daysAgo: number, level: MasteryLevel = 'proficient'): SkillProgress {
  return { ...skill(skillId, level, [], {}, 3), reviewStage: 1, nextReviewAt: NOW - daysAgo * DAY }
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

const review = (s: ProgressState, opts: { lessonId?: string; max?: number; focus?: 'due' } = {}) => buildReviewSet(s, { ...opts, now: NOW, rng: createRng(1) })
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

// the demo lesson's old quiz counts, now just a list of test items
const DEMO_TEST_ITEMS: SetItem[] = [
  { skillId: POWER, count: 4 },
  { skillId: SLOPE, count: 3 },
  { skillId: LINE, count: 2 },
]
const demoTest = (opts: Parameters<typeof buildSectionedTest>[1] = {}) => buildSectionedTest(slotsFromItems(DEMO_TEST_ITEMS), opts)
const fixtureTest = (opts: Parameters<typeof buildSectionedTest>[1] = {}) => buildSectionedTest(slotsFromItems(ontarioFixtureTestItems), opts)

describe('buildSectionedTest', () => {
  it('uses the authored counts, shuffled, with fresh seeds', () => {
    const refs = demoTest({ rng: createRng(11) })
    expect(countBy(refs, (r) => r.skillId)).toEqual({ [POWER]: 4, [SLOPE]: 3, [LINE]: 2 })
    expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
    const orders = new Set(Array.from({ length: 8 }, (_, i) => demoTest({ rng: createRng(i) }).map((r) => r.skillId).join()))
    expect(orders.size).toBeGreaterThan(1)
    const a = demoTest()
    const b = demoTest()
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
  })

  it('avoids back-to-back repeats of a skill when it can', () => {
    for (let i = 0; i < 20; i++) {
      const refs = demoTest({ rng: createRng(i) })
      const repeats = refs.filter((r, k) => k > 0 && refs[k - 1]?.skillId === r.skillId).length
      expect(repeats).toBe(0)
    }
  })

  it('returns [] for no slots and skips unknown skills', () => {
    expect(buildSectionedTest([])).toEqual([])
    expect(buildSectionedTest([{ skillId: 'nope.missing', difficulty: 2 }, { skillId: POWER, difficulty: 1 }]).map((r) => r.skillId)).toEqual([POWER])
  })

  const sectionsOf = (refs: ProblemRef[]): AchievementCategory[] => refs.map((r) => quizSectionOf(generateProblem(r)))
  const rank = (c: AchievementCategory) => QUIZ_SECTION_ORDER.indexOf(c)

  it('lays the quiz out in Ontario test sections: K/U, Application, Thinking, Communication', () => {
    expect(QUIZ_SECTION_ORDER).toEqual(['KU', 'APP', 'TH', 'COM'])
    for (let i = 0; i < 10; i++) {
      const refs = fixtureTest({ rng: createRng(i) })
      // authored COM-first; built K/U-first
      expect(countBy(refs, (r) => r.skillId)).toEqual({ [COM_NOTATION]: 2, [TH_FIND_AB]: 1, [APP_TANGENT]: 1, [KU_POWER]: 2, [KU_MC]: 2 })
      const sections = sectionsOf(refs)
      expect(sections).toEqual([...sections].sort((a, b) => rank(a) - rank(b)))
      expect(sections).toEqual(['KU', 'KU', 'KU', 'KU', 'APP', 'TH', 'COM', 'COM'])
    }
  })

  it('shuffles within a section and keeps skills spread out there', () => {
    const kuOrders = new Set<string>()
    for (let i = 0; i < 12; i++) {
      const ku = fixtureTest({ rng: createRng(i) }).slice(0, 4)
      expect(ku.filter((r, k) => k > 0 && ku[k - 1]?.skillId === r.skillId)).toHaveLength(0)
      kuOrders.add(ku.map((r) => r.skillId).join())
    }
    expect(kuOrders.size).toBeGreaterThan(1)
  })

  it('puts uncategorised items in Knowledge/Understanding', () => {
    expect(quizSectionOf({})).toBe('KU')
    expect(quizSectionOf(null)).toBe('KU')
    const mixed: SetItem[] = [
      { skillId: COM_NOTATION, count: 1 },
      { skillId: APP_TANGENT, count: 1 },
      { skillId: POWER, count: 2 },
    ]
    for (let i = 0; i < 5; i++) {
      const refs = buildSectionedTest(slotsFromItems(mixed), { rng: createRng(i) })
      expect(refs.map((r) => r.skillId).slice(0, 2)).toEqual([POWER, POWER])
      expect(refs.map((r) => r.skillId).slice(2)).toEqual([APP_TANGENT, COM_NOTATION])
    }
  })

  it('is deterministic with an rng and fresh without one', () => {
    expect(fixtureTest({ rng: createRng(5) })).toEqual(fixtureTest({ rng: createRng(5) }))
    const a = fixtureTest()
    const b = fixtureTest()
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
    expect(sectionsOf(a)).toEqual(sectionsOf(b))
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

  it('labels mistake-driven and fallback items', () => {
    const wrong = state([attempt({ skillId: POWER, correct: false })])
    expect(review(wrong).every((r) => r.reason === 'mistake')).toBe(true)
    const allRight = state([attempt({ skillId: POWER, correct: true })], [skill(POWER, 'familiar')])
    expect(review(allRight).every((r) => r.reason === 'weak')).toBe(true)
  })

  it('fills the set with skills due for spaced review, most overdue first', () => {
    const s = state(
      [
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
        attempt({ skillId: SLOPE, correct: true, difficulty: 3, daysAgo: 8 }),
        attempt({ skillId: LINE, correct: true, difficulty: 2, daysAgo: 9 }),
      ],
      [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 1 }), dueSkill(SLOPE, 1), dueSkill(LINE, 3)],
    )
    const refs = review(s, { max: 10 })
    const firstDue = refs.findIndex((r) => r.reason === 'due')
    expect(firstDue).toBeGreaterThan(0)
    // mistakes first, then the due skills
    expect(refs.slice(0, firstDue).every((r) => r.reason === 'mistake' && r.skillId === POWER)).toBe(true)
    const due = refs.slice(firstDue)
    expect(due.every((r) => r.reason === 'due' && r.targetMisconception === undefined)).toBe(true)
    expect(countBy(due, (r) => r.skillId)).toEqual({ [LINE]: DUE_PER_SKILL, [SLOPE]: DUE_PER_SKILL })
    expect(due[0]?.skillId).toBe(LINE) // more overdue
    // at the difficulty they last got right
    expect(due.filter((r) => r.skillId === SLOPE).every((r) => r.difficulty === 3)).toBe(true)
    expect(due.filter((r) => r.skillId === LINE).every((r) => r.difficulty === 2)).toBe(true)
    expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
  })

  it('only adds due skills when the mistakes leave room under max', () => {
    const s = state(
      [
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
        attempt({ skillId: POWER, correct: false }),
        attempt({ skillId: SLOPE, correct: true, daysAgo: 8 }),
      ],
      [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 2 }), dueSkill(SLOPE, 1)],
    )
    expect(review(s, { max: 2 }).map((r) => r.reason)).toEqual(['mistake', 'mistake'])
    const roomy = review(s, { max: 10 })
    const mistakes = roomy.filter((r) => r.reason === 'mistake').length
    expect(mistakes).toBeGreaterThanOrEqual(2)
    expect(roomy).toHaveLength(mistakes + DUE_PER_SKILL)
    expect(roomy.slice(mistakes).every((r) => r.skillId === SLOPE && r.reason === 'due')).toBe(true)
    const tight = review(s, { max: mistakes + 1 })
    expect(tight.length).toBeLessThanOrEqual(mistakes + 1)
    expect(tight.at(-1)).toMatchObject({ skillId: SLOPE, reason: 'due' })
  })

  it('spreads limited room over several due skills before doubling up', () => {
    const s = state([], [dueSkill(POWER, 3), dueSkill(SLOPE, 2), dueSkill(LINE, 1)])
    const refs = review(s, { max: 3 })
    expect(refs.map((r) => r.skillId)).toEqual([POWER, SLOPE, LINE])
    expect(review(s, { max: 10 })).toHaveLength(3 * DUE_PER_SKILL)
  })

  it('reviews due skills even with nothing wrong (instead of the weakest-skills fallback)', () => {
    const s = state(
      [attempt({ skillId: POWER, correct: true, difficulty: 2, daysAgo: 2 }), attempt({ skillId: SLOPE, correct: true, daysAgo: 2 })],
      [dueSkill(POWER, 0.5), skill(SLOPE, 'familiar')],
    )
    const refs = review(s)
    expect(refs.length).toBe(DUE_PER_SKILL)
    expect(refs.every((r) => r.skillId === POWER && r.reason === 'due' && r.difficulty === 2)).toBe(true)
  })

  it('ignores skills not yet due, unknown skills and skills outside the lesson', () => {
    const s = state([], [dueSkill(POWER, -1), dueSkill('old.skill', 2), dueSkill(KU_POWER, 2)])
    expect(review(s)).toEqual(review(s))
    expect(review(s).map((r) => r.skillId)).toEqual([KU_POWER, KU_POWER])
    expect(review(s, { lessonId: LESSON_ID })).toEqual([])
    expect(review(s, { lessonId: ontarioFixtureLesson.id }).map((r) => r.skillId)).toEqual([KU_POWER, KU_POWER])
  })

  it("focus: 'due' gives every slot to due skills, even with open mistakes", () => {
    const s = state(
      [
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
        attempt({ skillId: POWER, correct: false, misconceptionId: 'kept-exponent' }),
        attempt({ skillId: SLOPE, correct: true, daysAgo: 8 }),
      ],
      [skill(POWER, 'attempted', ['kept-exponent'], { 'kept-exponent': 2 }), dueSkill(SLOPE, 1), dueSkill(LINE, 2)],
    )
    // a full mistakes set leaves no room, so the normal set has no due items with max 2…
    expect(review(s, { max: 2 }).every((r) => r.reason === 'mistake')).toBe(true)
    // …but the "Review due" card asks for the due skills only
    const due = review(s, { max: 2, focus: 'due' })
    expect(due.map((r) => [r.skillId, r.reason])).toEqual([
      [LINE, 'due'],
      [SLOPE, 'due'],
    ])
    expect(review(s, { focus: 'due' })).toHaveLength(2 * DUE_PER_SKILL)
    // nothing due: the normal set
    const none = state([attempt({ skillId: POWER, correct: false })])
    expect(review(none, { focus: 'due' }).every((r) => r.reason === 'mistake')).toBe(true)
  })

  it('does not list a skill twice when it is both wrong lately and due', () => {
    const s = state([attempt({ skillId: POWER, correct: false })], [{ ...dueSkill(POWER, 1), level: 'attempted' }])
    expect(review(s).every((r) => r.reason === 'mistake')).toBe(true)
  })

  it('is deterministic with an rng and fresh without one', () => {
    const s = state([attempt({ skillId: POWER, correct: false })])
    expect(review(s)).toEqual(review(s))
    const a = buildReviewSet(s, { now: NOW })
    const b = buildReviewSet(s, { now: NOW })
    expect(a.map((r) => r.seed)).not.toEqual(b.map((r) => r.seed))
  })
})

// ---------------------------------------------------------------------------
// held-back skills (a lesson's heldBackSkills: generators kept, the video doesn't teach them yet)
// ---------------------------------------------------------------------------

describe('held-back skills', () => {
  const LADDER = CARTESIAN.ladder
  const TWO_CARS = CARTESIAN.twoCars
  const AREAS = SPHERES.circleSquareArea
  const VOLUMES = SPHERES.sphereCubeVolume
  const CARS_LESSON = 'mcv4u.u2.related-rates-cartesian'
  const BALLOON_LESSON = 'mcv4u.u2.related-rates-circles-spheres-squares'
  const firstMisconception = (skillId: string): string => getSkill(skillId)?.misconceptionIds[0] as string

  it('are the published lessons’ heldBackSkills: the ladder, the areas and the volumes among them', () => {
    const held = heldBackSkillIds()
    for (const id of [LADDER, AREAS, VOLUMES]) {
      expect(held.has(id), id).toBe(true)
      expect(isHeldBackSkill(id), id).toBe(true)
      expect(isAskableSkill(id), id).toBe(false)
      // the generators are kept for when a video teaches them
      expect(getSkill(id), id).toBeDefined()
    }
    expect(isHeldBackSkill(TWO_CARS)).toBe(false)
    expect(isAskableSkill(TWO_CARS)).toBe(true)
    expect(isAskableSkill('old.skill')).toBe(false)
    // never a skill a published lesson teaches
    const taught = new Set(courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.skills))))
    for (const id of held) expect(taught.has(id), id).toBe(false)
  })

  it('stay askable when another lesson’s video teaches them', () => {
    const base = courses[0] as Course
    const at = (id: string, skills: string[], heldBackSkills: string[]): Lesson => ({ id, slug: id, title: id, summary: '', status: 'ready', skills, heldBackSkills })
    const unit: Unit = { ...(base.units[0] as Unit), lessons: [at('a', ['x'], ['y', 'z']), at('b', ['z'], [])] }
    expect([...heldBackSkillsOf([{ ...base, units: [unit] }])]).toEqual(['y'])
  })

  it('a past ladder mistake gives no ladder item in review; the answers stay in the history', () => {
    const misc = firstMisconception(LADDER)
    const s = state(
      [
        attempt({ skillId: LADDER, correct: false, difficulty: 2, misconceptionId: misc, lessonId: CARS_LESSON, daysAgo: 1 }),
        attempt({ skillId: LADDER, correct: false, difficulty: 2, misconceptionId: misc, lessonId: CARS_LESSON }),
        attempt({ skillId: TWO_CARS, correct: false, difficulty: 2, lessonId: CARS_LESSON }),
      ],
      [skill(LADDER, 'attempted', [misc], { [misc]: 2 }), skill(TWO_CARS, 'attempted')],
    )
    for (const opts of [{}, { lessonId: CARS_LESSON }, { max: 20 }]) {
      const refs = review(s, opts)
      expect(refs.length, JSON.stringify(opts)).toBeGreaterThan(0)
      expect(refs.map((r) => r.skillId)).not.toContain(LADDER)
      expect(refs.every((r) => r.skillId === TWO_CARS && r.reason === 'mistake')).toBe(true)
    }
    // only held-back mistakes: nothing to practice, not even the weakest-skills fallback
    const onlyLadder = state([attempt({ skillId: LADDER, correct: false, lessonId: CARS_LESSON })], [skill(LADDER, 'attempted', [misc], { [misc]: 1 })])
    expect(review(onlyLadder)).toEqual([])
    expect(review(onlyLadder, { lessonId: CARS_LESSON })).toEqual([])
    // the answer is still in the saved progress, and the mistakes log can still show its question
    expect(onlyLadder.attempts.map((a) => a.skillId)).toEqual([LADDER])
    const old = onlyLadder.attempts[0] as Attempt
    expect(generateProblem({ skillId: old.skillId, seed: old.seed, difficulty: old.difficulty }).skillId).toBe(LADDER)
  })

  it('leaves the balloon lesson’s circles, squares and volumes out of review too', () => {
    const s = state(
      [
        attempt({ skillId: AREAS, correct: false, lessonId: BALLOON_LESSON, daysAgo: 1 }),
        attempt({ skillId: VOLUMES, correct: false, lessonId: BALLOON_LESSON }),
        attempt({ skillId: AREAS, correct: true, lessonId: BALLOON_LESSON }),
      ],
      [skill(AREAS, 'attempted'), skill(VOLUMES, 'familiar')],
    )
    expect(review(s)).toEqual([])
    expect(review(s, { lessonId: BALLOON_LESSON })).toEqual([])
  })

  it('the due count leaves a held-back skill out, and the due review asks what it counts', () => {
    const s = state(
      [
        attempt({ skillId: LADDER, correct: true, difficulty: 2, lessonId: CARS_LESSON, daysAgo: 8 }),
        attempt({ skillId: TWO_CARS, correct: true, difficulty: 2, lessonId: CARS_LESSON, daysAgo: 8 }),
      ],
      [dueSkill(LADDER, 3), dueSkill(VOLUMES, 2), dueSkill(TWO_CARS, 1)],
    )
    // still scheduled in the saved progress…
    expect(dueSkills(s, NOW).map((d) => d.skillId)).toEqual([LADDER, VOLUMES, TWO_CARS])
    // …but not counted and not asked
    const counted = reviewDueSkills(s, NOW)
    expect(counted.map((d) => d.skillId)).toEqual([TWO_CARS])
    const due = review(s, { focus: 'due' })
    expect(due).toHaveLength(counted.length * DUE_PER_SKILL)
    expect(due.every((r) => r.skillId === TWO_CARS && r.reason === 'due')).toBe(true)
    expect(review(s).map((r) => r.skillId)).not.toContain(LADDER)
    // only held-back skills due: nothing to count, nothing to ask
    const heldOnly = state([], [dueSkill(LADDER, 3), dueSkill(AREAS, 1)])
    expect(reviewDueSkills(heldOnly, NOW)).toEqual([])
    expect(review(heldOnly, { focus: 'due' })).toEqual([])
    expect(review(heldOnly)).toEqual([])
  })

  it('practice sets and sectioned tests skip a held-back skill', () => {
    const custom: Lesson = {
      ...lesson(),
      practice: {
        targetMinutes: 5,
        items: [
          { skillId: TWO_CARS, count: 2, difficulty: 1 },
          { skillId: LADDER, count: 3 },
        ],
      },
    }
    const refs = buildPracticeSet(custom, { rng: createRng(1) })
    expect(refs.length).toBeGreaterThan(0)
    expect(refs.every((r) => r.skillId === TWO_CARS)).toBe(true)
    expect(
      slotsFromItems([
        { skillId: LADDER, count: 2 },
        { skillId: VOLUMES, count: 1 },
      ]),
    ).toEqual([])
    const test = buildSectionedTest(
      [
        { skillId: LADDER, difficulty: 2 },
        { skillId: TWO_CARS, difficulty: 1 },
      ],
      { rng: createRng(2) },
    )
    expect(test.map((r) => r.skillId)).toEqual([TWO_CARS])
  })
})
