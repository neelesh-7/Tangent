/**
 * Skills for "The Power Rule" (../lessons/power-rule.ts).
 *
 * Every generator follows the teacher's board method from the video
 * (media/analysis/IMG_7676_439MB, IMG_7681_277MB, IMG_7681_1_646MB):
 *  1. REWRITE every term as a number times x^n before differentiating
 *     (1/x^n = x^-n with the number staying on top, sqrt(x) = x^(1/2),
 *     cbrt(x^2) = x^(2/3), (x^a)^b = x^(ab));
 *  2. "bring the n in front of the x and subtract 1 from the power", writing the
 *     power as n-1 first (3x^{3-1}, 6(-2x^{-2-1})), with the factor taken out in
 *     brackets and constants going straight to 0;
 *  3. simplify, then (optionally) rewrite back into fractions and roots.
 *
 * Class conventions that don't clash with the video: every solution ends with a
 * "∴ …" line, and a final derivative is shown with positive exponents (he rewrites
 * back in Examples 3–5 and calls it optional; tests ask for it). Tangent lines are
 * a separate class lesson, so the Application skill stops at f'(a).
 *
 * Worksheets (docs/curriculum/unit-1-derivatives.md, Day 3, and the Unit 1 tests): the four
 * main skills ask three functions per question, one feature each, in the handouts' wording
 * and shapes (see "Worksheet items" below), and never the handouts' own functions
 * (`isWorksheetFunction`). Shapes the video doesn't teach stay out: (3x⁵)⁴ (a power of a
 * product), (3x + 2)² (expand first), other variables such as h(t), and the proofs of the
 * constant-multiple and sum rules.
 *
 * Video times are FINAL-video seconds (media/edl/power-rule.render.json), checked
 * against frame grabs of site/media/videos/power-rule.mp4.
 */
import {
  choiceShuffle,
  combineLikeTerms,
  Fraction,
  gcd,
  generateUntil,
  intExcept,
  joinTerms,
  naturalTerm,
  num,
  poly,
  polyEval,
  polyEvalExact,
  sameFunction,
  sample,
  substitute,
  term,
  termsDerivative,
  type Rational,
  type Term,
} from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type {
  AchievementCategory,
  Difficulty,
  GenerateOptions,
  Problem,
  ProblemPart,
  Rng,
  Skill,
  SolutionStep,
} from '../../../engine/types'

export const POWER_RULE_LESSON_ID = 'mcv4u.u2.power-rule'
const LESSON_ID = POWER_RULE_LESSON_ID
const P = 'mcv4u.power-rule.'

// ---------------------------------------------------------------------------
// Video moments (final video, seconds)
// ---------------------------------------------------------------------------

type VideoRef = NonNullable<Problem['video']>
const at = (t: number, label: string): VideoRef => ({ lessonId: LESSON_ID, t, label })

const V = {
  fPrime: at(30.9, 'Example 1: taking f′(x)'),
  ex1BringDown: at(34.3, 'Example 1: bring the n in front, subtract 1'),
  zeroPower: at(122.8, 'Example 1: x to the power of 0 is 1'),
  ex2Factor: at(153.9, 'Example 2: take the factor out'),
  ex2YPrime: at(154.5, 'Example 2: y′ is the derivative of y'),
  ex2Constant: at(182.1, 'Example 2: constants go to 0'),
  ex3Identity: at(249.5, 'Example 3: rewrite with 1/xⁿ = x⁻ⁿ'),
  ex3PowerRule: at(284.8, 'Example 3: power rule with negative powers'),
  ex3NegN: at(301.5, 'Example 3: n = −2, so the power is −2 − 1'),
  ex3Back: at(343.7, 'Example 3: back to fractions'),
  ex4Rewrite: at(384.2, 'Example 4: √x = x^(1/2)'),
  ex4PowerRule: at(423.7, 'Example 4: power rule with ½ powers'),
  ex4Back: at(478.7, 'Example 4: back to roots'),
  ex5Start: at(527.0, 'Example 5: rewrite each term first'),
  ex5PowPow: at(545.5, 'Example 5: power of a power'),
  ex5Root: at(565.9, 'Example 5: 9/∛(x²) = 9x^(−2/3)'),
  ex5Constant: at(590.2, 'Example 5: the constant goes to 0'),
  ex5Expand: at(632.0, 'Example 5: multiply the factors back in'),
  // where he first subtracts (618.9 s) he says "5 over 3", so sign slips link to his fix instead
  ex5KeepNegative: at(643.0, 'Example 5: keep the negative in −5/3'),
  ex5Back: at(653.4, 'Example 5: back to radical form'),
}

// ---------------------------------------------------------------------------
// Small maths helpers
// ---------------------------------------------------------------------------

const fr = (n: number, d = 1): Fraction => new Fraction(n, d)
const F = (r: Rational): Fraction => Fraction.of(r)
const sgn = (r: Rational): number => F(r).sign()

const POS: [number, number] = [0.5, 4]
const ALL: [number, number] = [-3, 3]
/** Example 5 style answers have a large power next to a small one: sample where both matter. */
const MIX_RANGE: [number, number] = [0.5, 2]

/** An original (as-written) term: coefficient times a shape in x. */
type Shape =
  | { kind: 'const' }
  | { kind: 'fracConst'; p: number; q: number } // the number p/q (a constant written as a fraction, like 2/3)
  | { kind: 'pow'; n: number } // x^n, n >= 1
  | { kind: 'exp'; num: number; den: number } // x^(num/den) written as a power already, like 2x^{-3} or 16x^{-5/4}
  | { kind: 'over'; n: number } // 1/x^n
  | { kind: 'root'; m: number; k: number } // k-th root of x^m
  | { kind: 'overRoot'; m: number; k: number } // 1 / k-th root of x^m
  | { kind: 'powPow'; p: number; q: number } // (x^p)^q

interface OTerm {
  coef: number
  shape: Shape
}

const C = (coef: number): OTerm => ({ coef, shape: { kind: 'const' } })
const FRAC = (sign: number, p: number, q: number): OTerm => ({ coef: sign, shape: { kind: 'fracConst', p, q } })
const POW = (coef: number, n: number): OTerm => ({ coef, shape: { kind: 'pow', n } })
const EXP = (coef: number, num: number, den = 1): OTerm => ({ coef, shape: { kind: 'exp', num, den } })
const OVER = (coef: number, n: number): OTerm => ({ coef, shape: { kind: 'over', n } })
const ROOT = (coef: number, m: number, k: number): OTerm => ({ coef, shape: { kind: 'root', m, k } })
const OVERROOT = (coef: number, m: number, k: number): OTerm => ({ coef, shape: { kind: 'overRoot', m, k } })
const POWPOW = (coef: number, p: number, q: number): OTerm => ({ coef, shape: { kind: 'powPow', p, q } })

/**
 * The five functions worked on the board in the video. Students have just watched them, so
 * practice, tests and review never ask them again (in any term order), the same way the
 * first-principles skills skip their video examples.
 */
const BOARD_EXAMPLES: readonly OTerm[][] = [
  [POW(1, 3), POW(-1, 2), POW(1, 1)], // Example 1: x³ − x² + x
  [POW(3, 2), POW(5, 1), C(12)], // Example 2: 3x² + 5x + 12
  [OVER(6, 2), OVER(-4, 3)], // Example 3: 6/x² − 4/x³
  [ROOT(3, 1, 2), OVERROOT(2, 1, 2)], // Example 4: 3√x + 2/√x
  [POWPOW(9, 4, 3), OVERROOT(9, 2, 3), C(13)], // Example 5: 9(x⁴)³ + 9/∛(x²) + 13
]
const termKey = (t: OTerm): string => {
  const sh = t.shape
  const params =
    sh.kind === 'pow' || sh.kind === 'over'
      ? [sh.n]
      : sh.kind === 'root' || sh.kind === 'overRoot'
        ? [sh.m, sh.k]
        : sh.kind === 'powPow'
          ? [sh.p, sh.q]
          : sh.kind === 'exp'
            ? [sh.num, sh.den]
            : sh.kind === 'fracConst'
              ? [sh.p, sh.q]
              : []
  return `${sh.kind}:${params.join(',')}:${t.coef}`
}
const functionKey = (ts: readonly OTerm[]): string => ts.map(termKey).sort().join('|')
const BOARD_KEYS = new Set(BOARD_EXAMPLES.map(functionKey))
/** True for one of the video's board examples (term order doesn't matter). */
export const isBoardExample = (ts: readonly OTerm[]): boolean => BOARD_KEYS.has(functionKey(ts))

/**
 * Functions on the class's handouts and tests (docs/curriculum/unit-1-derivatives.md and the
 * extra test sets): never asked as they are, in any term order. Day 3 #1, #2 and #5, the Day 1
 * homework redone with short cuts, Day 3 #6 a–f and h, unit test Q5, and the other years'
 * tests (Set 3 Q4, AP Q5). (3x⁵)⁴, (3x + 2)² and x/5 can't come up: no skill writes those shapes.
 */
const WORKSHEET_FUNCTIONS: readonly OTerm[][] = [
  [C(3)],
  [C(-1)],
  [FRAC(1, 2, 3)],
  [POW(1, 2)],
  [POW(1, 3)],
  [POW(1, 4)],
  [C(11)],
  [POW(1, 24)],
  [POW(5, 2)],
  [POW(4, 3), POW(-1, 1), C(9)],
  [POW(5, 3), POW(-3, 2), POW(7, 1), C(8)],
  [POW(1, 2), C(-4)],
  [POW(1, 2), POW(3, 1), C(-1)],
  [POW(3, 2), POW(-2, 1), C(1)],
  [POW(2, 1), POW(-1, 2)],
  [EXP(2, -3), POW(8, 1), C(-7)],
  [ROOT(8, 1, 4)],
  [ROOT(1, 3, 2)],
  [OVER(1, 1)],
  [POW(7, 2), ROOT(-4, 1, 2)],
  [OVER(4, 3)],
  [OVERROOT(-4, 1, 2)],
  [EXP(16, -5, 4)],
  [ROOT(1, 8, 3), OVER(-5, 4)],
  [OVER(3, 1)],
  [ROOT(6, 2, 3), OVER(8, 3), C(-4)],
]
/** The function itself, however it is written (8∜x and 8x^{1/4} are the same): its x^n terms, combined and sorted. */
const valueKey = (ts: readonly OTerm[]): string =>
  combineLikeTerms(rewrite(ts))
    .map((t) => `${F(t.coef).toString()}x^${F(t.pow).toString()}`)
    .sort()
    .join('+')
let worksheetValues: Set<string> | null = null
let originalValues: Set<string> | null = null
/** True for a function on the class's handouts or tests, in any term order or form. */
export const isWorksheetFunction = (ts: readonly OTerm[]): boolean => (worksheetValues ??= new Set(WORKSHEET_FUNCTIONS.map(valueKey))).has(valueKey(ts))
/** Never ask the video's examples or the handouts' functions, written in any form. */
const isOriginal = (ts: readonly OTerm[]): boolean =>
  isBoardExample(ts) || (originalValues ??= new Set([...BOARD_EXAMPLES, ...WORKSHEET_FUNCTIONS].map(valueKey))).has(valueKey(ts))

function shapePow(s: Shape): Fraction {
  switch (s.kind) {
    case 'const':
    case 'fracConst':
      return fr(0)
    case 'pow':
      return fr(s.n)
    case 'exp':
      return fr(s.num, s.den)
    case 'over':
      return fr(-s.n)
    case 'root':
      return fr(s.m, s.k)
    case 'overRoot':
      return fr(-s.m, s.k)
    case 'powPow':
      return fr(s.p * s.q)
  }
}

/** The number in front once the term is written as a number times x^n (2/3 for the constant 2/3). */
const coefOf = (t: OTerm): Fraction => (t.shape.kind === 'fracConst' ? fr(t.coef * t.shape.p, t.shape.q) : fr(t.coef))

/** The x^n form he writes before differentiating. */
const rewrite = (ts: readonly OTerm[]): Term[] => ts.map((t) => ({ coef: coefOf(t), pow: shapePow(t.shape) }))

function rootLatex(m: number, k: number): string {
  const inner = m === 1 ? 'x' : `x^{${m}}`
  return k === 2 ? `\\sqrt{${inner}}` : `\\sqrt[${k}]{${inner}}`
}

/** One as-written term; `showOne` writes x as x^{1} (his "invisible power of 1"). */
function natTerm(t: OTerm, showOne = false): string {
  const c = Math.abs(t.coef)
  const sign = t.coef < 0 ? '-' : ''
  const lead = c === 1 ? '' : String(c)
  const s = t.shape
  switch (s.kind) {
    case 'const':
      return `${sign}${c}`
    case 'fracConst':
      return `${sign}\\frac{${s.p}}{${s.q}}`
    case 'pow':
      return `${sign}${lead}x${s.n === 1 ? (showOne ? '^{1}' : '') : `^{${s.n}}`}`
    case 'exp':
      return `${sign}${lead}x^{${fr(s.num, s.den).toLatex()}}`
    case 'over':
      return `${sign}\\frac{${c}}{x${s.n === 1 ? '' : `^{${s.n}}`}}`
    case 'root':
      return `${sign}${lead}${rootLatex(s.m, s.k)}`
    case 'overRoot':
      return `${sign}\\frac{${c}}{${rootLatex(s.m, s.k)}}`
    case 'powPow':
      return `${sign}${lead}\\left(x^{${s.p}}\\right)^{${s.q}}`
  }
}

const natural = (ts: readonly OTerm[], showOne = false): string => joinTerms(ts.map((t) => natTerm(t, showOne)))

/** "9" / "" / "-" in front of an x-power. */
const coefLead = (c: number): string => (c === 1 ? '' : c === -1 ? '-' : String(c))

/**
 * A derivative term written back with positive exponents, the way he finishes Examples 3–5:
 * negative powers as fractions, and halves, thirds and quarters as roots ("the denominator of
 * the power is the root, the numerator is the power inside"): -6x^{-5/3} → -6/∛(x⁵), 2x^{-3/4} → 2/∜(x³).
 */
function naturalTermPR(coef: Rational, power: Rational): string {
  const c = F(coef)
  const p = F(power)
  if (c.isZero() || p.isZero() || p.isInteger() || p.den > 4) return naturalTerm(c, 'x', p)
  const sign = c.sign() < 0 ? '-' : ''
  const abs = c.abs()
  const root = rootLatex(Math.abs(p.num), p.den)
  if (p.sign() < 0) return `${sign}\\frac{${abs.num}}{${abs.den === 1 ? '' : abs.den}${root}}`
  return abs.equals(1) ? `${sign}${root}` : `${sign}${abs.toLatex()}${root}`
}
const naturalPR = (ts: readonly Term[]): string => joinTerms(ts.map((t) => naturalTermPR(t.coef, t.pow)))

// ---- SymPy-syntax strings for problem.meta (verified offline) --------------

const symNum = (r: Rational): string => {
  const f = F(r)
  return f.den === 1 ? String(f.num) : `Rational(${f.num}, ${f.den})`
}

