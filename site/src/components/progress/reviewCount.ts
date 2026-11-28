// How many questions the "Review due" set holds, for the chip and row that offer it (ReviewDue.tsx).
import { getSkill } from '../../content'

/** The review set's size (engine/session.ts buildReviewSet: `opts.max ?? 10`; ReviewPage passes none). */
export const REVIEW_SET_MAX = 10
/** Questions per due item in a spaced review (engine/session.ts DUE_PER_SKILL). */
export const QUESTIONS_PER_DUE = 2

/**
 * The number of questions /review?focus=due builds from these due reviews (dueSkills): two for each
 * one the course still teaches, ten at most. reviewCount.test.ts checks it against the engine's own
 * set, so the chip's "Review due: 4 questions" and the page's "This set of 4 questions" agree.
 */
export function dueQuestionCount(due: readonly { skillId: string }[]): number {
  const ids = new Set(due.map((d) => d.skillId).filter((id) => getSkill(id) !== undefined))
  return Math.min(REVIEW_SET_MAX, ids.size * QUESTIONS_PER_DUE)
}
