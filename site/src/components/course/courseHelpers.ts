import { lessonNumberOf } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import { lessonStatus, skillLevel, type LessonStatus } from '../../lib/progress/selectors'
import type { MasteryLevel, ProgressState } from '../../lib/progress/types'

export { formatClock, formatMinutes } from '../ui/format'

/** Where a learner is with one lesson, for the status icon on lesson rows. */
export type LessonState = 'coming-soon' | 'not-started' | 'in-progress' | 'complete'

export function lessonState(lesson: Lesson, status: LessonStatus | null): LessonState {
  if (lesson.status !== 'ready') return 'coming-soon'
  if (!status) return 'not-started'
  if (status.level === 'proficient' || status.level === 'mastered') return 'complete'
  if (status.videoPct > 0 || status.practiceBest !== null || status.level !== 'not-started') {
    return 'in-progress'
  }
  return 'not-started'
}

/** Mastery level of each skill in a lesson, in lesson order. */
export function lessonLevels(state: ProgressState, lesson: Lesson): MasteryLevel[] {
  return lesson.skills.map((id) => skillLevel(state, id))
}

export function safeLessonStatus(state: ProgressState, lesson: Lesson): LessonStatus | null {
  return lesson.status === 'ready' ? lessonStatus(state, lesson) : null
}

/** True once the learner has watched or practised anything. */
export function hasAnyProgress(state: ProgressState): boolean {
  return state.attempts.length > 0 || state.sessions.length > 0 || Object.keys(state.videos).length > 0
}

/** True when any lesson in the course has been touched. */
export function courseTouched(state: ProgressState, course: Course): boolean {
  const ids = new Set(course.units.flatMap((u) => u.lessons.map((l) => l.id)))
  return (
    Object.keys(state.videos).some((id) => ids.has(id)) ||
    state.attempts.some((a) => ids.has(a.lessonId)) ||
    state.sessions.some((s) => s.lessonId !== null && ids.has(s.lessonId))
  )
}

export function allLessonsOf(course: Course): Lesson[] {
  return course.units.flatMap((u) => u.lessons)
}

export function lessonCounts(course: Course | Unit): { total: number; ready: number } {
  const lessons = 'units' in course ? allLessonsOf(course) : course.lessons
  return { total: lessons.length, ready: lessons.filter((l) => l.status === 'ready').length }
}

/** "Unit 5.5" (the class numbers the trig unit 5.5). */
export function unitLabel(unit: Unit): string {
  return `Unit ${unit.number}`
}

/** "Unit 1: Derivatives". */
export function unitHeading(unit: Unit): string {
  return `${unitLabel(unit)}: ${unit.title}`
}

/** Units 6–9 have no lessons in the outline yet: shown as "Coming later". */
export function isComingLater(unit: Unit): boolean {
  return unit.lessons.length === 0
}

/**
 * "1.3" — the outline number (unit number + position in the unit). The site doesn't show it any
 * more (lessons are numbered 1, 2, 3 by `lessonNo`); nextStep's labels and the search index keep it.
 */
export function lessonNumber(unit: Unit, lesson: Lesson): string {
  return `${unit.number}.${unit.lessons.indexOf(lesson) + 1}`
}

/** The lesson's number on the site: its position among the published lessons (1, 2, 3 …); null if it isn't published. */
export function lessonNo(lesson: Pick<Lesson, 'id'>): number | null {
  return lessonNumberOf(lesson.id) ?? null
}

/** "2. The Power Rule" — how the site names a lesson in lists and breadcrumbs. */
export function numberedTitle(lesson: Pick<Lesson, 'id' | 'title'>): string {
  const n = lessonNo(lesson)
  return n === null ? lesson.title : `${n}. ${lesson.title}`
}

export function questionCount(spec: { items: { count: number }[] } | undefined): number {
  return spec ? spec.items.reduce((n, item) => n + item.count, 0) : 0
}

/** Nearest ready lessons before and after `lessonId` in course order (coming-soon lessons skipped). */
export function adjacentReadyLessons(course: Course, lessonId: string): { prev?: Lesson; next?: Lesson; nextAny?: Lesson } {
  const flat = allLessonsOf(course)
  const i = flat.findIndex((l) => l.id === lessonId)
  if (i < 0) return {}
  const prev = flat
    .slice(0, i)
    .reverse()
    .find((l) => l.status === 'ready')
  const next = flat.slice(i + 1).find((l) => l.status === 'ready')
  return { prev, next, nextAny: flat[i + 1] }
}

/** DOM id of a unit section on the course page. */
export function unitSectionId(unit: Unit): string {
  return `unit-${unit.slug}`
}

/** The unit a lesson belongs to. */
export function unitOf(course: Course, lessonId: string): Unit | undefined {
  return course.units.find((u) => u.lessons.some((l) => l.id === lessonId))
}

/** Path helpers (the route table lives in App.tsx). */
export const paths = {
  course: (course: Course) => `/course/${course.slug}`,
  unit: (course: Course, unit: Unit) => `/course/${course.slug}/${unit.slug}`,
  lesson: (course: Course, unit: Unit, lesson: Lesson) => `/course/${course.slug}/${unit.slug}/${lesson.slug}`,
  practice: (lessonId: string) => `/practice/${encodeURIComponent(lessonId)}`,
  review: (lessonId?: string) => (lessonId ? `/review?lessonId=${encodeURIComponent(lessonId)}` : '/review'),
  worksheet: (lessonId: string) => `/worksheet/${encodeURIComponent(lessonId)}`,
  unitTest: (unitId: string, untimed = false) => `/test/${encodeURIComponent(unitId)}${untimed ? '?mode=untimed' : ''}`,
  exam: (courseId: string) => `/exam/${encodeURIComponent(courseId)}`,
  challenge: (courseId: string) => `/challenge/${encodeURIComponent(courseId)}`,
  skillPractice: (lessonId: string, skillId: string) => `/practice/${encodeURIComponent(lessonId)}?skill=${encodeURIComponent(skillId)}`,
  notesPrint: (lessonId: string, v: 'blank' | 'filled' = 'filled') => `/print/notes/${encodeURIComponent(lessonId)}?v=${v}`,
  unitPrint: (unitId: string, kind: 'notes' | 'notes-filled' | 'workbook' | 'workbook-solutions') => `/print/unit/${encodeURIComponent(unitId)}?kind=${kind}`,
  search: (q?: string) => (q ? `/search?q=${encodeURIComponent(q)}` : '/search'),
  settings: () => '/settings',
}

/** Ontario pathway from the course code's last letter (U, M, C, E, O). */
export function pathwayLabel(code: string): string | null {
  const last = code.trim().slice(-1).toUpperCase()
  return (
    ({ U: 'University preparation', M: 'University/college', C: 'College preparation', E: 'Workplace preparation', O: 'Open' } as Record<string, string>)[
      last
    ] ?? null
  )
}