function symOTerm(t: OTerm): string {
  const c = `(${t.coef})`
  const s = t.shape
  const rootSym = (m: number, k: number): string => (k === 2 ? (m === 1 ? 'sqrt(x)' : `sqrt(x**${m})`) : `root(x**${m}, ${k})`)
  switch (s.kind) {
    case 'const':
      return c
    case 'fracConst':
      return `${c}*Rational(${s.p}, ${s.q})`
    case 'pow':
      return `${c}*x**${s.n}`
    case 'exp':
      return `${c}*x**(${symNum(fr(s.num, s.den))})`
    case 'over':
      return `${c}/x**${s.n}`
    case 'root':
      return `${c}*${rootSym(s.m, s.k)}`
    case 'overRoot':
      return `${c}/${rootSym(s.m, s.k)}`
    case 'powPow':
      return `${c}*(x**${s.p})**${s.q}`
  }
}

const symOriginal = (ts: readonly OTerm[]): string => ts.map(symOTerm).join(' + ') || '0'
const symTerms = (ts: readonly Term[]): string => ts.map((t) => `(${symNum(t.coef)})*x**(${symNum(t.pow)})`).join(' + ') || '0'

// ---- comparisons -----------------------------------------------------------

const evalTerms = (ts: readonly Term[]) => (x: number) => polyEval(ts, x)
const same = (range: readonly [number, number]) => (a: readonly Term[], b: readonly Term[]): boolean => sameFunction(evalTerms(a), evalTerms(b), range)

/**
 * Clearly different for the answer checker: it calls two expressions equal when they agree
 * within 1e-6 (relative) at every sample point, so we ask for a 1e-5 gap at 90 % of a dense
 * grid. This rejects instances where one huge term (108x^{11}) swamps the term the mistake changed.
 */
function farApart(a: readonly Term[], b: readonly Term[], range: readonly [number, number]): boolean {
  const [lo, hi] = range
  let valid = 0
  let far = 0
  for (let i = 0; i <= 40; i++) {
    const x = lo + (hi - lo) * (0.01 + (0.98 * i) / 40)
    const u = polyEval(a, x)
    const v = polyEval(b, x)
    if (!Number.isFinite(u) || !Number.isFinite(v)) continue
    valid++
    if (Math.abs(u - v) > 1e-5 * Math.max(1, Math.abs(u), Math.abs(v))) far++
  }
  return valid >= 10 && far >= 0.9 * valid
}

const hasNonIntegerOrNegative = (ts: readonly Term[]): boolean => ts.some((t) => !F(t.pow).isInteger() || F(t.pow).sign() < 0)
const rangeFor = (ts: readonly Term[]): [number, number] => (hasNonIntegerOrNegative(ts) ? POS : ALL)

// ---- derivative "mistakes" applied to the rewritten terms ------------------

const nonConst = (ts: readonly Term[]): Term[] => ts.filter((t) => !F(t.pow).isZero())
const constsOf = (ts: readonly Term[]): Term[] => ts.filter((t) => F(t.pow).isZero())

const D = {
  correct: (ts: readonly Term[]): Term[] => termsDerivative(ts),
  /** PR-01: brought n down, kept x^n */
  kept: (ts: readonly Term[]): Term[] => nonConst(ts).map((t) => ({ coef: F(t.coef).mul(t.pow), pow: t.pow })),
  /** PR-02: lowered the power, didn't bring n down */
  notBrought: (ts: readonly Term[]): Term[] => nonConst(ts).map((t) => ({ coef: t.coef, pow: F(t.pow).sub(1) })),
  /** PR-04: lost the factor in front (kept its sign) */
  coefNot: (ts: readonly Term[]): Term[] => nonConst(ts).map((t) => ({ coef: F(t.pow).mul(sgn(t.coef)), pow: F(t.pow).sub(1) })),
  /** PR-05: constant kept */
  constant: (ts: readonly Term[]): Term[] => combineLikeTerms([...termsDerivative(ts), ...constsOf(ts)]),
  /** PR-06: x -> 1x^0 taken as 0 */
  xZero: (ts: readonly Term[]): Term[] => termsDerivative(ts.filter((t) => !F(t.pow).equals(1))),
  /** PR-07: for n < 0 the new power is n + 1 (e.g. -2 - 1 = -1) */
  plusOne: (ts: readonly Term[]): Term[] =>
    nonConst(ts).map((t) => {
      const n = F(t.pow)
      return { coef: F(t.coef).mul(n), pow: n.sign() < 0 ? n.add(1) : n.sub(1) }
    }),
  /** N3: brought down |n| instead of n */
  dropNegN: (ts: readonly Term[]): Term[] =>
    nonConst(ts).map((t) => {
      const n = F(t.pow)
      return { coef: F(t.coef).mul(n.abs()), pow: n.sub(1) }
    }),
  /** PR-08: subtracted 1 from the numerator of a fractional power only */
  numeratorOnly: (ts: readonly Term[]): Term[] =>
    nonConst(ts).map((t) => {
      const n = F(t.pow)
      return { coef: F(t.coef).mul(n), pow: n.isInteger() ? n.sub(1) : fr(n.num - 1, n.den) }
    }),
  /** His Example 5 board slip: a negative new power written without its minus (-2/3 - 1 = 5/3) */
  dropNegExp: (ts: readonly Term[]): Term[] =>
    nonConst(ts).map((t) => {
      const n = F(t.pow)
      const e = n.sub(1)
      return { coef: F(t.coef).mul(n), pow: e.sign() < 0 ? e.neg() : e }
    }),
}

// ---------------------------------------------------------------------------
// LaTeX for his board lines
// ---------------------------------------------------------------------------

/** Join pieces with signs, KEEPING "0" (he writes "+ 0" for a constant). */
function joinKeep(parts: readonly string[]): string {
  return parts.map((p, i) => (i === 0 ? p : p.startsWith('-') ? ` - ${p.slice(1)}` : ` + ${p}`)).join('')
}

/** `\left(-\frac{2}{3}\right)` for negatives/fractions, plain otherwise. */
const par = (r: Rational): string => {
  const f = F(r)
  return f.sign() < 0 || !f.isInteger() ? `\\left(${f.toLatex()}\\right)` : f.toLatex()
}

/** "n - 1" as he writes it in the power: 3-1, -2-1, \frac{1}{2}-1, -\frac{2}{3}-1. */
const nMinusOne = (n: Fraction): string => `${n.toLatex()}-1`

/**
 * One term of the bring-down line: c(nx^{n-1}). Coefficient ±1 is written his
 * Example 1 way (3x^{3-1}, - 2x^{2-1}); a constant becomes 0.
 * `power` overrides the shown power (for students' wrong work).
 */
function piece(t: Term, mode: 'raw' | 'simplified', power?: string, front?: Fraction): string {
  const n = F(t.pow)
  const c = F(t.coef)
  if (n.isZero()) return '0'
  const nShown = front ?? n
  const p = power ?? (mode === 'raw' ? nMinusOne(n) : n.sub(1).toLatex())
  const inner = `${nShown.toLatex()}x^{${p}}`
  if (c.equals(1)) return inner
  if (c.equals(-1)) return nShown.sign() > 0 ? `-${inner}` : `-\\left(${inner}\\right)`
  return `${c.toLatex()}\\left(${inner}\\right)`
}

const bringDownLine = (ts: readonly Term[], mode: 'raw' | 'simplified'): string => joinKeep(ts.map((t) => piece(t, mode)))

const powerArithmetic = (ts: readonly Term[]): string => {
  const seen = new Set<string>()
  const items: string[] = []
  for (const t of nonConst(ts)) {
    const n = F(t.pow)
    const s = `$${n.toLatex()} - 1 = ${n.sub(1).toLatex()}$`
    if (!seen.has(s)) {
      seen.add(s)
      items.push(s)
    }
  }
  return listText(items)
}

function listText(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** "6 \times (-2) = -12" for each term with a real factor in front. */
function productsText(ts: readonly Term[]): string {
  const items: string[] = []
  let noted = false
  for (const t of nonConst(ts)) {
    const c = F(t.coef)
    const n = F(t.pow)
    if (c.abs().equals(1)) continue
    // his Example 3 remark, right after -4 × (-3): only on the (first) product that has two negatives
    const twoNegatives = c.sign() < 0 && n.sign() < 0
    items.push(`$${c.toLatex()} \\times ${par(n)} = ${c.mul(n).toLatex()}$${twoNegatives && !noted ? ' (two negatives cancel out)' : ''}`)
    if (twoNegatives) noted = true
  }
  return listText(items)
}

const constantsText = (ts: readonly Term[]): string => {
  const cs = constsOf(ts).map((t) => `$${num(t.coef)}$`)
  if (cs.length === 0) return ''
  return ` The constant ${listText(cs)} has no variable attached, so it goes straight to $0$.`
}

/** Ex5-style "= 108x^{11} + \left(-6x^{-\frac{5}{3}}\right)" when a later term is negative, else null. */
function bracketLine(deriv: readonly Term[]): string | null {
  if (!deriv.slice(1).some((t) => sgn(t.coef) < 0)) return null
  return deriv
    .map((t, i) => {
      const s = term(t.coef, 'x', t.pow)
      return i === 0 ? s : sgn(t.coef) < 0 ? ` + \\left(${s}\\right)` : ` + ${s}`
    })
    .join('')
}

interface DerivStepOptions {
  /** "f'(x)" */
  prime: string
  /** rewritten (x^n) terms */
  terms: readonly Term[]
  /** show the line with the powers worked out (Ex1 / Ex2 / Ex5 boards) */
  simplifiedLine?: boolean
  /** Example 1's "+ (1)(1)" line for a lone x term */
  unitLine?: boolean
  /** Example 5's "+ (-6x^{...})" line */
  bracket?: boolean
  /**
   * rewrite back into fractions and roots: 'required' when the question asks for radical
   * form; otherwise a final answer with negative or fractional powers is still rewritten
   * back as an optional last line ("if you want"), so the ∴ line has positive exponents
   */
  radical?: 'optional' | 'required' | 'none'
  /** false when the derivative is only a step (evaluating f'(a)) */
  final?: boolean
}

/** The power-rule part of every solution, in his order. */
function derivativeSteps(o: DerivStepOptions): SolutionStep[] {
  const { prime, terms } = o
  const deriv = D.correct(terms)
  const steps: SolutionStep[] = []
  const hasFactor = nonConst(terms).some((t) => !F(t.coef).abs().equals(1))
  const hasNeg = terms.some((t) => F(t.pow).sign() < 0)
  const one = terms.length === 1
  let text = one
    ? 'Apply the power rule: bring the $n$ in front of the $x$ and subtract 1 from the power.'
    : 'Apply the power rule to each term: bring the $n$ in front of the $x$ and subtract 1 from the power.'
  if (hasFactor) text += one ? ' Take the factor out and do the power rule inside the brackets.' : ' Take each factor out and do the power rule inside the brackets.'
  if (hasNeg) text += ' With a negative power, $n$ is the negative number itself.'
  text += constantsText(terms)
  steps.push({ text, math: `${prime} = ${bringDownLine(terms, 'raw')}` })

  const arithmetic = powerArithmetic(terms)
  const keepNegative = terms.some((t) => F(t.pow).sign() < 0 && !F(t.pow).isInteger()) ? ' Keep the negative!' : ''
  if (o.simplifiedLine) {
    steps.push({ text: `Work out the powers: ${arithmetic}.${keepNegative}`, math: `= ${bringDownLine(terms, 'simplified')}` })
  }

  const xTerm = terms.find((t) => F(t.pow).equals(1))
  if (o.unitLine && xTerm && F(xTerm.coef).abs().equals(1)) {
    const parts = nonConst(terms).map((t) => {
      const n = F(t.pow)
      const c = F(t.coef)
      const unit = c.abs().equals(1)
      const neg = c.sign() < 0 ? '-' : ''
      if (n.equals(1)) return unit ? `${neg}(1)(1)` : `${c.toLatex()}(1)(1)`
      return unit ? `${neg}${term(n, 'x', n.sub(1))}` : `${c.toLatex()}\\left(${term(n, 'x', n.sub(1))}\\right)`
    })
    const square = nonConst(terms).some((t) => F(t.pow).equals(2))
    steps.push({
      text: `${square ? 'We don’t need to write a power of 1, so $2x^{1}$ is just $2x$. ' : ''}Any nonzero number to the power of 0 equals 1, so $1x^{0}$ is $(1)(1)$.`,
      math: `= ${joinTerms(parts)}`,
    })
  }

  const products = productsText(terms)
  const unitShown = Boolean(o.unitLine && xTerm && F(xTerm.coef).abs().equals(1))
  let simplifyText: string
  if (o.simplifiedLine) {
    simplifyText = products ? `Multiply each factor into its bracket: ${products}.` : unitShown ? 'And $(1)(1)$ simplifies to just 1.' : 'Simplify.'
    if (xTerm && !unitShown) simplifyText += ' Remember $x^{0} = 1$.'
    if (unitShown && products) simplifyText += ' And $(1)(1)$ is just 1.'
  } else {
    simplifyText = `Expand: do the subtraction in each power (${arithmetic})${products ? ` and multiply each factor into its bracket: ${products}` : ''}.`
  }
  const back = naturalPR(deriv)
  const final = o.final !== false
  // A final answer always ends with positive exponents (fractions and roots), the way he
  // finishes Examples 3–5 and the way the class's tests ask; the checker accepts both forms.
  const rewriteBack = final && back !== poly(deriv)
  const done = rewriteBack || !final ? '' : ' That’s our answer.'
  // the class ends every solution with a "∴" line; here it is the last line of the work
  const lastLine = final && !rewriteBack ? `\\therefore ${prime} = ${poly(deriv)}` : `= ${poly(deriv)}`
  const bl = o.bracket ? bracketLine(deriv) : null
  if (bl) {
    steps.push({ text: simplifyText, math: `= ${bl}` })
    steps.push({ text: `A plus and a minus together become a minus.${done}`, math: lastLine })
  } else {
    steps.push({ text: `${simplifyText}${done}`, math: lastLine })
  }

  if (rewriteBack) {
    // Example 3 (whole powers): "put it in the same form we had originally";
    // Example 4 (half powers): "put it back into ... roots and fractions"
    const roots = deriv.some((t) => !F(t.pow).isInteger())
    const negative = deriv.some((t) => F(t.pow).sign() < 0)
    const how = roots
      ? negative
        ? 'A negative power puts the term in the denominator (the number stays on top), the denominator of a fractional power is the root, and its numerator is the power inside.'
        : 'The denominator of a fractional power is the root, and its numerator is the power inside.'
      : 'A negative power puts the term in the denominator, and the number stays on top.'
    steps.push({
      text:
        o.radical === 'required'
          ? negative
            ? `The question asks for positive exponents, so rewrite it back. ${how}`
            : `Write it back with roots, the way the teacher finishes his examples. ${how}`
          : roots
            ? `This is a full answer. If you want (tests usually ask for positive exponents), put it back into roots and fractions. ${how}`
            : `This is a full answer. If you want (tests usually ask for positive exponents), put it in the same form we had originally. ${how}`,
      math: `\\therefore ${prime} = ${back}`,
    })
  }
  return steps
}

// ---------------------------------------------------------------------------
// Misconception plumbing
// ---------------------------------------------------------------------------

function targetOf<Id extends string>(opts: GenerateOptions, ids: readonly Id[]): Id | undefined {
  return ids.find((id) => id === opts.targetMisconception)
}

interface Body {
  stem: string
  parts: ProblemPart[]
  hint?: string
  video: VideoRef
  estSeconds: number
  category: AchievementCategory
  marks: number
  meta: Record<string, string | number | boolean>
}

const build = (id: string, opts: GenerateOptions, body: Body): Problem => makeProblem(id, opts, body)

const fnPrime = (name: string): string => (name === 'y' ? "y'" : `${name[0]}'(x)`)

// ===========================================================================
// Rewriting helpers (also used by the error-analysis skill)
// ===========================================================================

type Rewriter = (t: OTerm) => Term | Term[] | string

/** Apply a (wrong) rewrite to each term; strings are custom LaTeX pieces. */
function rewriteWith(ts: readonly OTerm[], f: Rewriter): { terms: Term[]; latex: string } {
  const terms: Term[] = []
  const pieces: string[] = []
  for (const t of ts) {
    const r = f(t)
    if (typeof r === 'string') {
      pieces.push(r)
    } else {
      const list = Array.isArray(r) ? r : [r]
      terms.push(...list)
      pieces.push(...list.map((x) => term(x.coef, 'x', x.pow)))
    }
  }
  return { terms, latex: joinTerms(pieces) }
}

const asIs = (t: OTerm): Term => ({ coef: coefOf(t), pow: shapePow(t.shape) })

/** k/xⁿ moved up without making the power negative: kxⁿ. */
const negPositive: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(t.coef), pow: fr(t.shape.n) } : asIs(t))
/** k/xⁿ written as −kxⁿ: the negative put on the number. */
const negNegated: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(-t.coef), pow: fr(t.shape.n) } : asIs(t))
/** k/xⁿ written as k⁻¹x⁻ⁿ: the number moved up too. */
const negMovedTerms: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(1, t.coef), pow: fr(-t.shape.n) } : asIs(t))
/** (xᵖ)^q written as x^(p+q). */
const mixAdded: Rewriter = (t) => (t.shape.kind === 'powPow' ? { coef: fr(t.coef), pow: fr(t.shape.p + t.shape.q) } : asIs(t))
/** A root of x written with its index as the power: √x → x², 1/∛x → x⁻³. */
const rootAsIndex: Rewriter = (t) =>
  t.shape.kind === 'root' && t.shape.m === 1
    ? { coef: fr(t.coef), pow: fr(t.shape.k) }
    : t.shape.kind === 'overRoot' && t.shape.m === 1
      ? { coef: fr(t.coef), pow: fr(-t.shape.k) }
      : asIs(t)
