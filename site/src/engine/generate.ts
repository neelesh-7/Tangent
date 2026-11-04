/**
 * Problem generation from the skill registry. A problem is fully determined by
 * (skillId, seed, difficulty, targetMisconception), so attempts store only those.
 */
import { getSkill } from '../content/index'
import { createRng } from './rng'
import type { Difficulty, GenerateOptions, Problem } from './types'
import type { ProblemRef } from './api'

/** Difficulty used when a caller doesn't specify one. */
export const DEFAULT_DIFFICULTY: Difficulty = 2

export class UnknownSkillError extends Error {
  readonly skillId: string
  constructor(skillId: string) {
    super(`Unknown skill "${skillId}". Is it exported from its lesson file and listed in src/content/<course>/skills/index.ts?`)
    this.name = 'UnknownSkillError'
    this.skillId = skillId
  }
}

export class GenerationError extends Error {
  readonly skillId: string
  readonly seed: number
  constructor(skillId: string, seed: number, cause: unknown) {
    super(`Skill "${skillId}" failed to generate (seed ${seed}): ${cause instanceof Error ? cause.message : String(cause)}`, { cause })
    this.name = 'GenerationError'
    this.skillId = skillId
    this.seed = seed
  }
}

export function isDifficulty(value: unknown): value is Difficulty {
  return value === 1 || value === 2 || value === 3
}

/**
 * Generate a problem for `skillId` from `seed`. The returned problem always
 * carries the resolved skillId, seed, difficulty and (valid) targetMisconception.
 * Throws UnknownSkillError / GenerationError.
 */
export function generateWith(skillId: string, seed: number, opts: GenerateOptions = {}): Problem {
  const skill = getSkill(skillId)
  if (!skill) throw new UnknownSkillError(skillId)
  const difficulty = isDifficulty(opts.difficulty) ? opts.difficulty : DEFAULT_DIFFICULTY
  // A stale/unknown target (e.g. a renamed misconception) is ignored rather than passed on.
  const target = opts.targetMisconception && skill.misconceptionIds.includes(opts.targetMisconception) ? opts.targetMisconception : undefined
  const genOpts: GenerateOptions = target ? { difficulty, targetMisconception: target } : { difficulty }
  let problem: Problem
  try {
    problem = skill.generate(createRng(seed), genOpts)
  } catch (e) {
    throw new GenerationError(skillId, seed, e)
  }
  const out: Problem = { ...problem, skillId: skill.id, seed, difficulty }
  if (target) out.targetMisconception = target
  else delete out.targetMisconception
  return out
}

/** Regenerate a stored problem. */
export function generateProblem(ref: ProblemRef): Problem {
  const opts: GenerateOptions = { difficulty: ref.difficulty }
  if (ref.targetMisconception) opts.targetMisconception = ref.targetMisconception
  return generateWith(ref.skillId, ref.seed, opts)
}

/** Like generateProblem but returns null instead of throwing (for UI code that must not crash). */
export function tryGenerateProblem(ref: ProblemRef): Problem | null {
  try {
    return generateProblem(ref)
  } catch {
    return null
  }
}
