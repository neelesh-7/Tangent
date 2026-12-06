/**
 * Small builders that keep skill generators short and consistent.
 * Formatting helpers live in ./fmt; this module builds the engine's data types.
 */
import { num, toNumber, type Rational } from './fmt'
import type {
  Difficulty,
  ExpressionAnswer,
  GenerateOptions,
  Misconception,
  NumericAnswer,
  Problem,
  SetAnswer,
  TupleAnswer,
} from './types'

/** Difficulty from generator options (defaults to 2): `difficultyOf({})` → 2. */
export function difficultyOf(opts: GenerateOptions): Difficulty {
  return opts.difficulty ?? 2
}

export type ProblemBody = Omit<Problem, 'skillId' | 'seed' | 'difficulty' | 'targetMisconception'>

/**
 * Wrap a generated body as a Problem. The engine overwrites seed/difficulty/target
 * with the authoritative values, so generators never need to know their seed.
 * Example: `return makeProblem(SKILL_ID, opts, { stem, parts, estSeconds: 60 })`.
 */
export function makeProblem(skillId: string, opts: GenerateOptions, body: ProblemBody): Problem {
  const problem: Problem = { skillId, seed: 0, difficulty: difficultyOf(opts), ...body }
  if (opts.targetMisconception) problem.targetMisconception = opts.targetMisconception
  return problem
}

/** `numericAnswer(frac(3, 4))` → { kind: 'numeric', value: 0.75, latex: '\\frac{3}{4}' }. */
export function numericAnswer(value: Rational, opts: { tolerance?: number; unit?: string; latex?: string } = {}): NumericAnswer {
  const answer: NumericAnswer = { kind: 'numeric', value: toNumber(value), latex: opts.latex ?? num(value) }
  if (opts.tolerance !== undefined) answer.tolerance = opts.tolerance
  if (opts.unit) answer.unit = opts.unit
  return answer
}

/** `expressionAnswer('6x^{2}', { prefixLatex: "f'(x) =" })` (vars default to ["x"]). */
export function expressionAnswer(
  latex: string,
  opts: { vars?: string[]; sampleRange?: [number, number]; prefixLatex?: string; displayLatex?: string } = {},
): ExpressionAnswer {
  const answer: ExpressionAnswer = { kind: 'expression', latex, vars: opts.vars ?? ['x'] }
  if (opts.sampleRange) answer.sampleRange = opts.sampleRange
  if (opts.prefixLatex) answer.prefixLatex = opts.prefixLatex
  if (opts.displayLatex) answer.displayLatex = opts.displayLatex
  return answer
}

/** `tupleAnswer([2, -3], 'point')` with LaTeX for each slot. */
export function tupleAnswer(values: readonly Rational[], style: TupleAnswer['style'], opts: { labels?: string[]; tolerance?: number } = {}): TupleAnswer {
  const answer: TupleAnswer = { kind: 'tuple', values: values.map(toNumber), latex: values.map((v) => num(v)), style }
  if (opts.labels) answer.labels = opts.labels
  if (opts.tolerance !== undefined) answer.tolerance = opts.tolerance
  return answer
}

/** `setAnswer([2, -3], { prefixLatex: 'x =' })`. */
export function setAnswer(values: readonly Rational[], opts: { prefixLatex?: string; tolerance?: number } = {}): SetAnswer {
  const answer: SetAnswer = { kind: 'set', values: values.map(toNumber), latex: values.map((v) => num(v)) }
  if (opts.prefixLatex) answer.prefixLatex = opts.prefixLatex
  if (opts.tolerance !== undefined) answer.tolerance = opts.tolerance
  return answer
}

/** Label + explanation of a misconception, written once per skill. */
export interface MisconceptionInfo {
  label: string
  explanation: string
}

/** `misconception('kept-exponent', INFO, wrong)`; omit `wrongAnswer` for choice parts. */
export function misconception(id: string, info: MisconceptionInfo, wrongAnswer?: Misconception['wrongAnswer']): Misconception {
  const m: Misconception = { id, label: info.label, explanation: info.explanation }
  if (wrongAnswer) m.wrongAnswer = wrongAnswer
  return m
}
