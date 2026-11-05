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
 * Video times are FINAL-video seconds (media/edl/power-rule.render.json), checked
 * against frame grabs of site/media/videos/power-rule.mp4.
 */
import {
  choiceShuffle,
  combineLikeTerms,
  Fraction,
  generateUntil,
  intExcept,
  joinTerms,
  naturalPoly,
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
  ChoiceAnswer,
  Difficulty,
  ExpressionAnswer,
  GenerateOptions,
  Misconception,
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
  | { kind: 'pow'; n: number } // x^n, n >= 1
  | { kind: 'over'; n: number } // 1/x^n
  | { kind: 'root'; m: number; k: number } // k-th root of x^m
  | { kind: 'overRoot'; m: number; k: number } // 1 / k-th root of x^m
  | { kind: 'powPow'; p: number; q: number } // (x^p)^q

interface OTerm {
  coef: number
  shape: Shape
}

const C = (coef: number): OTerm => ({ coef, shape: { kind: 'const' } })
const POW = (coef: number, n: number): OTerm => ({ coef, shape: { kind: 'pow', n } })
const OVER = (coef: number, n: number): OTerm => ({ coef, shape: { kind: 'over', n } })
const ROOT = (coef: number, m: number, k: number): OTerm => ({ coef, shape: { kind: 'root', m, k } })
const OVERROOT = (coef: number, m: number, k: number): OTerm => ({ coef, shape: { kind: 'overRoot', m, k } })
const POWPOW = (coef: number, p: number, q: number): OTerm => ({ coef, shape: { kind: 'powPow', p, q } })

function shapePow(s: Shape): Fraction {
  switch (s.kind) {
    case 'const':
      return fr(0)
    case 'pow':
      return fr(s.n)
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

/** The x^n form he writes before differentiating. */
const rewrite = (ts: readonly OTerm[]): Term[] => ts.map((t) => ({ coef: fr(t.coef), pow: shapePow(t.shape) }))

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
    case 'pow':
      return `${sign}${lead}x${s.n === 1 ? (showOne ? '^{1}' : '') : `^{${s.n}}`}`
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
    case 'pow':
      return `${c}*x**${s.n}`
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

/** Pairwise clearly different from each other and from `correct`. */
function allDifferent(correct: readonly Term[], wrongs: readonly (readonly Term[])[], range: readonly [number, number]): boolean {
  return wrongs.every((w, i) => farApart(w, correct, range) && wrongs.slice(0, i).every((o) => farApart(o, w, range)))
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
  /** rewrite back into fractions and roots */
  radical?: 'optional' | 'required' | 'none'
  /** false when the derivative is only a step (tangent problems) */
  final?: boolean
}

/** The power-rule part of every solution, in his order. */
function derivativeSteps(o: DerivStepOptions): SolutionStep[] {
  const { prime, terms } = o
  const deriv = D.correct(terms)
  const steps: SolutionStep[] = []
  const hasFactor = nonConst(terms).some((t) => !F(t.coef).abs().equals(1))
  const hasNeg = terms.some((t) => F(t.pow).sign() < 0)
  let text = 'Apply the power rule to each term: bring the $n$ in front of the $x$ and subtract 1 from the power.'
  if (hasFactor) text += ' Take each factor out and do the power rule inside the brackets.'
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
  const back = naturalPoly(deriv)
  const rewriteBack = o.radical !== 'none' && o.radical !== undefined && back !== poly(deriv)
  const done = rewriteBack || o.final === false ? '' : ' That’s our answer.'
  const bl = o.bracket ? bracketLine(deriv) : null
  if (bl) {
    steps.push({ text: simplifyText, math: `= ${bl}` })
    steps.push({ text: `A plus and a minus together become a minus.${done}`, math: `= ${poly(deriv)}` })
  } else {
    steps.push({ text: `${simplifyText}${done}`, math: `= ${poly(deriv)}` })
  }

  if (rewriteBack) {
    // Example 3 (whole powers): "put it in the same form we had originally";
    // Example 4 (half powers): "put it back into ... roots and fractions"
    const roots = deriv.some((t) => !F(t.pow).isInteger())
    const how = roots
      ? 'A negative power puts the term in the denominator (the number stays on top), the denominator of a fractional power is the root, and its numerator is the power inside.'
      : 'A negative power puts the term in the denominator, and the number stays on top.'
    steps.push({
      text:
        o.radical === 'required'
          ? `The question asks for radical form, so rewrite it back. ${how}`
          : roots
            ? `This is a full answer. If you want, put it back into roots and fractions. ${how}`
            : `This is a full answer. If you want, put it in the same form we had originally. ${how}`,
      math: `${prime} = ${back}`,
    })
  }
  return steps
}

// ---------------------------------------------------------------------------
// Misconception plumbing
// ---------------------------------------------------------------------------

interface Mistake<Id extends string> {
  id: Id
  terms: Term[]
}

/** Only mistakes that actually change the answer are kept. */
function applicable<Id extends string>(correct: readonly Term[], list: readonly Mistake<Id>[], range: readonly [number, number]): Mistake<Id>[] {
  const eq = same(range)
  return list.filter((m) => !eq(m.terms, correct))
}

function acceptMistakes<Id extends string>(
  correct: readonly Term[],
  list: readonly Mistake<Id>[],
  range: readonly [number, number],
  target: string | undefined,
  required: readonly Id[] = [],
): boolean {
  const kept = applicable(correct, list, range)
  if (!allDifferent(correct, kept.map((m) => m.terms), range)) return false
  if (target && list.some((m) => m.id === target) && !kept.some((m) => m.id === target)) return false
  return required.every((id) => kept.some((m) => m.id === id))
}

const exprMis = (id: string, info: MisconceptionInfo, ts: readonly Term[], spec: ExpressionAnswer): Misconception =>
  misconception(id, info, { ...spec, latex: poly(ts) })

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
// Skill 1: basic polynomial (Examples 1 and 2)
// ===========================================================================

const BASIC_ID = `${P}basic-polynomial`
const BASIC_MIS = ['kept-exponent', 'not-brought-down', 'coefficient-not-multiplied', 'constant-not-zero', 'x-zero-power-is-zero'] as const
type BasicMis = (typeof BASIC_MIS)[number]

function basicTerms(rng: Rng, d: Difficulty, target: BasicMis | undefined): OTerm[] {
  const s = () => (rng.bool(0.4) ? -1 : 1)
  let ts: OTerm[]
  if (d === 1) {
    // Example 1: f(x) = x^3 - x^2 + x (no numbers in front)
    const powers = sample(rng, [2, 3, 4, 5, 6], rng.bool(0.3) ? 3 : 2).sort((p, q) => q - p)
    ts = [...powers.map((n, i) => POW(i === 0 ? 1 : s(), n)), POW(s(), 1)]
    if (target === 'coefficient-not-multiplied') {
      const i = rng.int(0, 1)
      const t = ts[i] as OTerm
      t.coef = t.coef * rng.int(2, 6)
    }
    if (target === 'constant-not-zero' || rng.bool(0.25)) ts.push(C(rng.nonZeroInt(-9, 9)))
  } else if (d === 2) {
    // Example 2: y = 3x^2 + 5x + 12
    if (rng.bool(0.5)) {
      ts = [POW(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())]
    } else {
      ts = [POW(rng.int(2, 6), 3), POW(rng.int(2, 9) * s(), 2), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())]
    }
  } else {
    const n1 = rng.int(5, 7)
    const n2 = rng.int(3, n1 - 1)
    const unit = rng.bool(0.4)
    ts = [POW(rng.int(2, 6) * s(), n1), POW(rng.int(2, 9) * s(), n2)]
    if (rng.bool(0.6)) ts.push(POW(unit ? s() : rng.int(2, 9) * s(), 2))
    ts.push(POW(rng.int(2, 12) * s(), 1), C(rng.int(2, 20) * s()))
  }
  return ts
}

const BASIC_FALLBACK: Record<Difficulty, OTerm[]> = {
  1: [POW(1, 3), POW(-1, 2), POW(1, 1)],
  2: [POW(3, 2), POW(5, 1), C(12)],
  3: [POW(2, 5), POW(-4, 3), POW(7, 1), C(-9)],
}
// with a target that needs a feature the plain fallback lacks
const BASIC_FALLBACK_FULL: OTerm[] = [POW(2, 3), POW(-1, 2), POW(1, 1), C(4)]

function basicMistakes(ts: readonly Term[]): Mistake<BasicMis>[] {
  return [
    { id: 'kept-exponent', terms: D.kept(ts) },
    { id: 'not-brought-down', terms: D.notBrought(ts) },
    { id: 'coefficient-not-multiplied', terms: D.coefNot(ts) },
    { id: 'constant-not-zero', terms: D.constant(ts) },
    { id: 'x-zero-power-is-zero', terms: D.xZero(ts) },
  ]
}

function basicInfo(id: BasicMis, ts: readonly Term[], prime: string): MisconceptionInfo {
  const lead = nonConst(ts).find((t) => F(t.pow).compare(1) > 0) ?? (nonConst(ts)[0] as Term)
  const n = F(lead.pow)
  const factor = nonConst(ts).find((t) => !F(t.coef).abs().equals(1))
  const k = constsOf(ts)[0]
  const xt = ts.find((t) => F(t.pow).equals(1))
  switch (id) {
    case 'kept-exponent':
      return {
        label: 'Kept the same power',
        explanation: `You brought the ${n.toLatex()} down but kept the power. Subtract 1 from the power as well: $x^{${n.toLatex()}} \\to ${n.toLatex()}x^{${nMinusOne(n)}} = ${term(n, 'x', n.sub(1))}$.`,
      }
    case 'not-brought-down':
      return {
        label: 'Subtracted 1 but didn’t bring the power down',
        explanation: `The power rule has two moves: bring the $n$ in front of the $x$ **and** subtract 1 from the power. So $x^{${n.toLatex()}}$ becomes $${term(n, 'x', n.sub(1))}$, not just $${term(1, 'x', n.sub(1))}$.`,
      }
    case 'coefficient-not-multiplied': {
      const f = factor ?? lead
      const c = F(f.coef)
      const m = F(f.pow)
      return {
        label: 'Lost the factor in front',
        explanation: `Take the factor out, do the power rule in the brackets, then multiply it back in: $${term(c, 'x', m)} \\to ${c.toLatex()}\\left(${m.toLatex()}x^{${m.sub(1).toLatex()}}\\right) = ${term(c.mul(m), 'x', m.sub(1))}$.`,
      }
    }
    case 'constant-not-zero':
      return {
        label: 'Kept the constant',
        explanation: `$${num(k?.coef ?? 0)}$ is a constant: it has no variable attached, so it goes straight to $0$. Leave it out of $${prime}$.`,
      }
    case 'x-zero-power-is-zero': {
      const c = F(xt?.coef ?? 1)
      const cx = term(c, 'x', 1)
      return {
        label: 'Made the $x$ term disappear',
        explanation: `$${cx}$ has an invisible power of 1. Bring the 1 in front and subtract 1: $${c.abs().equals(1) ? `${c.sign() < 0 ? '-' : ''}1x^{0}` : `${c.toLatex()}\\left(1x^{0}\\right)`}$, and $x^{0} = 1$ (not 0), so it becomes $${num(c)}$.`,
      }
    }
  }
}

function generateBasic(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, BASIC_MIS)
  const needsFull = target === 'coefficient-not-multiplied' || target === 'constant-not-zero'
  const orig = generateUntil(
    () => basicTerms(rng, d, target),
    (cand) => {
      const ts = rewrite(cand)
      return acceptMistakes(D.correct(ts), basicMistakes(ts), ALL, target)
    },
    { fallback: () => (needsFull && d === 1 ? BASIC_FALLBACK_FULL : BASIC_FALLBACK[d]) },
  )
  const name = d === 2 && rng.bool(0.5) ? 'y' : rng.pick(['f', 'g'])
  const lhs = name === 'y' ? 'y' : `${name}(x)`
  const prime = fnPrime(name)
  const ts = rewrite(orig)
  const deriv = D.correct(ts)
  const spec = expressionAnswer(poly(deriv), { prefixLatex: `${prime} =`, sampleRange: ALL })
  const mistakes = applicable(deriv, basicMistakes(ts), ALL)
  const unitX = orig.some((t) => t.shape.kind === 'pow' && t.shape.n === 1 && Math.abs(t.coef) === 1)

  const steps: SolutionStep[] = [
    {
      text: `There are ${ts.length} terms. We use the power rule $x^{n} \\to nx^{n-1}$ on each term, one time for each, keeping the signs between them.${
        orig.some((t) => t.shape.kind === 'pow' && t.shape.n === 1) ? ' The $x$ term has an invisible power of 1: $x = x^{1}$.' : ''
      }`,
      math: `${lhs} = ${natural(orig, true)}`,
    },
    ...derivativeSteps({ prime, terms: ts, simplifiedLine: true, unitLine: unitX, radical: 'none' }),
  ]

  const video =
    target === 'constant-not-zero'
      ? V.ex2Constant
      : target === 'x-zero-power-is-zero'
        ? V.zeroPower
        : target === 'coefficient-not-multiplied' || (d > 1 && target === undefined)
          ? V.ex2Factor
          : V.ex1BringDown

  return build(BASIC_ID, opts, {
    stem: `Let $${lhs} = ${natural(orig)}$.`,
    parts: [
      {
        id: 'a',
        prompt: `Find $${prime}$.`,
        answer: spec,
        misconceptions: mistakes.map((m) => exprMis(m.id, basicInfo(m.id, ts, prime), m.terms, spec)),
        steps,
      },
    ],
    hint: 'Bring the $n$ in front of the $x$ and subtract 1 from the power. A constant goes straight to $0$.',
    video,
    estSeconds: d === 1 ? 60 : d === 2 ? 75 : 90,
    category: 'KU',
    marks: 2,
    meta: { var: 'x', f: symOriginal(orig), answer: symTerms(deriv), answerPart: 'a' },
  })
}

const basicPolynomial: Skill = {
  id: BASIC_ID,
  title: 'Power rule on polynomials',
  description: 'Differentiate sums of powers of x, with numbers in front and constants (Examples 1 and 2).',
  lessonId: LESSON_ID,
  misconceptionIds: [...BASIC_MIS],
  generate: generateBasic,
}

// ===========================================================================
// Shared: rewriting choices (negative exponents, roots, mixed)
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

const asIs = (t: OTerm): Term => ({ coef: fr(t.coef), pow: shapePow(t.shape) })

/** True when every choice label differs (so the rewrite choices are unambiguous). */
function choiceLabels(items: readonly { latex: string }[]): boolean {
  return new Set(items.map((i) => i.latex)).size === items.length
}

// ===========================================================================
// Skill 2: negative exponents (Example 3)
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
] as const
type NegMis = (typeof NEG_MIS)[number]
const NEG_REWRITE_MIS = ['rewrite-positive-power', 'rewrite-moved-coefficient', 'rewrite-negated-coefficient'] as const

