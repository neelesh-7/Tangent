/** Human names for content ids, with readable fallbacks when content has moved on. */
import { getLesson, getSkill } from '../../content'
import { humanizeId } from '../../lib/progress/selectors'

export function skillTitle(skillId: string): string {
  return getSkill(skillId)?.title ?? humanizeId(skillId.split('.').pop() ?? skillId)
}

export function lessonTitle(lessonId: string | null): string {
  if (!lessonId) return 'Mixed review'
  return getLesson(lessonId)?.lesson.title ?? 'Removed lesson'
}

/**
 * The lesson to show for a skill: `lessonId` (e.g. where it was last
 * practised) if that lesson still exists, else the lesson the skill belongs
 * to in the course content, else `lessonId` as given.
 */
export function skillLessonId(skillId: string, lessonId: string | null = null): string | null {
  if (lessonId && getLesson(lessonId)) return lessonId
  const own = getSkill(skillId)?.lessonId
  return own && getLesson(own) ? own : lessonId
}

/** "/review?lessonId=…" — personalised review narrowed to one lesson (or everything). */
export function reviewHref(lessonId?: string | null): string {
  return lessonId ? `/review?lessonId=${encodeURIComponent(lessonId)}` : '/review'
}

/** A spaced review of the skills that are due (not the mistakes list). */
export function dueReviewHref(): string {
  return '/review?focus=due'
}
