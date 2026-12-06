/**
 * The unit test and exam blueprints (questions, minutes, marks, coverage) of the published course,
 * with their plans worked out ahead of time.
 *
 * Planning a test (engine/assessments.ts) samples 6 to 96 generated questions per skill and
 * difficulty. Done while rendering, it held the main thread for most of a second on the home page
 * (its Tests and exam rows), on every lesson page (the unit test line) and on the unit page. A plan
 * depends only on the content, so scripts/assessment-facts.ts plans each published unit test and
 * course exam once with the real engine and writes its numbers to assessmentFacts.generated.ts;
 * assessmentFacts.test.ts plans them again and fails, with the command to run, when that file no
 * longer matches the content.
 *
 * Each plan carries a key of what it was planned from (assessmentFactsPlan.ts). A unit or course
 * whose key differs (a test fixture, or practice changed since the file was made) is planned by
 * the engine, as before, so the numbers are always the engine's. The rest of a blueprint (the
 * lessons covered, whether only some are recorded, each exam part's name) comes from the content
 * as it is now, exactly as the engine's unitTestBlueprint and examBlueprint build it.
 */
import {
  courseReadyLessons,
  EXAM_TARGET_MINUTES,
  examBlueprint,
  readyLessonsOf,
  UNIT_TEST_TARGET_MINUTES,
  unitTestBlueprint,
  type Blueprint,
  type ExamBlueprint,
  type ExamPartBlueprint,
} from '../engine/assessments'
import { EXAM_FACTS, UNIT_TEST_FACTS } from './assessmentFacts.generated'
import { coveredSkills, examKey, unitTestKey } from './assessmentFactsPlan'
import type { Course, Unit } from './types'

const unitBlueprints = new WeakMap<Unit, Blueprint>()
const examBlueprints = new WeakMap<Course, ExamBlueprint>()

/** The unit's test from its precomputed plan, or null when there is none for this unit's practice. */
export function precomputedUnitTest(unit: Unit): Blueprint | null {
  const fact = Object.hasOwn(UNIT_TEST_FACTS, unit.id) ? UNIT_TEST_FACTS[unit.id] : undefined
  if (!fact || fact.key !== unitTestKey(unit)) return null
  const ready = readyLessonsOf(unit)
  return {
    questions: fact.questions,
    minutes: fact.minutes,
    marks: fact.marks,
    lessonIds: ready.map((l) => l.id),
    partial: ready.length < unit.lessons.length || ready.length === 0,
    targetMinutes: unit.test?.targetMinutes ?? UNIT_TEST_TARGET_MINUTES,
    skills: coveredSkills([unit]).length,
  }
}

/** The course's exam from its precomputed plan, or null when there is none for this course's practice. */
export function precomputedExam(course: Course): ExamBlueprint | null {
  const fact = Object.hasOwn(EXAM_FACTS, course.id) ? EXAM_FACTS[course.id] : undefined
  if (!fact || fact.key !== examKey(course)) return null
  const ready = courseReadyLessons(course)
  const allLessons = course.units.reduce((n, u) => n + u.lessons.length, 0)
  const parts: ExamPartBlueprint[] = []
  for (const unit of course.units) {
    const part = fact.parts.find((p) => p.id === unit.id)
    if (!part) continue
    parts.push({
      id: unit.id,
      title: unit.title,
      unitNumber: unit.number,
      marks: part.marks,
      questions: part.questions,
      lessonIds: readyLessonsOf(unit).map((l) => l.id),
    })
  }
  return {
    questions: fact.questions,
    minutes: fact.minutes,
    marks: fact.marks,
    lessonIds: ready.map((l) => l.id),
    partial: ready.length === 0 || ready.length < allLessons || course.units.some((u) => u.lessons.length === 0),
    targetMinutes: course.exam?.targetMinutes ?? EXAM_TARGET_MINUTES,
    skills: coveredSkills(course.units).length,
    parts,
  }
}

/**
 * The unit's test blueprint: from the precomputed plan when it fits this unit, otherwise the
 * engine's (`unitTestBlueprint`). The same blueprint either way; cached per unit object.
 */
export function unitTestFacts(unit: Unit): Blueprint {
  let bp = unitBlueprints.get(unit)
  if (!bp) {
    bp = precomputedUnitTest(unit) ?? unitTestBlueprint(unit)
    unitBlueprints.set(unit, bp)
  }
  return bp
}

/**
 * The course exam's blueprint: from the precomputed plan when it fits this course, otherwise the
 * engine's (`examBlueprint`). The same blueprint either way; cached per course object.
 */
export function examFacts(course: Course): ExamBlueprint {
  let bp = examBlueprints.get(course)
  if (!bp) {
    bp = precomputedExam(course) ?? examBlueprint(course)
    examBlueprints.set(course, bp)
  }
  return bp
}
