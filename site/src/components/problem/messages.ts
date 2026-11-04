import type { GenericMistake } from '../../engine/types'

/** Plain, encouraging copy for the feedback panel (Canadian spelling). */

const CORRECT_LINES = ['Nice work!', 'That’s it.', 'Exactly right.', 'Correct — well done.', 'Spot on.', 'You got it.', 'Great — that’s correct.']

/** A short celebration line, stable for a given problem. */
export function correctLine(seed: number): string {
  return CORRECT_LINES[Math.abs(Math.trunc(seed)) % CORRECT_LINES.length]
}

export const GENERIC_MISTAKE_COPY: Record<GenericMistake, string> = {
  sign: 'Check your signs — your answer is the negative of the right one.',
  factor: 'You’re off by a constant factor. Check your coefficients and anything you multiplied or divided by.',
  rounding: 'So close! Your answer is slightly off. Keep more decimal places until the end, or give the exact value.',
  unsimplified: 'Your answer is equivalent, but the question asks for a specific form. Simplify it fully.',
  unparseable: 'We couldn’t read that answer. Look for a missing bracket or a stray symbol, then try typing it again.',
  blank: 'No answer this time — here’s how to do it.',
  'partial-set': 'You found some of the values, but not all of them (or included an extra one). Check every case.',
  'wrong-order': 'Right numbers, wrong order. Check which value goes in each position.',
}

export const FALLBACK_MISTAKE_COPY = 'Compare your work with the steps below to find where it went off track.'
