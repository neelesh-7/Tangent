/**
 * The content registry that every page, the search index, nextStep and the assessments read.
 *
 * It is the PUBLISHED view of the outline: only units with at least one ready (recorded) lesson,
 * and only those ready lessons. The full plan stays in the course files (src/content/mcv4u/course.ts
 * lists every planned lesson); import it from there when you genuinely need the plan. The only
 * thing the site says about anything unpublished is the course's `comingSoon` line on the home page.
 */
import { STATIC_SITE } from '../config'
import type { Skill } from '../engine/types'
import type { ContentRegistry, Course, Lesson, Unit } from './types'
import { mcv4u } from './mcv4u/course'
import { videoOverrides } from './mcv4u/lessons/video-overrides'
import { mcv4uSkills } from './mcv4u/skills'
import { mapVideoTime, type VideoOverride } from './videoOverride'

/** A course as the site shows it: units that have a ready lesson, each with only its ready lessons. */
export function publishedCourse(course: Course): Course {
  const units = course.units
    .map((unit) => ({ ...unit, lessons: unit.lessons.filter((l) => l.status === 'ready') }))
    .filter((unit) => unit.lessons.length > 0)
  return { ...course, units }
}

export const courses: Course[] = [mcv4u].map(publishedCourse).filter((c) => c.units.length > 0)

const skillList: Skill[] = [...mcv4uSkills]

export const skills: Record<string, Skill> = Object.fromEntries(skillList.map((s) => [s.id, s]))

export const registry: ContentRegistry = { courses, skills }

export interface LessonLocation {
  course: Course
  unit: Unit
  lesson: Lesson
  /** position among the course's published lessons, 0-based (the lesson's number on the site is index + 1) */
  index: number
  prev?: Lesson
  next?: Lesson
}

const lessonIndex = new Map<string, LessonLocation>()
for (const course of courses) {
  const flat = course.units.flatMap((u) => u.lessons.map((l) => ({ unit: u, lesson: l })))
  flat.forEach(({ unit, lesson }, i) => {
    lessonIndex.set(lesson.id, {
      course,
      unit,
      lesson,
      index: i,
      prev: flat[i - 1]?.lesson,
      next: flat[i + 1]?.lesson,
    })
  })
}

// The static site (GitHub Pages) publishes only the 720p files: every lesson video plays its
// 720p file, so there is a single quality and the player offers no 1080p choice.
if (STATIC_SITE) {
  for (const { lesson } of lessonIndex.values()) {
    if (!lesson.video?.srcSd) continue
    const { srcSd, ...rest } = lesson.video
    lesson.video = { ...rest, src: srcSd }
  }
}

export function getCourse(idOrSlug: string): Course | undefined {
  return courses.find((c) => c.id === idOrSlug || c.slug === idOrSlug)
}

export function getLesson(lessonId: string): LessonLocation | undefined {
  return lessonIndex.get(lessonId)
}

/** The lesson's number on the site: its position among the published lessons, 1-based ("2. The Power Rule"). */
export function lessonNumberOf(lessonId: string): number | undefined {
  const loc = lessonIndex.get(lessonId)
  return loc ? loc.index + 1 : undefined
}

export function findLessonBySlugs(courseSlug: string, unitSlug: string, lessonSlug: string): LessonLocation | undefined {
  const course = getCourse(courseSlug)
  const unit = course?.units.find((u) => u.slug === unitSlug)
  const lesson = unit?.lessons.find((l) => l.slug === lessonSlug)
  return lesson ? lessonIndex.get(lesson.id) : undefined
}

export function lessonPath(lessonId: string): string {
  const loc = lessonIndex.get(lessonId)
  if (!loc) return '/'
  return `/course/${loc.course.slug}/${loc.unit.slug}/${loc.lesson.slug}`
}

// ---- Keys in web addresses ------------------------------------------------------------------
// Addresses use slugs ("/practice/power-rule", "/test/derivatives", "/exam/calculus-and-vectors"),
// so no internal id (which carries the course code) shows in the address bar. Old links that
// still carry an id resolve to the same page.

/** A lesson's key in addresses: its slug (unknown ids are passed through). */
export function lessonKey(lessonId: string): string {
  return lessonIndex.get(lessonId)?.lesson.slug ?? lessonId
}

/** The lesson id for an address key: a slug, or an id from an old link. */
export function lessonIdFromKey(key: string): string {
  if (lessonIndex.has(key)) return key
  for (const { lesson } of lessonIndex.values()) if (lesson.slug === key) return lesson.id
  return key
}

/** A unit's key in addresses: its slug. */
export function unitKey(unitId: string): string {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === unitId)
    if (unit) return unit.slug
  }
  return unitId
}

/** The unit id for an address key: a slug, or an id from an old link. */
export function unitIdFromKey(key: string): string {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === key || u.slug === key)
    if (unit) return unit.id
  }
  return key
}

/** A course's key in addresses: its slug. */
export function courseKey(courseId: string): string {
  return getCourse(courseId)?.slug ?? courseId
}

/** The course id for an address key: a slug, or an id from an old link. */
export function courseIdFromKey(key: string): string {
  return getCourse(key)?.id ?? key
}

/** A skill's key in addresses: the last part of its id ("basic-polynomial"); unique within its lesson. */
export function skillKey(skillId: string): string {
  return skillId.slice(skillId.lastIndexOf('.') + 1)
}

/** The skill id for an address key within a lesson: a short key, or a full id from an old link. */
export function skillIdFromKey(lessonId: string, key: string): string {
  const skillIds = lessonIndex.get(lessonId)?.lesson.skills ?? []
  return skillIds.find((id) => id === key) ?? skillIds.find((id) => skillKey(id) === key) ?? key
}

// ---- Replaced lesson videos ---------------------------------------------------------------
// A lesson whose video was replaced from the admin dashboard plays the new video (course.ts applies
// the override), but practice problems and other hand-written times stay in seconds of the lesson
// file's own video. They are mapped to the video that plays where they are shown.

const overrideByLesson = new Map<string, VideoOverride>(videoOverrides.map((o) => [o.lessonId, o]))

/** The replacement of this lesson's video, or undefined when the lesson file's own video plays. */
export function videoOverrideFor(lessonId: string): VideoOverride | undefined {
  return overrideByLesson.get(lessonId)
}

/**
 * A second of the lesson file's video (a Rewatch link, a worksheet line) on the video that plays now:
 * `t` itself when the video was never replaced, null when the moment is not in the new video (the
 * link is then hidden).
 */
export function videoMoment(lessonId: string, t: number): number | null {
  return mapVideoTime(overrideByLesson.get(lessonId), t)
}

export function getSkill(skillId: string): Skill | undefined {
  return Object.hasOwn(skills, skillId) ? skills[skillId] : undefined
}

/** Tests only (src/test-setup.ts): add fixture skills, e.g. the demo lesson's, to the registry. */
export function registerTestSkills(list: readonly Skill[]): void {
  for (const s of list) skills[s.id] = s
}

export function allLessons(): LessonLocation[] {
  return [...lessonIndex.values()]
}
