import type { GenericMistake } from '../../engine/types'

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
  unparseable: 'We couldn’t read that answer. Look for a missing bracket or a stray symbol, then try typing it again.',
  blank: 'No answer this time. Here’s how to solve it.',
  'partial-set': 'You found some of the values, but not all of them (or included an extra one). Check every case.',
  'wrong-order': 'Right numbers, wrong order. Check which value goes in each position.',
}

export const FALLBACK_MISTAKE_COPY = 'Compare your work with the steps below to find where it went off track.'

/** Self-check line shown with the first "Not quite" when the problem has no hint of its own (by answer kind). */
export const SELF_CHECK_COPY: Record<'numeric' | 'expression' | 'choice' | 'tuple' | 'set', string> = {
  expression: 'Check yourself: put a simple value such as $x = 1$ into your answer and into your last line before simplifying. If the two numbers differ, the slip is in the simplifying.',
  numeric: 'Check yourself: estimate the answer first. Is your value the right sign and roughly the right size?',
  choice: 'Check yourself: go through the options one at a time and say why each wrong one is wrong.',
  tuple: 'Check yourself: put your values back into the question. Do they fit every condition?',
  set: 'Check yourself: substitute each value back in. Every one should work, and none should be missing.',
}

/** First miss with no recognised mistake (no solution is shown yet). */
export const HINT_FALLBACK_COPY = 'Something went off track. Go back through your work one line at a time and look for the first step that changed the answer.'

export const TRY_AGAIN_NOTE = 'Fix it and check again. Your first answer is the one that counts for your score.'

export const RETRY_CORRECT_LINE = 'This one still counts as missed, and a question like it will come back in your review.'

/**
 * The checker reread a power the answer box ended too early (3^2x shows as 3²x) or too late (after a
 * bracket the box stays in the power until →): PartResult.readAs. Markdown with $latex$ for MathText.
 */
export function powerReadNote(readAs: string): string {
  const example = /(?:^|[^A-Za-z\\])e\^/.test(readAs) ? 'e^(2x)' : '3^(2x)'
  return `We read your answer as $${readAs}$. Next time, put the power in brackets, like ${example}, then press → to leave the power.`
}
