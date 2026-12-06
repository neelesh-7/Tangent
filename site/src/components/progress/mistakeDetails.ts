/**
 * Explaining a past mistake. Attempts store a snapshot plus the regeneration
 * key, so we regenerate the problem to recover the full misconception
 * explanation and worked solution; if the generator has changed since, we
 * fall back to what was stored.
 */
import { generateProblem } from '../../engine/problems'
import type { GenericMistake, Problem, SolutionStep } from '../../engine/types'
import type { Attempt, AttemptPart } from '../../lib/progress/types'

export const GENERIC_MISTAKE_COPY: Record<GenericMistake, { title: string; body: string }> = {
  sign: { title: 'Sign slip', body: 'Your answer has the opposite sign. Track each negative carefully, especially when distributing or subtracting.' },
  factor: { title: 'Off by a constant factor', body: 'Your answer is a multiple of the correct one, so a coefficient was lost or doubled somewhere.' },
  rounding: { title: 'Rounding', body: 'Very close, but outside the allowed error. Keep exact values until the last step, then round as asked.' },
  unsimplified: { title: 'Not in the form asked for', body: 'Your answer is equivalent, but the question wanted a specific form.' },
  // a past answer: practice shows the full solution at once and offers no second try (problem/messages.ts)
  unparseable: { title: 'We couldn’t read that answer', body: 'It may have had a missing bracket or a stray symbol. Next time, check brackets, fractions and exponents.' },
  blank: { title: 'No answer entered', body: 'This part was left blank.' },
  'partial-set': { title: 'Some values missing or extra', body: 'Some of your values are right, but the set of answers is not complete or has extras.' },
  'wrong-order': { title: 'Right values, wrong order', body: 'The numbers are right but in the wrong slots. Check which coordinate or component goes where.' },
}

/** Regenerate the attempt's problem; null if the engine can't (skill removed, engine not ready). */
export function regenerateProblem(a: Attempt): Problem | null {
  try {
    return generateProblem({
      skillId: a.skillId,
      seed: a.seed,
      difficulty: a.difficulty,
      ...(a.targetMisconception ? { targetMisconception: a.targetMisconception } : {}),
    })
  } catch {
    return null
  }
}

/** True when the regenerated problem is the same question the learner saw (safe to show its solution). */
export function matchesSnapshot(problem: Problem, a: Attempt): boolean {
  if (a.stemSnapshot !== '' && problem.stem === a.stemSnapshot) return true
  const first = a.parts[0]
  return first !== undefined && first.promptSnapshot !== '' && problem.parts[0]?.prompt === first.promptSnapshot
}

export interface PartExplanation {
  title: string
  /** markdown, or null if we only know the label */
  body: string | null
}

export function explainPart(part: AttemptPart, problem: Problem | null): PartExplanation | null {
  if (part.correct) return null
  if (part.misconceptionId) {
    const parts = problem ? [...problem.parts.filter((p) => p.id === part.partId), ...problem.parts.filter((p) => p.id !== part.partId)] : []
    const match = parts.flatMap((p) => p.misconceptions).find((m) => m.id === part.misconceptionId)
    return { title: match?.label ?? part.misconceptionLabel ?? 'A common mistake', body: match?.explanation ?? null }
  }
  if (part.generic) return GENERIC_MISTAKE_COPY[part.generic]
  return null
}

const isBlankPart = (p: AttemptPart): boolean => p.generic === 'blank' || p.response === null

/**
 * One-line headline for the collapsed card: the first wrong part's named mistake, in any part (an
 * unnamed miss in part (a) never hides the named one in part (b): that is the mistake review aims
 * at), else the first wrong part's pattern (a sign slip, rounding), else "Not quite". "No answer
 * entered" only when every wrong part was left blank.
 */
export function mistakeHeadline(a: Attempt): string {
  const wrong = a.parts.filter((p) => !p.correct)
  const named = wrong.find((p) => p.misconceptionLabel)?.misconceptionLabel
  if (named) return named
  const pattern = wrong.find((p) => p.generic !== undefined && p.generic !== 'blank')?.generic
  if (pattern) return GENERIC_MISTAKE_COPY[pattern].title
  if (wrong.length > 0 && wrong.every(isBlankPart)) return GENERIC_MISTAKE_COPY.blank.title
  return 'Not quite'
}

export function solutionSteps(problem: Problem, partId: string): SolutionStep[] {
  return problem.parts.find((p) => p.id === partId)?.steps ?? []
}
