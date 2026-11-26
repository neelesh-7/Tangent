import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import { lessonMedia } from '../../content/lessonMedia'
import type { Course } from '../../content/types'
import { formatMinutes, lessonNumber, paths } from '../course/courseHelpers'
import type { StageLesson } from './types'

/**
 * The ring's cards: every published lesson of the course with a video, in course order, with its
 * cover, poster and teaser (lessonMedia) and its address (paths.lesson).
 */
export function stageLessons(course: Course | undefined = getCourse(DEFAULT_COURSE_SLUG)): StageLesson[] {
  if (!course) return []
  return course.units.flatMap((unit) =>
    unit.lessons.flatMap((lesson) => {
      if (lesson.status !== 'ready' || !lesson.video) return []
      const media = lessonMedia(lesson)
      return [
        {
          id: lesson.id,
          unitId: unit.id,
          unitSlug: unit.slug,
          title: lesson.title,
          meta: `Lesson ${lessonNumber(unit, lesson)} · ${formatMinutes(lesson.video.durationSec)}`,
          href: paths.lesson(course, unit, lesson),
          cover: media.cover,
          poster: media.poster,
          teaser: media.teaser,
        },
      ]
    }),
  )
}