/** Powers and roots in the denominator moved up without making the power negative. */
const upPositive: Rewriter = (t) =>
  t.shape.kind === 'over'
    ? { coef: fr(t.coef), pow: fr(t.shape.n) }
    : t.shape.kind === 'overRoot'
      ? { coef: fr(t.coef), pow: fr(t.shape.m, t.shape.k) }
      : asIs(t)
/** The root of a power with the fraction flipped: ∛(x²) → x^(3/2). */
const rootsFlipped: Rewriter = (t) =>
  t.shape.kind === 'root' && t.shape.m !== 1
    ? { coef: fr(t.coef), pow: fr(t.shape.k, t.shape.m) }
    : t.shape.kind === 'overRoot' && t.shape.m !== 1
      ? { coef: fr(t.coef), pow: fr(-t.shape.k, t.shape.m) }
      : asIs(t)

// ===========================================================================
// Worksheet items: one function per part
// ===========================================================================

/**
 * The class's handouts list single functions to differentiate, a) to i), each with one feature:
 * Day 3 #5 ("Differentiate using the differentiation rules": 11, x²⁴, 5x², 4x³ − x + 9, …),
 * Day 3 #6 ("Write final answers with positive exponents": 2x⁻³ + 8x − 7, 8∜x, √(x³), 1/x,
 * 7x² − 4√x, 4/x³, −4/√x) and unit test Q5 (16x^{−5/4}, −4√19, ∛(x⁸) − 5/x⁴). So the four
 * power-rule skills ask three such parts, each solved with his steps: rewrite as xⁿ, the power
 * rule term by term, then back to positive exponents. Feedback is per part: every slip a part
 * can show is computed on that part's function.
 */
type PrMis =
  | 'kept-exponent'
  | 'not-brought-down'
  | 'coefficient-not-multiplied'
  | 'constant-not-zero'
  | 'x-zero-power-is-zero'
  | 'rewrite-positive-power'
  | 'rewrite-moved-coefficient'
  | 'rewrite-negated-coefficient'
  | 'neg-exponent-plus-one'
  | 'dropped-negative-n'
  | 'root-as-power-two'
  | 'fraction-minus-one-numerator'
  | 'dropped-negative-exponent'
  | 'power-of-power-added'
  | 'root-power-inverted'
  | 'radical-constant'

const isRootShape = (t: OTerm): boolean => t.shape.kind === 'root' || t.shape.kind === 'overRoot'
const rootInside = (t: OTerm): number => (t.shape.kind === 'root' || t.shape.kind === 'overRoot' ? t.shape.m : 0)

/** The derivative a student gets by making slip `id` (and nothing else) on f; null when f has nothing for it to touch. */
function wrongOf(id: PrMis, orig: readonly OTerm[]): Term[] | null {
  const ts = rewrite(orig)
  const nc = nonConst(ts)
  const tidy = (w: readonly Term[]): Term[] => combineLikeTerms(w)
  switch (id) {
    case 'kept-exponent':
      return nc.length ? tidy(D.kept(ts)) : null
    case 'not-brought-down':
      return nc.length ? tidy(D.notBrought(ts)) : null
    case 'coefficient-not-multiplied':
      return nc.some((t) => !F(t.coef).abs().equals(1)) ? tidy(D.coefNot(ts)) : null
    case 'constant-not-zero':
      return constsOf(ts).length ? D.constant(ts) : null
    case 'x-zero-power-is-zero':
      return ts.some((t) => F(t.pow).equals(1)) ? D.xZero(ts) : null
    case 'rewrite-positive-power':
      return orig.some((t) => t.shape.kind === 'over' || t.shape.kind === 'overRoot') ? tidy(D.correct(rewriteWith(orig, upPositive).terms)) : null
    case 'rewrite-moved-coefficient':
      return orig.some((t) => t.shape.kind === 'over' && Math.abs(t.coef) !== 1) ? tidy(D.correct(rewriteWith(orig, negMovedTerms).terms)) : null
    case 'rewrite-negated-coefficient':
      return orig.some((t) => t.shape.kind === 'over') ? tidy(D.correct(rewriteWith(orig, negNegated).terms)) : null
    case 'neg-exponent-plus-one':
      return ts.some((t) => F(t.pow).sign() < 0) ? tidy(D.plusOne(ts)) : null
    case 'dropped-negative-n':
      return ts.some((t) => F(t.pow).sign() < 0) ? tidy(D.dropNegN(ts)) : null
    case 'root-as-power-two':
      return orig.some((t) => isRootShape(t) && rootInside(t) === 1) ? tidy(D.correct(rewriteWith(orig, rootAsIndex).terms)) : null
    case 'fraction-minus-one-numerator':
      return ts.some((t) => !F(t.pow).isInteger()) ? tidy(D.numeratorOnly(ts)) : null
    case 'dropped-negative-exponent':
      return nc.some((t) => F(t.pow).sub(1).sign() < 0) ? tidy(D.dropNegExp(ts)) : null
    case 'power-of-power-added':
      return orig.some((t) => t.shape.kind === 'powPow') ? tidy(D.correct(rewriteWith(orig, mixAdded).terms)) : null
    case 'root-power-inverted':
      return orig.some((t) => isRootShape(t) && rootInside(t) !== 1) ? tidy(D.correct(rewriteWith(orig, rootsFlipped).terms)) : null
    case 'radical-constant':
      return null // only for a number times a root (see Radical)
  }
}

interface Kept {
  id: PrMis
  terms: Term[]
}

/**
 * The slips this function shows, each with its own wrong answer: a slip that doesn't change the
 * answer is left out, and when two give the same wrong answer only the first is kept (the
 * target first, so review always shows it). Null when two answers are too close for the
 * checker to tell apart (the function is redrawn).
 */
function mistakesFor(orig: readonly OTerm[], ids: readonly PrMis[], range: readonly [number, number], target?: PrMis): Kept[] | null {
  const correct = D.correct(rewrite(orig))
  const eq = same(range)
  const order = target && ids.includes(target) ? [target, ...ids.filter((i) => i !== target)] : [...ids]
  const kept: Kept[] = []
  for (const id of order) {
    const w = wrongOf(id, orig)
    if (!w || eq(w, correct)) continue
    if (!farApart(w, correct, range)) return null
    if (kept.some((k) => eq(k.terms, w))) continue
    if (kept.some((k) => !farApart(k.terms, w, range))) return null
    kept.push({ id, terms: w })
  }
  return ids.flatMap((id) => kept.filter((k) => k.id === id))
}

type FnName = 'f' | 'g' | 'h' | 'y'
const NAMES: readonly FnName[] = ['f', 'g', 'h', 'y']
const lhsOf = (name: FnName): string => (name === 'y' ? 'y' : `${name}(x)`)

interface Kind {
  /** one function, terms in the order written */
  draw: (rng: Rng) => OTerm[]
  /** hand-checked; used when no draw is accepted */
  fallback: OTerm[]
}

/** A number times a root, like −4√19 on the unit test: a constant, so its derivative is 0. */
interface Radical {
  coef: number
  under: number
}
type Slot = Kind | 'radical'

interface PartPlan<Id extends PrMis> {
  ids: readonly Id[]
  range: [number, number]
  /** the three parts at each difficulty, easy → hard */
  slots: Record<Difficulty, readonly Slot[]>
  /** for review aimed at a slip: the part that shows it, and what to ask there */
  forTarget: (id: Id, d: Difficulty) => { slot: number; kind: Slot }
}

type Built = { name: FnName; orig: OTerm[]; kept: Kept[] } | { name: FnName; radical: Radical }

const radicalLatex = (r: Radical): string => `${coefLead(r.coef)}\\sqrt{${r.under}}`
const RADICAL_ORIGINALS = ['-4|19', '1|2']

function drawRadical(rng: Rng): Radical {
  for (let i = 0; i < 40; i++) {
    const r = { coef: (rng.bool(0.25) ? 1 : rng.int(2, 9)) * (rng.bool(0.5) ? -1 : 1), under: rng.int(2, 30) }
    if (Number.isInteger(Math.sqrt(r.under)) || RADICAL_ORIGINALS.includes(`${r.coef}|${r.under}`)) continue
    // no square factor under the root either (√12 = 2√3): the number is left as it is
    if ([4, 9, 16, 25].some((s) => r.under % s === 0)) continue
    return r
  }
  return { coef: -3, under: 11 }
}

/** The parts of one problem; with a target, the part that shows it is asked so that it does. */
function buildParts<Id extends PrMis>(rng: Rng, plan: PartPlan<Id>, d: Difficulty, target: Id | undefined): Built[] {
  const slots = [...plan.slots[d]]
  let carrier = -1
  if (target) {
    const t = plan.forTarget(target, d)
    slots[t.slot] = t.kind
    carrier = t.slot
  }
  const names = rng.shuffle(NAMES)
  const out: Built[] = []
  slots.forEach((slot, i) => {
    const name = names[i] as FnName
    if (slot === 'radical') {
      out.push({ name, radical: drawRadical(rng) })
      return
    }
    const want = i === carrier ? target : undefined
    const seen = new Set(out.flatMap((b) => ('orig' in b ? [functionKey(b.orig)] : [])))
    const orig = generateUntil(
      () => slot.draw(rng),
      (cand) => {
        if (isOriginal(cand) || seen.has(functionKey(cand))) return false
        const kept = mistakesFor(cand, plan.ids, plan.range, want)
        return kept !== null && kept.length > 0 && (!want || kept.some((k) => k.id === want))
      },
      { attempts: 150, fallback: () => slot.fallback },
    )
    out.push({ name, orig, kept: mistakesFor(orig, plan.ids, plan.range, want) ?? [] })
  })
  return out
}

// ---- explanations, written for the term each slip is about -----------------

const ROOT_NAME: Record<number, string> = { 2: 'square', 3: 'cube', 4: 'fourth' }
const rootPowerText = (k: number): string => `a ${ROOT_NAME[k] ?? `${k}th`} root is the power $\\frac{1}{${k}}$`

