/**
 * CONTRACT (WP1): unit tests and the course exam. Coverage beats the clock:
 * every skill of every READY lesson in scope appears at least once; the time
 * limit is derived from the items' estimated times and stays close to the
 * target (30 min unit test, 90 min exam).
 *
 * How a unit test / the exam is planned (`planAssessment`):
 *  1. one item per skill of every ready lesson, in lesson order, at difficulty 2;
 *  2. while the estimate is over the target, the longest item drops one
 *     difficulty (a shorter variant) — but no skill is ever dropped. A unit
 *     test that is still over its target therefore runs on every skill's
 *     shortest variant (`npx tsx scripts/measure-assessments.ts` prints each
 *     test's current skill count and length);
 *  3. while there is room, second items are added (at most 2 per skill):
 *     authored extras first, then automatic ones spreading across parts and
 *     achievement categories. Second items (and the step-ups below) only go in
 *     when the total stays within the target, so only coverage can push a
 *     test past it; when no second item fits, a first item may move up a
 *     difficulty;
 *  4. the limit is the estimated total rounded up to 5 minutes.
 * Coming-soon lessons never contribute questions.
 *
 * The plan depends only on the content (never on the learner's progress or on
 * the seeds drawn), so the blueprint the cards show — questions, minutes,
 * marks — is exactly what every attempt gets, and the blueprint's `minutes`
 * is the time limit the timer runs (`TimedAssessment` takes it as a prop).
 * An item's time is its skill's average `estSeconds` at that difficulty, so a
 * particular draw may be estimated a minute or so either side of the limit.
 */
import { getSkill } from '../content/index'
import type { Course, Lesson, SetItem, Unit } from '../content/types'
import type { ProgressState } from '../lib/progress/types'
import type { ProblemRef } from './api'
import { tryGenerateProblem } from './generate'
import { createRng, randomSeed } from './rng'
import { clampDifficulty, quizSectionOf, QUIZ_SECTION_ORDER, RefFactory, seedSource, shuffleSpread, type BuildOptions } from './session'
import type { AchievementCategory, Difficulty, Rng } from './types'

export type { BuildOptions } from './session'

export interface Blueprint {
  questions: number
  /** time limit in minutes (derived, near the target) */
  minutes: number
  marks: number
  lessonIds: string[]
  /** true when only some of the unit's/course's lessons are ready */
  partial: boolean
  /** the target the limit was fitted to (unit.test / course.exam targetMinutes) */
  targetMinutes: number
  /** distinct skills covered — every skill of every ready lesson in scope */
  skills: number
}

export interface ExamPartBlueprint {
  /** the unit id (exam parts are units) */
  id: string
  title: string
  /** the unit's number (5.5 allowed) */
  unitNumber: number
  marks: number
  questions: number
  lessonIds: string[]
}

export type ExamBlueprint = Blueprint & { parts: ExamPartBlueprint[] }

/** An exam question: which part (unit) it belongs to. */
export type ExamRef = ProblemRef & { partId: string }

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const UNIT_TEST_TARGET_MINUTES = 30
export const EXAM_TARGET_MINUTES = 90
/** never more than this many questions on one skill in a test or the exam */
export const MAX_PER_SKILL = 2
/** time limits are rounded up to this many minutes */
export const LIMIT_STEP_MINUTES = 5

const PREFERRED_DIFFICULTY: Difficulty = 2
const DEFAULT_EST_SECONDS = 90
/** Seeds sampled for every item estimate… */
const SAMPLE_SEEDS = 6
/** …and for a skill whose time or marks change with the case drawn, enough for a steady average. */
const VARIABLE_SAMPLE_SEEDS = 96

/** Time limit for a set of items: the estimated total rounded up to 5 minutes (at least 5). */
export function timeLimitMinutes(estimatedSeconds: number): number {
  const minutes = Math.max(0, estimatedSeconds) / 60
  return Math.max(LIMIT_STEP_MINUTES, Math.ceil(minutes / LIMIT_STEP_MINUTES - 1e-9) * LIMIT_STEP_MINUTES)
}