function negTerms(rng: Rng, d: Difficulty): OTerm[] {
  const s = () => (rng.bool(0.35) ? -1 : 1)
  if (d === 1) {
    const power = POW(rng.int(2, 6) * s(), rng.int(2, 4))
    const over = OVER(rng.int(2, 9) * s(), rng.int(1, 3))
    return rng.bool(0.6) ? [power, over] : [over, power]
  }
  if (d === 2) {
    // Example 3: h(x) = 6/x^2 - 4/x^3
    const [n1, n2] = sample(rng, [1, 2, 3, 4], 2).sort((a, b) => a - b) as [number, number]
    return [OVER(rng.int(2, 9) * (rng.bool(0.2) ? -1 : 1), n1), OVER(rng.int(2, 9) * s(), n2)]
  }
  const [n1, n2] = sample(rng, [1, 2, 3, 4, 5], 2).sort((a, b) => a - b) as [number, number]
  const ts: OTerm[] = [POW(rng.int(2, 6) * s(), rng.int(2, 3)), OVER(rng.int(2, 12) * s(), n1), OVER(rng.int(2, 12) * s(), n2)]
  if (rng.bool(0.5)) ts.push(C(rng.int(2, 15) * s()))
  return ts
}

const NEG_FALLBACK: Record<Difficulty, OTerm[]> = {
  1: [POW(4, 3), OVER(5, 2)],
  2: [OVER(6, 2), OVER(-4, 3)],
  3: [POW(2, 3), OVER(6, 2), OVER(-4, 3), C(7)],
}

