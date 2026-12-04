// What the "Review due" set holds (how many questions, from which lessons), for the chip and row that
// offer it (ReviewDue.tsx), and the lesson list the review page itself shows (ReviewPage.tsx): one
// source, so My progress and /review?focus=due name the same lessons in the same order.
import { courses, getLesson, getSkill } from '../../content'
import { isAskableSkill } from '../../engine/heldBack'
import { type ScheduledReview, upcomingReviews } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

/** The review set's size (engine/session.ts buildReviewSet: `opts.max ?? 10`; ReviewPage passes none). */
export const REVIEW_SET_MAX = 10
/** Questions per due item in a spaced review (engine/session.ts DUE_PER_SKILL). */
export const QUESTIONS_PER_DUE = 2

/** The due items /review?focus=due builds questions for: the first ten the course still asks (no dropped or held-back skill; one question each first, then a second). */
function dueItems(due: readonly { skillId: string }[]): string[] {
  return [...new Set(due.map((d) => d.skillId).filter(isAskableSkill))]
}

/**
 * The number of questions /review?focus=due builds from these due reviews (dueSkills): two for each
 * one the course still teaches, ten at most. reviewCount.test.ts checks it against the engine's own
 * set, so the chip's "Review due: 4 questions" and the page's "Due for review · 4 questions" agree.
 */
export function dueQuestionCount(due: readonly { skillId: string }[]): number {
  return Math.min(REVIEW_SET_MAX, dueItems(due).length * QUESTIONS_PER_DUE)
}

/** The lesson a review question comes from: the lesson the course files its question type under (null once the course dropped it). */
export function reviewLessonOf(skillId: string): string | null {
  const id = getSkill(skillId)?.lessonId
  return id && getLesson(id) ? id : null
}

/** Lesson ids, each once, in course order (as the units list them: 1.1, 1.2, 1.3, …); unknown ids are left out. */
export function inCourseOrder(lessonIds: Iterable<string | null | undefined>): string[] {
  const at = new Map<string, number>()
  for (const id of lessonIds) {
    if (!id || at.has(id)) continue
    const loc = getLesson(id)
    if (loc) at.set(id, courses.indexOf(loc.course) * 100_000 + loc.index)
  }
  return [...at.keys()].sort((a, b) => (at.get(a) as number) - (at.get(b) as number))
}

/** The lessons a set of review questions comes from, in course order (the review page's lesson chips). */
export function reviewSetLessons(refs: readonly { skillId: string }[]): string[] {
  return inCourseOrder(refs.map((r) => reviewLessonOf(r.skillId)))
}

/**
 * The lessons /review?focus=due will draw on for these due reviews (dueSkills), in course order: those
 * of the first ten due items the course still teaches, each of which gets at least one question.
 * reviewCount.test.ts checks it against the lessons of the engine's own set.
 */
export function dueReviewLessons(due: readonly { skillId: string }[]): string[] {
  return reviewSetLessons(dueItems(due).slice(0, REVIEW_SET_MAX).map((skillId) => ({ skillId })))
}

/** Reviews scheduled after `now` that review will really ask (a held-back skill names no date), soonest first. */
export function upcomingAskableReviews(state: ProgressState, now: number): ScheduledReview[] {
  return upcomingReviews(state, now).filter((r) => isAskableSkill(r.skillId))
}