function prInfo(id: PrMis, orig: readonly OTerm[], prime: string): MisconceptionInfo {
  const pairs = orig.map((o) => ({ o, t: asIs(o) }))
  const nc = pairs.filter((p) => !F(p.t.pow).isZero())
  const first = (nc.find((p) => F(p.t.pow).compare(1) > 0) ?? nc[0])?.t ?? { coef: fr(1), pow: fr(2) }
  const n = F(first.pow)
  switch (id) {
    case 'kept-exponent':
      return {
        label: 'Kept the same power',
        explanation: `You brought the $${n.toLatex()}$ down but kept the power. Subtract 1 from the power as well: $x^{${n.toLatex()}} \\to ${n.toLatex()}x^{${nMinusOne(n)}} = ${term(n, 'x', n.sub(1))}$.`,
      }
    case 'not-brought-down':
      return {
        label: 'Subtracted 1 but didn’t bring the power down',
        explanation: `The power rule has two moves: bring the $n$ in front of the $x$ **and** subtract 1 from the power. So $x^{${n.toLatex()}}$ becomes $${term(n, 'x', n.sub(1))}$, not just $${term(1, 'x', n.sub(1))}$.`,
      }
    case 'coefficient-not-multiplied': {
      const f = (nc.find((p) => !F(p.t.coef).abs().equals(1)) ?? nc[0])?.t ?? first
      const c = F(f.coef)
      const m = F(f.pow)
      return {
        label: 'Lost the factor in front',
        explanation: `Take the factor out, do the power rule in the brackets, then multiply it back in: $${term(c, 'x', m)} \\to ${c.toLatex()}\\left(${m.toLatex()}x^{${nMinusOne(m)}}\\right) = ${term(c.mul(m), 'x', m.sub(1))}$.`,
      }
    }
    case 'constant-not-zero': {
      const k = pairs.find((p) => F(p.t.pow).isZero())
      return {
        label: 'Kept the constant',
        explanation: `$${k ? natTerm(k.o) : '0'}$ is a constant: it has no variable attached, so it goes straight to $0$. Leave it out of $${prime}$.`,
      }
    }
    case 'x-zero-power-is-zero': {
      const c = F(pairs.find((p) => F(p.t.pow).equals(1))?.t.coef ?? 1)
      return {
        label: 'Made the $x$ term disappear',
        explanation: `$${term(c, 'x', 1)}$ has an invisible power of 1. Bring the 1 in front and subtract 1: $${c.abs().equals(1) ? `${c.sign() < 0 ? '-' : ''}1x^{0}` : `${c.toLatex()}\\left(1x^{0}\\right)`}$, and $x^{0} = 1$ (not 0), so it becomes $${num(c)}$.`,
      }
    }
    case 'rewrite-positive-power': {
      const o = orig.find((t) => t.shape.kind === 'over' || t.shape.kind === 'overRoot') ?? (orig[0] as OTerm)
      const abs = { coef: Math.abs(o.coef), shape: o.shape }
      const p = shapePow(o.shape)
      return {
        label: 'Moved the power up without making it negative',
        explanation: `A power in the bottom becomes negative when it moves to the top: $\\frac{1}{x^{n}} = x^{-n}$. So $${natTerm(abs)} = ${term(abs.coef, 'x', p)}$, not $${term(abs.coef, 'x', p.neg())}$.`,
      }
    }
    case 'rewrite-moved-coefficient': {
      const o = orig.find((t) => t.shape.kind === 'over' && Math.abs(t.coef) !== 1) ?? (orig[0] as OTerm)
      const k = Math.abs(o.coef)
      const p = shapePow(o.shape)
      return {
        label: 'Moved the number up too',
        explanation: `Only the $x$ part moves. The ${k} is already on top, so it stays as it is: $${natTerm({ coef: k, shape: o.shape })} = ${term(k, 'x', p)}$, not $${k}^{-1}x^{${p.toLatex()}}$.`,
      }
    }
    case 'rewrite-negated-coefficient': {
      const o = orig.find((t) => t.shape.kind === 'over') ?? (orig[0] as OTerm)
      return {
        label: 'Put the negative on the number instead of the power',
        explanation: `The negative goes on the power, not on the number in front: $${natTerm(o)} = ${term(o.coef, 'x', shapePow(o.shape))}$. The term keeps its sign.`,
      }
    }
    case 'neg-exponent-plus-one': {
      const t = pairs.find((p) => F(p.t.pow).sign() < 0)?.t ?? first
      const m = F(t.pow)
      const sum = m.isInteger() ? `$${m.toLatex()} - 1 = ${m.sub(1).toLatex()}$` : `write 1 as $\\frac{${m.den}}{${m.den}}$, so $${m.toLatex()} - \\frac{${m.den}}{${m.den}} = ${m.sub(1).toLatex()}$`
      return {
        label: `Worked out $${m.toLatex()} - 1$ as $${m.add(1).toLatex()}$`,
        explanation: `With a negative power, $n$ is the negative number itself, and subtracting 1 makes it more negative: ${sum}.`,
      }
    }
    case 'dropped-negative-n': {
      const t = pairs.find((p) => F(p.t.pow).sign() < 0)?.t ?? first
      const m = F(t.pow)
      const c = F(t.coef)
      return {
        label: 'Brought the power down without its negative sign',
        explanation: `Here $n = ${m.toLatex()}$, so bring down $${m.toLatex()}$ with its sign: $${c.toLatex()}\\left(${m.toLatex()}x^{${nMinusOne(m)}}\\right) = ${term(m.mul(c), 'x', m.sub(1))}$.`,
      }
    }
    case 'root-as-power-two': {
      const o = orig.find((t) => isRootShape(t) && rootInside(t) === 1) as OTerm
      const k = o.shape.kind === 'root' || o.shape.kind === 'overRoot' ? o.shape.k : 2
      const r = rootLatex(1, k)
      return {
        label: `Wrote $${r}$ as $x^{${k}}$`,
        explanation: `The root is not the power ${k}: ${rootPowerText(k)}, so $${r} = x^{\\frac{1}{${k}}}$ and $\\frac{1}{${r}} = x^{-\\frac{1}{${k}}}$.`,
      }
    }
    case 'fraction-minus-one-numerator': {
      const m = F(pairs.find((p) => !F(p.t.pow).isInteger())?.t.pow ?? fr(1, 2))
      return {
        label: 'Subtracted 1 from the top of the fraction only',
        explanation: `Write 1 as $\\frac{${m.den}}{${m.den}}$ before subtracting: $${m.toLatex()} - \\frac{${m.den}}{${m.den}} = ${m.sub(1).toLatex()}$.`,
      }
    }
    case 'dropped-negative-exponent': {
      const m = F(nc.find((p) => F(p.t.pow).sub(1).sign() < 0)?.t.pow ?? fr(1, 2))
      const e = m.sub(1)
      return {
        label: `Wrote $${m.toLatex()} - 1$ as $${e.neg().toLatex()}$`,
        explanation: `$${m.toLatex()} - 1 = ${e.toLatex()}$: keep the negative. The teacher catches this same slip on the board in Example 5.`,
      }
    }
    case 'power-of-power-added': {
      const o = orig.find((t) => t.shape.kind === 'powPow') as OTerm
      const { p, q } = o.shape as { p: number; q: number }
      return {
        label: 'Added the powers in $(x^{a})^{b}$',
        explanation: `A power of a power multiplies the powers: $(x^{a})^{b} = x^{a \\cdot b}$, so $\\left(x^{${p}}\\right)^{${q}} = x^{${p * q}}$, not $x^{${p + q}}$.`,
      }
    }
    case 'root-power-inverted': {
      const o = orig.find((t) => isRootShape(t) && rootInside(t) !== 1) as OTerm
      const { m, k } = o.shape as { m: number; k: number }
      return {
        label: 'Flipped the fraction when rewriting the root',
        explanation: `The power inside the root is the numerator and the root is the denominator: $${rootLatex(m, k)} = x^{\\frac{${m}}{${k}}}$, not $x^{\\frac{${k}}{${m}}}$.`,
      }
    }
    case 'radical-constant':
      return radicalInfo(id, { coef: 1, under: 2 })
  }
}

function radicalInfo(id: 'constant-not-zero' | 'radical-constant', r: Radical): MisconceptionInfo {
  const x = radicalLatex(r)
  return id === 'constant-not-zero'
    ? { label: 'Kept the constant', explanation: `$${x}$ has no variable attached: it is just a number, so it is a constant, and a constant goes straight to $0$.` }
    : {
        label: 'Used the power rule on a number',
        explanation: `The power rule is for powers of $x$. $${x}$ has no $x$ in it, so it is a constant and its derivative is $0$; don't bring a power down on the ${r.under}.`,
      }
}

const MIS_VIDEO: Record<PrMis, VideoRef> = {
  'kept-exponent': V.ex1BringDown,
  'not-brought-down': V.ex1BringDown,
  'coefficient-not-multiplied': V.ex2Factor,
  'constant-not-zero': V.ex2Constant,
  'x-zero-power-is-zero': V.zeroPower,
  'rewrite-positive-power': V.ex3Identity,
  'rewrite-moved-coefficient': V.ex3Identity,
  'rewrite-negated-coefficient': V.ex3Identity,
  'neg-exponent-plus-one': V.ex3NegN,
  'dropped-negative-n': V.ex3NegN,
  'root-as-power-two': V.ex4Rewrite,
  'fraction-minus-one-numerator': V.ex4PowerRule,
  'dropped-negative-exponent': V.ex5KeepNegative,
  'power-of-power-added': V.ex5PowPow,
  'root-power-inverted': V.ex5Root,
  'radical-constant': V.ex2Constant,
}

// ---- one part, worked his way ---------------------------------------------

const NEEDS_REWRITE = new Set<Shape['kind']>(['over', 'root', 'overRoot', 'powPow'])

/** Why each rewritten term looks the way it does, in his words (Examples 3–5). */
function rewriteStep(orig: readonly OTerm[], lhs: string): SolutionStep {
  const why: string[] = []
  const items: string[] = []
  const add = (s: string) => {
    if (!why.includes(s)) why.push(s)
  }
  for (const t of orig) {
    const s = t.shape
    if (!NEEDS_REWRITE.has(s.kind)) continue
    if (s.kind === 'over') add('A power in the bottom moves to the top and becomes negative, $\\frac{1}{x^{n}} = x^{-n}$, and the number stays on top.')
    if (s.kind === 'root' || s.kind === 'overRoot') add(s.m === 1 ? `${rootPowerText(s.k).replace(/^a/, 'A')}.` : 'The power inside the root is the numerator of the power and the root is its denominator.')
    if (s.kind === 'overRoot') add('A root in the bottom becomes a negative power on top.')
    if (s.kind === 'powPow') add('A power of a power multiplies the powers: $(x^{a})^{b} = x^{a \\cdot b}$.')
    const abs = { coef: Math.abs(t.coef), shape: s }
    items.push(`$${natTerm(abs)} = ${term(abs.coef, 'x', shapePow(s))}$`)
  }
  return {
    text: `Before taking the derivative, change how $${lhs}$ looks so every term has the form $x^{n}$. ${why.join(' ')} So ${listText(items)}.`,
    math: `${lhs} = ${poly(rewrite(orig))}`,
  }
}

interface PartStyle {
  /** poly: the answer as he simplifies it; positive: written back with fractions and roots */
  answer: 'poly' | 'positive'
  /** Example 5's "+ (−6x^{…})" line when a later term is negative */
  bracket?: boolean
}

function termPartSteps(name: FnName, orig: readonly OTerm[], style: PartStyle): SolutionStep[] {
  const lhs = lhsOf(name)
  const prime = fnPrime(name)
  const ts = rewrite(orig)
  if (nonConst(ts).length === 0) {
    return [{ text: `$${natural(orig)}$ is a constant: a number with no variable attached to it, so it goes straight to $0$.`, math: `\\therefore ${prime} = 0` }]
  }
  const steps: SolutionStep[] = []
  const rewriting = orig.some((t) => NEEDS_REWRITE.has(t.shape.kind))
  const polynomial = ts.every((t) => F(t.pow).isInteger() && F(t.pow).sign() >= 0)
  if (rewriting) steps.push(rewriteStep(orig, lhs))
  else if (orig.length > 1) {
    steps.push({
      text: `There are ${orig.length} terms. We use the power rule $x^{n} \\to nx^{n-1}$ on each term, one time for each, keeping the signs between them.${
        orig.some((t) => t.shape.kind === 'pow' && t.shape.n === 1) ? ' The $x$ term has an invisible power of 1: $x = x^{1}$.' : ''
      }`,
      math: `${lhs} = ${natural(orig, true)}`,
    })
  }
  const unitX = orig.some((t) => t.shape.kind === 'pow' && t.shape.n === 1 && Math.abs(t.coef) === 1)
  steps.push(
    ...derivativeSteps({
      prime,
      terms: ts,
      simplifiedLine: polynomial && orig.length > 1,
      unitLine: polynomial && unitX && orig.length > 1,
      bracket: style.bracket,
      radical: style.answer === 'positive' ? 'required' : 'none',
    }),
  )
  return steps
}

function buildPart(b: Built, id: string, ids: readonly PrMis[], range: [number, number], style: PartStyle): ProblemPart {
  const prime = fnPrime(b.name)
  const prompt = `$${lhsOf(b.name)} = ${'radical' in b ? radicalLatex(b.radical) : natural(b.orig)}$`
  const opts = { prefixLatex: `${prime} =`, sampleRange: range }
  if ('radical' in b) {
    const spec = expressionAnswer('0', opts)
    const r = b.radical
    const wrongs: { id: 'constant-not-zero' | 'radical-constant'; latex: string }[] = [
      { id: 'constant-not-zero', latex: radicalLatex(r) },
      { id: 'radical-constant', latex: `${r.coef < 0 ? '-' : ''}\\frac{${Math.abs(r.coef)}}{2\\sqrt{${r.under}}}` },
    ]
    return {
      id,
      prompt,
      answer: spec,
      misconceptions: wrongs.filter((w) => ids.includes(w.id)).map((w) => misconception(w.id, radicalInfo(w.id, r), { ...spec, latex: w.latex })),
      steps: [
        {
          text: `$${radicalLatex(r)}$ has no $x$ in it: it is just a number, so it is a constant (a number with no variable attached), and a constant goes straight to $0$.`,
          math: `\\therefore ${prime} = 0`,
        },
      ],
    }
  }
  const deriv = D.correct(rewrite(b.orig))
  const spec = expressionAnswer(style.answer === 'positive' ? naturalPR(deriv) : poly(deriv), opts)
  return {
    id,
    prompt,
    answer: spec,
    misconceptions: b.kept.map((k) => misconception(k.id, prInfo(k.id, b.orig, prime), { ...spec, latex: poly(k.terms) })),
    steps: termPartSteps(b.name, b.orig, style),
  }
}

const symRadical = (r: Radical): string => `(${r.coef})*sqrt(${r.under})`

interface WorksheetSkill<Id extends PrMis> {
  id: string
  plan: PartPlan<Id>
  stem: string
  hint: string
  style: PartStyle
  /** seconds for an average student, by difficulty */
  seconds: Record<Difficulty, number>
  /** the rewatch link when no slip is targeted */
  video: (d: Difficulty) => VideoRef
}

function generateWorksheet<Id extends PrMis>(s: WorksheetSkill<Id>, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, s.plan.ids)
  const built = buildParts(rng, s.plan, d, target)
  const ids = ['a', 'b', 'c', 'd'].slice(0, built.length)
  const parts = built.map((b, i) => buildPart(b, ids[i] as string, s.plan.ids, s.plan.range, s.style))
  const meta: Record<string, string | number | boolean> = { var: 'x', positive: s.plan.range[0] > 0, parts: ids.join(',') }
  built.forEach((b, i) => {
    const pid = ids[i] as string
    meta[`f_${pid}`] = 'radical' in b ? symRadical(b.radical) : symOriginal(b.orig)
    meta[`answer_${pid}`] = 'radical' in b ? '0' : symTerms(D.correct(rewrite(b.orig)))
  })
  // the functions together, so one session doesn't ask the same set twice (RefFactory reads meta.f)
  meta.f = ids.map((pid) => String(meta[`f_${pid}`])).join(' ; ')
  return build(s.id, opts, {
    stem: s.stem,
    parts,
    hint: s.hint,
    video: target ? MIS_VIDEO[target] : s.video(d),
    estSeconds: s.seconds[d],
    category: 'KU',
    marks: parts.length,
    meta,
  })
}

const sign = (rng: Rng, pNeg = 0.4): number => (rng.bool(pNeg) ? -1 : 1)
const kind = (draw: (rng: Rng) => OTerm[], fallback: OTerm[]): Kind => ({ draw, fallback })

// ===========================================================================
// Skill 1: "Differentiate using the differentiation rules" (Day 3 #5; Examples 1 and 2)
// ===========================================================================

const BASIC_ID = `${P}basic-polynomial`
const BASIC_MIS = ['kept-exponent', 'not-brought-down', 'coefficient-not-multiplied', 'constant-not-zero', 'x-zero-power-is-zero'] as const
type BasicMis = (typeof BASIC_MIS)[number]