const negPositive: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(t.coef), pow: fr(t.shape.n) } : asIs(t))
const negNegated: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(-t.coef), pow: fr(t.shape.n) } : asIs(t))
const negMovedTerms: Rewriter = (t) => (t.shape.kind === 'over' ? { coef: fr(1, t.coef), pow: fr(-t.shape.n) } : asIs(t))
const negMovedLatex: Rewriter = (t) =>
  t.shape.kind === 'over' ? `${t.coef < 0 ? '-' : ''}${Math.abs(t.coef)}^{-1}x^{-${t.shape.n}}` : term(t.coef, 'x', shapePow(t.shape))

function negRewrites(orig: readonly OTerm[]) {
  const moved = rewriteWith(orig, negMovedTerms)
  return {
    correct: rewriteWith(orig, asIs),
    'rewrite-positive-power': rewriteWith(orig, negPositive),
    'rewrite-moved-coefficient': { terms: moved.terms, latex: rewriteWith(orig, negMovedLatex).latex },
    'rewrite-negated-coefficient': rewriteWith(orig, negNegated),
  }
}

function negMistakes(orig: readonly OTerm[]): Mistake<NegMis>[] {
  const rw = negRewrites(orig)
  const ts = rw.correct.terms
  return [
    { id: 'rewrite-positive-power', terms: D.correct(rw['rewrite-positive-power'].terms) },
    { id: 'rewrite-moved-coefficient', terms: D.correct(rw['rewrite-moved-coefficient'].terms) },
    { id: 'rewrite-negated-coefficient', terms: D.correct(rw['rewrite-negated-coefficient'].terms) },
    { id: 'neg-exponent-plus-one', terms: D.plusOne(ts) },
    { id: 'dropped-negative-n', terms: D.dropNegN(ts) },
    { id: 'kept-exponent', terms: D.kept(ts) },
    { id: 'coefficient-not-multiplied', terms: D.coefNot(ts) },
  ]
}

function negInfo(id: NegMis, orig: readonly OTerm[]): MisconceptionInfo {
  const over = orig.find((t) => t.shape.kind === 'over') as OTerm
  const n = (over.shape as { n: number }).n
  const c = over.coef
  const nat = natTerm({ coef: Math.abs(c), shape: over.shape })
  const good = term(Math.abs(c), 'x', -n)
  const nn = fr(-n)
  switch (id) {
    case 'rewrite-positive-power':
      return {
        label: 'Moved the power up without making it negative',
        explanation: `Moving $x${n === 1 ? '' : `^{${n}}`}$ from the bottom to the top changes the sign of its power: $\\frac{1}{x^{n}} = x^{-n}$. So $${nat} = ${good}$, not $${term(Math.abs(c), 'x', n)}$.`,
      }
    case 'rewrite-moved-coefficient':
      return {
        label: 'Moved the number up too',
        explanation: `Only the $x$ part moves. The ${Math.abs(c)} is already on top, so it stays as it is: $${nat} = ${good}$, not $${Math.abs(c)}^{-1}x^{-${n}}$.`,
      }
    case 'rewrite-negated-coefficient':
      return {
        label: 'Put the negative on the number instead of the power',
        explanation: `The negative goes on the power, not on the number in front: $${nat} = ${good}$. The term keeps its sign.`,
      }
    case 'neg-exponent-plus-one':
      return {
        label: `Worked out $${nn.toLatex()} - 1$ as $${nn.add(1).toLatex()}$`,
        explanation: `With a negative power, $n$ is the negative number itself, and subtracting 1 makes it more negative: $${nn.toLatex()} - 1 = ${nn.sub(1).toLatex()}$.`,
      }
    case 'dropped-negative-n':
      return {
        label: 'Brought the power down without its negative sign',
        explanation: `Here $n = ${nn.toLatex()}$, so bring down $${nn.toLatex()}$ with its sign: $${c}\\left(${nn.toLatex()}x^{${nMinusOne(nn)}}\\right) = ${term(nn.mul(c), 'x', nn.sub(1))}$.`,
      }
    case 'kept-exponent':
      return {
        label: 'Kept the same power',
        explanation: `You brought the $${nn.toLatex()}$ down but kept the power. Subtract 1 from it too: $${nn.toLatex()} - 1 = ${nn.sub(1).toLatex()}$, so $x^{${nn.toLatex()}} \\to ${term(nn, 'x', nn.sub(1))}$.`,
      }
    case 'coefficient-not-multiplied':
      return {
        label: 'Lost the factor in front',
        explanation: `Take the $${c}$ out, do the power rule in the brackets, then multiply it back in: $${c}\\left(${nn.toLatex()}x^{${nn.sub(1).toLatex()}}\\right) = ${term(nn.mul(c), 'x', nn.sub(1))}$.`,
      }
  }
}

function generateNeg(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, NEG_MIS)
  const orig = generateUntil(
    () => negTerms(rng, d),
    (cand) => {
      const rw = negRewrites(cand)
      if (!choiceLabels(Object.values(rw))) return false
      const ts = rw.correct.terms
      // every catalogued mistake must change the answer (so all are always shown)
      return acceptMistakes(D.correct(ts), negMistakes(cand), POS, target, NEG_MIS)
    },
    { fallback: () => NEG_FALLBACK[d] },
  )
  const name = rng.pick(['h', 'f'])
  const lhs = `${name}(x)`
  const prime = fnPrime(name)
  const rw = negRewrites(orig)
  const ts = rw.correct.terms
  const deriv = D.correct(ts)
  const spec = expressionAnswer(poly(deriv), { prefixLatex: `${prime} =`, sampleRange: POS })
  const overs = orig.filter((t) => t.shape.kind === 'over')

  const choiceAnswer: ChoiceAnswer = {
    kind: 'choice',
    choices: choiceShuffle(rng, [
      { label: `$${lhs} = ${rw.correct.latex}$`, correct: true },
      ...NEG_REWRITE_MIS.map((id) => ({ label: `$${lhs} = ${rw[id].latex}$`, misconceptionId: id })),
    ]),
  }
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Before using the power rule, rewrite $${lhs}$ so every term is a number times a power of $x$. Which is correct?`,
    answer: choiceAnswer,
    misconceptions: NEG_REWRITE_MIS.map((id) => misconception(id, negInfo(id, orig))),
    steps: [
      {
        text: `Before we take $${prime}$, change how $${lhs}$ looks so each term has the form $x^{n}$. Since $\\frac{1}{x^{n}}$ is the same as $x^{-n}$, a power in the bottom moves to the top and becomes negative. The number in front stays on top.`,
        math: '\\frac{1}{x^{n}} = x^{-n}',
      },
      {
        text: `So ${listText(overs.map((t) => `$${natTerm({ coef: Math.abs(t.coef), shape: t.shape })} = ${term(Math.abs(t.coef), 'x', shapePow(t.shape))}$`))}.`,
        math: `${lhs} = ${rw.correct.latex}`,
      },
    ],
  }
  const mistakes = applicable(deriv, negMistakes(orig), POS)
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find $${prime}$.`,
    answer: spec,
    misconceptions: mistakes.map((m) => exprMis(m.id, negInfo(m.id, orig), m.terms, spec)),
    steps: [
      { text: 'Start from the rewritten form. Now every term looks like $x^{n}$, so the power rule applies.', math: `${lhs} = ${rw.correct.latex}` },
      ...derivativeSteps({ prime, terms: ts, radical: 'optional' }),
    ],
  }

  const video =
    target === 'neg-exponent-plus-one' || target === 'dropped-negative-n'
      ? V.ex3NegN
      : target === 'kept-exponent' || target === 'coefficient-not-multiplied'
        ? V.ex3PowerRule
        : V.ex3Identity

  return build(NEG_ID, opts, {
    stem: `Let $${lhs} = ${natural(orig)}$.`,
    parts: [partA, partB],
    hint: 'Rewrite first: $\\frac{1}{x^{n}} = x^{-n}$ and the number stays on top. Then bring the $n$ down and subtract 1: $-2 - 1 = -3$.',
    video,
    estSeconds: d === 1 ? 90 : d === 2 ? 110 : 130,
    category: 'KU',
    marks: 2,
    meta: { var: 'x', positive: true, f: symOriginal(orig), rewritten: symTerms(ts), answer: symTerms(deriv), answerPart: 'b' },
  })
}

