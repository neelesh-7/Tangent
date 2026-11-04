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
export { buildPracticeSet, buildQuiz, buildReviewSet, estimateMinutes } from './session'

/** Warm up the maths parser (~150 ms once) so the first answer check is instant. Safe to call repeatedly. */
export { preloadEngine } from './parse'
