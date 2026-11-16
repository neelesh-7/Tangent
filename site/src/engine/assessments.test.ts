import { describe, expect, it } from 'vitest'
import { getSkill } from '../content/index'
import { mcv4u } from '../content/mcv4u/course'
import type { Course, Lesson, Unit } from '../content/types'
import { createEmptyProgress } from '../lib/progress/state'
import type { MasteryLevel, ProgressState, SessionRecord, SkillProgress } from '../lib/progress/types'
import type { ProblemRef } from './api'
import {
  buildExam,
  buildMasteryChallenge,
  buildSkillPractice,
  buildUnitTest,
  CHALLENGE_COOLDOWN_MS,
  challengeAvailability,
  challengeSkills,
  courseReadyLessons,
  examBlueprint,
  MAX_PER_SKILL,
  readyLessonsOf,
  timeLimitMinutes,
  unitTestBlueprint,
} from './assessments'
import { generateProblem, tryGenerateProblem } from './generate'
import { createRng } from './rng'
import { quizSectionOf, QUIZ_SECTION_ORDER } from './session'

const NOW = Date.UTC(2026, 10, 4, 12)
const HOUR = 3_600_000

const unit1 = mcv4u.units[0] as Unit
// known skills only: the planner skips an id the registry doesn't have (e.g. mid-rename)
const known = (ids: string[]) => [...new Set(ids)].filter((id) => getSkill(id) !== undefined)
const readySkills = (u: Unit) => known(readyLessonsOf(u).flatMap((l) => l.skills))
const courseSkills = (c: Course) => known(courseReadyLessons(c).flatMap((l) => l.skills))
const comingSoonSkills = (c: Course) => new Set(c.units.flatMap((u) => u.lessons.filter((l) => l.status !== 'ready').flatMap((l) => l.skills)))
const countBy = <T>(xs: readonly T[], key: (x: T) => string) => xs.reduce<Record<string, number>>((acc, x) => ((acc[key(x)] = (acc[key(x)] ?? 0) + 1), acc), {})
const estSeconds = (refs: readonly ProblemRef[]) => refs.reduce((n, r) => n + generateProblem(r).estSeconds, 0)
const fingerprint = (r: ProblemRef) => {
  const p = generateProblem(r)
  return `${p.stem}|${p.parts.map((x) => x.prompt).join('|')}`
}

// Real skills from the three recorded lessons, used to build small synthetic units.
const realLesson = (pred: (l: Lesson) => boolean): Lesson => {
  const l = mcv4u.units.flatMap((u) => u.lessons).find(pred) as Lesson
  return { ...l, skills: known(l.skills) }
}
const POWER = realLesson((l) => l.slug === 'power-rule')
const QUOTIENT = realLesson((l) => l.slug === 'quotient-rule')
const FP = realLesson((l) => l.id === 'mcv4u.u1.first-principles')

const lesson = (id: string, skills: string[], status: Lesson['status'] = 'ready'): Lesson => ({ id, slug: id, title: `Lesson ${id}`, summary: '', status, skills })
const unit = (id: string, lessons: Lesson[], targetMinutes = 30, extra?: Unit['test']): Unit => ({
  id,
  slug: id,
  number: 1,
  title: `Unit ${id}`,
  summary: '',
  lessons,
  test: extra ?? { targetMinutes },
})
const course = (units: Unit[], targetMinutes = 90): Course => ({
  id: 'test-course',
  slug: 'test-course',
  code: 'TEST',
  title: 'Test course',
  level: 'Grade 12',
  category: 'high-school',
  summary: '',
  status: 'ready',
  accent: 'indigo',
  units,
  exam: { targetMinutes },
})

describe('timeLimitMinutes', () => {
  it('rounds the estimate up to 5 minutes (at least 5)', () => {
    expect(timeLimitMinutes(0)).toBe(5)
    expect(timeLimitMinutes(60)).toBe(5)
    expect(timeLimitMinutes(30 * 60)).toBe(30)
    expect(timeLimitMinutes(30 * 60 + 1)).toBe(35)
    expect(timeLimitMinutes(41 * 60)).toBe(45)
  })
})