const B = {
  /** f(x) = 11, y = −1, g(x) = 2/3 */
  constant: kind((rng) => {
    if (!rng.bool(0.3)) return [C(rng.int(2, 30) * sign(rng))]
    const q = rng.pick([3, 4, 5, 7, 9])
    const ps = [1, 2, 3, 4, 5, 6, 7, 8].filter((p) => gcd(p, q) === 1)
    return [FRAC(sign(rng, 0.3), rng.pick(ps), q)]
  }, [C(14)]),
  /** f(x) = x²⁴ */
  power: kind((rng) => [POW(1, rng.int(6, 30))], [POW(1, 17)]),
  /** f(x) = 5x² */
  coefPower: kind((rng) => [POW(rng.int(2, 9) * sign(rng, 0.3), rng.int(2, 8))], [POW(6, 4)]),
  /** a bigger one for difficulty 3: 12x¹⁵ */
  bigPower: kind((rng) => [POW(rng.int(4, 15) * sign(rng, 0.3), rng.int(9, 20))], [POW(-7, 12)]),
  /** y = 4x³ − x + 9 */
  cubic: kind((rng) => [POW(rng.int(2, 9), rng.pick([3, 4])), POW(sign(rng), 1), C(rng.int(2, 15) * sign(rng))], [POW(3, 4), POW(-1, 1), C(6)]),
  /** y = 5x³ − 3x² + 7x + 8 */
  four: kind(
    (rng) => [POW(rng.int(2, 9), 3), POW(rng.int(2, 9) * sign(rng), 2), POW(rng.int(2, 9) * sign(rng), 1), C(rng.int(2, 15) * sign(rng))],
    [POW(4, 3), POW(-5, 2), POW(3, 1), C(-7)],
  ),
  /** y = 2x − x² (the homework writes the x term first) */
  reversed: kind((rng) => [POW(rng.int(2, 12), 1), POW(-rng.pick([1, 1, 2, 3, 4]), rng.pick([2, 2, 3]))], [POW(5, 1), POW(-1, 2)]),
  /** difficulty 3: a constant first, then x, then a negative power: 7 + 4x − 3x² */
  reversed3: kind(
    (rng) => [C(rng.int(2, 15) * sign(rng)), POW(rng.int(2, 12) * sign(rng, 0.3), 1), POW(-rng.int(2, 6), rng.pick([2, 3, 4]))],
    [C(9), POW(4, 1), POW(-3, 2)],
  ),
  /** difficulty 3: five terms, high powers */
  long: kind(
    (rng) => {
      const n1 = rng.int(5, 7)
      const n2 = rng.int(3, n1 - 1)
      return [POW(rng.int(2, 6) * sign(rng), n1), POW(rng.int(2, 9) * sign(rng), n2), POW(rng.int(2, 9) * sign(rng), 2), POW(rng.int(2, 12) * sign(rng), 1), C(rng.int(2, 20) * sign(rng))]
    },
    [POW(2, 6), POW(-5, 4), POW(3, 2), POW(-8, 1), C(11)],
  ),
}

const BASIC_PLAN: PartPlan<BasicMis> = {
  ids: BASIC_MIS,
  range: ALL,
  slots: {
    1: [B.constant, B.power, B.cubic],
    2: [B.coefPower, B.four, B.reversed],
    3: [B.bigPower, B.long, B.reversed3],
  },
  forTarget: (id, d) => {
    if (id === 'constant-not-zero') return d === 1 ? { slot: 0, kind: B.constant } : { slot: 1, kind: d === 2 ? B.four : B.long }
    if (id === 'coefficient-not-multiplied') return { slot: 1, kind: d === 1 ? B.coefPower : d === 2 ? B.four : B.long }
    if (id === 'x-zero-power-is-zero') return { slot: 2, kind: d === 1 ? B.cubic : d === 2 ? B.reversed : B.reversed3 }
    return { slot: 1, kind: d === 1 ? B.power : d === 2 ? B.four : B.long }
  },
}

const basicSkill: WorksheetSkill<BasicMis> = {
  id: BASIC_ID,
  plan: BASIC_PLAN,
  stem: 'Differentiate using the differentiation rules.',
  hint: 'Bring the $n$ in front of the $x$ and subtract 1 from the power. A number in front stays as a factor, and a constant goes straight to $0$.',
  style: { answer: 'poly' },
  seconds: { 1: 75, 2: 100, 3: 120 },
  video: (d) => (d === 1 ? V.ex1BringDown : V.ex2Factor),
}

const basicPolynomial: Skill = {
  id: BASIC_ID,
  title: 'Power rule on polynomials',
  description: 'Differentiate constants, powers of x and polynomials, one function per part (Examples 1 and 2).',
  lessonId: LESSON_ID,
  misconceptionIds: [...BASIC_MIS],
  generate: (rng, opts) => generateWorksheet(basicSkill, rng, opts),
}

// ===========================================================================
// Skill 2: negative exponents (Day 3 #6 a, d, f; Example 3)
// ===========================================================================

const NEG_ID = `${P}negative-exponents`
const NEG_MIS = [
  'rewrite-positive-power',
  'rewrite-moved-coefficient',
  'rewrite-negated-coefficient',
  'neg-exponent-plus-one',
  'dropped-negative-n',
  'kept-exponent',
  'coefficient-not-multiplied',
  'constant-not-zero',
] as const
type NegMis = (typeof NEG_MIS)[number]

const N = {
  /** y = 3/x */
  overX: kind((rng) => [OVER(rng.int(2, 15) * sign(rng, 0.35), 1)], [OVER(7, 1)]),
  /** y = 4/x³ */
  overXn: kind((rng) => [OVER(rng.int(2, 12) * sign(rng, 0.35), rng.int(2, 6))], [OVER(-6, 4)]),
  /** f(x) = 2x⁻³ + 8x − 7: already written with a negative exponent */
  given: kind(
    (rng) => [EXP(rng.int(2, 9) * sign(rng, 0.35), -rng.int(1, 5)), POW(rng.int(2, 12) * sign(rng), 1), C(rng.int(2, 15) * sign(rng))],
    [EXP(3, -2), POW(-5, 1), C(4)],
  ),
  /** h(x) = 6/x² − 4/x³ (Example 3's shape) */
  twoOver: kind(
    (rng) => {
      const [n1, n2] = sample(rng, [1, 2, 3, 4, 5], 2).sort((a, b) => a - b) as [number, number]
      return [OVER(rng.int(2, 9) * sign(rng, 0.2), n1), OVER(rng.int(2, 9) * sign(rng, 0.5), n2)]
    },
    [OVER(8, 2), OVER(-5, 3)],
  ),
  /** g(x) = 4x³ + 5/x² */
  mix: kind(
    (rng) => {
      const ts = [POW(rng.int(2, 6) * sign(rng, 0.35), rng.int(2, 4)), OVER(rng.int(2, 9) * sign(rng, 0.35), rng.int(1, 3))]
      return rng.bool(0.6) ? ts : [ts[1] as OTerm, ts[0] as OTerm]
    },
    [POW(4, 3), OVER(5, 2)],
  ),
  /** difficulty 3: four terms */
  long: kind(
    (rng) => {
      const [n1, n2] = sample(rng, [1, 2, 3, 4, 5], 2).sort((a, b) => a - b) as [number, number]
      return [POW(rng.int(2, 6) * sign(rng, 0.35), rng.int(2, 3)), OVER(rng.int(2, 12) * sign(rng, 0.35), n1), OVER(rng.int(2, 12) * sign(rng, 0.35), n2), C(rng.int(2, 15) * sign(rng))]
    },
    [POW(2, 3), OVER(6, 2), OVER(-4, 3), C(7)],
  ),
}

const NEG_PLAN: PartPlan<NegMis> = {
  ids: NEG_MIS,
  range: POS,
  slots: {
    1: [N.overX, N.overXn, N.given],
    2: [N.given, N.twoOver, N.mix],
    3: [N.overXn, N.long, N.twoOver],
  },
  forTarget: (id, d) => {
    if (id === 'constant-not-zero') return d === 3 ? { slot: 1, kind: N.long } : { slot: d === 1 ? 2 : 0, kind: N.given }
    if (id === 'rewrite-moved-coefficient' || id === 'rewrite-negated-coefficient' || id === 'rewrite-positive-power') return { slot: 1, kind: d === 1 ? N.overXn : d === 2 ? N.twoOver : N.long }
    return { slot: 1, kind: d === 1 ? N.overXn : d === 2 ? N.twoOver : N.long }
  },
}

const negSkill: WorksheetSkill<NegMis> = {
  id: NEG_ID,
  plan: NEG_PLAN,
  stem: 'Differentiate. Write final answers with positive exponents.',
  hint: 'Rewrite first: $\\frac{1}{x^{n}} = x^{-n}$ and the number stays on top. Then bring the $n$ down and subtract 1: $-2 - 1 = -3$.',
  style: { answer: 'positive' },
  seconds: { 1: 100, 2: 130, 3: 145 },
  video: () => V.ex3Identity,
}

const negativeExponents: Skill = {
  id: NEG_ID,
  title: 'Power rule with negative exponents',
  description: 'Rewrite a/xⁿ as ax⁻ⁿ, differentiate, and give the answer with positive exponents (Example 3).',
  lessonId: LESSON_ID,
  misconceptionIds: [...NEG_MIS],
  generate: (rng, opts) => generateWorksheet(negSkill, rng, opts),
}

// ===========================================================================
// Skill 3: roots (Day 3 #6 b, c, e, h; Example 4)
// ===========================================================================

const ROOT_ID = `${P}roots`
const ROOT_MIS = [
  'root-as-power-two',
  'rewrite-positive-power',
  'not-brought-down',
  'kept-exponent',
  'fraction-minus-one-numerator',
  'neg-exponent-plus-one',
  'dropped-negative-exponent',
  'coefficient-not-multiplied',
  'root-power-inverted',
] as const
type RootMis = (typeof ROOT_MIS)[number]

/** k times a root of x, k a multiple of the index at difficulty 1 so the answer's number is whole: 8∜x → 2x^{−3/4}. */
const coefRoot = (whole: boolean): Kind =>
  kind(
    (rng) => {
      const k = rng.pick([2, 3, 4])
      return [ROOT((whole ? k * rng.int(1, 4) : rng.int(2, 12)) * sign(rng, 0.25), 1, k)]
    },
    [ROOT(6, 1, 3)],
  )

const R = {
  coefRoot1: coefRoot(true),
  coefRoot3: coefRoot(false),
  /** h(x) = √(x³), or a cube root of a power */
  rootPow: kind((rng) => (rng.bool(0.6) ? [ROOT(1, rng.pick([3, 5, 7, 9]), 2)] : [ROOT(1, rng.pick([2, 4, 5, 7]), 3)]), [ROOT(1, 5, 2)]),
  /** with a number in front: 4√(x⁵), 3∛(x⁴) */
  rootPow2: kind(
    (rng) => (rng.bool(0.5) ? [ROOT(rng.pick([2, 4, 6, 8]) * sign(rng, 0.3), rng.pick([3, 5, 7]), 2)] : [ROOT(rng.pick([3, 6, 9]) * sign(rng, 0.3), rng.pick([2, 4, 5, 7]), 3)]),
    [ROOT(3, 4, 3)],
  ),
  /** y = −4/√x */
  overRoot: kind((rng) => [OVERROOT(rng.int(2, 12) * sign(rng, 0.5), 1, 2)], [OVERROOT(-6, 1, 2)]),
  /** difficulty 3: a cube or fourth root, or √(x³), in the bottom */
  overRoot3: kind(
    (rng) => {
      const [m, k] = rng.pick([
        [1, 3],
        [1, 4],
        [3, 2],
        [2, 3],
      ] as const)
      return [OVERROOT(rng.int(2, 12) * sign(rng, 0.5), m, k)]
    },
    [OVERROOT(8, 2, 3)],
  ),
  /** g(x) = 7x² − 4√x */
  polyRoot: kind((rng) => [POW(rng.int(2, 9), rng.int(2, 4)), ROOT(rng.int(2, 12) * sign(rng, 0.6), 1, 2)], [POW(5, 3), ROOT(-6, 1, 2)]),
  /** g(x) = 3√x + 2/√x (Example 4's shape), sometimes with a third term */
  ex4: kind(
    (rng) => {
      const ts: OTerm[] = [ROOT(rng.int(2, 12), 1, 2), OVERROOT(rng.int(2, 12) * sign(rng, 0.35), 1, 2)]
      if (rng.bool(0.5)) ts.push(rng.bool(0.5) ? POW(rng.int(2, 9) * sign(rng), 1) : C(rng.int(2, 15) * sign(rng)))
      return ts
    },
    [ROOT(5, 1, 2), OVERROOT(4, 1, 2)],
  ),
  /** difficulty 3: Example 4 with a power of x as well */
  ex4long: kind(
    (rng) => [POW(rng.int(2, 5) * sign(rng), 3), ROOT(rng.int(2, 12), 1, 2), OVERROOT(rng.int(2, 12) * sign(rng, 0.5), 1, 2), C(rng.int(2, 15) * sign(rng))],
    [POW(2, 3), ROOT(4, 1, 2), OVERROOT(-6, 1, 2), C(7)],
  ),
}

const ROOT_PLAN: PartPlan<RootMis> = {
  ids: ROOT_MIS,
  range: POS,
  slots: {
    1: [R.coefRoot1, R.rootPow, R.overRoot],
    2: [R.polyRoot, R.rootPow2, R.ex4],
    3: [R.coefRoot3, R.overRoot3, R.ex4long],
  },
  forTarget: (id, d) => {
    if (id === 'root-power-inverted') return { slot: 1, kind: d === 1 ? R.rootPow : d === 2 ? R.rootPow2 : R.overRoot3 }
    if (id === 'rewrite-positive-power' || id === 'neg-exponent-plus-one') return { slot: 2, kind: d === 1 ? R.overRoot : d === 2 ? R.ex4 : R.ex4long }
    if (id === 'coefficient-not-multiplied') return { slot: 0, kind: d === 2 ? R.polyRoot : d === 1 ? R.coefRoot1 : R.coefRoot3 }
    return { slot: 0, kind: d === 1 ? R.coefRoot1 : d === 2 ? R.polyRoot : R.coefRoot3 }
  },
}

const rootSkill: WorksheetSkill<RootMis> = {
  id: ROOT_ID,
  plan: ROOT_PLAN,
  stem: 'Differentiate. Write final answers with positive exponents.',
  hint: 'Rewrite first: $\\sqrt{x} = x^{\\frac{1}{2}}$, $\\sqrt[4]{x} = x^{\\frac{1}{4}}$ and $\\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$. Then $\\frac{1}{2} - 1 = -\\frac{1}{2}$.',
  style: { answer: 'positive' },
  seconds: { 1: 105, 2: 135, 3: 150 },
  video: (d) => (d === 3 ? V.ex4Back : V.ex4Rewrite),
}

const roots: Skill = {
  id: ROOT_ID,
  title: 'Power rule with roots',
  description: 'Rewrite roots as fractional powers of x, differentiate, and write the answer back with roots (Example 4).',
  lessonId: LESSON_ID,
  misconceptionIds: [...ROOT_MIS],
  generate: (rng, opts) => generateWorksheet(rootSkill, rng, opts),
}

// ===========================================================================
// Skill 4: the unit test's mix (test Q5; Example 5)
// ===========================================================================

const MIX_ID = `${P}mixed`
const MIX_MIS = [
  'power-of-power-added',
  'root-power-inverted',
  'rewrite-positive-power',
  'dropped-negative-exponent',
  'neg-exponent-plus-one',
  'constant-not-zero',
  'coefficient-not-multiplied',
  'fraction-minus-one-numerator',
  'radical-constant',
] as const
type MixMis = (typeof MIX_MIS)[number]

/**
 * (p, q) for (x^p)^q: Example 5 is (4, 3). p·q stays at most 12, as in his example, and never
 * equals p + q. (Powers of 15 or 16 swamp the other terms on the sample range, so the checker
 * could not tell the slips apart.)
 */
