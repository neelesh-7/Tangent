/**
 * Result types shared by the LaTeX parser and `../parse.ts` (which re-exports
 * them as part of its public contract).
 */

export type ParseFailureReason =
  | 'blank' // nothing entered
  | 'syntax' // could not be read as maths
  | 'unknown-symbol' // uses a letter/function that isn't allowed here (e.g. t when the answer is in x)
  | 'unsupported' // uses notation we don't accept as an answer (derivative operators, integrals, ...)
  | 'not-a-number' // a number was expected but the input has variables or no real value
  | 'ambiguous' // e.g. "2,500": thousands separator or decimal comma?
  | 'too-long'

export interface ParseFailure {
  ok: false
  reason: ParseFailureReason
  /** developer-facing detail (not student copy) */
  detail?: string
}

export type ParseResult<T> = { ok: true; value: T } | ParseFailure

export const fail = (reason: ParseFailureReason, detail?: string): ParseFailure => ({ ok: false, reason, detail })

/** Values for the variables, e.g. `{ x: 1.5 }`. A missing variable evaluates as NaN. */
export type Point = Readonly<Record<string, number>>

/** A compiled expression body: returns NaN where the expression is undefined or non-real. */
export type Runner = (point: Point) => number

/** Longest cleaned LaTeX we try to read (MathLive answers are far shorter). */
export const MAX_LENGTH = 600