describe('unit test', () => {
  it('covers every skill of every ready lesson in Unit 1, at most twice each', () => {
    const skills = readySkills(unit1)
    expect(skills.length).toBeGreaterThan(10)
    for (let i = 0; i < 5; i++) {
      const refs = buildUnitTest(unit1, { rng: createRng(i) })
      const counts = countBy(refs, (r) => r.skillId)
      for (const id of skills) expect(counts[id], id).toBeGreaterThanOrEqual(1)
      for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(MAX_PER_SKILL)
      expect(Object.keys(counts).every((id) => skills.includes(id))).toBe(true)
      expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
    }
  })

  it('never uses a coming-soon lesson', () => {
    const blocked = comingSoonSkills(mcv4u)
    const refs = buildUnitTest(unit1, { rng: createRng(3) })
    expect(refs.some((r) => blocked.has(r.skillId))).toBe(false)
    const bp = unitTestBlueprint(unit1)
    expect(bp.lessonIds).toEqual(readyLessonsOf(unit1).map((l) => l.id))
    expect(bp.lessonIds.every((id) => unit1.lessons.find((l) => l.id === id)?.status === 'ready')).toBe(true)
  })

  it('gives Unit 1 every skill exactly once, even past the 30-minute target (coverage beats the clock)', () => {
    const bp = unitTestBlueprint(unit1)
    // owner: "every kind of question taught shows up, so it may be more or less" than 30 min
    expect(bp.questions).toBe(bp.skills)
    const refs = buildUnitTest(unit1, { rng: createRng(5) })
    expect(new Set(refs.map((r) => r.skillId)).size).toBe(bp.skills)
    expect(bp.minutes).toBeGreaterThanOrEqual(25)
    // never padded: one item per skill (shortest variant) is the whole test; a class period is the ceiling
    expect(bp.minutes).toBeLessThanOrEqual(60)
    // held-back skills (generators ready, not taught on video yet) never appear
    const held = new Set(unit1.lessons.flatMap((l) => l.heldBackSkills ?? []))
    expect(held.size).toBeGreaterThan(0)
    for (const r of refs) expect(held.has(r.skillId), r.skillId).toBe(false)
  })

  it('keeps every unit test within a class period (60 min) while covering every skill', () => {
    for (const u of mcv4u.units.filter((x) => readyLessonsOf(x).length > 0)) {
      const bp = unitTestBlueprint(u)
      expect(bp.questions, u.id).toBeGreaterThanOrEqual(bp.skills)
      expect(bp.minutes, u.id).toBeLessThanOrEqual(60)
    }
  })

  it('derives a limit close to the estimate: rounded up to 5 minutes, and says it is partial', () => {
    const bp = unitTestBlueprint(unit1)
    expect(bp.partial).toBe(true)
    expect(bp.targetMinutes).toBe(30)
    expect(bp.skills).toBe(readySkills(unit1).length)
    expect(bp.questions).toBeGreaterThanOrEqual(bp.skills)
    expect(bp.minutes % 5).toBe(0)
    const refs = buildUnitTest(unit1, { rng: createRng(1) })
    expect(refs.length).toBe(bp.questions)
    const est = estSeconds(refs) / 60
    // the limit covers the estimate and is never more than one rounding step (plus seed noise) above it
    expect(bp.minutes).toBeGreaterThanOrEqual(est - 3)
    expect(bp.minutes - est).toBeLessThanOrEqual(5 + 3)
    expect(bp.marks).toBeGreaterThan(bp.questions)
  })

  it('keeps coverage when the target is too short: shorter variants, never fewer skills', () => {
    const u = unit('tight', [lesson('a', POWER.skills), lesson('b', QUOTIENT.skills)], 5)
    const refs = buildUnitTest(u, { rng: createRng(2) })
    expect(new Set(refs.map((r) => r.skillId)).size).toBe(POWER.skills.length + QUOTIENT.skills.length)
    expect(refs.length).toBe(POWER.skills.length + QUOTIENT.skills.length)
    // over target: everything that has a shorter variant uses it
    for (const r of refs) {
      const easier = r.difficulty > 1 ? tryGenerateProblem({ ...r, difficulty: 1, seed: 1 }) : null
      if (easier) expect(easier.estSeconds).toBeGreaterThanOrEqual(generateProblem({ ...r, seed: 1 }).estSeconds)
    }
    expect(unitTestBlueprint(u).minutes).toBeGreaterThan(5)
  })

  it('fills spare time with second questions (variety across categories) up to about the target', () => {
    const u = unit('roomy', [lesson('a', POWER.skills.slice(0, 4))], 12)
    const bp = unitTestBlueprint(u)
    expect(bp.questions).toBeGreaterThan(4)
    expect(bp.questions).toBeLessThanOrEqual(4 * MAX_PER_SKILL)
    const refs = buildUnitTest(u, { rng: createRng(4) })
    const est = estSeconds(refs) / 60
    expect(Math.abs(est - 12)).toBeLessThan(3)
    expect(bp.minutes).toBeGreaterThanOrEqual(10)
    expect(bp.minutes).toBeLessThanOrEqual(15)
    // two questions on the same skill come at different difficulties
    const pairs = Object.entries(countBy(refs, (r) => r.skillId)).filter(([, n]) => n === 2)
    for (const [id] of pairs) {
      const ds = refs.filter((r) => r.skillId === id).map((r) => r.difficulty)
      expect(new Set(ds).size).toBe(2)
    }
  })

  it('caps repeats at 2 per skill even when the target is long', () => {
    const u = unit('long', [lesson('a', POWER.skills.slice(0, 2))], 120)
    const refs = buildUnitTest(u, { rng: createRng(1) })
    expect(refs.length).toBe(4)
    expect(unitTestBlueprint(u).minutes).toBeLessThan(30)
  })

  it('adds authored extra items when there is room, still at most 2 per skill', () => {
    const [s0, s1] = POWER.skills as [string, string]
    const u = unit('extra', [lesson('a', [s0, s1])], 30, { targetMinutes: 30, extraItems: [{ skillId: s0, count: 3, difficulty: 3 }] })
    const refs = buildUnitTest(u, { rng: createRng(1) })
    expect(countBy(refs, (r) => r.skillId)[s0]).toBe(2)
    expect(refs.filter((r) => r.skillId === s0).map((r) => r.difficulty)).toContain(3)
  })

  it('drops second items first when the clock is tight (authored extras too); coverage stays', () => {
    const [s0, s1] = POWER.skills as [string, string]
    const u = unit('tight-extra', [lesson('a', [s0, s1])], 30, { targetMinutes: 1, extraItems: [{ skillId: s0, count: 3, difficulty: 3 }] })
    const refs = buildUnitTest(u, { rng: createRng(1) })
    expect(countBy(refs, (r) => r.skillId)).toEqual({ [s0]: 1, [s1]: 1 })
  })

  it('is laid out K/U → Application → Thinking → Communication', () => {
    const refs = buildUnitTest(unit1, { rng: createRng(7) })
    const rank = refs.map((r) => QUIZ_SECTION_ORDER.indexOf(quizSectionOf(generateProblem(r))))
    expect(rank).toEqual([...rank].sort((a, b) => a - b))
  })

  it('is deterministic with an rng and fresh without one', () => {
    expect(buildUnitTest(unit1, { rng: createRng(9) })).toEqual(buildUnitTest(unit1, { rng: createRng(9) }))
    expect(buildUnitTest(unit1).map((r) => r.seed)).not.toEqual(buildUnitTest(unit1).map((r) => r.seed))
  })

  it('a unit with no ready lessons: [] and a partial, empty blueprint', () => {
    for (const u of mcv4u.units.filter((x) => readyLessonsOf(x).length === 0)) {
      expect(buildUnitTest(u)).toEqual([])
      const bp = unitTestBlueprint(u)
      expect(bp).toMatchObject({ questions: 0, minutes: 0, marks: 0, partial: true, lessonIds: [] })
    }
    const soon = unit('soon', [lesson('x', POWER.skills, 'coming-soon')])
    expect(buildUnitTest(soon)).toEqual([])
    expect(unitTestBlueprint(soon)).toMatchObject({ questions: 0, partial: true })
  })

  it('is not partial when every lesson in the unit is ready', () => {
    expect(unitTestBlueprint(unit('full', [lesson('a', POWER.skills)])).partial).toBe(false)
  })

  it('builds the same plan whatever the learner’s progress, so the card always matches the test', () => {
    const skills = POWER.skills.slice(0, 4)
    const u = unit('m', [lesson('a', skills)], 9)
    const progress = withSkills(
      createEmptyProgress('dev', NOW),
      Object.fromEntries(skills.map((id, i) => [id, i === 3 ? 'attempted' : 'mastered'])) as Record<string, MasteryLevel>,
    )
    const shape = (refs: readonly ProblemRef[]) => refs.map((r) => `${r.skillId}|${r.difficulty}`).sort()
    const plain = buildUnitTest(u, { rng: createRng(1) })
    const personal = buildUnitTest(u, { rng: createRng(1), progress })
    expect(shape(personal)).toEqual(shape(plain))
    expect(personal.length).toBe(unitTestBlueprint(u).questions)
    const marks = (refs: readonly ProblemRef[]) =>
      refs.reduce((n, r) => {
        const p = generateProblem(r)
        return n + (typeof p.marks === 'number' && p.marks >= 1 ? Math.round(p.marks) : Math.max(1, p.parts.length))
      }, 0)
    expect(marks(personal)).toBe(unitTestBlueprint(u).marks)
  })

  it('keeps one time limit for every attempt: the limit covers the average draw', () => {
    const bp = unitTestBlueprint(unit1)
    const draws = Array.from({ length: 40 }, (_, i) => estSeconds(buildUnitTest(unit1, { rng: createRng(100 + i) })) / 60)
    const mean = draws.reduce((a, b) => a + b, 0) / draws.length
    expect(mean).toBeLessThanOrEqual(bp.minutes)
    expect(bp.minutes - mean).toBeLessThan(5)
    // every draw is the same plan: same count and marks as the card
    for (let i = 0; i < 5; i++) expect(buildUnitTest(unit1, { rng: createRng(i) }).length).toBe(bp.questions)
  })
})