const negativeExponents: Skill = {
  id: NEG_ID,
  title: 'Power rule with negative exponents',
  description: 'Rewrite a/xⁿ as ax⁻ⁿ, then differentiate (Example 3).',
  lessonId: LESSON_ID,
  misconceptionIds: [...NEG_MIS],
  generate: generateNeg,
}

// ===========================================================================
// Skill 3: square roots (Example 4)
// ===========================================================================

const ROOT_ID = `${P}roots`
const ROOT_MIS = [
  'root-as-power-two',
  'rewrite-positive-power',
  'coefficient-inside-root',
  'not-brought-down',
  'kept-exponent',
  'fraction-minus-one-numerator',
  'neg-exponent-plus-one',
  'dropped-negative-exponent',
  'coefficient-not-multiplied',
] as const
type RootMis = (typeof ROOT_MIS)[number]
const ROOT_REWRITE_MIS = ['root-as-power-two', 'rewrite-positive-power', 'coefficient-inside-root'] as const
const ROOT_DERIV_MIS = [
  'root-as-power-two',
  'rewrite-positive-power',
  'not-brought-down',
  'kept-exponent',
  'fraction-minus-one-numerator',
  'neg-exponent-plus-one',
  'dropped-negative-exponent',
  'coefficient-not-multiplied',
] as const

function rootTerms(rng: Rng, d: Difficulty): OTerm[] {
  // Example 4: g(x) = 3√x + 2/√x. Coefficients up to 12 (and, at difficulty 1, either
  // order) so practice and review rarely repeat a question.
  const a = rng.int(2, 12)
  const b = rng.int(2, 12) * (rng.bool(0.35) ? -1 : 1)
  const ts: OTerm[] = [ROOT(a, 1, 2), OVERROOT(b, 1, 2)]
  if (d === 1) return rng.bool(0.3) ? [ts[1] as OTerm, ts[0] as OTerm] : ts
  const s = () => (rng.bool(0.4) ? -1 : 1)
  if (d === 2) {
    ts.push(rng.bool(0.5) ? POW(rng.int(2, 9) * s(), 1) : C(rng.int(2, 15) * s()))
    return ts
  }
  ts.push(rng.bool(0.5) ? POW(rng.int(2, 5) * s(), 3) : POW(rng.int(2, 9) * s(), 1))
  if (rng.bool(0.5)) ts.push(C(rng.int(2, 15) * s()))
  return ts
}

const ROOT_FALLBACK: Record<Difficulty, OTerm[]> = {
  1: [ROOT(3, 1, 2), OVERROOT(2, 1, 2)],
  2: [ROOT(3, 1, 2), OVERROOT(2, 1, 2), POW(-5, 1)],
  3: [ROOT(4, 1, 2), OVERROOT(-6, 1, 2), POW(2, 3), C(7)],
}

const rootTwo: Rewriter = (t) =>
  t.shape.kind === 'root' ? { coef: fr(t.coef), pow: fr(2) } : t.shape.kind === 'overRoot' ? { coef: fr(t.coef), pow: fr(-2) } : asIs(t)
const rootPositive: Rewriter = (t) => (t.shape.kind === 'overRoot' ? { coef: fr(t.coef), pow: fr(1, 2) } : asIs(t))
const rootInsideLatex: Rewriter = (t) =>
  t.shape.kind === 'root' ? `${t.coef < 0 ? '-' : ''}\\left(${Math.abs(t.coef)}x\\right)^{\\frac{1}{2}}` : term(t.coef, 'x', shapePow(t.shape))

function rootRewrites(orig: readonly OTerm[]) {
  return {
    correct: rewriteWith(orig, asIs),
    'root-as-power-two': rewriteWith(orig, rootTwo),
    'rewrite-positive-power': rewriteWith(orig, rootPositive),
    'coefficient-inside-root': rewriteWith(orig, rootInsideLatex),
  }
}

function rootMistakes(orig: readonly OTerm[]): Mistake<RootMis>[] {
  const rw = rootRewrites(orig)
  const ts = rw.correct.terms
  return [
    { id: 'root-as-power-two', terms: D.correct(rw['root-as-power-two'].terms) },
    { id: 'rewrite-positive-power', terms: combineLikeTerms(D.correct(rw['rewrite-positive-power'].terms)) },
    { id: 'not-brought-down', terms: D.notBrought(ts) },
    { id: 'kept-exponent', terms: D.kept(ts) },
    { id: 'fraction-minus-one-numerator', terms: combineLikeTerms(D.numeratorOnly(ts)) },
    { id: 'neg-exponent-plus-one', terms: combineLikeTerms(D.plusOne(ts)) },
    { id: 'dropped-negative-exponent', terms: combineLikeTerms(D.dropNegExp(ts)) },
    { id: 'coefficient-not-multiplied', terms: combineLikeTerms(D.coefNot(ts)) },
  ]
}