// ---------------------------------------------------------------------------
// Scope: ready lessons and their skills
// ---------------------------------------------------------------------------

/** Lessons that can be assessed: recorded (ready) and with at least one known skill. */
export function readyLessonsOf(unit: Unit): Lesson[] {
  return unit.lessons.filter((l) => l.status === 'ready' && l.skills.some((id) => getSkill(id) !== undefined))
}

/** Every ready lesson of the course, in course order. */
export function courseReadyLessons(course: Course): Lesson[] {
  return course.units.flatMap(readyLessonsOf)
}

interface CoverSkill {
  skillId: string
  lessonId: string
  unitId: string
  order: number
}

/** Each known skill of the ready lessons once, in unit → lesson → skill order. */
function coverage(units: readonly Unit[]): CoverSkill[] {
  const out: CoverSkill[] = []
  const seen = new Set<string>()
  for (const unit of units) {
    for (const lesson of readyLessonsOf(unit)) {
      for (const skillId of lesson.skills) {
        if (seen.has(skillId) || !getSkill(skillId)) continue
        seen.add(skillId)
        out.push({ skillId, lessonId: lesson.id, unitId: unit.id, order: out.length })
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Estimates (averaged over seeds, cached)
// ---------------------------------------------------------------------------

interface ItemEstimate {
  estSec: number
  marks: number
  category: AchievementCategory
}

const estimates = new Map<string, ItemEstimate | null>()

/**
 * Average time, marks and category of a skill's questions at one difficulty.
 * Most generators give the same time and marks for every seed, so 6 seeds
 * settle it; a skill whose time depends on the case drawn (e.g. which wrong
 * solution an error-analysis question shows) is sampled much more widely, so
 * the average — and with it the time limit — doesn't hinge on a few seeds.
 */
function estimate(skillId: string, difficulty: Difficulty): ItemEstimate | null {
  const key = `${skillId}|${difficulty}`
  if (estimates.has(key)) return estimates.get(key) ?? null
  let sec = 0
  let marks = 0
  let n = 0
  const seenSec = new Set<number>()
  const seenMarks = new Set<number>()
  const categories = new Map<AchievementCategory, number>()
  for (let seed = 1, limit = SAMPLE_SEEDS; seed <= limit; seed++) {
    const p = tryGenerateProblem({ skillId, seed, difficulty })
    if (p) {
      n++
      const s = Number.isFinite(p.estSeconds) && p.estSeconds > 0 ? p.estSeconds : DEFAULT_EST_SECONDS
      const m = typeof p.marks === 'number' && p.marks >= 1 ? Math.round(p.marks) : Math.max(1, p.parts.length)
      sec += s
      marks += m
      seenSec.add(s)
      seenMarks.add(m)
      const c = quizSectionOf(p)
      categories.set(c, (categories.get(c) ?? 0) + 1)
    }
    if (seed === SAMPLE_SEEDS && (seenSec.size > 1 || seenMarks.size > 1 || categories.size > 1)) limit = VARIABLE_SAMPLE_SEEDS
  }
  let out: ItemEstimate | null = null
  if (n > 0) {
    const category = [...categories.entries()].sort((a, b) => b[1] - a[1] || QUIZ_SECTION_ORDER.indexOf(a[0]) - QUIZ_SECTION_ORDER.indexOf(b[0]))[0]?.[0] ?? 'KU'
    out = { estSec: sec / n, marks: Math.round(marks / n), category }
  }
  estimates.set(key, out)
  return out
}

// ---------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------

export interface PlanItem {
  skillId: string
  lessonId: string
  unitId: string
  difficulty: Difficulty
  estSec: number
  marks: number
  category: AchievementCategory
  /** a second question on the skill (added to use the time well) */
  second: boolean
}

interface PlanOptions {
  extraItems?: readonly SetItem[]
}

const otherDifficulties = (d: Difficulty): Difficulty[] => (d === 2 ? [3, 1] : d === 1 ? [2, 3] : [2, 1])

function withEstimate(skill: CoverSkill, difficulty: Difficulty, second: boolean): PlanItem | null {
  const e = estimate(skill.skillId, difficulty)
  return e ? { skillId: skill.skillId, lessonId: skill.lessonId, unitId: skill.unitId, difficulty, ...e, second } : null
}

/** The first item for a skill at the preferred difficulty (or the nearest one that generates). */
function firstItem(skill: CoverSkill): PlanItem | null {
  for (const d of [PREFERRED_DIFFICULTY, 1, 3] as const) {
    const item = withEstimate(skill, d, false)
    if (item) return item
  }
  return null
}

const total = (items: readonly PlanItem[]) => items.reduce((sum, it) => sum + it.estSec, 0)

/**
 * Plans an assessment over the given skills: coverage first (one item per
 * skill, shorter variants when over target), then second items and step-ups
 * while the estimate stays within the target. Deterministic, and independent
 * of the learner, so a blueprint always matches the test that is built.
 */
export function planAssessment(skills: readonly CoverSkill[], targetSec: number, opts: PlanOptions = {}): PlanItem[] {
  const items: PlanItem[] = []
  for (const s of skills) {
    const it = firstItem(s)
    if (it) items.push(it)
  }
  if (items.length === 0) return []

  // 2. Over the target: shorter variants for the longest items (coverage beats the clock).
  for (let guard = 0; total(items) > targetSec && guard < items.length * 3; guard++) {
    let best = -1
    let bestSec = -Infinity
    let bestSaving = 0
    items.forEach((it, i) => {
      if (it.difficulty === 1) return
      const shorter = estimate(it.skillId, clampDifficulty(it.difficulty - 1))
      if (!shorter) return
      const saving = it.estSec - shorter.estSec
      if (saving <= 0) return
      if (it.estSec > bestSec || (it.estSec === bestSec && saving > bestSaving)) [best, bestSec, bestSaving] = [i, it.estSec, saving]
    })
    if (best === -1) break
    const it = items[best] as PlanItem
    const skill = skills.find((s) => s.skillId === it.skillId) as CoverSkill
    items[best] = withEstimate(skill, clampDifficulty(it.difficulty - 1), false) as PlanItem
  }

  const bySkill = new Map(skills.map((s) => [s.skillId, s]))
  const count = (skillId: string) => items.filter((it) => it.skillId === skillId).length
  // Extras never take the estimate past the target (a little float slack): only coverage may.
  const fits = (sec: number) => total(items) + sec <= targetSec + 1e-6

  // 3. Authored extras (in scope only, never past MAX_PER_SKILL), while they fit: like every
  //    second item they give way to the clock — only the one-per-skill coverage is guaranteed.
  for (const extra of opts.extraItems ?? []) {
    const skill = bySkill.get(extra.skillId)
    if (!skill) continue
    for (let k = 0; k < extra.count && count(skill.skillId) < MAX_PER_SKILL; k++) {
      const first = items.find((it) => it.skillId === skill.skillId)
      const d = extra.difficulty ?? (first ? (otherDifficulties(first.difficulty)[0] as Difficulty) : PREFERRED_DIFFICULTY)
      const it = withEstimate(skill, d, true)
      if (it && fits(it.estSec)) items.push(it)
    }
  }

  // 4. Room left: second items (variety across parts and categories, then course order), then step-ups.
  const skillsPerUnit = new Map<string, number>()
  for (const s of skills) skillsPerUnit.set(s.unitId, (skillsPerUnit.get(s.unitId) ?? 0) + 1)

  for (let guard = 0; guard < skills.length * MAX_PER_SKILL; guard++) {
    const perCategory = new Map<AchievementCategory, number>()
    const perUnit = new Map<string, number>()
    for (const it of items) {
      perCategory.set(it.category, (perCategory.get(it.category) ?? 0) + 1)
      perUnit.set(it.unitId, (perUnit.get(it.unitId) ?? 0) + 1)
    }
    const candidates: { item: PlanItem; key: number[] }[] = []
    for (const s of skills) {
      if (count(s.skillId) >= MAX_PER_SKILL) continue
      const first = items.find((it) => it.skillId === s.skillId)
      if (!first) continue
      const options = [...otherDifficulties(first.difficulty), first.difficulty]
      for (const d of options) {
        const it = withEstimate(s, d, true)
        if (!it || !fits(it.estSec)) continue
        const unitFill = (perUnit.get(s.unitId) ?? 0) / Math.max(1, skillsPerUnit.get(s.unitId) ?? 1)
        candidates.push({ item: it, key: [unitFill, perCategory.get(it.category) ?? 0, s.order] })
        break
      }
    }
    if (candidates.length === 0) break
    candidates.sort((a, b) => {
      for (let k = 0; k < a.key.length; k++) if ((a.key[k] as number) !== (b.key[k] as number)) return (a.key[k] as number) - (b.key[k] as number)
      return 0
    })
    items.push((candidates[0] as { item: PlanItem }).item)
  }

  // Still room and nothing left to add: let first items step up one difficulty (longest saving first).
  for (let guard = 0; guard < items.length; guard++) {
    let best = -1
    let bestGain = 0
    items.forEach((it, i) => {
      if (it.second || it.difficulty === 3) return
      const up = clampDifficulty(it.difficulty + 1)
      // keep two questions on one skill at different difficulties
      if (items.some((o) => o.second && o.skillId === it.skillId && o.difficulty === up)) return
      const harder = estimate(it.skillId, up)
      if (!harder) return
      const gain = harder.estSec - it.estSec
      if (gain > 0 && fits(gain) && gain > bestGain) [best, bestGain] = [i, gain]
    })
    if (best === -1) break
    const it = items[best] as PlanItem
    items[best] = withEstimate(bySkill.get(it.skillId) as CoverSkill, clampDifficulty(it.difficulty + 1), false) as PlanItem
  }

  // Keep coverage order: each skill's items together, first item before the second.
  return [...items].sort((a, b) => (bySkill.get(a.skillId)?.order ?? 0) - (bySkill.get(b.skillId)?.order ?? 0) || Number(a.second) - Number(b.second))
}

function blueprintOf(plan: readonly PlanItem[], lessonIds: string[], partial: boolean, targetMinutes: number, skills: number): Blueprint {
  return {
    questions: plan.length,
    minutes: plan.length ? timeLimitMinutes(total(plan)) : 0,
    marks: plan.reduce((n, it) => n + it.marks, 0),
    lessonIds,
    partial,
    targetMinutes,
    skills,
  }
}

/** Lays planned items out as a test: sections K/U → APP → TH → COM, shuffled inside a section, fresh seeds. */
function layOut(plan: readonly PlanItem[], rng: Rng, factory: RefFactory): ProblemRef[] {
  const sections = new Map<AchievementCategory, ProblemRef[]>()
  for (const it of plan) {
    const { ref, problem } = factory.makeWithProblem(it.skillId, it.difficulty)
    if (!problem) continue // a generator that fails is skipped rather than breaking the test
    const section = quizSectionOf(problem)
    sections.set(section, [...(sections.get(section) ?? []), ref])
  }
  return QUIZ_SECTION_ORDER.flatMap((section) => shuffleSpread(sections.get(section) ?? [], rng))
}

const rngOf = (opts: BuildOptions | undefined): Rng => opts?.rng ?? createRng(randomSeed())

// ---------------------------------------------------------------------------
// Unit test (~30 min, timed)
// ---------------------------------------------------------------------------

const unitTarget = (unit: Unit) => unit.test?.targetMinutes ?? UNIT_TEST_TARGET_MINUTES

/** Plans are pure functions of the content, so cache them (blueprints are read on every card render). */
const unitPlans = new WeakMap<Unit, PlanItem[]>()
const examPlans = new WeakMap<Course, PlanItem[]>()

function unitPlan(unit: Unit): PlanItem[] {
  let plan = unitPlans.get(unit)
  if (!plan) {
    plan = planAssessment(coverage([unit]), unitTarget(unit) * 60, { extraItems: unit.test?.extraItems })
    unitPlans.set(unit, plan)
  }
  return plan
}

export function unitTestBlueprint(unit: Unit): Blueprint {
  const ready = readyLessonsOf(unit)
  const plan = unitPlan(unit)
  return blueprintOf(
    plan,
    ready.map((l) => l.id),
    ready.length < unit.lessons.length || ready.length === 0,
    unitTarget(unit),
    coverage([unit]).length,
  )
}

/**
 * Every skill of every ready lesson in the unit at least once, ≈ the unit's
 * target time; [] when nothing is ready. Same plan as `unitTestBlueprint`
 * (fresh seeds each call); `progress` is accepted for older callers and ignored.
 */
export function buildUnitTest(unit: Unit, opts: BuildOptions & { progress?: ProgressState } = {}): ProblemRef[] {
  const plan = unitPlan(unit)
  if (plan.length === 0) return []
  const rng = rngOf(opts)
  return layOut(plan, rng, new RefFactory(seedSource(rng)))
}

// ---------------------------------------------------------------------------
// Course exam (~90 min, timed, one sitting)
// ---------------------------------------------------------------------------

const examTarget = (course: Course) => course.exam?.targetMinutes ?? EXAM_TARGET_MINUTES

function examPlan(course: Course): PlanItem[] {
  let plan = examPlans.get(course)
  if (!plan) {
    plan = planAssessment(coverage(course.units), examTarget(course) * 60)
    examPlans.set(course, plan)
  }
  return plan
}

export function examBlueprint(course: Course): ExamBlueprint {
  const ready = courseReadyLessons(course)
  const allLessons = course.units.reduce((n, u) => n + u.lessons.length, 0)
  const plan = examPlan(course)
  const parts: ExamPartBlueprint[] = []
  for (const unit of course.units) {
    const items = plan.filter((it) => it.unitId === unit.id)
    if (items.length === 0) continue
    parts.push({
      id: unit.id,
      title: unit.title,
      unitNumber: unit.number,
      marks: items.reduce((n, it) => n + it.marks, 0),
      questions: items.length,
      lessonIds: readyLessonsOf(unit).map((l) => l.id),
    })
  }
  // a course is "partly recorded" while any lesson — or any unit still waiting for lessons — isn't ready
  const partial = ready.length === 0 || ready.length < allLessons || course.units.some((u) => u.lessons.length === 0)
  return { ...blueprintOf(plan, ready.map((l) => l.id), partial, examTarget(course), coverage(course.units).length), parts }
}

/**
 * Every skill of every ready lesson in the course at least once (at most twice),
 * ≈ the exam's target time. One part per unit (partId = unit id), parts in unit
 * order, each laid out K/U → APP → TH → COM. [] when nothing is ready. Same
 * plan as `examBlueprint`; `progress` is accepted for older callers and ignored.
 */
export function buildExam(course: Course, opts: BuildOptions & { progress?: ProgressState } = {}): ExamRef[] {
  const plan = examPlan(course)
  if (plan.length === 0) return []
  const rng = rngOf(opts)
  const factory = new RefFactory(seedSource(rng))
  return course.units.flatMap((unit) =>
    layOut(
      plan.filter((it) => it.unitId === unit.id),
      rng,
      factory,
    ).map((ref) => ({ ...ref, partId: unit.id })),
  )
}
