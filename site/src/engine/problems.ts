/**
 * LIGHT PUBLIC ENGINE ENTRY (contract). Problem regeneration only — no answer
 * checking — so it does not pull in the answer parser (src/engine/latex). Use this from
 * pages that just need to show past problems (e.g. the mistakes log); use
 * `./api` when you need checkPart/checkProblem or the session builders.
 */
export type { ProblemRef } from './api'
export { createRng, randomSeed } from './rng'
export { generateProblem, generateWith, tryGenerateProblem, UnknownSkillError, GenerationError } from './generate'
