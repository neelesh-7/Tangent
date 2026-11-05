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

// buildPracticeSet(lesson) · buildQuiz(lesson) · buildReviewSet(progress, { lessonId?, max? }) · estimateMinutes(refs)
// Quizzes are ordered K/U -> Application -> Thinking -> Communication (QUIZ_SECTION_ORDER, quizSectionOf).
// Review refs carry why they were chosen (ReviewRef.reason: 'mistake' | 'due' | 'weak').
export { buildPracticeSet, buildQuiz, buildReviewSet, estimateMinutes, QUIZ_SECTION_ORDER, quizSectionOf, DUE_PER_SKILL } from './session'
export type { ReviewRef, ReviewReason } from './session'

/** Warm up the answer parser (a few ms once) so the first answer check is instant. Safe to call repeatedly. */
export { preloadEngine } from './parse'
