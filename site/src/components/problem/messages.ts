import type { GenericMistake, Problem, ProblemResult } from '../../engine/types'
import { mathTextToSpeech } from '../math/speech'

/** Plain, encouraging copy for the feedback panel (Canadian spelling). */

const CORRECT_LINES = ['Nice work!', 'That’s it.', 'Exactly right.', 'Correct. Well done.', 'Spot on.', 'You got it.', 'Great, that’s correct.']

/** A short celebration line, stable for a given problem. */
export function correctLine(seed: number): string {
  return CORRECT_LINES[Math.abs(Math.trunc(seed)) % CORRECT_LINES.length]
}

export const GENERIC_MISTAKE_COPY: Record<GenericMistake, string> = {
  sign: 'Check your signs. Your answer is the negative of the correct one.',
  factor: 'You’re off by a constant factor. Check your coefficients and anything you multiplied or divided by.',
  rounding: 'So close! Your answer is slightly off. Keep more decimal places until the end, or give the exact value.',
  unsimplified: 'Your answer is equivalent, but the question asks for a specific form. Simplify it fully.',
  // no "try again": the correct answer and the steps already show, and the next question comes after them
  unparseable: 'We couldn’t read that answer. Next time, look for a missing bracket or a stray symbol.',
  blank: 'No answer this time. Here’s how to solve it.',
  'partial-set': 'You found some of the values, but not all of them (or included an extra one). Check every case.',
  'wrong-order': 'Right numbers, wrong order. Check which value goes in each position.',
}

export const FALLBACK_MISTAKE_COPY = 'Compare your work with the steps below to find where it went off track.'

/**
 * What a screen reader hears right after Check or "Show me how" (the feedback panel itself is not a
 * live region, and focus moves to "Next question"). Plain words, no LaTeX. A miss says what went
 * wrong and that the correct answer and the worked solution are already below: they show at once.
 */
export function resultAnnouncement(problem: Problem, r: ProblemResult): string {
  if (r.parts.length > 0 && r.parts.every((p) => p.generic === 'blank')) return 'Here’s how to do it. The worked solution is below.'
  if (r.correct) return 'Correct.'
  const right = r.parts.filter((p) => p.correct).length
  const head = problem.parts.length > 1 && right > 0 ? `Not quite: ${right} of ${problem.parts.length} parts right.` : 'Not quite.'
  const label = r.parts.find((p) => !p.correct && p.misconception)?.misconception?.label
  const why = label ? ` ${mathTextToSpeech(label).replace(/\.?$/, '.')}` : ''
  return `${head}${why} The correct answer and the worked solution are below.`
}

/**
 * The checker reread a power the answer box ended too early (3^2x shows as 3²x) or too late (after a
 * bracket the box stays in the power until →): PartResult.readAs. Markdown with $latex$ for MathText.
 */
export function powerReadNote(readAs: string): string {
  const example = /(?:^|[^A-Za-z\\])e\^/.test(readAs) ? 'e^(2x)' : '3^(2x)'
  return `We read your answer as $${readAs}$. Next time, put the power in brackets, like ${example}, then press → to leave the power.`
}
