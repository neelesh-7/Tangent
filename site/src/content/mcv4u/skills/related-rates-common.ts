/**
 * Shared pieces for the three related-rates lessons (the balloon, two-cars and conical-tank
 * videos). Every solution follows the steps he uses in all three videos ("the same systematic
 * process"):
 *
 *   1. underline the givens (black) and the unknown (blue);
 *   2. write the equation that relates them (draw it if needed);
 *   3. differentiate with respect to t, in Leibniz form (chain rule);
 *   4. plug in what we know and solve, with units.
 *
 * He never puts in the value of a changing quantity before differentiating. The one thing he
 * substitutes first is the constant ratio r = h/3 in the cone's second way.
 *
 * Answers are exact (20π, 1/π, −1/√21) and numeric: the checker accepts the exact value or a
 * decimal rounded to two places (ANSWER_TOL). Generators keep every rate answer at least 0.1 in
 * size and every wrong answer more than 0.02 from the right one and from each other, so a
 * rounded answer is never mistaken for a different mistake.
 */
import { Fraction, choiceShuffle, num, type ChoiceInput } from '../../../engine/fmt'
import type { Choice, NumericAnswer, Rng, SolutionStep } from '../../../engine/types'

// ---------------------------------------------------------------------------
// Exact values c · π^p · √a / √b
// ---------------------------------------------------------------------------

export interface Exact {
  c: Fraction
  /** power of π: 20π (1), 1/π (−1) or none (0) */
  pi: -1 | 0 | 1
  /** square-free radicand on top (1 = none): 3√21 */
  rootNum: number
  /** square-free radicand underneath (1 = none): 1/√21 */
  rootDen: number
}

export const exact = (c: Fraction | number, pi: -1 | 0 | 1 = 0, rootNum = 1, rootDen = 1): Exact => ({
  c: c instanceof Fraction ? c : Fraction.of(c),
  pi,
  rootNum,
  rootDen,
})

export const exactValue = (e: Exact): number => (e.c.toNumber() * Math.PI ** e.pi * Math.sqrt(e.rootNum)) / Math.sqrt(e.rootDen)

/** √n as a·√m with m square-free: 84 → [2, 21]. */
export function splitRoot(n: number): [number, number] {
  let a = 1
  let m = n
  for (let k = 2; k * k <= m; k++) {
    while (m % (k * k) === 0) {
      m /= k * k
      a *= k
    }
  }
  return [a, m]
}

/** √n exactly: √84 = 2√21, √49 = 7. */
export const exactRoot = (n: number): Exact => {
  const [a, m] = splitRoot(n)
  return exact(a, 0, m)
}

/** LaTeX the way the class writes it: 20\pi, \frac{1}{\pi}, \frac{9}{5\pi}, -\frac{1}{\sqrt{21}}, \frac{3\pi}{2}. */
export function exactLatex(e: Exact): string {
  if (e.c.isZero()) return '0'
  const sign = e.c.sign() < 0 ? '-' : ''
  const n = Math.abs(e.c.num)
  const d = e.c.den
  const topExtra = `${e.pi === 1 ? '\\pi' : ''}${e.rootNum > 1 ? `\\sqrt{${e.rootNum}}` : ''}`
  const botExtra = `${e.pi === -1 ? '\\pi' : ''}${e.rootDen > 1 ? `\\sqrt{${e.rootDen}}` : ''}`
  const top = n === 1 && topExtra !== '' ? topExtra : `${n}${topExtra}`
  const bottom = d === 1 ? botExtra : `${d}${botExtra}`
  return bottom === '' ? `${sign}${top}` : `${sign}\\frac{${top}}{${bottom}}`
}

/** Two decimals, as a student would round: "62.83", "-0.22". */
export const approx = (e: Exact): string => {
  const r = Math.round(exactValue(e) * 100) / 100
  return (r === 0 ? 0 : r).toFixed(2)
}

const isRational = (e: Exact): boolean => e.pi === 0 && e.rootNum === 1 && e.rootDen === 1

/** " (about 62.83 cm²/s)" for the conclusion sentence; empty when the exact value already ends within two decimals. */
export function aboutText(e: Exact, unit: string): string {
  const v = exactValue(e)
  const ends = e.pi === 0 && e.rootNum === 1 && e.rootDen === 1 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-9
  return ends ? '' : ` (about ${approx(e)} ${unit})`
}

/** "20\pi \approx 62.83", "\frac{3}{4} = 0.75", "\frac{97}{13} \approx 7.46", "34". */
export function exactWithApprox(e: Exact): string {
  if (isRational(e) && e.c.isInteger()) return exactLatex(e)
  if (isRational(e)) {
    // a fraction that ends within two decimals is written out exactly
    const v = exactValue(e)
    if (Math.abs(v * 100 - Math.round(v * 100)) < 1e-9) return `${exactLatex(e)} = ${num(v)}`
  }
  return `${exactLatex(e)} \\approx ${approx(e)}`
}

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