function rootInfo(id: RootMis, orig: readonly OTerm[]): MisconceptionInfo {
  const a = (orig.find((t) => t.shape.kind === 'root') as OTerm).coef
  const b = (orig.find((t) => t.shape.kind === 'overRoot') as OTerm).coef
  const ab = Math.abs(b)
  const half = fr(1, 2)
  switch (id) {
    case 'root-as-power-two':
      return {
        label: 'Wrote $\\sqrt{x}$ as $x^{2}$',
        explanation:
          'A square root is the power $\\frac{1}{2}$, not 2: taking something to the $\\frac{1}{2}$ power is the same as taking its square root, so $\\sqrt{x} = x^{\\frac{1}{2}}$ and $\\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$.',
      }
    case 'rewrite-positive-power':
      return {
        label: 'Moved $\\sqrt{x}$ up without making the power negative',
        explanation: `$\\frac{${ab}}{\\sqrt{x}} = \\frac{${ab}}{x^{\\frac{1}{2}}}$, and a power in the bottom becomes negative when it moves to the top: $${ab}x^{-\\frac{1}{2}}$, not $${ab}x^{\\frac{1}{2}}$.`,
      }
    case 'coefficient-inside-root':
      return {
        label: 'Put the number inside the root',
        explanation: `In $${a}\\sqrt{x}$ only the $x$ is under the root, so the ${a} stays in front: $${a}x^{\\frac{1}{2}}$. $\\left(${a}x\\right)^{\\frac{1}{2}}$ would mean $\\sqrt{${a}x}$.`,
      }
    case 'not-brought-down':
      return {
        label: 'Subtracted 1 but didn’t bring the power down',
        explanation: `The $\\frac{1}{2}$ gets shifted down in front as well: $${a}\\left(\\frac{1}{2}x^{\\frac{1}{2}-1}\\right) = ${term(half.mul(a), 'x', fr(-1, 2))}$. Without it you get $\\frac{${a}}{\\sqrt{x}}$, which is twice too big.`,
      }
    case 'kept-exponent':
      return {
        label: 'Kept the same power',
        explanation: 'The power gets shifted down **and** we subtract 1 from it: $\\frac{1}{2} - 1 = -\\frac{1}{2}$ and $-\\frac{1}{2} - 1 = -\\frac{3}{2}$.',
      }
    case 'fraction-minus-one-numerator':
      return {
        label: 'Subtracted 1 from the top of the fraction only',
        explanation: 'Write 1 as $\\frac{2}{2}$ before subtracting: $\\frac{1}{2} - \\frac{2}{2} = -\\frac{1}{2}$ and $-\\frac{1}{2} - \\frac{2}{2} = -\\frac{3}{2}$.',
      }
    case 'neg-exponent-plus-one':
      return {
        label: 'Worked out $-\\frac{1}{2} - 1$ as $\\frac{1}{2}$',
        explanation: 'Subtracting 1 from a negative power makes it more negative: $-\\frac{1}{2} - 1 = -\\frac{3}{2}$.',
      }
    case 'dropped-negative-exponent':
      return {
        label: 'Lost the negative in the new power',
        explanation:
          'Both new powers are negative: $\\frac{1}{2} - 1 = -\\frac{1}{2}$ and $-\\frac{1}{2} - 1 = -\\frac{3}{2}$. Keep the negative sign (the teacher fixes this same slip on the board in Example 5).',
      }
    case 'coefficient-not-multiplied':
      return {
        label: 'Lost the factor in front',
        explanation: `Take the ${a} out, do the power rule in the brackets, then multiply it back in: $${a}\\left(\\frac{1}{2}x^{-\\frac{1}{2}}\\right) = ${term(half.mul(a), 'x', fr(-1, 2))}$, and $${b}\\left(-\\frac{1}{2}x^{-\\frac{3}{2}}\\right) = ${term(half.mul(-b), 'x', fr(-3, 2))}$.`,
      }
  }
}

/** His intermediate line: g(x) = 3x^{1/2} + \frac{2}{x^{1/2}}. */
function rootHalfLine(orig: readonly OTerm[]): string {
  return joinTerms(
    orig.map((t) => {
      if (t.shape.kind === 'root') return term(t.coef, 'x', fr(1, 2))
      if (t.shape.kind === 'overRoot') return `${t.coef < 0 ? '-' : ''}\\frac{${Math.abs(t.coef)}}{x^{\\frac{1}{2}}}`
      return natTerm(t)
    }),
  )
}

