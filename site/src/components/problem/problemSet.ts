import { generateProblem, type ProblemRef } from '../../engine/api'
import type { Problem } from '../../engine/types'

export interface ProblemEntry {
  ref: ProblemRef
  problem: Problem
}

/**
 * Regenerates problems from refs. A ref whose generator throws (e.g. a skill
 * that was removed) is skipped rather than breaking the whole set.
 */
export function generateEntries(refs: ProblemRef[]): { entries: ProblemEntry[]; failed: number } {
  const entries: ProblemEntry[] = []
  let failed = 0
  for (const ref of refs) {
    try {
      entries.push({ ref, problem: generateProblem(ref) })
    } catch {
      failed += 1
    }
  }
  return { entries, failed }
}

/** Seconds of estimated work in the given entries. */
export function estimatedSeconds(entries: ProblemEntry[]): number {
  return entries.reduce((sum, e) => sum + (Number.isFinite(e.problem.estSeconds) ? e.problem.estSeconds : 90), 0)
}
