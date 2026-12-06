/**
 * The precomputed unit test and exam plans (assessmentFacts.generated.ts) are the engine's, for
 * the practice as it is now: planned again here with the real engine, they must match, or the test
 * says how to regenerate them. The blueprints the home, unit and lesson pages build from them are
 * exactly the engine's, and a unit or course planned from other practice is planned by the engine
 * as before. A lesson with no practice (one published from the admin dashboard) changes no plan,
 * so publishing one never makes the file stale.
 */
import { describe, expect, it } from 'vitest'
import { unitTestInfo } from '../components/course/assessmentInfo'
import infoSrc from '../components/course/assessmentInfo.ts?raw'
import { unitTestInfo as lessonUnitTestInfo } from '../components/lesson/unitTest'
import lessonSrc from '../components/lesson/unitTest.ts?raw'
import { examBlueprint, unitTestBlueprint } from '../engine/assessments'
import { examFacts, precomputedExam, precomputedUnitTest, unitTestFacts } from './assessmentFacts'
import factsSrc from './assessmentFacts.ts?raw'
import { EXAM_FACTS, UNIT_TEST_FACTS } from './assessmentFacts.generated'
import generatedSrc from './assessmentFacts.generated.ts?raw'
import { assessmentFactsModule, examKey, factSummary, planAssessmentFacts, REGENERATE_FACTS, unitTestKey } from './assessmentFactsPlan'
import planSrc from './assessmentFactsPlan.ts?raw'
import { courses } from './index'
import { mcv4u } from './mcv4u/course'
import type { Course, Lesson, Unit } from './types'

const STALE = `src/content/assessmentFacts.generated.ts is out of date with the practice. Regenerate it with: ${REGENERATE_FACTS}`
const planned = planAssessmentFacts(courses)
const units = courses.flatMap((c) => c.units)
const course = courses[0] as Course
const unit = course.units[0] as Unit
const NBSP = '\u00a0'

/** Shaped like a lesson published from the admin dashboard (media/pipeline/make_lesson.py): a video and no practice. */
const published: Lesson = {
  id: `${unit.id}.published-lesson`,
  slug: 'published-lesson',
  title: 'A Published Lesson',
  summary: 'From the admin dashboard.',
  status: 'ready',
  skills: [],
  video: { src: '/v.mp4', durationSec: 600, chapters: [] },
}

describe('the precomputed test and exam plans', () => {
  it('match the engine’s plan of every published unit test and course exam', () => {
    for (const c of courses) {
      for (const u of c.units) {
        const fact = UNIT_TEST_FACTS[u.id]
        const now = planned.unitTests[u.id]
        const where = `Unit ${u.number} test: the engine plans ${now ? factSummary(now) : 'nothing'}; the file has ${fact ? factSummary(fact) : 'nothing'}. ${STALE}`
        expect(fact, where).toEqual(now)
      }
      const fact = EXAM_FACTS[c.id]
      const now = planned.exams[c.id]
      const where = `${c.title} exam: the engine plans ${now ? factSummary(now) : 'nothing'}; the file has ${fact ? factSummary(fact) : 'nothing'}. ${STALE}`
      expect(fact, where).toEqual(now)
    }
    // nothing left over from a unit or course that is no longer published
    expect(Object.keys(UNIT_TEST_FACTS).sort(), STALE).toEqual(Object.keys(planned.unitTests).sort())
    expect(Object.keys(EXAM_FACTS).sort(), STALE).toEqual(Object.keys(planned.exams).sort())
  })

  it('are exactly the file the script writes (LF line endings)', () => {
    expect(generatedSrc.includes('\r'), STALE).toBe(false)
    expect(generatedSrc, STALE).toBe(assessmentFactsModule(planned, courses))
  })

  it('load neither the answer checker nor the engine’s public barrel (they are on every page)', () => {
    for (const src of [factsSrc, planSrc, infoSrc, lessonSrc]) expect(src).not.toMatch(/from '[./]*engine\/(api|check)'/)
  })
})