const POWPOW_PAIRS: [number, number][] = [
  [2, 3],
  [3, 2],
  [2, 4],
  [4, 2],
  [3, 3],
  [4, 3],
  [3, 4],
  [5, 2],
  [2, 5],
  [6, 2],
  [2, 6],
]

/** k·x^(num/den) for one of the numerators, k a multiple of the denominator (not the test's 16 over 4). */
const givenPower = (nums: readonly number[]): Kind =>
  kind(
    (rng) => {
      const den = rng.pick([2, 3, 4])
      const n = rng.pick(nums.filter((v) => gcd(Math.abs(v), den) === 1))
      const ks = [1, 2, 3, 4, 5].map((j) => den * j).filter((k) => !(den === 4 && k === 16))
      return [EXP(rng.pick(ks) * sign(rng, 0.3), n, den)]
    },
    [EXP(12, -3, 4)],
  )

const M = {
  /** f(x) = 16x^{−5/4}: a negative fractional power written as a power, the number a multiple of its denominator */
  given: givenPower([-7, -5, -3, -1]),
  /** difficulty 3: the power can be positive too (12x^{5/3}) */
  given3: givenPower([-7, -5, -4, -2, -1, 1, 2, 4, 5, 7]),
  /** y = ∛(x⁸) − 5/x⁴ (never with the test's ∛(x⁸)) */
  rootMinusOver: kind(
    (rng) => [ROOT(1, rng.pick([4, 5, 7, 10, 11]), 3), OVER(-rng.int(2, 9), rng.int(2, 5))],
    [ROOT(1, 5, 3), OVER(-6, 2)],
  ),
  /** y = 6∛(x²) + 8/x³ − 4 (another school's test; never with its 6∛(x²)) */
  rootOverConst: kind(
    (rng) => {
      const [k, m] = rng.pick([
        [3, 1],
        [6, 1],
        [9, 1],
        [3, 2],
        [9, 2],
        [12, 2],
        [3, 4],
        [6, 4],
        [9, 4],
      ] as const)
      return [ROOT(k, m, 3), OVER(rng.int(2, 9) * sign(rng, 0.3), rng.int(2, 4)), C(rng.int(2, 15) * sign(rng))]
    },
    [ROOT(9, 2, 3), OVER(5, 2), C(-7)],
  ),
  /** f(x) = 9(x⁴)³ + 9/∛(x²) + 13 (Example 5's shape) */
  ex5: kind(
    (rng) => {
      const [p, q] = rng.pick(POWPOW_PAIRS.slice(0, 9))
      return [POWPOW(rng.int(2, 9), p, q), OVERROOT(3 * rng.int(1, 4) * sign(rng, 0.3), rng.pick([1, 2, 4, 5]), 3), C(rng.int(2, 20) * sign(rng))]
    },
    [POWPOW(6, 3, 4), OVERROOT(12, 2, 3), C(11)],
  ),
  /** difficulty 3: Example 5 with an x term too */
  ex5long: kind(
    (rng) => {
      const [p, q] = rng.pick(POWPOW_PAIRS)
      return [POWPOW(rng.int(2, 9), p, q), OVERROOT(3 * rng.int(1, 4) * sign(rng, 0.3), rng.pick([2, 4, 5, 7]), 3), POW(rng.int(2, 9) * sign(rng), 1), C(rng.int(2, 20) * sign(rng))]
    },
    [POWPOW(9, 4, 3), OVERROOT(-6, 4, 3), POW(5, 1), C(13)],
  ),
}

const MIX_PLAN: PartPlan<MixMis> = {
  ids: MIX_MIS,
  range: MIX_RANGE,
  slots: {
    1: [M.given, 'radical', M.rootMinusOver],
    2: ['radical', M.rootOverConst, M.ex5],
    3: [M.given3, M.ex5long, M.rootMinusOver],
  },
  forTarget: (id, d) => {
    if (id === 'radical-constant') return { slot: d === 2 ? 0 : 1, kind: 'radical' }
    if (id === 'power-of-power-added') return { slot: 2, kind: d === 3 ? M.ex5long : M.ex5 }
    if (id === 'constant-not-zero') return d === 1 ? { slot: 1, kind: 'radical' } : { slot: 1, kind: d === 2 ? M.rootOverConst : M.ex5long }
    if (id === 'coefficient-not-multiplied' || id === 'dropped-negative-exponent' || id === 'fraction-minus-one-numerator') return { slot: 0, kind: M.given }
    return { slot: 2, kind: d === 2 ? M.ex5 : M.rootMinusOver }
  },
}

const mixSkill: WorksheetSkill<MixMis> = {
  id: MIX_ID,
  plan: MIX_PLAN,
  stem: 'Differentiate, using the basic differentiation rules. Simplify your answers. Express final answers with positive exponents.',
  hint: 'Rewrite each term first: $(x^{a})^{b} = x^{ab}$ and $\\frac{1}{\\sqrt[3]{x^{2}}} = x^{-\\frac{2}{3}}$. A number with no $x$, even with a root, is a constant. Keep the negative when you subtract 1.',
  style: { answer: 'positive', bracket: true },
  seconds: { 1: 110, 2: 140, 3: 165 },
  video: (d) => (d === 3 ? V.ex5Back : V.ex5Start),
}

const mixed: Skill = {
  id: MIX_ID,
  title: 'Rewrite, then differentiate',
  description: 'Fractional powers, constants with roots, cube roots and powers of powers, as on the unit test (Example 5).',
  lessonId: LESSON_ID,
  misconceptionIds: [...MIX_MIS],
  generate: (rng, opts) => generateWorksheet(mixSkill, rng, opts),
}

// ===========================================================================
// Skill 5: evaluate the derivative at a point (Application)
// ===========================================================================

/**
 * Differentiate with the power rule, then plug x = a into f'(x). Tangent LINES are taught in
 * their own lesson ("Equations of Tangents", not recorded yet), so this skill stops at f'(a).
 * The id keeps its old name ("tangent-slope") because saved progress is keyed by it.
 */
const AT_ID = `${P}tangent-slope`
const AT_MIS = ['used-f-of-a', 'kept-exponent'] as const
type AtMis = (typeof AT_MIS)[number]

interface AtSetup {
  orig: OTerm[]
  a: number
  kind: 'poly' | 'neg' | 'root'
}

function atSetup(rng: Rng, d: Difficulty): AtSetup {
  const s = () => (rng.bool(0.4) ? -1 : 1)
  const nz = (ts: OTerm[]) => ts.filter((t) => t.coef !== 0)
  // the leading term and the x term are never 0, so f always has at least two terms
  if (d === 1) {
    if (rng.bool(0.6)) {
      return { orig: nz([POW(rng.nonZeroInt(-4, 4), 2), POW(rng.nonZeroInt(-8, 8), 1), C(rng.int(-9, 9))]), a: intExcept(rng, -3, 3, [0, 1]), kind: 'poly' }
    }
    return { orig: nz([POW(rng.pick([1, 1, 2]) * s(), 3), POW(rng.nonZeroInt(-6, 6), 1), C(rng.int(-9, 9))]), a: intExcept(rng, -2, 2, [0, 1]), kind: 'poly' }
  }
  if (d === 2) {
    if (rng.bool(0.5)) {
      return {
        orig: nz([POW(rng.nonZeroInt(-2, 2), 3), POW(rng.int(-5, 5), 2), POW(rng.nonZeroInt(-8, 8), 1), C(rng.int(-9, 9))]),
        a: intExcept(rng, -2, 3, [0, 1]),
        kind: 'poly',
      }
    }
    const a = rng.pick([-2, -1, 2])
    return { orig: nz([POW(rng.nonZeroInt(-3, 3), 2), OVER(rng.pick([2, 4, 6, 8, 12, 16]) * s(), 1), C(rng.bool(0.5) ? rng.int(-9, 9) : 0)]), a, kind: 'neg' }
  }
  if (rng.bool(0.6)) {
    // c√x with c a multiple of 2√a keeps f(a) and f'(a) whole numbers
    const a = rng.pick([4, 9, 16])
    const r = Math.round(Math.sqrt(a))
    const coef = 2 * r * rng.int(1, 3) * s()
    return { orig: nz([ROOT(coef, 1, 2), POW(rng.nonZeroInt(-5, 5), 1), C(rng.bool(0.5) ? rng.int(-9, 9) : 0)]), a, kind: 'root' }
  }
  const a = rng.pick([-2, -1, 1, 2])
  return { orig: nz([OVER(rng.pick([4, 8, 16]) * s(), 2), POW(rng.nonZeroInt(-6, 6), 1), C(rng.int(-9, 9))]), a, kind: 'neg' }
}

const AT_FALLBACK: Record<Difficulty, AtSetup> = {
  1: { orig: [POW(2, 2), POW(-3, 1), C(1)], a: 2, kind: 'poly' },
  2: { orig: [POW(1, 3), POW(-2, 1), C(1)], a: 2, kind: 'poly' },
  // 8√x + x + 3 at x = 4 (4√x − x + 3 would give f'(4) = 0)
  3: { orig: [ROOT(8, 1, 2), POW(1, 1), C(3)], a: 4, kind: 'root' },
}

interface AtValues {
  ts: Term[]
  deriv: Term[]
  /** f(a): the answer a student gets by not differentiating */
  fa: Fraction
  /** f'(a) */
  m: Fraction
  /** the answer with the power kept (x^n → nx^n) */
  kept: Fraction
}

function atValues(s: AtSetup): AtValues | null {
  try {
    const ts = rewrite(s.orig)
    const deriv = D.correct(ts)
    return { ts, deriv, fa: polyEvalExact(ts, s.a), m: polyEvalExact(deriv, s.a), kept: polyEvalExact(D.kept(ts), s.a) }
  } catch {
    return null
  }
}

function atOk(s: AtSetup): boolean {
  if (s.orig.length < 2 || isOriginal(s.orig)) return false
  const v = atValues(s)
  if (!v) return false
  // whole numbers of at most two digits, so the arithmetic stays about the power rule
  const nice = (f: Fraction) => f.isInteger() && Math.abs(f.num) <= 100
  if (!nice(v.fa) || !nice(v.m) || !nice(v.kept)) return false
  if (v.m.isZero() || v.fa.isZero()) return false
  const vals = [v.m, v.fa, v.kept]
  return !vals.some((x, i) => vals.slice(0, i).some((y) => y.equals(x)))
}

function atInfo(id: AtMis, s: AtSetup, v: AtValues): MisconceptionInfo {
  const a = s.a
  switch (id) {
    case 'used-f-of-a':
      return {
        label: `Gave $f(${a})$ instead of $f'(${a})$`,
        explanation: `$f(${a}) = ${num(v.fa)}$ is the original function at $x = ${a}$. The question asks for the derivative there: differentiate first, then plug $x = ${a}$ into $f'(x)$, so $f'(${a}) = ${num(v.m)}$.`,
      }
    case 'kept-exponent':
      return {
        label: 'Power rule slip: kept the original power',
        explanation: `When you bring the $n$ in front of the $x$, also subtract 1 from the power: $f'(x) = ${poly(v.deriv)}$, so $f'(${a}) = ${num(v.m)}$.`,
      }
  }
}

function generateAtPoint(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const setup = generateUntil(
    () => atSetup(rng, d),
    (s) => atOk(s),
    { attempts: 120, fallback: () => AT_FALLBACK[d] },
  )
  const v = atValues(setup) as AtValues
  const { a, orig } = setup
  const needsRewrite = setup.kind !== 'poly'

  const steps: SolutionStep[] = []
  if (needsRewrite) {
    steps.push({
      text:
        setup.kind === 'root'
          ? 'First rewrite each term as a power of $x$: $\\sqrt{x} = x^{\\frac{1}{2}}$.'
          : 'First rewrite each term as a power of $x$, using $\\frac{1}{x^{n}} = x^{-n}$ (the number stays on top).',
      math: `f(x) = ${poly(v.ts)}`,
    })
  }
  steps.push(...derivativeSteps({ prime: "f'(x)", terms: v.ts, simplifiedLine: !needsRewrite, radical: 'none', final: false }))
  steps.push({
    text: `Now plug $x = ${a}$ into $f'(x)$.`,
    math: `f'(${a}) = ${substitute(v.deriv, a)} = ${num(v.m)}`,
  })
  steps.push({ text: 'That’s our answer.', math: `\\therefore f'(${a}) = ${num(v.m)}` })

  const video = setup.kind === 'root' ? V.ex4PowerRule : setup.kind === 'neg' ? V.ex3PowerRule : V.ex2Factor
  return build(AT_ID, opts, {
    stem: `Let $f(x) = ${natural(orig)}$.`,
    parts: [
      {
        id: 'a',
        prompt: `Find $f'(${a})$.`,
        answer: numericAnswer(v.m),
        misconceptions: AT_MIS.map((id) => misconception(id, atInfo(id, setup, v), numericAnswer(id === 'used-f-of-a' ? v.fa : v.kept))),
        steps,
      },
    ],
    hint: "Differentiate first, then plug $x = a$ into $f'(x)$.",
    video,
    estSeconds: d === 1 ? 70 : d === 2 ? 85 : 100,
    category: 'APP',
    marks: 2,
    meta: {
      var: 'x',
      f: symOriginal(orig),
      fprime: symTerms(v.deriv),
      a,
      value: v.m.toNumber(),
      fa: v.fa.toNumber(),
      positive: setup.kind === 'root',
      answer: symNum(v.m),
      answerPart: 'a',
    },
  })
}

const derivativeAtPoint: Skill = {
  id: AT_ID,
  title: 'Evaluate f′(a) with the power rule',
  description: "Use the power rule to find f′(x), then plug in x = a to find f′(a).",
  lessonId: LESSON_ID,
  misconceptionIds: [...AT_MIS],
  generate: generateAtPoint,
}

// ===========================================================================
// Skill 6: error analysis (Thinking)
// ===========================================================================

const ERR_ID = `${P}error-analysis`
const ERR_MIS = [
  'kept-exponent',
  'coefficient-not-multiplied',
  'constant-not-zero',
  'neg-exponent-plus-one',
  'rewrite-positive-power',
  'root-power-inverted',
  'power-of-power-added',
] as const
type ErrMis = (typeof ERR_MIS)[number]
type ErrDesc = ErrMis | 'not-brought-down' | 'raised-power' | 'x-zero-power-is-zero' | 'dropped-negative-n' | 'rewrite-moved-coefficient' | 'fraction-minus-one-numerator'

const ERR_DESC: Record<ErrDesc, string> = {
  'kept-exponent': 'Brought the power down but did not subtract 1 from it',
  'coefficient-not-multiplied': 'Did not multiply by the factor in front of the $x$',
  'constant-not-zero': 'Did not send the constant to $0$',
  'neg-exponent-plus-one': 'Subtracted 1 from a negative power incorrectly',
  'rewrite-positive-power': 'Moved $x^{n}$ out of the denominator without making the power negative',
  'root-power-inverted': 'Flipped the fraction in the power when rewriting the root',
  'power-of-power-added': 'Added the powers in $(x^{a})^{b}$ instead of multiplying them',
  'not-brought-down': 'Subtracted 1 from the power but did not bring the power down in front',
  'raised-power': 'Added 1 to the power instead of subtracting 1',
  'x-zero-power-is-zero': 'Treated $x^{0}$ as $0$, so the $x$ term disappeared',
  'dropped-negative-n': 'Brought down a negative power without its negative sign',
  'rewrite-moved-coefficient': 'Moved the number in front into the power as well',
  'fraction-minus-one-numerator': 'Subtracted 1 from the top of the fractional power only',
}

