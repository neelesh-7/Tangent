import type { ReactNode } from 'react'

/** Primes and superscripts typed as plain text, as in "f′(x)", "y″" or "f⁽³⁾(x)" (MathText's set). */
const PLAIN_MATH = /[′″‴⁽⁾⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]/

/**
 * Plain-text math such as "f′(x)" in a summary stays on one line: browsers may break between a
 * prime and the bracket after it ("f′" / "(x)"). Each whitespace-separated word holding a prime or
 * superscript gets a no-wrap span, exactly as MathText does for the lesson goals and notes
 * (unitPage.test.ts checks the two agree on every summary). This copy keeps KaTeX, which MathText
 * loads, off the Unit page, whose summaries are plain text with no $…$ math.
 */
export function keepPlainMathTogether(text: string): ReactNode {
  if (!PLAIN_MATH.test(text)) return text
  return text.split(/(\s+)/).map((part, i) =>
    PLAIN_MATH.test(part) ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
}