describe('course exam', () => {
  it('covers every ready skill of the course, at most twice each, with parts = units', () => {
    const skills = courseSkills(mcv4u)
    const refs = buildExam(mcv4u, { rng: createRng(1) })
    const counts = countBy(refs, (r) => r.skillId)
    for (const id of skills) expect(counts[id], id).toBeGreaterThanOrEqual(1)
    for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(MAX_PER_SKILL)
    const blocked = comingSoonSkills(mcv4u)
    expect(refs.some((r) => blocked.has(r.skillId))).toBe(false)
    for (const r of refs) {
      expect(mcv4u.units.find((u) => u.id === r.partId)?.lessons.some((l) => l.skills.includes(r.skillId))).toBe(true)
      expect(tryGenerateProblem(r)).not.toBeNull()
    }
  })

  it('targets about 90 minutes and says it is partial while the course is partly recorded', () => {
    const bp = examBlueprint(mcv4u)
    expect(bp.partial).toBe(true)
    expect(bp.targetMinutes).toBe(90)
    expect(bp.lessonIds).toEqual(courseReadyLessons(mcv4u).map((l) => l.id))
    expect(bp.minutes % 5).toBe(0)
    // never padded past 2 per skill, and never shorter than its unit tests. Coverage beats the clock
    // (owner: every kind of question appears), so with 3 units it runs past the 90-min target (135 min
    // with all four Unit 3 lessons, Nov 15). The ceiling was 120; full coverage is the default the owner
    // was offered (HANDOFF 11.1 #1), so it is 150 now and still flags the point to ask him again
    expect(bp.minutes).toBeGreaterThanOrEqual(unitTestBlueprint(unit1).minutes)
    expect(bp.minutes).toBeLessThanOrEqual(150)
    expect(bp.questions).toBeLessThanOrEqual(2 * bp.skills)
    expect(bp.parts.map((p) => p.id)).toEqual(mcv4u.units.filter((u) => readyLessonsOf(u).length > 0).map((u) => u.id))
    expect(bp.parts.reduce((n, p) => n + p.marks, 0)).toBe(bp.marks)
    expect(bp.parts.reduce((n, p) => n + p.questions, 0)).toBe(bp.questions)
    expect(buildExam(mcv4u, { rng: createRng(2) }).length).toBe(bp.questions)
  })

  it('is shorter (never padded past 2 per skill) when little of the course is recorded', () => {
    const c = course([unit('u1', [lesson('a', POWER.skills.slice(0, 2))]), unit('u2', [lesson('b', [], 'coming-soon')])])
    const refs = buildExam(c, { rng: createRng(1) })
    expect(refs.length).toBe(4)
    const bp = examBlueprint(c)
    expect(bp.minutes).toBeLessThan(90)
    expect(bp.partial).toBe(true)
    expect(bp.parts.map((p) => p.id)).toEqual(['u1'])
  })

  it('orders parts by unit and spreads second questions across parts', () => {
    const c = course([unit('u1', [lesson('a', POWER.skills)]), unit('u2', [lesson('b', QUOTIENT.skills)]), unit('u3', [lesson('c', FP.skills)])], 60)
    const refs = buildExam(c, { rng: createRng(3) })
    const parts = refs.map((r) => r.partId)
    expect(parts).toEqual([...parts].sort())
    const bp = examBlueprint(c)
    expect(bp.partial).toBe(false)
    expect(bp.parts.map((p) => p.id)).toEqual(['u1', 'u2', 'u3'])
    // every skill of every unit is in its part
    for (const [u, l] of [['u1', POWER], ['u2', QUOTIENT], ['u3', FP]] as const) {
      expect(new Set(refs.filter((r) => r.partId === u).map((r) => r.skillId))).toEqual(new Set(l.skills))
    }
    // within each part: K/U → APP → TH → COM
    for (const u of ['u1', 'u2', 'u3']) {
      const rank = refs.filter((r) => r.partId === u).map((r) => QUIZ_SECTION_ORDER.indexOf(quizSectionOf(generateProblem(r))))
      expect(rank).toEqual([...rank].sort((a, b) => a - b))
    }
    expect(new Set(refs.map(fingerprint)).size).toBe(refs.length)
  })

  it('never lets second questions take the limit past the target (only coverage can)', () => {
    for (const target of [40, 60, 90]) {
      const c = course([unit('u1', [lesson('a', POWER.skills)]), unit('u2', [lesson('b', QUOTIENT.skills)]), unit('u3', [lesson('c', FP.skills)])], target)
      const bp = examBlueprint(c)
      expect(bp.questions).toBeGreaterThanOrEqual(bp.skills)
      if (bp.questions > bp.skills) expect(bp.minutes, `target ${target}`).toBeLessThanOrEqual(target)
    }
  })

  it('is empty for a course with nothing recorded', () => {
    const c = course([unit('u1', [lesson('a', POWER.skills, 'coming-soon')])])
    expect(buildExam(c)).toEqual([])
    expect(examBlueprint(c)).toMatchObject({ questions: 0, minutes: 0, partial: true, parts: [] })
  })
})