const ERR_DISTRACTORS: Record<ErrMis, ErrDesc[]> = {
  'kept-exponent': ['not-brought-down', 'coefficient-not-multiplied', 'constant-not-zero', 'raised-power'],
  'coefficient-not-multiplied': ['kept-exponent', 'not-brought-down', 'constant-not-zero', 'raised-power'],
  'constant-not-zero': ['kept-exponent', 'coefficient-not-multiplied', 'x-zero-power-is-zero', 'not-brought-down'],
  'neg-exponent-plus-one': ['rewrite-positive-power', 'kept-exponent', 'dropped-negative-n', 'coefficient-not-multiplied'],
  'rewrite-positive-power': ['neg-exponent-plus-one', 'rewrite-moved-coefficient', 'kept-exponent', 'coefficient-not-multiplied'],
  'root-power-inverted': ['rewrite-positive-power', 'kept-exponent', 'fraction-minus-one-numerator', 'coefficient-not-multiplied'],
  'power-of-power-added': ['kept-exponent', 'coefficient-not-multiplied', 'constant-not-zero', 'not-brought-down'],
}

/** A wrong description must still be about something in f: no "constant" without a constant, no "x term" without one. */
function errDescFits(id: ErrDesc, orig: readonly OTerm[]): boolean {
  if (id === 'constant-not-zero') return orig.some((t) => t.shape.kind === 'const')
  if (id === 'x-zero-power-is-zero') return orig.some((t) => t.shape.kind === 'pow' && t.shape.n === 1)
  return true
}

const ERR_BY_DIFFICULTY: Record<Difficulty, ErrMis[]> = {
  1: ['kept-exponent', 'coefficient-not-multiplied', 'constant-not-zero'],
  2: ['neg-exponent-plus-one', 'rewrite-positive-power', 'kept-exponent', 'constant-not-zero'],
  3: ['root-power-inverted', 'power-of-power-added', 'neg-exponent-plus-one', 'rewrite-positive-power'],
}

interface StudentWork {
  orig: OTerm[]
  /** the student's lines, LaTeX */
  lines: string[]
  /** the student's final answer */
  wrong: Term[]
  /** which line (1-based) first goes wrong */
  errorLine: number
  /** the correct version of what went wrong, LaTeX */
  fix: string
}

function errFunction(rng: Rng, d: Difficulty, type: ErrMis): OTerm[] {
  const s = () => (rng.bool(0.35) ? -1 : 1)
  const big = d === 3 ? 9 : 7
  switch (type) {
    case 'kept-exponent': {
      const n = rng.int(3, d === 1 ? 4 : 5)
      const ts = [POW(rng.int(2, big), n), POW(rng.int(2, big) * s(), rng.int(2, n - 1))]
      if (rng.bool(0.5)) ts.push(C(rng.int(2, 12) * s()))
      return ts
    }
    case 'coefficient-not-multiplied': {
      const n = rng.int(3, 5)
      return [POW(rng.int(2, big), n), POW(rng.int(2, big) * s(), rng.int(2, n - 1)), C(rng.int(2, 12) * s())]
    }
    case 'constant-not-zero':
      return [POW(rng.int(2, big), rng.int(2, 3)), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())]
    case 'neg-exponent-plus-one':
      return rng.bool(0.5)
        ? [OVER(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 9) * s(), 1)]
        : [OVER(rng.int(2, 9), 2), OVER(rng.int(2, 9) * s(), 3)]
    case 'rewrite-positive-power':
      return [OVER(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 6) * s(), 2)]
    case 'root-power-inverted': {
      const m = rng.pick([2, 4, 5])
      return rng.bool(0.5)
        ? [ROOT(3 * rng.int(1, 3), m, 3), POW(rng.int(2, 9) * s(), 1)]
        : [OVERROOT(3 * rng.int(1, 4), m, 3), POW(rng.int(2, 9) * s(), 1)]
    }
    case 'power-of-power-added': {
      let p: number
      let q: number
      do {
        p = rng.int(2, 4)
        q = rng.int(2, 4)
      } while (p * q === p + q)
      return [POWPOW(rng.int(2, 5), p, q), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 12) * s())]
    }
  }
}

const ERR_FALLBACK: Record<ErrMis, OTerm[]> = {
  'kept-exponent': [POW(4, 3), POW(-5, 2), C(7)],
  'coefficient-not-multiplied': [POW(5, 4), POW(3, 2), C(-2)],
  'constant-not-zero': [POW(3, 2), POW(-6, 1), C(8)],
  'neg-exponent-plus-one': [OVER(6, 2), POW(-5, 1)],
  'rewrite-positive-power': [OVER(4, 3), POW(2, 2)],
  'root-power-inverted': [ROOT(6, 2, 3), POW(-4, 1)],
  'power-of-power-added': [POWPOW(2, 3, 4), POW(5, 1), C(-1)],
}

/** Root powers written upside down: ∛(x^m) → x^(3/m). */
const invertRoots: Rewriter = (t) =>
  t.shape.kind === 'root'
    ? { coef: fr(t.coef), pow: fr(t.shape.k, t.shape.m) }
    : t.shape.kind === 'overRoot'
      ? { coef: fr(t.coef), pow: fr(-t.shape.k, t.shape.m) }
      : asIs(t)
/** Every denominator moved up without making its power negative. */
const allPositive: Rewriter = (t) =>
  t.shape.kind === 'over'
    ? { coef: fr(t.coef), pow: fr(t.shape.n) }
    : t.shape.kind === 'overRoot'
      ? { coef: fr(t.coef), pow: fr(t.shape.m, t.shape.k) }
      : asIs(t)

/** The final answer a student gets by making mistake `id` (and nothing else) on `orig`. */
function errResult(id: ErrDesc, orig: readonly OTerm[]): Term[] {
  const ts = rewrite(orig)
  switch (id) {
    case 'kept-exponent':
      return D.kept(ts)
    case 'coefficient-not-multiplied':
      return D.coefNot(ts)
    case 'constant-not-zero':
      return D.constant(ts)
    case 'neg-exponent-plus-one':
      return D.plusOne(ts)
    case 'rewrite-positive-power':
      return D.correct(rewriteWith(orig, allPositive).terms)
    case 'root-power-inverted':
      return D.correct(rewriteWith(orig, invertRoots).terms)
    case 'power-of-power-added':
      return D.correct(rewriteWith(orig, mixAdded).terms)
    case 'not-brought-down':
      return D.notBrought(ts)
    case 'raised-power':
      return nonConst(ts).map((t) => ({ coef: F(t.coef).mul(t.pow), pow: F(t.pow).add(1) }))
    case 'x-zero-power-is-zero':
      return D.xZero(ts)
    case 'dropped-negative-n':
      return D.dropNegN(ts)
    case 'rewrite-moved-coefficient':
      return D.correct(rewriteWith(orig, negMovedTerms).terms)
    case 'fraction-minus-one-numerator':
      return D.numeratorOnly(ts)
  }
}

/**
 * The student's work must point to ONE error: their final answer differs from the correct one
 * and from what every other catalogued error would give (so part (b) feedback can't misdiagnose,
 * e.g. 2x³ − 7x + 7 → "6x² − 7 + 7 = 6x²" also looks like the x term vanished), and no term they
 * got wrong also fits one of the shown distractors (e.g. 4x⁴ → 4x^{4−1} fits both "did not
 * multiply by the factor" and "did not bring the power down").
 */
function errWorkUnambiguous(orig: readonly OTerm[], type: ErrMis, wrong: readonly Term[]): boolean {
  const ts = rewrite(orig)
  const range = rangeFor(ts)
  if (!farApart(wrong, D.correct(ts), range)) return false
  const others = (Object.keys(ERR_DESC) as ErrDesc[]).filter((id) => id !== type)
  if (!others.every((id) => farApart(wrong, errResult(id, orig), range))) return false
  return orig.every((o) => {
    const mine = errResult(type, [o])
    if (!farApart(mine, D.correct(rewrite([o])), range)) return true // the error doesn't touch this term
    return ERR_DISTRACTORS[type].every((id) => farApart(mine, errResult(id, [o]), range))
  })
}

/** Build the student's work with exactly one kind of error. */
function studentWork(orig: OTerm[], type: ErrMis, prime: string, lhs: string): StudentWork {
  const ts = rewrite(orig)
  const correctRewrite = poly(ts)
  const lines: string[] = []
  switch (type) {
    case 'kept-exponent': {
      const l1 = joinKeep(ts.map((t) => piece(t, 'raw', F(t.pow).toLatex())))
      const wrong = D.kept(ts)
      lines.push(`${prime} = ${l1}`, `= ${poly(wrong)}`)
      const t0 = ts[0] as Term
      return { orig, lines, wrong, errorLine: 1, fix: `${term(t0.coef, 'x', t0.pow)} \\to ${piece(t0, 'raw')} = ${term(F(t0.coef).mul(t0.pow), 'x', F(t0.pow).sub(1))}` }
    }
    case 'coefficient-not-multiplied': {
      const l1 = joinKeep(ts.map((t) => (F(t.pow).isZero() ? '0' : `${sgn(t.coef) < 0 ? '-' : ''}${F(t.pow).toLatex()}x^{${nMinusOne(F(t.pow))}}`)))
      const wrong = D.coefNot(ts)
      lines.push(`${prime} = ${l1}`, `= ${poly(wrong)}`)
      const t0 = ts[0] as Term
      return { orig, lines, wrong, errorLine: 1, fix: `${term(t0.coef, 'x', t0.pow)} \\to ${piece(t0, 'raw')} = ${term(F(t0.coef).mul(t0.pow), 'x', F(t0.pow).sub(1))}` }
    }
    case 'constant-not-zero': {
      const k = constsOf(ts)[0] as Term
      const l1 = joinKeep(ts.map((t) => (F(t.pow).isZero() ? num(t.coef) : piece(t, 'raw'))))
      const deriv = D.correct(ts)
      const l2 = joinTerms([...deriv.map((t) => term(t.coef, 'x', t.pow)), num(k.coef)])
      const wrong = D.constant(ts)
      lines.push(`${prime} = ${l1}`, `= ${l2}`, `= ${poly(wrong)}`)
      // his words: "instead of 12 just go right to zero" (no d/dx in the video)
      return { orig, lines, wrong, errorLine: 1, fix: `${num(k.coef)} \\to 0` }
    }
    case 'neg-exponent-plus-one': {
      const wrong = D.plusOne(ts)
      lines.push(`${lhs} = ${correctRewrite}`, `${prime} = ${bringDownLine(ts, 'raw')}`, `= ${poly(wrong)}`)
      const t0 = ts.find((t) => F(t.pow).sign() < 0) as Term
      const n = F(t0.pow)
      return { orig, lines, wrong, errorLine: 3, fix: `${n.toLatex()} - 1 = ${n.sub(1).toLatex()}` }
    }
    case 'rewrite-positive-power': {
      const bad = rewriteWith(orig, negPositive).terms
      const wrong = D.correct(bad)
      lines.push(`${lhs} = ${poly(bad)}`, `${prime} = ${bringDownLine(bad, 'raw')}`, `= ${poly(wrong)}`)
      const o = orig.find((t) => t.shape.kind === 'over') as OTerm
      return { orig, lines, wrong, errorLine: 1, fix: `${natTerm(o)} = ${term(o.coef, 'x', shapePow(o.shape))}` }
    }
    case 'root-power-inverted': {
      const bad = rewriteWith(orig, invertRoots).terms
      const wrong = D.correct(bad)
      lines.push(`${lhs} = ${poly(bad)}`, `${prime} = ${bringDownLine(bad, 'raw')}`, `= ${poly(wrong)}`)
      const o = orig.find((t) => t.shape.kind === 'root' || t.shape.kind === 'overRoot') as OTerm
      return { orig, lines, wrong, errorLine: 1, fix: `${natTerm(o)} = ${term(o.coef, 'x', shapePow(o.shape))}` }
    }
    case 'power-of-power-added': {
      const bad = rewriteWith(orig, mixAdded).terms
      const wrong = D.correct(bad)
      lines.push(`${lhs} = ${poly(bad)}`, `${prime} = ${bringDownLine(bad, 'raw')}`, `= ${poly(wrong)}`)
      const o = orig.find((t) => t.shape.kind === 'powPow') as OTerm
      const { p, q } = o.shape as { p: number; q: number }
      return { orig, lines, wrong, errorLine: 1, fix: `\\left(x^{${p}}\\right)^{${q}} = x^{${p} \\cdot ${q}} = x^{${p * q}}` }
    }
  }
}

function errExplanation(type: ErrMis, w: StudentWork): string {
  switch (type) {
    case 'kept-exponent':
      return `That is the student’s answer. They brought each power down but kept the power the same. Subtract 1 from the power too: $${w.fix}$.`
    case 'coefficient-not-multiplied':
      return `That is the student’s answer. They dropped the factors in front. Take each factor out, do the power rule in brackets, then multiply it back in: $${w.fix}$.`
    case 'constant-not-zero':
      return `That is the student’s answer. A constant has no variable attached, so it goes straight to $0$: $${w.fix}$.`
    case 'neg-exponent-plus-one':
      return `That is the student’s answer. Subtracting 1 from a negative power makes it more negative: $${w.fix}$.`
    case 'rewrite-positive-power':
      return `That is the student’s answer. A power in the bottom becomes negative when it moves to the top: $${w.fix}$.`
    case 'root-power-inverted':
      return `That is the student’s answer. The power inside the root is the numerator and the root is the denominator: $${w.fix}$.`
    case 'power-of-power-added':
      return `That is the student’s answer. A power of a power multiplies the powers: $${w.fix}$.`
  }
}

