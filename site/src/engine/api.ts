/**
 * PUBLIC ENGINE API (contract). UI code imports ONLY from 'src/engine/api'.
 * The engine builder replaces these stubs with real implementations
 * (re-exported from rng.ts / check.ts / session.ts / generate.ts), keeping
 * every signature below unchanged.
 */
import type { Difficulty, GenerateOptions, PartResult, Problem, ProblemPart, ProblemResult, Rng, StudentResponse } from './types'
import type { Lesson } from '../content/types'
import type { ProgressState } from '../lib/progress/types'

/** The minimum needed to regenerate a problem. */
export interface ProblemRef {
  skillId: string
  seed: number
  difficulty: Difficulty
  targetMisconception?: string
}

const todo = (name: string): never => {
  throw new Error(`engine.${name} not implemented yet`)
}

export function createRng(_seed: number): Rng { return todo('createRng') }
export function randomSeed(): number { return todo('randomSeed') }
export function generateProblem(_ref: ProblemRef): Problem { return todo('generateProblem') }
export function generateWith(_skillId: string, _seed: number, _opts: GenerateOptions): Problem { return todo('generateWith') }
export function checkPart(_part: ProblemPart, _response: StudentResponse | null): PartResult { return todo('checkPart') }
export function checkProblem(_problem: Problem, _responses: Record<string, StudentResponse | null>): ProblemResult { return todo('checkProblem') }
/** Human-readable LaTeX for a response (for the mistakes log). */
export function responseToLatex(_part: ProblemPart, _response: StudentResponse | null): string { return todo('responseToLatex') }
/** Correct answer as LaTeX (for solutions and the mistakes log). */
export function answerToLatex(_part: ProblemPart): string { return todo('answerToLatex') }
/** ~20-minute practice set for a lesson (from lesson.practice). */
export function buildPracticeSet(_lesson: Lesson): ProblemRef[] { return todo('buildPracticeSet') }
/** ~20-minute timed quiz for a lesson (from lesson.quiz). Different seeds every attempt. */
export function buildQuiz(_lesson: Lesson): ProblemRef[] { return todo('buildQuiz') }
/** Personalised set built from the learner's mistakes. lessonId narrows it to one lesson. */
export function buildReviewSet(_progress: ProgressState, _opts?: { lessonId?: string; max?: number }): ProblemRef[] { return todo('buildReviewSet') }
/** Estimated minutes for a list of refs. */
export function estimateMinutes(_refs: ProblemRef[]): number { return todo('estimateMinutes') }
