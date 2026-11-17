import type { Lesson, Unit } from '../types'

/**
 * Puts the lessons published from the admin dashboard into the course plan.
 *
 * media/pipeline/make_lesson.py writes each one to lessons/generated/<slug>.ts and lists them in
 * lessons/generated/index.ts (`generatedLessons`). A generated lesson's id is `${unit.id}.${slug}`,
 * which names its unit. It takes the place of the planned `soon(...)` entry with the same id
 * (same position; the plan's `extension` tag is kept unless the lesson sets its own), or, when the
 * unit has no such entry, it is added at the end of the unit, in the order of `generated`.
 *
 * It throws, so the content tests fail before anything is published, when a generated lesson's id
 * names no unit of the course, when it would replace a lesson that is not coming soon (a recorded,
 * hand-built lesson), when its slug is already another lesson's (web addresses use slugs), or
 * when it is listed twice. With no generated lessons it returns `units` itself, unchanged.
 * The input is never mutated.
 */
export function applyGenerated(units: Unit[], generated: readonly Lesson[]): Unit[] {
  if (generated.length === 0) return units
  const out = units.map((unit) => ({ ...unit, lessons: [...unit.lessons] }))
  const seen = new Set<string>()
  for (const lesson of generated) {
    if (seen.has(lesson.id)) throw new Error(`generated lesson ${lesson.id} is listed twice`)
    seen.add(lesson.id)
    const unit = out.find((u) => lesson.id === `${u.id}.${lesson.slug}`)
    if (!unit) throw new Error(`generated lesson ${lesson.id}: the id must be <unit id>.<slug> for a unit of this course`)
    for (const u of out) {
      for (const l of u.lessons) {
        if (l.id === lesson.id && (u !== unit || l.status !== 'coming-soon')) {
          throw new Error(`generated lesson ${lesson.id} would replace a lesson that is not coming soon`)
        }
        if (l.slug === lesson.slug && l.id !== lesson.id) {
          throw new Error(`generated lesson ${lesson.id}: the slug '${lesson.slug}' is already used by ${l.id}`)
        }
      }
    }
    const i = unit.lessons.findIndex((l) => l.id === lesson.id)
    if (i === -1) {
      unit.lessons.push(lesson)
    } else {
      const planned = unit.lessons[i]
      unit.lessons[i] = planned.extension && lesson.extension === undefined ? { ...lesson, extension: true } : lesson
    }
  }
  return out
}