function generateError(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, ERR_MIS)
  const type: ErrMis = target ?? rng.pick(ERR_BY_DIFFICULTY[d])
  const lhs = 'f(x)'
  const prime = "f'(x)"
  const orig = generateUntil(
    () => errFunction(rng, d, type),
    (cand) => !isOriginal(cand) && errWorkUnambiguous(cand, type, studentWork(cand, type, prime, lhs).wrong),
    { attempts: 120, fallback: () => ERR_FALLBACK[type] },
  )
  const ts = rewrite(orig)
  const deriv = D.correct(ts)
  const range = rangeFor(ts)
  const w = studentWork(orig, type, prime, lhs)
  const spec = expressionAnswer(poly(deriv), { prefixLatex: `${prime} =`, sampleRange: range })
  const distractors = sample(rng, ERR_DISTRACTORS[type].filter((id) => errDescFits(id, orig)), 3)
  const needsRewrite = orig.some((t) => t.shape.kind !== 'pow' && t.shape.kind !== 'const')

  const work = w.lines.map((l, i) => `**Line ${i + 1}:** $${l}$`).join('\n\n')
  const stem = `A student was asked to differentiate $${lhs} = ${natural(orig)}$. Here is their work:\n\n${work}`

  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which statement describes the student’s error?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: ERR_DESC[type], correct: true }, ...distractors.map((id) => ({ label: ERR_DESC[id] }))]),
    },
    misconceptions: [],
    steps: [
      { text: `Check each line against the method from the video. The first problem is in Line ${w.errorLine}. It should be:`, math: w.fix },
      { text: `$\\therefore$ The student ${ERR_DESC[type].charAt(0).toLowerCase()}${ERR_DESC[type].slice(1)}.` },
    ],
  }
  const stepsB: SolutionStep[] = []
  if (needsRewrite) {
    stepsB.push({
      text: 'Rewrite every term as a number times $x^{n}$ before using the power rule.',
      math: `${lhs} = ${poly(ts)}`,
    })
  }
  stepsB.push(...derivativeSteps({ prime, terms: ts, simplifiedLine: !needsRewrite, radical: 'none' }))
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Write the correct derivative $${prime}$.`,
    answer: spec,
    misconceptions: [misconception(type, { label: `Same error as the student: ${ERR_DESC[type].charAt(0).toLowerCase()}${ERR_DESC[type].slice(1)}`, explanation: errExplanation(type, w) }, { ...spec, latex: poly(w.wrong) })],
    steps: stepsB,
  }

  const video: Record<ErrMis, VideoRef> = {
    'kept-exponent': V.ex1BringDown,
    'coefficient-not-multiplied': V.ex2Factor,
    'constant-not-zero': V.ex2Constant,
    'neg-exponent-plus-one': V.ex3NegN,
    'rewrite-positive-power': V.ex3Identity,
    'root-power-inverted': V.ex5Root,
    'power-of-power-added': V.ex5PowPow,
  }

  return build(ERR_ID, opts, {
    stem,
    parts: [partA, partB],
    hint: 'Redo the problem yourself line by line, the way the video does it, and compare.',
    video: video[type],
    estSeconds: d === 1 ? 80 : d === 2 ? 90 : 110,
    category: 'TH',
    marks: 2,
    meta: {
      var: 'x',
      positive: range === POS,
      error: type,
      f: symOriginal(orig),
      answer: symTerms(deriv),
      correct: symTerms(deriv),
      shownWrong: symTerms(w.wrong),
      answerPart: 'b',
      // what each wrong statement in part (a) would have produced: all must differ from shownWrong
      ...Object.fromEntries(distractors.map((id) => [`if:${id}`, symTerms(errResult(id, orig))])),
    },
  })
}

const errorAnalysis: Skill = {
  id: ERR_ID,
  title: 'Find the error',
  description: 'Spot the classic power-rule mistake in a student’s work and give the correct derivative.',
  lessonId: LESSON_ID,
  misconceptionIds: [...ERR_MIS],
  generate: generateError,
}

// ===========================================================================
// Skill 7: notation and final form (Communication)
// ===========================================================================

const NOTE_ID = `${P}notation`
// Only the notation he writes on the board: f'(x), h'(x), g'(x) and y' (no dy/dx or d/dx in the video).
const NOTE_NOTATION_MIS = ['prime-dropped', 'equals-chain', 'prime-equals-function'] as const
const NOTE_BACK_MIS = ['rewrite-back-coefficient-down', 'rewrite-back-sign', 'rewrite-back-flipped-power', 'rewrite-back-root-swapped'] as const
const NOTE_MIS = [...NOTE_NOTATION_MIS, ...NOTE_BACK_MIS] as const
type NoteMis = (typeof NOTE_MIS)[number]

/** A k-th-root-swapped denominator: x^{-p/q} → 1/(p-th root of x^q). */
function swappedNatural(c: Fraction, p: number, q: number): string {
  const sign = c.sign() < 0 ? '-' : ''
  const a = c.abs()
  const den = p === 1 ? `x^{${q}}` : rootLatex(q, p)
  return `${sign}\\frac{${a.num}}{${a.den === 1 ? '' : a.den}${den}}`
}

interface BackSetup {
  coef: Fraction
  pow: Fraction // negative
}

function backSetup(rng: Rng, d: Difficulty, needRoot: boolean): BackSetup {
  const s = () => (rng.bool(0.4) ? -1 : 1)
  const kind = needRoot && d === 1 ? 'sqrt' : d === 1 ? 'int' : d === 2 ? 'sqrt' : 'cbrt'
  if (kind === 'int') return { coef: fr(rng.int(2, 15) * s()), pow: fr(-rng.int(2, 5)) }
  if (kind === 'sqrt') {
    const coef = rng.bool(0.6) ? fr(rng.pick([1, 3, 5, 7]) * s(), 2) : fr(rng.int(2, 6) * s())
    return { coef, pow: fr(-rng.pick([1, 3, 5]), 2) }
  }
  return { coef: fr(rng.int(2, 12) * s()), pow: fr(-rng.pick([1, 2, 4, 5]), 3) }
}

function backChoices(b: BackSetup): { correct: string; wrong: { id: (typeof NOTE_BACK_MIS)[number]; latex: string }[] } {
  const { coef, pow } = b
  const wrong: { id: (typeof NOTE_BACK_MIS)[number]; latex: string }[] = [
    { id: 'rewrite-back-coefficient-down', latex: naturalTerm(coef.inv(), 'x', pow) },
    { id: 'rewrite-back-sign', latex: naturalTerm(coef.neg(), 'x', pow) },
    { id: 'rewrite-back-flipped-power', latex: naturalTerm(coef, 'x', pow.neg()) },
  ]
  if (!pow.isInteger()) wrong.push({ id: 'rewrite-back-root-swapped', latex: swappedNatural(coef, Math.abs(pow.num), pow.den) })
  return { correct: naturalTerm(coef, 'x', pow), wrong }
}

/** The function in part (a): Example 2's y → y′ at difficulties 1–2, a named f(x) → f′(x) at 3. */
interface NoteFunction {
  name: 'y' | 'f' | 'g' | 'h'
  lhs: string
  prime: string
  orig: OTerm[]
}

function noteFunction(rng: Rng, d: Difficulty): NoteFunction {
  const s = () => (rng.bool(0.4) ? -1 : 1)
  if (d < 3) {
    // Example 2 style: y = 3x^2 + 5x + 12 (never that one itself)
    let orig = [POW(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())]
    for (let i = 0; i < 20 && isOriginal(orig); i++) orig = [POW(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())]
    if (isOriginal(orig)) orig = [POW(4, 2), POW(-7, 1), C(9)]
    return { name: 'y', lhs: 'y', prime: fnPrime('y'), orig }
  }
  // Example 1: f(x) = x^3 - x^2 + x, with numbers in front
  const name = rng.pick(['f', 'g', 'h'] as const)
  const n = rng.int(3, 5)
  return {
    name,
    lhs: `${name}(x)`,
    prime: fnPrime(name),
    orig: [POW(rng.int(2, 6), n), POW(rng.int(2, 9) * s(), rng.int(2, n - 1)), POW(rng.int(2, 9) * s(), 1)],
  }
}

interface NoteContext {
  fn: NoteFunction
  f: string
  dlat: string
  b: BackSetup
  correctBack: string
}

function noteInfo(id: NoteMis, ctx: NoteContext): MisconceptionInfo {
  const { coef, pow } = ctx.b
  const expr = term(coef, 'x', pow)
  const { lhs, prime } = ctx.fn
  const how = ctx.fn.name === 'y' ? "the same way $f(x)$ becomes $f'(x)$" : "the same way $y$ becomes $y'$"
  switch (id) {
    case 'prime-dropped':
      return {
        label: 'Used the original function’s name for the derivative',
        explanation: `$${lhs}$ is the original function, $${lhs} = ${ctx.f}$. Its derivative gets a prime, ${how}: $${prime} = ${ctx.dlat}$.`,
      }
    case 'equals-chain':
      return {
        label: 'Joined the function and its derivative with $=$',
        explanation: `An equals sign says both sides are the same, but $${ctx.f}$ is not equal to $${ctx.dlat}$. Write the function on one line, then start a new line with $${prime} =$ for the derivative.`,
      }
    case 'prime-equals-function':
      return {
        label: 'Set the derivative equal to the original function',
        explanation: `$${prime}$ is the derivative, so it is not equal to $${ctx.f}$ (that is $${lhs}$). Write $${lhs} = ${ctx.f}$ on one line and $${prime} = ${ctx.dlat}$ on the next.`,
      }
    case 'rewrite-back-coefficient-down':
      return {
        label: 'Moved the number to the denominator too',
        explanation: `Only the $x$ part moves to the denominator. The number in front stays on top: $${expr} = ${ctx.correctBack}$.`,
      }
    case 'rewrite-back-sign':
      // the wrong choice flips the sign of the number: a positive term made negative, or a minus dropped
      return coef.sign() < 0
        ? {
            label: 'Let the negative power cancel the minus in front',
            explanation: `The negative in the power only moves the $x$ part to the denominator. It doesn’t cancel the minus in front, so the term stays negative: $${expr} = ${ctx.correctBack}$.`,
          }
        : {
            label: 'Made the term negative',
            explanation: `A negative power doesn’t make the term negative. It puts the $x$ in the denominator, and the sign of the number stays: $${expr} = ${ctx.correctBack}$.`,
          }
    case 'rewrite-back-flipped-power':
      return {
        label: 'Dropped the negative without moving the term down',
        explanation: `The power only becomes positive because the term goes to the denominator: $x^{${pow.toLatex()}} = \\frac{1}{${naturalTerm(1, 'x', pow.neg())}}$, so $${expr} = ${ctx.correctBack}$.`,
      }
    case 'rewrite-back-root-swapped':
      return {
        label: 'Swapped the root and the power',
        explanation: `The denominator of the power is the root and the numerator is the power inside: $x^{${pow.neg().toLatex()}} = ${naturalTerm(1, 'x', pow.neg())}$. So $${expr} = ${ctx.correctBack}$.`,
      }
  }
}

function generateNotation(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, NOTE_MIS)
  const needRoot = target === 'rewrite-back-root-swapped'
  // (a) a small Example 2 style polynomial
  const fn = noteFunction(rng, d)
  const { lhs, prime } = fn
  const fOrig = fn.orig
  const fTs = rewrite(fOrig)
  const fLat = natural(fOrig)
  const dLat = poly(D.correct(fTs))
  const notationChoices = choiceShuffle(rng, [
    { label: `$${prime} = ${dLat}$`, correct: true },
    { label: `$${lhs} = ${dLat}$`, misconceptionId: 'prime-dropped' },
    { label: `$${lhs} = ${fLat} = ${dLat}$`, misconceptionId: 'equals-chain' },
    { label: `$${prime} = ${fLat} = ${dLat}$`, misconceptionId: 'prime-equals-function' },
  ])
  // (b) rewriting a negative power back into a fraction / root
  const b = generateUntil(
    () => backSetup(rng, d, needRoot),
    (cand) => {
      const ch = backChoices(cand)
      const labels = [ch.correct, ...ch.wrong.map((w) => w.latex)]
      return new Set(labels).size === labels.length
    },
    { fallback: () => (d === 1 && !needRoot ? { coef: fr(-12), pow: fr(-3) } : d === 3 ? { coef: fr(-6), pow: fr(-5, 3) } : { coef: fr(3, 2), pow: fr(-1, 2) }) },
  )
  const back = backChoices(b)
  const expr = term(b.coef, 'x', b.pow)
  const ctx: NoteContext = { fn, f: fLat, dlat: dLat, b, correctBack: back.correct }

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Which line writes the derivative of $${lhs}$ correctly?`,
    answer: { kind: 'choice', choices: notationChoices },
    misconceptions: NOTE_NOTATION_MIS.map((id) => misconception(id, noteInfo(id, ctx))),
    steps: [
      {
        text:
          fn.name === 'y'
            ? 'The derivative of $y$ is written $y\'$ (say "y prime"), the same way $f(x)$ becomes $f\'(x)$ (Example 2). Write the function on one line and its derivative on the next, and never join them with an equals sign.'
            : `The derivative of $${lhs}$ is written $${prime}$ (say "${fn.name} prime of x"), as in Example 1. Write the function on one line and its derivative on the next, and never join them with an equals sign.`,
        math: `\\therefore ${prime} = ${dLat}`,
      },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `In another question the derivative came out as $${expr}$. That is a full answer, but a test may ask for no negative exponents. Which of these equals $${expr}$ written with fractions${b.pow.isInteger() ? '' : ' and roots'}?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${back.correct}$`, correct: true }, ...back.wrong.map((w) => ({ label: `$${w.latex}$`, misconceptionId: w.id }))]),
    },
    misconceptions: back.wrong.map((w) => misconception(w.id, noteInfo(w.id, ctx))),
    steps: [
      {
        text: b.pow.isInteger()
          ? 'The negative puts the $x$ part in the denominator, and the power becomes positive. The number in front stays on top, with its sign.'
          : 'The negative puts the $x$ part in the denominator. The denominator of the power is the root, and the numerator is the power inside the root. The number in front stays on top, with its sign.',
        math: `\\therefore ${expr} = ${back.correct}`,
      },
    ],
  }

  const notationTarget = (NOTE_NOTATION_MIS as readonly string[]).includes(target ?? '')
  const video = notationTarget ? (fn.name === 'y' ? V.ex2YPrime : V.fPrime) : b.pow.isInteger() ? V.ex3Back : b.pow.den === 2 ? V.ex4Back : V.ex5Back

  return build(NOTE_ID, opts, {
    stem: `Communication: write the math the way a test expects. Let $${lhs} = ${fLat}$.`,
    parts: [partA, partB],
    hint: "The derivative keeps the function's name and gets a prime: $y \\to y'$, $f(x) \\to f'(x)$. For negative powers: $x^{-n} = \\frac{1}{x^{n}}$, and the number stays on top.",
    video,
    estSeconds: d === 1 ? 50 : d === 2 ? 60 : 70,
    category: 'COM',
    marks: 2,
    meta: {
      var: 'x',
      positive: true,
      f: symOriginal(fOrig),
      fprime: symTerms(D.correct(fTs)),
      expr: symTerms([{ coef: b.coef, pow: b.pow }]),
      back: symNum(b.coef) + `*x**(${symNum(b.pow)})`,
    },
  })
}

const notation: Skill = {
  id: NOTE_ID,
  title: 'Notation and final form',
  description: "Write y′ and f′(x) correctly and rewrite negative powers back into fractions and roots.",
  lessonId: LESSON_ID,
  misconceptionIds: [...NOTE_MIS],
  generate: generateNotation,
}

// ===========================================================================

export const powerRuleSkills: Skill[] = [basicPolynomial, negativeExponents, roots, mixed, derivativeAtPoint, errorAnalysis, notation]

/** Skill ids, for the lesson file. */
export const POWER_RULE_SKILL_IDS = {
  basicPolynomial: BASIC_ID,
  negativeExponents: NEG_ID,
  roots: ROOT_ID,
  mixed: MIX_ID,
  /** id kept as "…tangent-slope" (progress key); the skill now stops at f'(a) */
  derivativeAtPoint: AT_ID,
  errorAnalysis: ERR_ID,
  notation: NOTE_ID,
} as const