function generateRoots(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, ROOT_MIS)
  const orig = generateUntil(
    () => rootTerms(rng, d),
    (cand) => {
      const rw = rootRewrites(cand)
      if (!choiceLabels(Object.values(rw))) return false
      const a = (cand[0] as OTerm).coef
      const b = (cand[1] as OTerm).coef
      if (a + b === 0) return false
      const ts = rw.correct.terms
      return acceptMistakes(D.correct(ts), rootMistakes(cand), POS, target, ROOT_DERIV_MIS)
    },
    { fallback: () => ROOT_FALLBACK[d] },
  )
  const lhs = 'g(x)'
  const prime = "g'(x)"
  const rw = rootRewrites(orig)
  const ts = rw.correct.terms
  const deriv = D.correct(ts)
  const radical = d === 3
  const spec = expressionAnswer(radical ? naturalPoly(deriv) : poly(deriv), { prefixLatex: `${prime} =`, sampleRange: POS })

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Before using the power rule, rewrite $${lhs}$ so every term is a number times a power of $x$. Which is correct?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$${lhs} = ${rw.correct.latex}$`, correct: true },
        ...ROOT_REWRITE_MIS.map((id) => ({ label: `$${lhs} = ${rw[id].latex}$`, misconceptionId: id })),
      ]),
    },
    misconceptions: ROOT_REWRITE_MIS.map((id) => misconception(id, rootInfo(id, orig))),
    steps: [
      {
        text: 'Before we apply the power rule, put the $x$’s in a form that matches $x^{n}$. Taking something to the $\\frac{1}{2}$ power is the same as taking its square root, so $\\sqrt{x} = x^{\\frac{1}{2}}$. The number in front stays in front.',
        math: `${lhs} = ${rootHalfLine(orig)}`,
      },
      {
        text: 'Just like the last example, a power in the bottom can be made negative and put back on top.',
        math: `${lhs} = ${rw.correct.latex}`,
      },
    ],
  }
  const mistakes = applicable(deriv, rootMistakes(orig), POS)
  const partB: ProblemPart = {
    id: 'b',
    prompt: radical
      ? `Find $${prime}$ and write it back in radical form, with roots and no negative exponents, the way a test would ask. (Any equivalent form is marked correct here, but practise the radical form.)`
      : `Find $${prime}$.`,
    answer: spec,
    misconceptions: mistakes.map((m) => exprMis(m.id, rootInfo(m.id, orig), m.terms, spec)),
    steps: [
      { text: 'Start from the rewritten form, which matches $x^{n}$.', math: `${lhs} = ${rw.correct.latex}` },
      ...derivativeSteps({ prime, terms: ts, radical: radical ? 'required' : 'optional' }),
    ],
  }

  const derivTarget = target !== undefined && !(ROOT_REWRITE_MIS as readonly string[]).includes(target)
  // the dropped-negative explanation points at his Example 5 fix, so link there
  const video =
    target === 'dropped-negative-exponent' ? V.ex5KeepNegative : radical && !target ? V.ex4Back : derivTarget ? V.ex4PowerRule : V.ex4Rewrite

  return build(ROOT_ID, opts, {
    stem: `Let $${lhs} = ${natural(orig)}$.`,
    parts: [partA, partB],
    hint: 'Rewrite first: $\\sqrt{x} = x^{\\frac{1}{2}}$ and $\\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$. Then $\\frac{1}{2} - 1 = -\\frac{1}{2}$.',
    video,
    estSeconds: d === 1 ? 110 : d === 2 ? 130 : 150,
    category: 'KU',
    marks: radical ? 3 : 2,
    meta: { var: 'x', positive: true, f: symOriginal(orig), rewritten: symTerms(ts), answer: symTerms(deriv), answerPart: 'b', radical },
  })
}

const roots: Skill = {
  id: ROOT_ID,
  title: 'Power rule with square roots',
  description: 'Rewrite √x and 1/√x as powers of x, differentiate, and rewrite back (Example 4).',
  lessonId: LESSON_ID,
  misconceptionIds: [...ROOT_MIS],
  generate: generateRoots,
}

// ===========================================================================
// Skill 4: mixed rewriting (Example 5)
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
] as const
type MixMis = (typeof MIX_MIS)[number]
const MIX_REWRITE_MIS = ['power-of-power-added', 'root-power-inverted', 'rewrite-positive-power'] as const

/**
 * (p, q) for (x^p)^q: Example 5 is (4, 3). p·q stays at most 12, as in his example, and never
 * equals p + q. (Powers of 15 or 16 swamp the root term on the sample range, so the checker
 * could not tell the root-term mistakes apart; those pairs were never accepted.)
 */
const POWPOW_PAIRS: Record<Difficulty, [number, number][]> = {
  1: [
    [2, 3],
    [3, 2],
  ],
  2: [
    [2, 3],
    [3, 2],
    [2, 4],
    [4, 2],
    [3, 3],
    [4, 3],
    [3, 4],
    [5, 2],
    [2, 5],
  ],
  3: [
    [4, 3],
    [3, 4],
    [6, 2],
    [2, 6],
    [5, 2],
    [2, 5],
  ],
}

function mixTerms(rng: Rng, d: Difficulty): OTerm[] {
  const s = () => (rng.bool(0.3) ? -1 : 1)
  const [p, q] = rng.pick(POWPOW_PAIRS[d])
  const m = d === 1 ? rng.pick([1, 2]) : d === 2 ? rng.pick([1, 2, 4, 5]) : rng.pick([2, 4, 5, 7])
  const ts: OTerm[] = [POWPOW(rng.int(2, d === 1 ? 5 : 9), p, q), OVERROOT(3 * rng.int(1, 4) * s(), m, 3)]
  if (d === 3 && rng.bool(0.5)) ts.push(POW(rng.int(2, 9) * s(), 1))
  ts.push(C(rng.int(2, 20) * s()))
  return ts
}

const MIX_FALLBACK: Record<Difficulty, OTerm[]> = {
  1: [POWPOW(2, 2, 3), OVERROOT(6, 1, 3), C(5)],
  2: [POWPOW(9, 4, 3), OVERROOT(9, 2, 3), C(13)],
  3: [POWPOW(9, 4, 3), OVERROOT(-6, 4, 3), POW(5, 1), C(13)],
}

const mixAdded: Rewriter = (t) => (t.shape.kind === 'powPow' ? { coef: fr(t.coef), pow: fr(t.shape.p + t.shape.q) } : asIs(t))
const mixInverted: Rewriter = (t) => (t.shape.kind === 'overRoot' ? { coef: fr(t.coef), pow: fr(-t.shape.k, t.shape.m) } : asIs(t))
const mixPositive: Rewriter = (t) => (t.shape.kind === 'overRoot' ? { coef: fr(t.coef), pow: fr(t.shape.m, t.shape.k) } : asIs(t))

function mixRewrites(orig: readonly OTerm[]) {
  return {
    correct: rewriteWith(orig, asIs),
    'power-of-power-added': rewriteWith(orig, mixAdded),
    'root-power-inverted': rewriteWith(orig, mixInverted),
    'rewrite-positive-power': rewriteWith(orig, mixPositive),
  }
}

function mixMistakes(orig: readonly OTerm[]): Mistake<MixMis>[] {
  const rw = mixRewrites(orig)
  const ts = rw.correct.terms
  return [
    { id: 'power-of-power-added', terms: D.correct(rw['power-of-power-added'].terms) },
    { id: 'root-power-inverted', terms: D.correct(rw['root-power-inverted'].terms) },
    { id: 'rewrite-positive-power', terms: D.correct(rw['rewrite-positive-power'].terms) },
    { id: 'dropped-negative-exponent', terms: D.dropNegExp(ts) },
    { id: 'neg-exponent-plus-one', terms: D.plusOne(ts) },
    { id: 'constant-not-zero', terms: D.constant(ts) },
    { id: 'coefficient-not-multiplied', terms: D.coefNot(ts) },
  ]
}

function mixInfo(id: MixMis, orig: readonly OTerm[]): MisconceptionInfo {
  const pp = orig.find((t) => t.shape.kind === 'powPow') as OTerm
  const { p, q } = pp.shape as { p: number; q: number }
  const rt = orig.find((t) => t.shape.kind === 'overRoot') as OTerm
  const { m } = rt.shape as { m: number }
  const b = rt.coef
  const n = fr(-m, 3)
  const k = orig.find((t) => t.shape.kind === 'const') as OTerm
  const rootNat = natTerm({ coef: Math.abs(b), shape: rt.shape })
  const rootGood = term(Math.abs(b), 'x', n)
  switch (id) {
    case 'power-of-power-added':
      return {
        label: 'Added the powers in $(x^{a})^{b}$',
        explanation: `A power of a power multiplies the powers: $(x^{a})^{b} = x^{a \\cdot b}$, so $\\left(x^{${p}}\\right)^{${q}} = x^{${p * q}}$, not $x^{${p + q}}$.`,
      }
    case 'root-power-inverted':
      return {
        label: 'Flipped the fraction when rewriting the root',
        explanation: `The power inside the root is the numerator and the 3 from the cube root is the denominator: $${rootLatex(m, 3)} = x^{\\frac{${m}}{3}}$. So $${rootNat} = ${rootGood}$.`,
      }
    case 'rewrite-positive-power':
      return {
        label: 'Forgot the negative for the root in the denominator',
        explanation: `The $x$ is in the denominator, so it has to be a negative power: $${rootNat} = ${rootGood}$.`,
      }
    case 'dropped-negative-exponent':
      return {
        label: `Wrote $${n.toLatex()} - 1$ as $${n.sub(1).neg().toLatex()}$`,
        explanation: `$${n.toLatex()} - 1 = ${n.sub(1).toLatex()}$: keep the negative. This is the slip the teacher catches on the board in Example 5 ("there should have been negative here").`,
      }
    case 'neg-exponent-plus-one':
      return {
        label: `Worked out $${n.toLatex()} - 1$ as $${n.add(1).toLatex()}$`,
        explanation: `Subtracting 1 makes a negative power more negative. Write 1 as $\\frac{3}{3}$: $${n.toLatex()} - \\frac{3}{3} = ${n.sub(1).toLatex()}$.`,
      }
    case 'constant-not-zero':
      return {
        label: 'Kept the constant',
        explanation: `$${k.coef}$ is a constant, and constants always go to $0$ when we take their derivative.`,
      }
    case 'coefficient-not-multiplied': {
      const ppc = pp.coef
      return {
        label: 'Didn’t multiply the factors back in',
        explanation: `Expand each bracket: $${ppc}\\left(${p * q}x^{${p * q - 1}}\\right) = ${term(ppc * p * q, 'x', p * q - 1)}$ and $${b}\\left(${n.toLatex()}x^{${n.sub(1).toLatex()}}\\right) = ${term(n.mul(b), 'x', n.sub(1))}$.`,
      }
    }
  }
}

function generateMixed(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, MIX_MIS)
  const orig = generateUntil(
    () => mixTerms(rng, d),
    (cand) => {
      const rw = mixRewrites(cand)
      if (!choiceLabels(Object.values(rw))) return false
      return acceptMistakes(D.correct(rw.correct.terms), mixMistakes(cand), MIX_RANGE, target, MIX_MIS)
    },
    { fallback: () => MIX_FALLBACK[d] },
  )
  const lhs = 'f(x)'
  const prime = "f'(x)"
  const rw = mixRewrites(orig)
  const ts = rw.correct.terms
  const deriv = D.correct(ts)
  const radical = d === 3
  const spec = expressionAnswer(radical ? naturalPoly(deriv) : poly(deriv), { prefixLatex: `${prime} =`, sampleRange: MIX_RANGE })
  const pp = orig.find((t) => t.shape.kind === 'powPow') as OTerm
  const { p, q } = pp.shape as { p: number; q: number }
  const rt = orig.find((t) => t.shape.kind === 'overRoot') as OTerm
  const { m } = rt.shape as { m: number }

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Before using the power rule, rewrite $${lhs}$ so every term is in the form of a number times $x^{n}$. Which is correct?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$${lhs} = ${rw.correct.latex}$`, correct: true },
        ...MIX_REWRITE_MIS.map((id) => ({ label: `$${lhs} = ${rw[id].latex}$`, misconceptionId: id })),
      ]),
    },
    misconceptions: MIX_REWRITE_MIS.map((id) => misconception(id, mixInfo(id, orig))),
    steps: [
      {
        text: 'We have to put each term into the form $x^{n}$ before we start applying the power rule. First term: a power of a power, $(x^{a})^{b} = x^{a \\cdot b}$, so multiply the powers and keep the number in front.',
        math: `${natTerm(pp)} = ${coefLead(pp.coef)}x^{${p} \\cdot ${q}} = ${term(pp.coef, 'x', p * q)}`,
      },
      {
        text: `Second term: take the ${Math.abs(rt.coef)} in front out. The $x$ is in the denominator, so it has to be a negative power. ${
          m === 2
            ? 'The square is the numerator of the power'
            : m === 1
              ? 'The $x$ inside has a power of 1, so the numerator of the power is 1'
              : `The power inside, ${m}, is the numerator of the power`
        }, and the 3 from the cube root is the denominator.`,
        math: `${natTerm({ coef: Math.abs(rt.coef), shape: rt.shape })} = ${term(Math.abs(rt.coef), 'x', fr(-m, 3))}`,
      },
      {
        text: 'Keep the constant as it is, and put it all together.',
        math: `${lhs} = ${rw.correct.latex}`,
      },
    ],
  }
  const mistakes = applicable(deriv, mixMistakes(orig), MIX_RANGE)
  const partB: ProblemPart = {
    id: 'b',
    prompt: radical
      ? `Find $${prime}$ and write it back in radical form, with roots and no negative exponents. (Any equivalent form is marked correct here, but practise the radical form.)`
      : `Find $${prime}$.`,
    answer: spec,
    misconceptions: mistakes.map((mm) => exprMis(mm.id, mixInfo(mm.id, orig), mm.terms, spec)),
    steps: [
      { text: 'Start from the rewritten form.', math: `${lhs} = ${rw.correct.latex}` },
      ...derivativeSteps({ prime, terms: ts, simplifiedLine: true, bracket: true, radical: radical ? 'required' : 'optional' }),
    ],
  }

  const video =
    target === 'power-of-power-added'
      ? V.ex5PowPow
      : target === 'root-power-inverted' || target === 'rewrite-positive-power'
        ? V.ex5Root
        : target === 'dropped-negative-exponent' || target === 'neg-exponent-plus-one'
          ? V.ex5KeepNegative
          : target === 'constant-not-zero'
            ? V.ex5Constant
            : target === 'coefficient-not-multiplied'
              ? V.ex5Expand
              : radical
                ? V.ex5Back
                : V.ex5Start

  return build(MIX_ID, opts, {
    stem: `Let $${lhs} = ${natural(orig)}$.`,
    parts: [partA, partB],
    hint: 'Rewrite each term first: $(x^{a})^{b} = x^{ab}$ and $\\frac{1}{\\sqrt[3]{x^{2}}} = x^{-\\frac{2}{3}}$. Keep the negative when you subtract 1.',
    video,
    estSeconds: d === 1 ? 130 : d === 2 ? 150 : 170,
    category: 'KU',
    marks: 3,
    meta: { var: 'x', positive: true, f: symOriginal(orig), rewritten: symTerms(ts), answer: symTerms(deriv), answerPart: 'b', radical },
  })
}

