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

/** "/review?lessonId=…" — personalised review narrowed to one lesson (or everything). */
export function reviewHref(lessonId?: string | null): string {
  return lessonId ? `/review?lessonId=${encodeURIComponent(lessonId)}` : '/review'
}
