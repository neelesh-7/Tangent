/**
 * A printed worksheet's questions and the one answer rule its header gives (WorksheetSheet.tsx
 * draws them).
 *
 * The rule is true for every question on the sheet. Most sheets want exact answers. A related rates
 * question asks for "the exact value, or round to two decimal places", and its checker takes either
 * (ANSWER_TOL in related-rates-common.ts); on a sheet with such a question every other question is
 * one where a rounded answer counts too, or where rounding does not apply (a choice, an expression).
 * So that sheet's header says exact or rounded answers, once, and its questions print without the
 * sentence (it read "Give exact answers." above questions that said they could be rounded).
 */
import type { LessonLocation } from '../../content'
import { ROUND_PROMPT } from '../../content/mcv4u/skills/related-rates-common'
import { buildPracticeSet, createRng } from '../../engine/api'
import type { Problem } from '../../engine/types'
import { sortBySection, TEST_INSTRUCTIONS } from '../problem/ontario'
import { generateEntries, type ProblemEntry } from '../problem/problemSet'

export type WorksheetVariant = 'questions' | 'solutions'

/** The worksheet's problems for a seed, in test order (by section, easy → hard within each). */
export function worksheetEntries(loc: LessonLocation, seed: number): ProblemEntry[] {
  return sortBySection(generateEntries(buildPracticeSet(loc.lesson, { rng: createRng(seed) })).entries, (e) => e.problem)
}

/** The header's rule on a sheet with a question that takes a rounded answer. */
export const ROUNDED_INSTRUCTIONS = 'Show all work on paper. Give exact answers, or round to two decimal places.'

/** True when the question says a rounded answer counts (in its stem or a part's prompt). */
export function allowsRounding(problem: Problem): boolean {
  return [problem.stem, ...problem.parts.map((p) => p.prompt)].some((text) => text.includes(ROUND_PROMPT))
}

/** The sheet's one answer rule, for its header. */
export function worksheetInstructions(problems: readonly Problem[]): string {
  return problems.some(allowsRounding) ? ROUNDED_INSTRUCTIONS : TEST_INSTRUCTIONS
}

/** A stem or prompt as it prints: without the rounding sentence, which the sheet's header gives once. */
export function paperText(text: string): string {
  return text.includes(ROUND_PROMPT) ? text.split(ROUND_PROMPT).join('').replace(/ {2,}/g, ' ').trim() : text
}