/** Exact, or a decimal rounded to two places (a hair over 0.005, so 1/8 typed as 0.13 or 0.12 still counts). */
export const ANSWER_TOL = 0.005 + 1e-9
/** Every wrong answer stays this far from the right one and from each other. */
export const MIN_GAP = 0.02
/** Rate answers are never smaller than this (two-decimal rounding still means something). */
export const MIN_ANSWER = 0.1

export function exactAnswer(e: Exact, unit?: string): NumericAnswer {
  const a: NumericAnswer = { kind: 'numeric', value: exactValue(e), latex: exactLatex(e), tolerance: ANSWER_TOL }
  if (unit) a.unit = unit
  return a
}

/** True when every value is finite and the list's values are pairwise more than MIN_GAP apart. */
export function spreadOut(values: readonly number[]): boolean {
  if (!values.every((v) => Number.isFinite(v))) return false
  return values.every((v, i) => values.slice(0, i).every((o) => Math.abs(o - v) > MIN_GAP))
}

export const ROUND_PROMPT = 'Give the exact value, or round to two decimal places.'

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

export interface Units {
  /** length: "cm", "m", "km" */
  len: string
  /** time: "s", "min", "h" */
  time: string
}

const SUP: Record<number, string> = { 1: '', 2: '²', 3: '³' }

/** "cm²/s" (plain text, shown after the answer box). */
export const rateUnit = (u: Units, power: 1 | 2 | 3 = 1): string => `${u.len}${SUP[power]}/${u.time}`
/** "cm²" */
export const sizeUnit = (u: Units, power: 1 | 2 | 3 = 1): string => `${u.len}${SUP[power]}`
/** \text{ cm}^{2}/\text{s} for display maths */
export const rateUnitLatex = (u: Units, power: 1 | 2 | 3 = 1): string => `\\text{ ${u.len}}${power > 1 ? `^{${power}}` : ''}/\\text{${u.time}}`
export const sizeUnitLatex = (u: Units, power: 1 | 2 | 3 = 1): string => `\\text{ ${u.len}}${power > 1 ? `^{${power}}` : ''}`

/** A number for the stem and the givens: 0.5, 2, 1.5 (never 1/2). */
export const given = (v: number): string => num(v, { style: 'decimal' })

// ---------------------------------------------------------------------------
// Steps (his order)
// ---------------------------------------------------------------------------

/**
 * A given: a formula as LaTeX ("h = 6\text{ m}"), or one said in words ({ words: "car B leaves 1 hour
 * later" }, content markdown). KaTeX breaks an inline formula only after a top-level = or +, never
 * inside \text, so a phrase written in a formula ("\text{top: } 24\text{ m across, } H =") was one box
 * 188 px wide, past the 156 px column of a worksheet's solution at 320 px. A phrase goes in words.
 */
export type Given = string | { words: string }

/**
 * Step 1: "underline the givens (black) and the unknown (blue)". The givens are listed in the sentence,
 * where they wrap on a phone, and the unknown gets its own short line (all of them on one display line
 * ran off a phone screen).
 */
export function givensStep(givens: readonly Given[], unknown: string, extra = ''): SolutionStep {
  const listed = givens.map((g) => (typeof g === 'string' ? `$${g}$` : g.words)).join(', ')
  return {
    text: `Underline the givens and the unknown.${extra ? ` ${extra}` : ''} We are given ${listed}.`,
    math: `\\text{Find: } ${unknown}`,
  }
}

/** The class ends every solution with a ∴ line. */
export const conclusion = (text: string, math?: string): SolutionStep => (math ? { text, math: `\\therefore ${math}` } : { text: `$\\therefore$ ${text}` })

// ---------------------------------------------------------------------------
// "Find the mistake" choices (shared by the three lessons)
// ---------------------------------------------------------------------------

export const NO_MISTAKE = 'There is no mistake. The work is correct.'

/** The diagnosis (correct), "no mistake" (= the shown error) and two false claims. */
export function mistakeChoices(rng: Rng, diagnosis: string, shown: string, claims: readonly { id: string; label: string }[]): Choice[] {
  const inputs: ChoiceInput[] = [
    { label: diagnosis, correct: true },
    { label: NO_MISTAKE, misconceptionId: shown },
    ...claims.map((c) => ({ label: c.label, misconceptionId: c.id })),
  ]
  return choiceShuffle(rng, inputs)
}
