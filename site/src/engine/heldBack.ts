/**
 * Held-back skills. A lesson's `heldBackSkills` have generators, but the lesson's video doesn't
 * teach them yet (owner rule: a student is only asked what a video teaches). Nothing asks them:
 * not practice, not the unit tests or the exam, not review. When a video teaches one, its lesson
 * moves it into `skills` and it is asked again.
 *
 * Old answers on a held-back skill stay in the learner's history (the mistakes log, the activity
 * log, saved progress loads as before); review just stops asking it, and the review-due count
 * leaves it out, so the number a student sees is what review will ask.
 *
 * Light on purpose (the content registry and the progress selectors, no answer checker), so UI
 * code that counts what review will ask (components/progress/reviewCount.ts) can use it too.
 */
import { courses, getSkill } from '../content/index'
import type { Course } from '../content/types'
import { dueSkills } from '../lib/progress/selectors'
import type { ProgressState } from '../lib/progress/types'

/**
 * Every lesson's heldBackSkills in these courses, less any skill one of their lessons teaches
 * (lists in `skills`): a skill another lesson's video teaches is asked there, so it stays askable.
 */
export function heldBackSkillsOf(list: readonly Course[]): Set<string> {
  const taught = new Set<string>()
  const held = new Set<string>()
  for (const course of list) {
    for (const unit of course.units) {
      for (const lesson of unit.lessons) {
        for (const id of lesson.skills) taught.add(id)
        for (const id of lesson.heldBackSkills ?? []) held.add(id)
      }
    }
  }
  for (const id of taught) held.delete(id)
  return held
}

let published: ReadonlySet<string> | undefined

/** The held-back skills of the published courses (the content registry), worked out once. */
export function heldBackSkillIds(): ReadonlySet<string> {
  published ??= heldBackSkillsOf(courses)
  return published
}

export function isHeldBackSkill(skillId: string): boolean {
  return heldBackSkillIds().has(skillId)
}

/** A skill the site may ask: the registry has it and no published lesson holds it back. */
export function isAskableSkill(skillId: string): boolean {
  return getSkill(skillId) !== undefined && !isHeldBackSkill(skillId)
}

export type DueSkill = ReturnType<typeof dueSkills>[number]

/**
 * The skills due for spaced review at `now` that review will really ask (dueSkills less unknown
 * and held-back skills), most overdue first. buildReviewSet takes its due items from this list,
 * so a count built on it matches the set.
 */
export function reviewDueSkills(progress: ProgressState, now: number = Date.now()): DueSkill[] {
  return dueSkills(progress, now).filter((d) => isAskableSkill(d.skillId))
}