const mixed: Skill = {
  id: MIX_ID,
  title: 'Rewrite, then differentiate',
  description: 'Powers of powers, cube roots in the denominator and constants together (Example 5).',
  lessonId: LESSON_ID,
  misconceptionIds: [...MIX_MIS],
  generate: generateMixed,
}

// ===========================================================================
// Skill 5: tangent slope / tangent line (Application)
// ===========================================================================

const TAN_ID = `${P}tangent-slope`
const TAN_MIS = ['used-f-of-a', 'kept-exponent', 'b-sign-error', 'forgot-b'] as const
type TanMis = (typeof TAN_MIS)[number]
const TAN_LINE_ONLY: readonly TanMis[] = ['b-sign-error', 'forgot-b']

interface TanSetup {
  orig: OTerm[]
  a: number
  kind: 'poly' | 'neg' | 'root'
}

function tanSetup(rng: Rng, d: Difficulty): TanSetup {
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

const TAN_FALLBACK: Record<Difficulty, TanSetup> = {
  1: { orig: [POW(2, 2), POW(-3, 1), C(1)], a: 2, kind: 'poly' },
  2: { orig: [POW(1, 3), POW(-2, 1), C(1)], a: 2, kind: 'poly' },
  // 8√x + x + 3 at x = 4 (the old 4√x − x + 3 had slope 0 there)
  3: { orig: [ROOT(8, 1, 2), POW(1, 1), C(3)], a: 4, kind: 'root' },
}

interface TanValues {
  ts: Term[]
  deriv: Term[]
  fa: Fraction
  m: Fraction
  kept: Fraction
  b: Fraction
}

function tanValues(s: TanSetup): TanValues | null {
  try {
    const ts = rewrite(s.orig)
    const deriv = D.correct(ts)
    const fa = polyEvalExact(ts, s.a)
    const m = polyEvalExact(deriv, s.a)
    const kept = polyEvalExact(D.kept(ts), s.a)
    return { ts, deriv, fa, m, kept, b: fa.sub(m.mul(s.a)) }
  } catch {
    return null
  }
}

interface Line {
  m: Fraction
  b: Fraction
}

function tanLines(s: TanSetup, v: TanValues): Record<'correct' | 'used-f-of-a' | 'kept-exponent' | 'b-sign-error' | 'forgot-b', Line> {
  return {
    correct: { m: v.m, b: v.b },
    'used-f-of-a': { m: v.fa, b: v.fa.sub(v.fa.mul(s.a)) },
    'kept-exponent': { m: v.kept, b: v.fa.sub(v.kept.mul(s.a)) },
    'b-sign-error': { m: v.m, b: v.fa.add(v.m.mul(s.a)) },
    'forgot-b': { m: v.m, b: fr(0) },
  }
}

const lineLatex = (l: Line): string => joinTerms([term(l.m, 'x', 1), num(l.b)])

function tanOk(s: TanSetup, twoParts: boolean): boolean {
  if (s.orig.length < 2) return false
  const v = tanValues(s)
  if (!v) return false
  // whole numbers of at most two digits, so the arithmetic stays about the power rule
  const nice = (f: Fraction) => f.isInteger() && Math.abs(f.num) <= 100
  if (!nice(v.fa) || !nice(v.m) || !nice(v.kept) || !nice(v.b)) return false
  if (v.m.isZero() || v.fa.isZero()) return false
  const vals = [v.m, v.fa, v.kept]
  if (vals.some((x, i) => vals.slice(0, i).some((y) => y.equals(x)))) return false
  if (!twoParts) return true
  if (v.b.isZero()) return false
  const lines = Object.values(tanLines(s, v))
  return lines.every((l, i) => lines.slice(0, i).every((o) => !(o.m.equals(l.m) && o.b.equals(l.b))))
}

function tanInfo(id: TanMis, s: TanSetup, v: TanValues, part: 'slope' | 'line'): MisconceptionInfo {
  const a = s.a
  switch (id) {
    case 'used-f-of-a':
      return part === 'slope'
        ? {
            label: `Gave $f(${a})$ instead of $f'(${a})$`,
            explanation: `$f(${a}) = ${num(v.fa)}$ is the height of the graph at $x = ${a}$, not its slope. Differentiate first, then plug $x = ${a}$ into $f'(x)$: $f'(${a}) = ${num(v.m)}$.`,
          }
        : {
            label: `Used $f(${a})$ as the slope`,
            explanation: `The slope of the tangent is $m = f'(${a}) = ${num(v.m)}$. $f(${a}) = ${num(v.fa)}$ is only the $y$-coordinate of the point of tangency.`,
          }
    case 'kept-exponent':
      return {
        label: 'Power rule slip: kept the original power',
        explanation: `When you bring the $n$ in front of the $x$, also subtract 1 from the power: $f'(x) = ${poly(v.deriv)}$, so $f'(${a}) = ${num(v.m)}$.`,
      }
    case 'b-sign-error':
      return {
        label: 'Sign slip when solving for $b$',
        explanation: `From $${num(v.fa)} = ${num(v.m)}(${a}) + b$, move $${num(v.m)}(${a}) = ${num(v.m.mul(a))}$ to the other side, which changes its sign: $b = ${num(v.fa)} - ${par(v.m.mul(a))} = ${num(v.b)}$.`,
      }
    case 'forgot-b':
      return {
        label: 'Left out $b$',
        explanation: `$y = ${term(v.m, 'x', 1)}$ goes through the origin, not through $(${a}, ${num(v.fa)})$. Substitute the point into $y = mx + b$ to find $b = ${num(v.b)}$.`,
      }
  }
}

function generateTangent(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, TAN_MIS)
  const twoParts = d > 1 || (target !== undefined && TAN_LINE_ONLY.includes(target))
  const setup = generateUntil(
    () => tanSetup(rng, d),
    (s) => tanOk(s, twoParts),
    { attempts: 120, fallback: () => TAN_FALLBACK[d] },
  )
  const v = tanValues(setup) as TanValues
  const { a, orig } = setup
  const lines = tanLines(setup, v)
  const needsRewrite = setup.kind !== 'poly'
  const P0 = `(${a}, ${num(v.fa)})`

  const slopeSteps: SolutionStep[] = []
  if (needsRewrite) {
    slopeSteps.push({
      text:
        setup.kind === 'root'
          ? 'First rewrite each term as a power of $x$: $\\sqrt{x} = x^{\\frac{1}{2}}$.'
          : 'First rewrite each term as a power of $x$, using $\\frac{1}{x^{n}} = x^{-n}$ (the number stays on top).',
      math: `f(x) = ${poly(v.ts)}`,
    })
  }
  slopeSteps.push(...derivativeSteps({ prime: "f'(x)", terms: v.ts, simplifiedLine: !needsRewrite, radical: 'none', final: false }))
  slopeSteps.push({
    text: `The slope of the tangent at $x = ${a}$ is $f'(${a})$, so plug $x = ${a}$ into $f'(x)$.`,
    math: `f'(${a}) = ${substitute(v.deriv, a)} = ${num(v.m)}`,
  })
  slopeSteps.push({ text: `Therefore, the slope of the tangent at $x = ${a}$ is $${num(v.m)}$.` })

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Find the slope of the tangent to $y = f(x)$ at $x = ${a}$.`,
    answer: numericAnswer(v.m),
    misconceptions: [
      misconception('used-f-of-a', tanInfo('used-f-of-a', setup, v, 'slope'), numericAnswer(v.fa)),
      misconception('kept-exponent', tanInfo('kept-exponent', setup, v, 'slope'), numericAnswer(v.kept)),
    ],
    steps: slopeSteps,
  }
  const parts: ProblemPart[] = [partA]
  if (twoParts) {
    const lineSpec = (l: Line) => expressionAnswer(lineLatex(l), { prefixLatex: 'y =' })
    parts.push({
      id: 'b',
      prompt: `Find the equation of the tangent line at $x = ${a}$. Write it in the form $y = mx + b$.`,
      answer: lineSpec(lines.correct),
      misconceptions: (['used-f-of-a', 'kept-exponent', 'b-sign-error', 'forgot-b'] as const).map((id) => misconception(id, tanInfo(id, setup, v, 'line'), lineSpec(lines[id]))),
      steps: [
        {
          text: `Find the point of tangency: plug $x = ${a}$ into the original $f(x)$.`,
          math: `f(${a}) = ${substitute(v.ts, a)} = ${num(v.fa)}`,
        },
        {
          text: `Use $y = mx + b$ with the slope $m = ${num(v.m)}$ from part (a) and the point $${P0}$.`,
          math: `${num(v.fa)} = ${num(v.m)}(${a}) + b`,
        },
        { text: 'Solve for $b$.', math: `b = ${num(v.fa)} - ${par(v.m.mul(a))} = ${num(v.b)}` },
        { text: `Therefore, the equation of the tangent line at $x = ${a}$ is $y = ${lineLatex(lines.correct)}$.`, math: `y = ${lineLatex(lines.correct)}` },
      ],
    })
  }

  const video = setup.kind === 'root' ? V.ex4PowerRule : setup.kind === 'neg' ? V.ex3PowerRule : V.ex2Factor
  const meta: Record<string, string | number | boolean> = {
    var: 'x',
    f: symOriginal(orig),
    fprime: symTerms(v.deriv),
    a,
    slope: v.m.toNumber(),
    fa: v.fa.toNumber(),
    positive: setup.kind === 'root',
  }
  if (twoParts) {
    meta.intercept = v.b.toNumber()
    meta.answer = `${symNum(v.m)}*x + (${symNum(v.b)})`
    meta.answerPart = 'b'
  } else {
    meta.answer = symNum(v.m)
    meta.answerPart = 'a'
  }

  return build(TAN_ID, opts, {
    stem: `Let $f(x) = ${natural(orig)}$.`,
    parts,
    hint: twoParts ? "The slope is $m = f'(a)$ and the point is $(a, f(a))$. Put both into $y = mx + b$ and solve for $b$." : "Differentiate first, then plug $x = a$ into $f'(x)$.",
    video,
    estSeconds: twoParts ? (d === 3 ? 180 : d === 2 ? 160 : 150) : 90,
    category: 'APP',
    marks: twoParts ? 3 : 2,
    meta,
  })
}

const tangentSlope: Skill = {
  id: TAN_ID,
  title: 'Tangent slope and tangent line',
  description: "Use the power rule to find f′(a) and the equation of the tangent line y = mx + b.",
  lessonId: LESSON_ID,
  misconceptionIds: [...TAN_MIS],
  generate: generateTangent,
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
    (cand) => errWorkUnambiguous(cand, type, studentWork(cand, type, prime, lhs).wrong),
    { attempts: 120, fallback: () => ERR_FALLBACK[type] },
  )
  const ts = rewrite(orig)
  const deriv = D.correct(ts)
  const range = rangeFor(ts)
  const w = studentWork(orig, type, prime, lhs)
  const spec = expressionAnswer(poly(deriv), { prefixLatex: `${prime} =`, sampleRange: range })
  const distractors = sample(rng, ERR_DISTRACTORS[type], 3)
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
      { text: `So the student ${ERR_DESC[type].charAt(0).toLowerCase()}${ERR_DESC[type].slice(1)}.` },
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
    estSeconds: d === 1 ? 100 : d === 2 ? 110 : 130,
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
    // Example 2: y = 3x^2 + 5x + 12
    return { name: 'y', lhs: 'y', prime: fnPrime('y'), orig: [POW(rng.int(2, 9), rng.int(2, 4)), POW(rng.int(2, 9) * s(), 1), C(rng.int(2, 15) * s())] }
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
        math: `${prime} = ${dLat}`,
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
        math: `${expr} = ${back.correct}`,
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
    estSeconds: d === 1 ? 60 : d === 2 ? 70 : 80,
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

export const powerRuleSkills: Skill[] = [basicPolynomial, negativeExponents, roots, mixed, tangentSlope, errorAnalysis, notation]

/** Skill ids, for the lesson file. */
export const POWER_RULE_SKILL_IDS = {
  basicPolynomial: BASIC_ID,
  negativeExponents: NEG_ID,
  roots: ROOT_ID,
  mixed: MIX_ID,
  tangentSlope: TAN_ID,
  errorAnalysis: ERR_ID,
  notation: NOTE_ID,
} as const
