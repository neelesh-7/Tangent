import type { Skill } from '../engine/types'
import type { ContentRegistry, Course, Lesson, Unit } from './types'
import { mcv4u } from './mcv4u/course'
import { mcv4uSkills } from './mcv4u/skills'

const upcoming = (id: string, code: string, title: string, level: string, category: Course['category'], summary: string, accent: string): Course => ({
  id,
  slug: id,
  code,
  title,
  level,
  category,
  summary,
  status: 'coming-soon',
  accent,
  units: [],
})

export const courses: Course[] = [
  mcv4u,
  upcoming('mhf4u', 'MHF4U', 'Advanced Functions', 'Grade 12', 'high-school', 'Polynomial, rational, logarithmic and trig functions.', 'teal'),
  upcoming('mdm4u', 'MDM4U', 'Data Management', 'Grade 12', 'high-school', 'Counting, probability and statistics.', 'amber'),
  upcoming('mcr3u', 'MCR3U', 'Functions', 'Grade 11', 'high-school', 'Functions, transformations, sequences and trig.', 'rose'),
  upcoming('eng-calc-1', '', 'Calculus I for Engineers', '1st-year Engineering', 'university', 'Limits, derivatives and integrals at university pace.', 'sky'),
  upcoming('eng-linear-algebra', '', 'Linear Algebra', '1st-year Engineering', 'university', 'Matrices, systems, vector spaces and eigenvalues.', 'violet'),
  upcoming('ee-circuits-1', '', 'Electric Circuits I', '2nd-year Electrical Engineering', 'university', 'DC/AC circuit analysis, Thevenin, Norton and phasors.', 'lime'),
]

const skillList: Skill[] = [...mcv4uSkills]

export const skills: Record<string, Skill> = Object.fromEntries(skillList.map((s) => [s.id, s]))

export const registry: ContentRegistry = { courses, skills }

export interface LessonLocation {
  course: Course
  unit: Unit
  lesson: Lesson
  /** position across the whole course, 0-based */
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

export function getCourse(idOrSlug: string): Course | undefined {
  return courses.find((c) => c.id === idOrSlug || c.slug === idOrSlug)
}

export function getLesson(lessonId: string): LessonLocation | undefined {
  return lessonIndex.get(lessonId)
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
