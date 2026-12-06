/**
 * The other reading of "ln 7(…)".
 *
 * A function written without brackets takes the factors right after it (latex/parser.ts, difference 2),
 * so the parser reads 3\ln 7\left(7^{3x+2}\right) as 3·ln(7·7^(3x+2)). The course means it the other way:
 * the teacher writes "ln a (aᵍ)(g′)" for (ln a)(aᵍ)(g′), and so does the project's answer pipeline
 * (media/pipeline/check_answers.py). A student who copies that form, or types the keys for it, would be
 * marked wrong.
 *
 * lnNumberReadings(latex) puts the number after \ln in brackets when a bracket follows it:
 * "3\ln 7(7^{3x+2})" gives "3\ln(7)(7^{3x+2})". The checker tries it only after the answer as typed is
 * wrong (check.ts), so an answer that is right as typed is never reread.
 */

/** \ln, then a number, then (optionally after spaces) an opening bracket. Input is cleaned (no \left). */
const LN_NUMBER_BRACKET = /\\ln(?![a-zA-Z])\s*(\d+(?:\.\d+)?)\s*(?=[([])/g
/** At most this many single rereadings (one ln at a time), after the one that rereads them all. */
const MAX_SINGLE = 4

/** Readings of cleaned LaTeX with \ln n( read as (ln n)(: every one first, then one at a time. Empty when there is none. */
export function lnNumberReadings(latex: string): string[] {
  const found = [...latex.matchAll(LN_NUMBER_BRACKET)]
  if (found.length === 0) return []
  const out = [latex.replace(LN_NUMBER_BRACKET, (_m, n: string) => `\\ln(${n})`)]
  if (found.length > 1) {
    for (const m of found.slice(0, MAX_SINGLE)) {
      const at = m.index as number
      out.push(`${latex.slice(0, at)}\\ln(${m[1]})${latex.slice(at + m[0].length)}`)
    }
  }
  return [...new Set(out)]
}