describe('the blueprints built from them', () => {
  it('are exactly the engine’s for every published unit test and course exam', () => {
    for (const u of units) {
      const pre = precomputedUnitTest(u)
      expect(pre, `${u.id}: ${STALE}`).not.toBeNull()
      expect(pre, `${u.id}: ${STALE}`).toEqual(unitTestBlueprint(u))
    }
    for (const c of courses) {
      const pre = precomputedExam(c)
      expect(pre, `${c.id}: ${STALE}`).not.toBeNull()
      expect(pre, `${c.id}: ${STALE}`).toEqual(examBlueprint(c))
    }
  })

  it('give the home, unit and lesson pages exactly the engine’s numbers', () => {
    for (const u of units) {
      const live = unitTestBlueprint(u)
      expect(unitTestFacts(u), `${u.id}: ${STALE}`).toEqual(live)
      // the home page's test rows, the unit page's test row and Up next (course/assessmentInfo.ts)
      const info = unitTestInfo(u)
      expect({ questions: info.questions, minutes: info.minutes, marks: info.marks, partial: info.partial }).toEqual({
        questions: live.questions,
        minutes: live.minutes,
        marks: live.marks > 0 ? live.marks : null,
        partial: live.partial,
      })
      expect(info.lessons.map((l) => l.id)).toEqual(live.lessonIds)
      // the lesson page's unit test line and the video's end card (lesson/unitTest.ts)
      const line = lessonUnitTestInfo(u)
      expect(line.blueprint).toEqual(live)
      expect(line.length).toBe(`${live.questions}${NBSP}questions · ${live.minutes}${NBSP}min`)
      expect(line.meta).toBe(line.length)
    }
    for (const c of courses) expect(examFacts(c), `${c.id}: ${STALE}`).toEqual(examBlueprint(c))
  })

  it('stay the engine’s when a lesson with no practice is published from the admin dashboard', () => {
    const withPublished: Unit = { ...unit, lessons: [...unit.lessons, published] }
    expect(unitTestKey(withPublished)).toBe(unitTestKey(unit))
    const pre = precomputedUnitTest(withPublished)
    expect(pre).not.toBeNull()
    expect(pre).toEqual(unitTestBlueprint(withPublished))
    // only some of the unit's lessons are tested now
    expect(pre?.partial).toBe(true)
    const courseWith: Course = { ...course, units: course.units.map((u) => (u === unit ? withPublished : u)) }
    expect(examKey(courseWith)).toBe(examKey(course))
    expect(precomputedExam(courseWith)).toEqual(examBlueprint(courseWith))
  })

  it('stay fresh when the first lesson of a unit with nothing published yet comes from the admin dashboard', () => {
    // a unit of the plan that is not on the site yet; publishing a lesson into it puts it on the site
    const planned4 = mcv4u.units.find((u) => !course.units.some((p) => p.id === u.id)) as Unit
    const firstLesson: Lesson = { ...published, id: `${planned4.id}.published-lesson` }
    const newUnit: Unit = { ...planned4, lessons: [firstLesson] }
    const courseWith: Course = { ...course, units: [...course.units, newUnit] }
    // nothing to plan for that unit, so the file the script writes does not change (the publish
    // worker runs these tests: a lesson with no practice must never fail them)
    expect(assessmentFactsModule(planAssessmentFacts([courseWith]), [courseWith])).toBe(assessmentFactsModule(planned, courses))
    expect(unitTestFacts(newUnit)).toEqual(unitTestBlueprint(newUnit))
    expect(unitTestFacts(newUnit).questions).toBe(0)
    expect(precomputedExam(courseWith)).not.toBeNull()
    expect(precomputedExam(courseWith)).toEqual(examBlueprint(courseWith))
  })

  it('stay the engine’s for the whole plan, with its coming-soon lessons (partly recorded)', () => {
    for (const u of mcv4u.units) {
      const pre = precomputedUnitTest(u)
      if (u.lessons.some((l) => l.status === 'ready' && l.skills.length > 0)) expect(pre).not.toBeNull()
      if (pre) expect(pre).toEqual(unitTestBlueprint(u))
    }
    expect(precomputedExam(mcv4u)).not.toBeNull()
    expect(precomputedExam(mcv4u)).toEqual(examBlueprint(mcv4u))
    expect(precomputedExam(mcv4u)?.partial).toBe(true)
  })
})

describe('a unit or course planned from other practice', () => {
  const lessons = unit.lessons
  const first = lessons[0] as Lesson

  it('gets a different key whenever something its plan depends on changes', () => {
    const variants: Unit[] = [
      { ...unit, test: { targetMinutes: (unit.test?.targetMinutes ?? 30) + 5 } },
      { ...unit, test: { targetMinutes: unit.test?.targetMinutes ?? 30, extraItems: [{ skillId: first.skills[0] ?? '', count: 1 }] } },
      { ...unit, lessons: lessons.slice(1) },
      { ...unit, lessons: [{ ...first, skills: first.skills.slice(1) }, ...lessons.slice(1)] },
      { ...unit, lessons: [...lessons.slice(1), first] },
    ]
    expect(new Set([unitTestKey(unit), ...variants.map(unitTestKey)]).size).toBe(variants.length + 1)
    // a lesson that is not recorded plans like no lesson at all
    expect(unitTestKey({ ...unit, lessons: [{ ...first, status: 'coming-soon' }, ...lessons.slice(1)] })).toBe(unitTestKey({ ...unit, lessons: lessons.slice(1) }))
    // the exam also sees which unit each skill is in
    const [u1, u2] = course.units as [Unit, Unit]
    const moved: Course = { ...course, units: [{ ...u1, lessons: lessons.slice(1) }, { ...u2, lessons: [first, ...u2.lessons] }, ...course.units.slice(2)] }
    const longer: Course = { ...course, exam: { targetMinutes: (course.exam?.targetMinutes ?? 90) + 30 } }
    expect(new Set([examKey(course), examKey(moved), examKey(longer)]).size).toBe(3)
  })

  it('keeps the key when only names change (the blueprint takes them from the content)', () => {
    const renamed: Unit = { ...unit, title: `${unit.title} again`, lessons: lessons.map((l) => ({ ...l, title: `${l.title} again` })) }
    expect(unitTestKey(renamed)).toBe(unitTestKey(unit))
    const courseRenamed: Course = { ...course, units: course.units.map((u) => (u === unit ? renamed : u)) }
    expect(precomputedExam(courseRenamed)?.parts[0]?.title).toBe(renamed.title)
    expect(precomputedExam(courseRenamed)).toEqual(examBlueprint(courseRenamed))
  })

  it('is planned by the engine, with the same id or not', () => {
    const shorter: Unit = { ...unit, lessons: lessons.slice(1) }
    expect(precomputedUnitTest(shorter)).toBeNull()
    expect(unitTestFacts(shorter)).toEqual(unitTestBlueprint(shorter))
    expect(unitTestFacts(shorter).lessonIds).not.toContain(first.id)
    const fewerUnits: Course = { ...course, units: course.units.slice(0, 1) }
    expect(precomputedExam(fewerUnits)).toBeNull()
    expect(examFacts(fewerUnits)).toEqual(examBlueprint(fewerUnits))
    expect(examFacts(fewerUnits).parts.map((p) => p.id)).toEqual([unit.id])
  })
})
