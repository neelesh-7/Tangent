/**
 * Where a new lesson goes: a unit of the course plan (src/content/mcv4u/course.ts) and either one
 * of that unit's coming-soon lessons (the generated lesson replaces that soon(...) entry, which
 * has the same id) or the end of the unit. Pure, unit-tested.
 *
 * Ids (shared contract): unitId 'mcv4u.u3'; slug [a-z0-9]+(-[a-z0-9]+)*, at most 60 characters;
 * lessonId `${unitId}.${slug}`. Lesson addresses use the slug alone, so a slug must be unique in
 * the whole course.
 */
import type { Course, Lesson, Unit } from '../content/types'

export const END_OF_UNIT = 'end'
export const SLUG_MAX = 60
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const TITLE_MAX = 120
export const SUMMARY_MAX = 300

export interface UnitOption {
  id: string
  label: string
}

export function unitOptions(course: Course): UnitOption[] {
  return course.units.map((u) => ({ id: u.id, label: `Unit ${u.number}: ${u.title}` }))
}

export interface SlotOption {
  /** a coming-soon lesson's id, or END_OF_UNIT */
  value: string
  label: string
  lesson: Lesson | null
}

/** The unit's coming-soon lessons (numbered by their place in the unit) and "add at the end". */
export function slotOptions(unit: Unit | undefined): SlotOption[] {
  const out: SlotOption[] = []
  unit?.lessons.forEach((lesson, i) => {
    if (lesson.status === 'coming-soon') out.push({ value: lesson.id, label: `${i + 1}. ${lesson.title} (coming soon)`, lesson })
  })
  out.push({ value: END_OF_UNIT, label: 'Add at the end of the unit', lesson: null })
  return out
}

/** "The Chain Rule Part II: Leibniz Notation" → "the-chain-rule-part-ii-leibniz-notation" (at most 60, cut at a hyphen). */
export function slugify(title: string): string {
  let s = title
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (s.length > SLUG_MAX) {
    s = s.slice(0, SLUG_MAX + 1)
    const cut = s.lastIndexOf('-')
    s = (cut > 0 ? s.slice(0, cut) : s.slice(0, SLUG_MAX)).replace(/-+$/, '')
  }
  return s
}

export const lessonIdFor = (unitId: string, slug: string): string => `${unitId}.${slug}`

/** The number after ".u" in a unit id: 'mcv4u.u5-5' → '5-5'. */
export function unitNumberOf(unitId: string): string {
  const i = unitId.lastIndexOf('.u')
  return i >= 0 ? unitId.slice(i + 2) : unitId
}

export interface SlugCheck {
  /** blocks the upload */
  error: string | null
  /** worth knowing, but allowed */
  warning: string | null
}

/**
 * Is `slug` usable for a new lesson in `unitId` at `slot`? An error for a bad shape, a published
 * lesson with the same slug or id anywhere, or another planned lesson with that slug (outside the
 * chosen slot). A warning when a coming-soon slot is chosen but the slug no longer matches it
 * (the lesson is then added at the end of the unit instead of filling that slot).
 */
export function checkSlug(course: Course, unitId: string, slot: string, slug: string): SlugCheck {
  const ok: SlugCheck = { error: null, warning: null }
  if (slug === '') return { ...ok, error: 'Enter a slug.' }
  if (slug.length > SLUG_MAX) return { ...ok, error: `At most ${SLUG_MAX} characters.` }
  if (!SLUG_RE.test(slug)) return { ...ok, error: 'Use lower-case letters, digits and single hyphens, like chain-rule-part-ii.' }
  const id = lessonIdFor(unitId, slug)
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      if (lesson.slug !== slug && lesson.id !== id) continue
      if (lesson.status === 'ready') return { ...ok, error: `The published lesson "${lesson.title}" already uses this slug.` }
      if (lesson.id === slot) continue // the chosen coming-soon slot itself
      if (unit.id === unitId && slot === END_OF_UNIT) {
        return { ...ok, error: `This unit already plans "${lesson.title}" with this slug: choose it under Slot instead.` }
      }
      return { ...ok, error: `"${lesson.title}" (Unit ${unit.number}) already uses this slug.` }
    }
  }
  const chosen = slot === END_OF_UNIT ? null : course.units.flatMap((u) => u.lessons).find((l) => l.id === slot)
  if (chosen && chosen.id !== id) {
    return { ...ok, warning: `The slot "${chosen.title}" has the slug ${chosen.slug}. With a different slug the new lesson is added at the end of the unit and the slot stays coming soon.` }
  }
  return ok
}
