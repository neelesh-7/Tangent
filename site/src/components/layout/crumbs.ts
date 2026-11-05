/** Breadcrumb trails shared by the pages (rendered by Breadcrumb.tsx). */
import { lessonPath } from '../../content'
import type { Lesson } from '../../content/types'
import { numberedTitle } from '../course/courseHelpers'
import type { Crumb } from './Breadcrumb'

/** Every page under the lesson list starts here. */
export const LESSONS_CRUMB: Crumb = { label: 'Lessons', to: '/' }

/** Every page under My progress starts here. */
export const PROGRESS_CRUMB: Crumb = { label: 'My progress', to: '/progress' }

/** "2. The Power Rule", linking to the lesson. */
export function lessonCrumb(lesson: Pick<Lesson, 'id' | 'title'>): Crumb {
  return { label: numberedTitle(lesson), to: lessonPath(lesson.id) }
}
