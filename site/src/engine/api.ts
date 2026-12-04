/**
 * PUBLIC ENGINE API (contract). UI code imports ONLY from 'src/engine/api'.
 * Implementations live in rng.ts / check.ts / session.ts / generate.ts / parse.ts;
 * every contract signature is kept (some accept extra optional arguments).
 */
import type { Difficulty } from './types'

/** The minimum needed to regenerate a problem. */
export interface ProblemRef {
  skillId: string
  seed: number
  difficulty: Difficulty
  targetMisconception?: string
}

// createRng(seed): Rng · randomSeed(): number
export { createRng, randomSeed } from './rng'

// generateProblem(ref): Problem · generateWith(skillId, seed, opts): Problem
// tryGenerateProblem(ref): Problem | null (never throws)
export { generateProblem, generateWith, tryGenerateProblem, UnknownSkillError, GenerationError } from './generate'

// checkPart(part, response): PartResult · checkProblem(problem, responses): ProblemResult
// responseToLatex(part, response): string ('' when blank) · answerToLatex(part): string
// genericHint(generic): default student-facing copy for a generic mistake
export { checkPart, checkProblem, responseToLatex, answerToLatex, genericHint } from './check'

// buildPracticeSet(lesson) · buildReviewSet(progress, { lessonId?, max? }) · estimateMinutes(refs)
// Timed tests are laid out K/U -> Application -> Thinking -> Communication (QUIZ_SECTION_ORDER, quizSectionOf).
// Review refs carry why they were chosen (ReviewRef.reason: 'mistake' | 'due' | 'weak').
// (Lesson quizzes were removed by owner decision; unit tests and the course exam replace them.)
export { buildPracticeSet, buildReviewSet, estimateMinutes, QUIZ_SECTION_ORDER, quizSectionOf, DUE_PER_SKILL } from './session'
export type { ReviewRef, ReviewReason } from './session'

// Held-back skills (a lesson's heldBackSkills: generators ready, the video doesn't teach them yet) are
// never asked: isAskableSkill(id), and reviewDueSkills(progress, now), the due items review really
// asks, for a "Review due" count that matches the set. Light (no answer checker): UI code that only
// counts may import ./heldBack directly.
export { heldBackSkillIds, isHeldBackSkill, isAskableSkill, reviewDueSkills } from './heldBack'

// Unit tests (~30 min) and the course exam (~90 min, one sitting) (./assessments.ts). Coverage beats
// the clock: every skill of every ready lesson in scope appears at least once and the time limit is
// derived from the items' estimates.
// Pages that only show blueprints (cards, intros) may import ./assessments directly so the answer
// checker stays out of their bundle.
export {
  unitTestBlueprint,
  examBlueprint,
  buildUnitTest,
  buildExam,
  readyLessonsOf,
  courseReadyLessons,
  timeLimitMinutes,
  UNIT_TEST_TARGET_MINUTES,
  EXAM_TARGET_MINUTES,
  MAX_PER_SKILL,
} from './assessments'
export type { Blueprint, ExamBlueprint, ExamPartBlueprint, ExamRef } from './assessments'

/** Warm up the answer parser (a few ms once) so the first answer check is instant. Safe to call repeatedly. */
export { preloadEngine } from './parse'
