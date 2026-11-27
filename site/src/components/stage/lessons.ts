import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import { lessonMedia } from '../../content/lessonMedia'
import type { Course } from '../../content/types'
import { formatMinutes, lessonNumber, paths, unitLabel } from '../course/courseHelpers'
import type { StageGroup, StageLesson } from './types'

/** Unit titles longer than this lose a leading "Derivatives of " and a trailing " Functions" on the ring's labels. */
const SHORT_TITLE_MAX = 24

/**
 * A unit's title as the short name beside its group of cards: "Derivatives" stays, "Derivatives of
 * Exponential & Logarithmic Functions" becomes "Exponential & Logarithmic".
 */
export function shortUnitTitle(title: string): string {
  if (title.length <= SHORT_TITLE_MAX) return title
  const short = title.replace(/^Derivatives of /, '').replace(/ Functions$/, '')
  return short || title
}

/**
 * The ring's cards: every published lesson of the course with a video, once each, in course order,
 * with its cover, poster and teaser (lessonMedia), its address (paths.lesson) and its unit.
 */
export function stageLessons(course: Course | undefined = getCourse(DEFAULT_COURSE_SLUG)): StageLesson[] {
  if (!course) return []
  const seen = new Set<string>()
  return course.units.flatMap((unit) =>
    unit.lessons.flatMap((lesson) => {
      if (lesson.status !== 'ready' || !lesson.video || seen.has(lesson.id)) return []
      seen.add(lesson.id)
      const media = lessonMedia(lesson)
      return [
        {
          id: lesson.id,
          unitId: unit.id,
          unitSlug: unit.slug,
          unitLabel: unitLabel(unit),
          unitShort: shortUnitTitle(unit.title),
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

/** The cards in runs of one unit each, in order, each named "Unit 1 · Derivatives". */
export function stageGroups(lessons: readonly Pick<StageLesson, 'unitId' | 'unitLabel' | 'unitShort'>[]): StageGroup[] {
  const groups: StageGroup[] = []
  lessons.forEach((lesson, i) => {
    const last = groups[groups.length - 1]
    if (last && last.unitId === lesson.unitId) last.last = i
    else groups.push({ unitId: lesson.unitId, label: `${lesson.unitLabel} · ${lesson.unitShort}`, unit: lesson.unitLabel, name: lesson.unitShort, first: i, last: i })
  })
  return groups
}