describe('buildSkillPractice', () => {
  it('builds 4 questions on one skill at difficulties 1, 2, 2, 3', () => {
    const id = POWER.skills[0] as string
    const refs = buildSkillPractice(id, { rng: createRng(1) })
    expect(refs.map((r) => r.skillId)).toEqual([id, id, id, id])
    expect(refs.map((r) => r.difficulty)).toEqual([1, 2, 2, 3])
    expect(new Set(refs.map(fingerprint)).size).toBe(4)
    expect(buildSkillPractice(id, { rng: createRng(1) })).toEqual(refs)
  })

  it('returns [] for an unknown skill', () => {
    expect(buildSkillPractice('nope.unknown')).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Mastery challenge
// ---------------------------------------------------------------------------

function skillState(skillId: string, level: MasteryLevel, extra: Partial<SkillProgress> = {}): SkillProgress {
  return { skillId, level, correct: 3, total: 4, streak: 1, lastSeen: NOW - 5 * 24 * HOUR, misconceptions: {}, openMisconceptions: [], ...extra }
}

function withSkills(s: ProgressState, levels: Record<string, MasteryLevel>, extra: Record<string, Partial<SkillProgress>> = {}): ProgressState {
  const skills = { ...s.skills }
  for (const [id, level] of Object.entries(levels)) skills[id] = skillState(id, level, extra[id])
  return { ...s, skills }
}

const challengeSession = (finishedAt: number, scope?: SessionRecord['scope']): SessionRecord => ({
  id: `ch-${finishedAt}`,
  mode: 'challenge',
  lessonId: null,
  startedAt: finishedAt - HOUR / 6,
  finishedAt,
  total: 6,
  correct: 4,
  attemptIds: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'],
  ...(scope ? { scope } : {}),
})

describe('mastery challenge', () => {
  const S = courseSkills(mcv4u)
  const base = () => createEmptyProgress('dev', NOW)
  const unlockedState = () => withSkills(base(), { [S[0] as string]: 'proficient', [S[1] as string]: 'familiar', [S[2] as string]: 'familiar', [S[3] as string]: 'attempted' })

  it('is locked below 3 Familiar+ or without a Proficient+, and returns []', () => {
    const a = withSkills(base(), { [S[0] as string]: 'familiar', [S[1] as string]: 'familiar', [S[2] as string]: 'familiar' })
    expect(challengeAvailability(a, mcv4u, NOW)).toMatchObject({ unlocked: false, familiarOrHigher: 3, proficientOrHigher: 0, meetsSkillRule: false })
    expect(buildMasteryChallenge(a, mcv4u, { now: NOW })).toEqual([])
    const b = withSkills(base(), { [S[0] as string]: 'mastered', [S[1] as string]: 'familiar' })
    expect(challengeAvailability(b, mcv4u, NOW)).toMatchObject({ unlocked: false, familiarOrHigher: 2, proficientOrHigher: 1 })
    expect(buildMasteryChallenge(b, mcv4u, { now: NOW })).toEqual([])
    expect(buildMasteryChallenge(base(), mcv4u, { now: NOW })).toEqual([])
  })

  it('ignores skills that are not in ready lessons', () => {
    const s = withSkills(unlockedState(), { 'mcv4u.u1.l1.power-rule': 'mastered' })
    expect(challengeAvailability(s, mcv4u, NOW).familiarOrHigher).toBe(3)
  })

  it('unlocked: exactly 6 questions on 3 distinct skills, 2 each, never back to back', () => {
    for (let i = 0; i < 15; i++) {
      const refs = buildMasteryChallenge(unlockedState(), mcv4u, { now: NOW, rng: createRng(i) })
      expect(refs).toHaveLength(6)
      const counts = countBy(refs, (r) => r.skillId)
      expect(Object.values(counts)).toEqual([2, 2, 2])
      expect(refs.filter((r, k) => k > 0 && refs[k - 1]?.skillId === r.skillId)).toHaveLength(0)
      expect(Object.keys(counts).every((id) => ['familiar', 'proficient', 'mastered'].includes(unlockedState().skills[id]?.level ?? ''))).toBe(true)
      expect(new Set(refs.map(fingerprint)).size).toBe(6)
    }
  })

  it('asks one question at the last practised difficulty and one a level higher (max 3)', () => {
    const s = unlockedState()
    const attempt = (skillId: string, difficulty: 1 | 2 | 3, i: number) => ({
      id: `a${i}`,
      ts: NOW - HOUR * (10 - i),
      sessionId: 'x',
      mode: 'practice' as const,
      lessonId: getSkill(skillId)?.lessonId ?? '',
      skillId,
      seed: i,
      difficulty,
      correct: true,
      timeSec: 30,
      parts: [],
      stemSnapshot: '',
    })
    const st: ProgressState = { ...s, attempts: [attempt(S[0] as string, 1, 1), attempt(S[1] as string, 3, 2)] }
    const refs = buildMasteryChallenge(st, mcv4u, { now: NOW, rng: createRng(1) })
    const ds = (id: string) => refs.filter((r) => r.skillId === id).map((r) => r.difficulty).sort()
    expect(ds(S[0] as string)).toEqual([1, 2])
    expect(ds(S[1] as string)).toEqual([3, 3])
    expect(ds(S[2] as string)).toEqual([2, 3]) // no attempt stored: starts at 2
  })

  it('chooses due skills first, then open misconceptions, then Familiar, then Proficient', () => {
    const ids = S.slice(0, 6) as string[]
    const [due, misc, fam1, fam2, prof, mast] = ids as [string, string, string, string, string, string]
    const misconception = getSkill(misc)?.misconceptionIds[0] as string
    const s = withSkills(
      base(),
      { [due]: 'proficient', [misc]: 'proficient', [fam1]: 'familiar', [fam2]: 'familiar', [prof]: 'proficient', [mast]: 'mastered' },
      {
        [due]: { reviewStage: 1, nextReviewAt: NOW - HOUR, lastSeen: NOW - HOUR },
        [misc]: { openMisconceptions: [misconception], lastSeen: NOW - HOUR },
        [fam1]: { lastSeen: NOW - 2 * HOUR },
        [fam2]: { lastSeen: NOW - 9 * HOUR },
      },
    )
    expect(challengeSkills(s, mcv4u, NOW)).toEqual([due, misc, fam2])
    const refs = buildMasteryChallenge(s, mcv4u, { now: NOW, rng: createRng(2) })
    expect(new Set(refs.map((r) => r.skillId))).toEqual(new Set([due, misc, fam2]))
    expect(refs.filter((r) => r.skillId === misc).some((r) => r.targetMisconception === misconception)).toBe(true)
  })

  it('opens once per 12 hours', () => {
    const s = unlockedState()
    const recent = { ...s, sessions: [challengeSession(NOW - 2 * HOUR, { kind: 'course', id: mcv4u.id })] }
    const av = challengeAvailability(recent, mcv4u, NOW)
    expect(av).toMatchObject({ unlocked: false, meetsSkillRule: true })
    expect(av.cooldownEndsAt).toBe(NOW - 2 * HOUR + CHALLENGE_COOLDOWN_MS)
    expect(buildMasteryChallenge(recent, mcv4u, { now: NOW })).toEqual([])
    const old = { ...s, sessions: [challengeSession(NOW - 13 * HOUR)] }
    expect(challengeAvailability(old, mcv4u, NOW)).toMatchObject({ unlocked: true, cooldownEndsAt: null })
    // another course's challenge doesn't count
    const other = { ...s, sessions: [challengeSession(NOW - HOUR, { kind: 'course', id: 'other' })] }
    expect(challengeAvailability(other, mcv4u, NOW).unlocked).toBe(true)
    // an unfinished or empty challenge doesn't start the cooldown
    const open = { ...s, sessions: [{ ...challengeSession(NOW - HOUR), finishedAt: null }] }
    expect(challengeAvailability(open, mcv4u, NOW).unlocked).toBe(true)
  })
})
