/**
 * The order a learner moves through the published lessons, in one place: the lesson page's
 * Previous / Next links and the practice summary's next step all come from here.
 *
 * After the last lesson of a unit comes that unit's test; otherwise the next lesson.
 */
import { getLesson, lessonPath } from '../../content'
import type { Lesson, Unit } from '../../content/types'
import { unitTestInfo } from './assessmentInfo'
import { paths, unitLabel } from './courseHelpers'

export interface LessonLink {
  kind: 'lesson'
  lesson: Lesson
  /** the lesson's number on the site (1, 2, 3 …) */
  number: number
  href: string
}

export interface UnitTestLink {
  kind: 'unit-test'
  unit: Unit
  /** "Unit 1 test" */
  label: string
  href: string
}

/** A unit test can be taken once the unit has settings for it and its published lessons give it questions. */
export function hasUnitTest(unit: Unit): boolean {
  return Boolean(unit.test) && unitTestInfo(unit).questions > 0
}

/** "Unit 1 test" */
export function unitTestLabel(unit: Unit): string {
  return `${unitLabel(unit)} test`
}

function lessonLink(lessonId: string | undefined): LessonLink | null {
  const loc = lessonId ? getLesson(lessonId) : undefined
  return loc ? { kind: 'lesson', lesson: loc.lesson, number: loc.index + 1, href: lessonPath(loc.lesson.id) } : null
}

/** The published lesson before this one, or null for the first. */
export function previousLesson(lessonId: string): LessonLink | null {
  return lessonLink(getLesson(lessonId)?.prev?.id)
}

/** What comes after a lesson: the next lesson in its unit, the unit's test after its last lesson, or null at the very end. */
export function nextAfterLesson(lessonId: string): LessonLink | UnitTestLink | null {
  const loc = getLesson(lessonId)
  if (!loc) return null
  const next = lessonLink(loc.next?.id)
  const lastInUnit = !loc.next || !loc.unit.lessons.some((l) => l.id === loc.next?.id)
  if (lastInUnit && hasUnitTest(loc.unit)) return { kind: 'unit-test', unit: loc.unit, label: unitTestLabel(loc.unit), href: paths.unitTest(loc.unit.id) }
  return next
}
