/** Human names for content ids, with readable fallbacks when content has moved on. */
import { courses, getCourse, getLesson, getSkill, lessonPath } from '../../content'
import type { Unit } from '../../content/types'
import { paths } from '../course/courseHelpers'
import { humanizeId, type ActivityNames, type ActivityRow } from '../../lib/progress/selectors'
import type { SessionRecord } from '../../lib/progress/types'

export function lessonTitle(lessonId: string | null): string {
  if (!lessonId) return 'Mixed review'
  return getLesson(lessonId)?.lesson.title ?? 'Removed lesson'
}

/**
 * The lesson a question on `skillId` belongs to: `lessonId` (e.g. where it
 * was last practiced) if that lesson still exists, else the lesson the
 * content files it under, else `lessonId` as given.
 */
export function skillLessonId(skillId: string, lessonId: string | null = null): string | null {
  if (lessonId && getLesson(lessonId)) return lessonId
  const own = getSkill(skillId)?.lessonId
  return own && getLesson(own) ? own : lessonId
}

/** "/review?lessonId=…" — personalised review narrowed to one lesson (or everything). */
export function reviewHref(lessonId?: string | null): string {
  return paths.review(lessonId ?? undefined)
}

/** A spaced review of the questions that are due (not the mistakes list). */
export function dueReviewHref(): string {
  return '/review?focus=due'
}

/** The unit with this id, in any course. */
export function findUnit(unitId: string): { unit: Unit; courseSlug: string } | null {
  for (const c of courses) {
    const unit = c.units.find((u) => u.id === unitId)
    if (unit) return { unit, courseSlug: c.slug }
  }
  return null
}

/** "Unit 1: Derivatives" (or a readable fallback). */
export function unitTitle(unitId: string): string {
  const found = findUnit(unitId)
  return found ? `Unit ${found.unit.number}: ${found.unit.title}` : humanizeId(unitId.split('.').pop() ?? unitId)
}

export function courseTitle(courseId: string): string {
  return getCourse(courseId)?.title ?? humanizeId(courseId)
}

/** "1.4 The Power Rule" — the lesson's number in its unit plus its title. */
export function numberedLessonTitle(lessonId: string | null): string {
  if (!lessonId) return 'Mixed review'
  const loc = getLesson(lessonId)
  if (!loc) return 'Removed lesson'
  return `${loc.unit.number}.${loc.unit.lessons.indexOf(loc.lesson) + 1} ${loc.lesson.title}`
}

/**
 * Where to go again for a session (retake, practice again). A short set saved by the removed
 * per-topic practice goes to its lesson's practice; the removed mastery challenge has nowhere to go.
 */
export function sessionHref(s: Pick<SessionRecord, 'mode' | 'lessonId' | 'scope'>): string | undefined {
  switch (s.mode) {
    case 'practice':
      return s.lessonId ? paths.practice(s.lessonId) : undefined
    case 'review':
      return reviewHref(s.lessonId)
    case 'unit-test':
      return s.scope?.kind === 'unit' ? paths.unitTest(s.scope.id) : undefined
    case 'exam':
      return s.scope?.kind === 'course' ? paths.exam(s.scope.id) : undefined
    case 'quiz':
      return s.lessonId && getLesson(s.lessonId) ? lessonPath(s.lessonId) : undefined
    default:
      return undefined
  }
}

/** Content-backed names and links for activityLog / sessionTitle. */
export const activityNames: ActivityNames = {
  lesson: numberedLessonTitle,
  unit: unitTitle,
  course: courseTitle,
  href: (row: ActivityRow) => {
    if (row.type === 'video') return row.lessonId && getLesson(row.lessonId) ? lessonPath(row.lessonId) : undefined
    return sessionHref({ mode: row.type, lessonId: row.lessonId ?? null, scope: row.scope })
  },
}

/**
 * Where an answer was given. 'quiz' = a lesson quiz saved before quizzes were removed; 'challenge' =
 * a mixed set saved by the removed mastery challenge.
 */
export const MODE_LABEL: Record<SessionRecord['mode'], string> = {
  practice: 'Practice',
  quiz: 'Lesson quiz (old)',
  review: 'Review',
  'unit-test': 'Unit test',
  exam: 'Course exam',
  challenge: 'Mixed practice',
}

/** Label for an attempt's or session's mode; modes saved by a newer app version read as practice. */
export function modeLabel(mode: SessionRecord['mode']): string {
  return (MODE_LABEL as Partial<Record<string, string>>)[mode] ?? 'Practice'
}
