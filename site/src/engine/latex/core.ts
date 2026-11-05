/**
 * The one entry point `../parse.ts` uses to turn a cleaned LaTeX string
 * (no top-level "=") into a fast evaluator. Kept in its own module so the
 * differential test can swap in the old Compute Engine bridge as a reference.
 */
import { compileNode } from './evaluate'
import { LatexError, parseLatex } from './parser'
import { fail, MAX_LENGTH, type ParseResult, type Runner } from './result'

/** Parse + validate + compile one cleaned LaTeX string. Never throws. */
export function compileCore(latex: string, vars: readonly string[]): ParseResult<Runner> {
  if (latex.trim() === '') return fail('blank')
  if (latex.length > MAX_LENGTH) return fail('too-long')
  try {
    const run = compileNode(parseLatex(latex, vars))
    return { ok: true, value: run }
  } catch (e) {
    if (e instanceof LatexError) return fail(e.reason, e.message)
    // a bug or stack overflow in the parser: never let it escape to the UI
    return fail('syntax', e instanceof Error ? e.message : String(e))
  }
}
