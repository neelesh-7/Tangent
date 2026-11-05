/**
 * Skills for the lesson in ../lessons/quotient-rule.ts. Every generator follows the
 * method the teacher uses in the video (see media/analysis/IMG_7685_369MB.json):
 *
 *   (f/g)' = (f'g - fg')/g^2
 *   1. identify f (the top) and g (the bottom);
 *   2. take the two primes FIRST with the power rule ("all constants always go to 0");
 *   3. plug in: f'(x) times g(x), minus f(x) times g'(x), all divided by g(x) squared
 *      ("not g prime"), each product in brackets;
 *   4. expand the top, keeping the subtracted product in brackets;
 *   5. "apply the negative in" to every term of that bracket;
 *   6. collect like terms; leave the bottom as (g)^2, never expanded;
 *   7. optionally factor out a common factor such as -2 ("not required").
 *
 * Only power-rule derivatives appear (no chain rule yet). Answers are checked by
 * numeric equivalence, so any equivalent form (expanded, factored, product-rule route)
 * is accepted. Every polynomial here has integer coefficients, high power -> low.
 */
import { choiceShuffle, Fraction, gcd, generateUntil, intExcept, joinTerms, linearExpr, num, poly, polyEvalExact, substitute, term, type Term } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u2.quotient-rule'

/**
 * Final-video seconds for each step, converted from IMG_7685 source times with
 * media/edl/quotient-rule.render.json (final = final_start + (t - in)) and checked
 * against the captions and frame grabs.
 */
const T = {
  /** "Again, for the quotient rule now..." (src 10.12) */
  rule: 16.2,
  /** "this time it's a minus instead of the positive" (src ~17.6) */
  minus: 23.4,
  /** "So first, I'd like to start by identifying our f and g" (src 24.88) */
  identify: 30.9,
  /** "f prime of x here will be the power rule of 2x" (src 48.24) */
  fPrime: 54.3,
  /** "1 is a constant, and all constants always go to 0" (src ~59.9) */
  constants: 61.3,
  /** "For our g prime of x, it will be x squared power rule, which is 2x" (src 67.2) */
  gPrime: 68.6,
  /** "Our quotient rule will state that h prime of x is equal to f prime of x times g of x" (src 86.63) */
  plugIn: 88,
  /** "all divided by g of x, not g prime of x" (src 110.15) */
  denominator: 111.5,
  /** "now here we will expand the top a little bit" (src 117.8) */
  expand: 119.2,
  /** "and then we will apply the negative in" (src 141.0) */
  negative: 137.9,
  /** "here we have the like terms" (src 154.62) */
  likeTerms: 147.7,
  /** "if you want you can factor out here a negative 2" (src 175.24) */
  factor: 168.4,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Integer polynomials (coefficients high power -> low)
// ---------------------------------------------------------------------------

type Poly = number[]

function norm(p: readonly number[]): Poly {
  let i = 0
  while (i < p.length - 1 && p[i] === 0) i++
  const out = p.slice(i).map((c) => c + 0)
  return out.length > 0 ? out : [0]
}

const pad = (p: Poly, n: number): number[] => [...new Array<number>(n - p.length).fill(0), ...p]

function padd(p: Poly, q: Poly): Poly {
  const n = Math.max(p.length, q.length)
  const a = pad(p, n)
  const b = pad(q, n)
  return norm(a.map((c, i) => c + (b[i] as number)))
}

const pscale = (p: Poly, k: number): Poly => norm(p.map((c) => c * k))
const psub = (p: Poly, q: Poly): Poly => padd(p, pscale(q, -1))

function pmul(p: Poly, q: Poly): Poly {
  const out = new Array<number>(p.length + q.length - 1).fill(0)
  p.forEach((a, i) => q.forEach((b, j) => (out[i + j] = (out[i + j] as number) + a * b)))
  return norm(out)
}

function pderiv(p: Poly): Poly {
  const deg = p.length - 1
  if (deg < 1) return [0]
  return norm(p.slice(0, -1).map((c, i) => c * (deg - i)))
}

const isZeroP = (p: Poly): boolean => p.every((c) => c === 0)
const termCount = (p: Poly): number => p.filter((c) => c !== 0).length
const pequal = (p: Poly, q: Poly): boolean => isZeroP(psub(p, q))
/** constant term */
const constOf = (p: Poly): number => p[p.length - 1] as number
/** just the constant term, as a polynomial */
const constPoly = (p: Poly): Poly => [constOf(p)]
/** the leading term only */
const leadOnly = (p: Poly): Poly => norm(p.map((c, i) => (i === 0 ? c : 0)))
/** everything except the leading term */
const restOf = (p: Poly): Poly => norm([0, ...p.slice(1)])
/** gcd of the coefficients */
const content = (p: Poly): number => p.reduce((g, c) => gcd(g, c), 0)
const maxAbs = (p: Poly): number => Math.max(...p.map((c) => Math.abs(c)))

function toTerms(p: Poly): Term[] {
  const deg = p.length - 1
  return p.flatMap((c, i) => (c === 0 ? [] : [{ coef: c, pow: deg - i }]))
}

/** LaTeX for each nonzero term, in order: [2, 0, -6] → ["2x^{2}", "-6"]. */
const termLatexes = (p: Poly): string[] => toTerms(p).map((t) => term(t.coef, 'x', t.pow))

/** Exact gcd test over Q (Euclid with Fractions): true when f and g share no factor. */
function coprime(f: Poly, g: Poly): boolean {
  const trim = (p: Fraction[]): Fraction[] => {
    let i = 0
    while (i < p.length - 1 && (p[i] as Fraction).isZero()) i++
    return p.slice(i)
  }
  const isZero = (p: Fraction[]): boolean => p.every((c) => c.isZero())
  let a = trim(f.map((c) => new Fraction(c)))
  let b = trim(g.map((c) => new Fraction(c)))
  while (!isZero(b)) {
    let r = a
    while (!isZero(r) && r.length >= b.length) {
      const factor = (r[0] as Fraction).div(b[0] as Fraction)
      r = trim(r.map((c, i) => (i < b.length ? c.sub(factor.mul(b[i] as Fraction)) : c)))
      if (r.length === 1 && (r[0] as Fraction).isZero()) break
    }
    a = b
    b = r
  }
  return a.length === 1
}

/** SymPy/JS syntax: [-2, -2, -6] → "-2*x**2 - 2*x - 6" (never a bare "-x**2", which JS rejects). */
function sym(p: Poly): string {
  const deg = p.length - 1
  const parts: string[] = []
  p.forEach((c, i) => {
    if (c === 0) return
    const k = deg - i
    const abs = Math.abs(c)
    const xs = k === 0 ? '' : k === 1 ? 'x' : `x**${k}`
    const mono = k === 0 ? String(abs) : abs === 1 ? xs : `${abs}*${xs}`
    if (parts.length === 0) parts.push(c < 0 ? (k > 0 && abs === 1 ? `-1*${xs}` : `-${mono}`) : mono)
    else parts.push(c < 0 ? `- ${mono}` : `+ ${mono}`)
  })
  return parts.length > 0 ? parts.join(' ') : '0'
}

const symFrac = (f: Fraction): string => (f.den === 1 ? String(f.num) : `${f.num}/${f.den}`)

// ---------------------------------------------------------------------------
// Rational functions (answers and wrong answers)
// ---------------------------------------------------------------------------

/** num/den as polynomials (for exact comparison) + how a student would write it. */
interface Rat {
  num: Poly
  den: Poly
  latex: string
  sympy: string
}

const ratEqual = (r: Rat, s: Rat): boolean => pequal(pmul(r.num, s.den), pmul(s.num, r.den))

const P = (p: Poly): string => poly(p)
const br = (p: Poly): string => `(${P(p)})`
const sq = (p: Poly): string => `(${P(p)})^{2}`
const symSq = (p: Poly): string => `(${sym(p)})**2`

// ---------------------------------------------------------------------------
// One quotient h(x) = f(x)/g(x), worked the way the video does it
// ---------------------------------------------------------------------------

interface Work {
  f: Poly
  g: Poly
  fp: Poly
  gp: Poly
  /** f'(x)·g(x), expanded */
  A: Poly
  /** f(x)·g'(x), expanded */
  B: Poly
  /** A - B: the collected top */
  N: Poly
}

function work(f: Poly, g: Poly): Work {
  const fp = pderiv(f)
  const gp = pderiv(g)
  const A = pmul(fp, g)
  const B = pmul(f, gp)
  return { f, g, fp, gp, A, B, N: psub(A, B) }
}

/** "2(x^{2} - 3)" when f' is a single positive (or leading) term, else "(2x + 3)(x^{2} - 3)" — as on the board. */
function fpgLatex(w: Work, leading = true): string {
  const single = termCount(w.fp) === 1 && (leading || (w.fp.find((c) => c !== 0) as number) > 0)
  return single ? `${P(w.fp)}${br(w.g)}` : `${br(w.fp)}${br(w.g)}`
}
/** "(2x + 1)(2x)": both factors in brackets, as on the board. */
const fgpLatex = (w: Work): string => `${br(w.f)}${br(w.gp)}`

const hLatex = (w: Work): string => `\\dfrac{${P(w.f)}}{${P(w.g)}}`
const substitutionTop = (w: Work): string => `${fpgLatex(w)} - ${fgpLatex(w)}`
const substitutionLine = (w: Work): string => `h'(x) = \\frac{${substitutionTop(w)}}{${sq(w.g)}}`
const expandTop = (w: Work): string => `${P(w.A)} - ${br(w.B)}`
const negativeTop = (w: Work): string => joinTerms([...termLatexes(w.A), ...termLatexes(pscale(w.B, -1))])
const over = (top: string, w: Work): string => `\\frac{${top}}{${sq(w.g)}}`

/** The factor he takes out ("a negative 2"): gcd of the top, with the sign of its leading term. */
function commonFactor(N: Poly): number {
  const lead = N.find((c) => c !== 0) ?? 1
  return Math.sign(lead) * content(N)
}
const canFactor = (N: Poly): boolean => termCount(N) >= 2 && Math.abs(commonFactor(N)) >= 2
const kLatex = (k: number): string => (k === -1 ? '-' : String(k))
const factoredTop = (N: Poly, k = commonFactor(N)): string => `${kLatex(k)}${br(pscale(N, 1 / k))}`

function correctRat(w: Work): Rat {
  return { num: w.N, den: pmul(w.g, w.g), latex: over(P(w.N), w), sympy: `(${sym(w.N)})/${symSq(w.g)}` }
}

const gpSqLatex = (w: Work): string => (w.gp.length === 1 ? num((w.gp[0] as number) ** 2) : sq(w.gp))

/** Wrong answers for h'(x), computed by actually making each mistake on this instance. */
function wrongRats(w: Work): Record<QuotientMistake, Rat | null> {
  const G2 = pmul(w.g, w.g)
  const top = (N: Poly): Rat => ({ num: N, den: G2, latex: over(P(N), w), sympy: `(${sym(N)})/${symSq(w.g)}` })
  const negNot = padd(psub(w.A, w.B), pscale(restOf(w.B), 2))
  const fpKept = padd(w.fp, constPoly(w.f))
  const gpKept = padd(w.gp, constPoly(w.g))
  const kept = constOf(w.f) !== 0 || constOf(w.g) !== 0 ? psub(pmul(fpKept, w.g), pmul(w.f, gpKept)) : null
  const fracLatex = (n: Poly, d: Poly): string => {
    if (n.length === 1 && d.length === 1) return num(new Fraction(n[0] as number, d[0] as number))
    if (d.length === 1 && d[0] === 1) return P(n)
    return `\\frac{${P(n)}}{${P(d)}}`
  }
  return {
    'reversed-order': top(pscale(w.N, -1)),
    'plus-instead-of-minus': top(padd(w.A, w.B)),
    'denominator-not-squared': { num: w.N, den: w.g, latex: `\\frac{${P(w.N)}}{${P(w.g)}}`, sympy: `(${sym(w.N)})/(${sym(w.g)})` },
    'g-prime-in-denominator': {
      num: w.N,
      den: pmul(w.gp, w.gp),
      latex:
        w.gp.length === 1 && w.N.length === 1
          ? num(new Fraction(w.N[0] as number, (w.gp[0] as number) ** 2))
          : w.gp.length === 1 && Math.abs(w.gp[0] as number) === 1
            ? P(w.N)
            : `\\frac{${P(w.N)}}{${gpSqLatex(w)}}`,
      sympy: `(${sym(w.N)})/${symSq(w.gp)}`,
    },
    'quotient-of-derivatives': { num: w.fp, den: w.gp, latex: fracLatex(w.fp, w.gp), sympy: `(${sym(w.fp)})/(${sym(w.gp)})` },
    'negative-not-distributed': top(negNot),
    'constant-not-zero': kept ? top(kept) : null,
  }
}

type QuotientMistake =
  | 'reversed-order'
  | 'plus-instead-of-minus'
  | 'denominator-not-squared'
  | 'g-prime-in-denominator'
  | 'quotient-of-derivatives'
  | 'negative-not-distributed'
  | 'constant-not-zero'

const QUOTIENT_MISTAKES: QuotientMistake[] = [
  'reversed-order',
  'plus-instead-of-minus',
  'denominator-not-squared',
  'g-prime-in-denominator',
  'quotient-of-derivatives',
  'negative-not-distributed',
  'constant-not-zero',
]

/** Every listed wrong answer differs from the correct one and from each other; the target (if any) exists. */
function distinctRats(correct: Rat, wrong: readonly (Rat | null)[], mustExist: readonly (Rat | null)[] = []): boolean {
  if (mustExist.some((r) => r === null)) return false
  const list = wrong.filter((r): r is Rat => r !== null)
  return list.every((r, i) => !ratEqual(r, correct) && list.slice(0, i).every((o) => !ratEqual(o, r)))
}

// ---------------------------------------------------------------------------
// Worked solution in his steps
// ---------------------------------------------------------------------------

/** "$2x$ goes to $2$ because $x$ goes to $1$. $1$ is a constant, and all constants always go to $0$." */
function primeSentence(p: Poly): string {
  const pieces: string[] = []
  for (const t of toTerms(p)) {
    const n = t.pow as number
    const c = t.coef as number
    if (n >= 2) pieces.push(`$${term(c, 'x', n)}$ goes to $${term(c * n, 'x', n - 1)}$`)
    else if (n === 1) pieces.push(Math.abs(c) === 1 ? `$${term(c, 'x', 1)}$ goes to $${num(c)}$` : `$${term(c, 'x', 1)}$ goes to $${num(c)}$ because $x$ goes to $1$`)
  }
  let s = `${pieces.join(', and ')}.`
  const k = constOf(p)
  if (k !== 0) s += ` $${num(k)}$ is a constant, and all constants always go to $0$.`
  return s
}

const identifyStep = (w: Work): SolutionStep => ({
  text: 'First, identify our $f$ and $g$: $f(x)$ is the top and $g(x)$ is the bottom.',
  math: `f(x) = ${P(w.f)} \\qquad g(x) = ${P(w.g)}`,
})

const primesStep = (w: Work): SolutionStep => ({
  text: `Take the two primes first, with the power rule. Top: ${primeSentence(w.f)} Bottom: ${primeSentence(w.g)}`,
  math: `f'(x) = ${P(w.fp)} \\qquad g'(x) = ${P(w.gp)}`,
})

const plugInStep = (w: Work): SolutionStep => ({
  text:
    "Plug them into the quotient rule $\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^{2}}$: $f'(x)$ times $g(x)$, minus $f(x)$ times $g'(x)$, all divided by $g(x)$ squared (not $g'(x)$). Keep each product in brackets.",
  math: substitutionLine(w),
})

/** "this $2x^{2}$ and this $-4x^{2}$ give $-2x^{2}$" for every power that appears on both sides. */
function likeTermsText(w: Work): string {
  const negB = pscale(w.B, -1)
  const a = toTerms(w.A)
  const b = toTerms(negB)
  const pairs: string[] = []
  for (const ta of a) {
    const tb = b.find((t) => t.pow === ta.pow)
    if (!tb) continue
    const sum = (ta.coef as number) + (tb.coef as number)
    const pa = term(ta.coef, 'x', ta.pow)
    const pb = term(tb.coef, 'x', tb.pow)
    pairs.push(sum === 0 ? `$${pa}$ and $${pb}$ cancel` : `$${pa}$ and $${pb}$ give $${term(sum, 'x', ta.pow)}$`)
  }
  return pairs.length > 0 ? `Collect like terms: ${pairs.join(', and ')}.` : 'Collect like terms and write the top in descending powers.'
}

/** Steps from "plug in" to the end (expand, apply the negative, collect, optional factor). */
function simplifySteps(w: Work, from: 'plug-in' | 'expand' | 'negative' = 'plug-in'): SolutionStep[] {
  const steps: SolutionStep[] = []
  if (from === 'plug-in') steps.push(plugInStep(w))
  if (from === 'plug-in' || from === 'expand') {
    steps.push({
      text: `Expand the top a little bit: $${fpgLatex(w)} = ${P(w.A)}$ and $${fgpLatex(w)} = ${P(w.B)}$. Keep the product we're subtracting in brackets for now.`,
      math: `= ${over(expandTop(w), w)}`,
    })
  }
  steps.push({
    text: `Apply the negative in: it changes the sign of every term in the bracket, so $-${br(w.B)}$ becomes $${P(pscale(w.B, -1))}$.`,
    math: `= ${over(negativeTop(w), w)}`,
  })
  steps.push({
    text: `${likeTermsText(w)} The bottom stays as $${sq(w.g)}$.`,
    math: `= ${over(P(w.N), w)}`,
  })
  if (canFactor(w.N)) {
    const k = commonFactor(w.N)
    steps.push({
      text: `If you want, you can factor out $${k}$. It is not required.`,
      math: `= ${over(factoredTop(w.N, k), w)}`,
    })
  }
  return steps
}

const fullSteps = (w: Work): SolutionStep[] => [identifyStep(w), primesStep(w), ...simplifySteps(w)]

// ---------------------------------------------------------------------------
// Misconception copy, specific to the instance
// ---------------------------------------------------------------------------

type MistakeId =
  | QuotientMistake
  | 'kept-exponent'
  | 'f-and-g-swapped'
  | 'used-h-of-a'
  | 'forgot-b'
  | 'b-sign-error'
  | 'like-terms-slip'
  | 'denominator-expanded-wrong'
  | NotationMistake

const LABELS: Record<MistakeId, string> = {
  'reversed-order': "Subtracted in the wrong order ($fg' - f'g$)",
  'plus-instead-of-minus': 'Added the two products instead of subtracting',
  'denominator-not-squared': 'Forgot to square the bottom',
  'g-prime-in-denominator': "Used $g'(x)$ on the bottom",
  'quotient-of-derivatives': 'Divided the two derivatives',
  'negative-not-distributed': 'Negative not applied to every term',
  'constant-not-zero': "A constant didn't go to $0$",
  'kept-exponent': 'Kept the exponent in the power rule',
  'f-and-g-swapped': 'Mixed up $f$ and $g$',
  'used-h-of-a': "Used $h(a)$ instead of $h'(a)$",
  // same ids and wording as the power-rule lesson's tangent line (y = mx + b, solve for b)
  'forgot-b': 'Left out $b$',
  'b-sign-error': 'Sign slip when solving for $b$',
  'like-terms-slip': 'Sign slip when collecting like terms',
  'denominator-expanded-wrong': 'Expanded the bottom incorrectly',
  'missing-brackets': 'Left out the brackets around a product',
  'bottom-not-bracketed': 'No brackets around the bottom before squaring',
  'prime-dropped': "Wrote $h(x)$ instead of $h'(x)$",
  'equals-chain': "Joined $h(x)$ and $h'(x)$ with $=$",
  'bottom-dropped': 'Left the bottom off the line',
}

function constantText(w: Work, which: 'f' | 'g' | 'both'): string {
  const bits: string[] = []
  if (which !== 'g' && constOf(w.f) !== 0) bits.push(`in $f(x) = ${P(w.f)}$ the $${num(constOf(w.f))}$ goes to $0$, so $f'(x) = ${P(w.fp)}$`)
  if (which !== 'f' && constOf(w.g) !== 0) bits.push(`in $g(x) = ${P(w.g)}$ the $${num(constOf(w.g))}$ goes to $0$, so $g'(x) = ${P(w.gp)}$`)
  return `All constants always go to $0$: ${bits.join('; ')}.`
}

function quotientInfo(id: QuotientMistake, w: Work, constWhich: 'f' | 'g' | 'both' = 'both'): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'reversed-order':
      return {
        label,
        explanation: `Order matters on top: $f'(x)$ times $g(x)$ comes first, then subtract $f(x)$ times $g'(x)$. Swapping them flips the sign of the whole answer, so start with $${fpgLatex(w)}$ and then subtract $${fgpLatex(w)}$.`,
      }
    case 'plus-instead-of-minus':
      return {
        label,
        explanation: `The quotient rule has the same two pieces as the product rule, but a minus instead of the plus: the top is $${substitutionTop(w)}$.`,
      }
    case 'denominator-not-squared':
      return { label, explanation: `The bottom is $g(x)$ all squared: $${sq(w.g)}$. Keep the square and the brackets.` }
    case 'g-prime-in-denominator':
      return {
        label,
        explanation: `Divide by $g(x)$ squared, not $g'(x)$: the bottom is the original bottom function squared, $${sq(w.g)}$, not $${gpSqLatex(w)}$.`,
      }
    case 'quotient-of-derivatives':
      return {
        label,
        explanation: `You can't just divide the two primes. Plug $f$, $f'$, $g$ and $g'$ into the rule: $\\frac{${substitutionTop(w)}}{${sq(w.g)}}$.`,
      }
    case 'negative-not-distributed':
      return {
        label,
        explanation: `Apply the negative to every term in the bracket: $-${br(w.B)} = ${P(pscale(w.B, -1))}$. Keep the bracket until you do this step.`,
      }
    case 'constant-not-zero':
      return { label, explanation: constantText(w, constWhich) }
  }
}

// ---------------------------------------------------------------------------
// Families of quotients (power-rule derivatives only)
// ---------------------------------------------------------------------------

type Family = 'lin-lin' | 'lin-quad' | 'lin-pquad' | 'lin-fullquad' | 'quad-lin' | 'quad-quad' | 'cubic-quad'

/** Leading coefficient of a linear top: never ±1, so f' is a real number to carry (like his 2). */
const linLead = (rng: Rng): number => rng.pick([2, 2, 3, 3, 4, 5, -2, -3])

function makeFamily(rng: Rng, fam: Family): { f: Poly; g: Poly } {
  switch (fam) {
    case 'lin-lin':
      return { f: [linLead(rng), rng.nonZeroInt(-9, 9)], g: [rng.pick([1, 2, 2, 3, 3, 4, 5]), rng.nonZeroInt(-9, 9)] }
    case 'lin-quad':
      return { f: [linLead(rng), rng.nonZeroInt(-9, 9)], g: [1, 0, rng.nonZeroInt(-9, 9)] }
    case 'lin-pquad':
      return { f: [linLead(rng), rng.nonZeroInt(-9, 9)], g: [rng.pick([2, 3, 4]), 0, rng.nonZeroInt(-9, 9)] }
    case 'lin-fullquad':
      return { f: [linLead(rng), rng.nonZeroInt(-9, 9)], g: [1, rng.nonZeroInt(-6, 6), rng.nonZeroInt(-9, 9)] }
    case 'quad-lin':
      return { f: [rng.pick([1, 1, 2, 3, -1, -2]), rng.int(-6, 6), rng.nonZeroInt(-9, 9)], g: [rng.pick([1, 2, 3]), rng.nonZeroInt(-9, 9)] }
    case 'quad-quad':
      return { f: [rng.pick([1, 2, 3, -1, -2]), rng.nonZeroInt(-6, 6), rng.int(-9, 9)], g: [1, 0, rng.nonZeroInt(-9, 9)] }
    case 'cubic-quad':
      return { f: [rng.pick([1, 2, -1]), 0, 0, rng.nonZeroInt(-9, 9)], g: [1, 0, rng.nonZeroInt(-6, 6)] }
  }
}

/** His worked example, h(x) = (2x + 1)/(x^2 - 3). Never asked: its answer is on the board. */
const isVideoExample = (w: Work): boolean => pequal(w.f, [2, 1]) && pequal(w.g, [1, 0, -3])

/**
 * Shared "nice numbers" filter: f, g coprime, at least two terms each, small coefficients,
 * and g with no repeated factor. A repeated factor (x^2 - 4x + 4 = (x - 2)^2) makes the top
 * share a factor with g^2, so the answer would not be in lowest terms. With g square-free and
 * coprime to f, N = f'g - fg' is nonzero at every root of g, so N/g^2 is in lowest terms.
 */
function niceWork(w: Work, limit = 60): boolean {
  if (termCount(w.f) < 2 || termCount(w.g) < 2) return false
  // no "4x + 4" or "2x + 6": a common factor in the top or bottom would look like a different question
  if (content(w.f) !== 1 || content(w.g) !== 1) return false
  if (isZeroP(w.N) || !coprime(w.f, w.g) || !coprime(w.g, w.gp)) return false
  if (isVideoExample(w)) return false
  return maxAbs(w.A) <= limit && maxAbs(w.B) <= limit && maxAbs(w.N) <= limit
}

const FALLBACK: Record<Family, { f: Poly; g: Poly }> = {
  'lin-lin': { f: [2, 1], g: [3, 4] },
  'lin-quad': { f: [3, 2], g: [1, 0, -5] },
  'lin-pquad': { f: [3, -2], g: [2, 0, 5] },
  'lin-fullquad': { f: [2, 3], g: [1, 4, -5] },
  'quad-lin': { f: [1, -3, 2], g: [2, 5] },
  'quad-quad': { f: [2, 3, -1], g: [1, 0, -4] },
  'cubic-quad': { f: [1, 0, 0, 4], g: [1, 0, 3] },
}

const SAMPLE: [number, number] = [-3, 3]
const exprAnswer = (latex: string, prefix: string): ExpressionAnswer => expressionAnswer(latex, { prefixLatex: prefix, sampleRange: SAMPLE })
const ratAnswer = (r: Rat, prefix = "h'(x) ="): ExpressionAnswer => exprAnswer(r.latex, prefix)

const QUOTIENT_HINT = "Identify $f$ (top) and $g$ (bottom), take the two primes first, then plug into $\\frac{f'g - fg'}{g^{2}}$."

/** Where to send a student who made this mistake. */
const MISTAKE_VIDEO: Partial<Record<MistakeId, { t: number; label: string }>> = {
  'reversed-order': { t: T.plugIn, label: "Plug in: f'(x) g(x) first, then subtract f(x) g'(x)" },
  'plus-instead-of-minus': { t: T.minus, label: 'A minus instead of the plus' },
  'denominator-not-squared': { t: T.denominator, label: "Divided by g(x) squared, not g'(x)" },
  'g-prime-in-denominator': { t: T.denominator, label: "Divided by g(x) squared, not g'(x)" },
  'quotient-of-derivatives': { t: T.rule, label: 'The quotient rule' },
  'negative-not-distributed': { t: T.negative, label: 'Apply the negative in' },
  'constant-not-zero': { t: T.constants, label: 'All constants always go to 0' },
  'kept-exponent': { t: T.gPrime, label: "g'(x) with the power rule" },
  'f-and-g-swapped': { t: T.identify, label: 'Identify f and g' },
  'like-terms-slip': { t: T.likeTerms, label: 'Here we have the like terms' },
  'denominator-expanded-wrong': { t: T.denominator, label: "All divided by g(x), all squared" },
  'missing-brackets': { t: T.plugIn, label: "Plug in: f'(x) g(x) minus f(x) g'(x)" },
  'bottom-not-bracketed': { t: T.denominator, label: "All divided by g(x), all squared" },
  'bottom-dropped': { t: T.expand, label: 'Expand the top, all over g(x) squared' },
  'prime-dropped': { t: T.plugIn, label: "h'(x) is equal to f'(x) g(x) ..." },
  'equals-chain': { t: T.plugIn, label: "h'(x) is equal to f'(x) g(x) ..." },
}

/** Default rewatch point for a whole quotient: identify f and g, take the primes, plug in. */
const FROM_THE_START = { t: T.identify, label: 'Identify f and g, take the two primes, plug in' }

function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

/** Quotient-rule misconceptions (with wrong answers) for the h'(x) part. */
function quotientMisconceptions(w: Work, ids: readonly QuotientMistake[], prefix = "h'(x) ="): Misconception[] {
  const wrong = wrongRats(w)
  return ids.flatMap((id) => {
    const r = wrong[id]
    return r ? [misconception(id, quotientInfo(id, w), ratAnswer(r, prefix))] : []
  })
}

function quotientMeta(w: Work): Record<string, string> {
  return {
    var: 'x',
    num: sym(w.f),
    den: sym(w.g),
    fprime: sym(w.fp),
    gprime: sym(w.gp),
    answer: correctRat(w).sympy,
  }
}

// ---------------------------------------------------------------------------
// Skill 1: his example's shape, three parts: f'(x), g'(x), h'(x)
// ---------------------------------------------------------------------------

const LOQ_ID = 'mcv4u.quotient-rule.linear-over-quadratic'
const LOQ_MISCONCEPTIONS = [...QUOTIENT_MISTAKES, 'kept-exponent', 'f-and-g-swapped'] as const

function loqFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-quad'
  if (d === 2) return rng.pick(['lin-pquad', 'lin-pquad', 'lin-quad'] as const)
  return 'lin-fullquad'
}

/** Power-rule slip: multiplied by the exponent but kept it (x^2 → 2x^2); constants dropped. */
const keptExponent = (p: Poly): Poly => {
  const deg = p.length - 1
  return norm(p.map((c, i) => (deg - i === 0 ? 0 : c * (deg - i))))
}

function generateLoq(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const pickFam = () => loqFamily(rng, d)
  let fam = pickFam()
  const w = generateUntil(
    () => {
      fam = pickFam()
      const q = makeFamily(rng, fam)
      return work(q.f, q.g)
    },
    (c) => {
      if (!niceWork(c, 40)) return false
      const wrong = wrongRats(c)
      if (!distinctRats(correctRat(c), QUOTIENT_MISTAKES.map((id) => wrong[id]), QUOTIENT_MISTAKES.map((id) => wrong[id]))) return false
      // parts (a) and (b): the wrong derivatives must differ from the right ones and each other
      const aWrong = [padd(c.fp, constPoly(c.f)), c.gp]
      const bWrong = [padd(c.gp, constPoly(c.g)), keptExponent(c.g), c.fp]
      const ok = (right: Poly, list: Poly[]) => list.every((p, i) => !pequal(p, right) && list.slice(0, i).every((o) => !pequal(o, p)))
      return ok(c.fp, aWrong) && ok(c.gp, bWrong)
    },
    { fallback: () => work(FALLBACK[fam].f, FALLBACK[fam].g) },
  )

  const correct = correctRat(w)
  const fPrefix = "f'(x) ="
  const gPrefix = "g'(x) ="
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Identify $f(x)$, the top, and find $f'(x)$.",
    answer: exprAnswer(P(w.fp), fPrefix),
    misconceptions: [
      misconception('constant-not-zero', quotientInfo('constant-not-zero', w, 'f'), exprAnswer(P(padd(w.fp, constPoly(w.f))), fPrefix)),
      misconception(
        'f-and-g-swapped',
        {
          label: LABELS['f-and-g-swapped'],
          explanation: `$f(x)$ is the top, $${P(w.f)}$, and $g(x)$ is the bottom, $${P(w.g)}$. You found $g'(x)$; for part (a) take the prime of the top: $f'(x) = ${P(w.fp)}$.`,
        },
        exprAnswer(P(w.gp), fPrefix),
      ),
    ],
    steps: [
      identifyStep(w),
      { text: `Take the prime of the top with the power rule. ${primeSentence(w.f)}`, math: `f'(x) = ${P(w.fp)}` },
    ],
  }
  const kept = keptExponent(w.g)
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Identify $g(x)$, the bottom, and find $g'(x)$.",
    answer: exprAnswer(P(w.gp), gPrefix),
    misconceptions: [
      misconception('constant-not-zero', quotientInfo('constant-not-zero', w, 'g'), exprAnswer(P(padd(w.gp, constPoly(w.g))), gPrefix)),
      misconception(
        'kept-exponent',
        {
          label: LABELS['kept-exponent'],
          explanation: `With the power rule, bring the ${w.g.length - 1} in front of the $x$ and subtract 1 from the power: $${term(w.g[0] as number, 'x', w.g.length - 1)}$ goes to $${term((w.g[0] as number) * (w.g.length - 1), 'x', w.g.length - 2)}$. So $g'(x) = ${P(w.gp)}$, not $${P(kept)}$.`,
        },
        exprAnswer(P(kept), gPrefix),
      ),
      misconception(
        'f-and-g-swapped',
        {
          label: LABELS['f-and-g-swapped'],
          explanation: `$g(x)$ is the bottom, $${P(w.g)}$, and $f(x)$ is the top. You found $f'(x)$; for part (b) take the prime of the bottom: $g'(x) = ${P(w.gp)}$.`,
        },
        exprAnswer(P(w.fp), gPrefix),
      ),
    ],
    steps: [
      { text: `The bottom is $g(x) = ${P(w.g)}$. Take its prime with the power rule. ${primeSentence(w.g)}`, math: `g'(x) = ${P(w.gp)}` },
    ],
  }
  const partC: ProblemPart = {
    id: 'c',
    prompt: "Use the quotient rule to find $h'(x)$. Simplify the top.",
    answer: ratAnswer(correct),
    misconceptions: quotientMisconceptions(w, QUOTIENT_MISTAKES),
    steps: [
      {
        text: "Now we have our $f'(x)$ and our $g'(x)$ from parts (a) and (b).",
        math: `f(x) = ${P(w.f)},\\ f'(x) = ${P(w.fp)} \\qquad g(x) = ${P(w.g)},\\ g'(x) = ${P(w.gp)}`,
      },
      ...simplifySteps(w),
    ],
  }

  return makeProblem(LOQ_ID, opts, {
    stem: `Let $h(x) = ${hLatex(w)}$.`,
    parts: [partA, partB, partC],
    hint: QUOTIENT_HINT,
    video: videoFor(opts.targetMisconception, FROM_THE_START),
    estSeconds: d === 1 ? 170 : d === 2 ? 190 : 210,
    category: 'KU',
    marks: 4,
    meta: { ...quotientMeta(w), part_a: sym(w.fp), part_b: sym(w.gp), part_c: correct.sympy },
  })
}

const linearOverQuadratic: Skill = {
  id: LOQ_ID,
  title: "Quotient rule step by step: f′, g′, then h′",
  description: 'Find the two primes first, then plug them into the quotient rule, as in the video example.',
  lessonId: LESSON_ID,
  misconceptionIds: [...LOQ_MISCONCEPTIONS],
  generate: generateLoq,
}

// ---------------------------------------------------------------------------
// Skill 2: differentiate a quotient (variations by difficulty)
// ---------------------------------------------------------------------------

const DIFF_ID = 'mcv4u.quotient-rule.differentiate'

function diffFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-lin'
  if (d === 2) return rng.pick(['quad-lin', 'quad-lin', 'lin-pquad'] as const)
  return rng.pick(['quad-quad', 'quad-quad', 'cubic-quad', 'lin-fullquad'] as const)
}

/** Generate a quotient of the given family where every listed wrong answer is visible. */
function quotientInstance(rng: Rng, pick: () => Family, ids: readonly QuotientMistake[], target: string | undefined, limit = 60): Work {
  let fam = pick()
  return generateUntil(
    () => {
      fam = pick()
      const q = makeFamily(rng, fam)
      return work(q.f, q.g)
    },
    (c) => {
      if (!niceWork(c, limit)) return false
      const wrong = wrongRats(c)
      const must = target && (ids as readonly string[]).includes(target) ? [wrong[target as QuotientMistake]] : []
      return distinctRats(
        correctRat(c),
        ids.map((id) => wrong[id]),
        must,
      )
    },
    { attempts: 80, fallback: () => work(FALLBACK[fam].f, FALLBACK[fam].g) },
  )
}

function generateDifferentiate(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const w = quotientInstance(rng, () => diffFamily(rng, d), QUOTIENT_MISTAKES, opts.targetMisconception)
  const correct = correctRat(w)
  return makeProblem(DIFF_ID, opts, {
    stem: `Use the quotient rule to differentiate $h(x) = ${hLatex(w)}$.`,
    parts: [
      {
        id: 'a',
        prompt: "Find $h'(x)$. Simplify the top; you can leave the bottom as $(g(x))^{2}$.",
        answer: ratAnswer(correct),
        misconceptions: quotientMisconceptions(w, QUOTIENT_MISTAKES),
        steps: fullSteps(w),
      },
    ],
    hint: QUOTIENT_HINT,
    video: videoFor(opts.targetMisconception, FROM_THE_START),
    estSeconds: d === 1 ? 130 : d === 2 ? 180 : 220,
    category: 'KU',
    marks: d === 3 ? 4 : 3,
    meta: quotientMeta(w),
  })
}

const differentiate: Skill = {
  id: DIFF_ID,
  title: 'Differentiate a quotient',
  description: 'Use (f′g − fg′)/g² with linear, quadratic or cubic tops over linear or quadratic bottoms.',
  lessonId: LESSON_ID,
  misconceptionIds: [...QUOTIENT_MISTAKES],
  generate: generateDifferentiate,
}

// ---------------------------------------------------------------------------
// Skill 3: slope of the tangent / tangent line at x = a (Application)
// ---------------------------------------------------------------------------

const TANGENT_ID = 'mcv4u.quotient-rule.tangent-slope'

type SlopeMistake = 'used-h-of-a' | 'reversed-order' | 'denominator-not-squared' | 'plus-instead-of-minus' | 'g-prime-in-denominator' | 'quotient-of-derivatives' | 'negative-not-distributed'
type LineMistake = SlopeMistake | 'forgot-b' | 'b-sign-error'
const SLOPE_MISTAKES: SlopeMistake[] = [
  'used-h-of-a',
  'reversed-order',
  'denominator-not-squared',
  'plus-instead-of-minus',
  'g-prime-in-denominator',
  'quotient-of-derivatives',
  'negative-not-distributed',
]
/** Always visible (and distinct) in a tangent-line question. */
const LINE_MISTAKES: LineMistake[] = ['used-h-of-a', 'reversed-order', 'forgot-b', 'b-sign-error']
/** A wrong slope from part (a) carried into an otherwise correct line: listed in part (b) when it gives a line of its own. */
const CARRIED_SLOPES: SlopeMistake[] = ['denominator-not-squared', 'plus-instead-of-minus', 'g-prime-in-denominator', 'quotient-of-derivatives', 'negative-not-distributed']
const TANGENT_MISCONCEPTIONS = [...SLOPE_MISTAKES, 'forgot-b', 'b-sign-error'] as const

interface TangentSetup {
  w: Work
  a: number
}

interface Line {
  m: Fraction
  b: Fraction
}

interface TangentValues {
  /** h(a) */
  fa: Fraction
  /** h'(a) */
  m: Fraction
  /** y-intercept of the tangent line: b = h(a) - m(a) */
  b: Fraction
  slopes: Record<SlopeMistake, Fraction | null>
  lines: Record<LineMistake, Line | null> & { correct: Line }
}

const evalP = (p: Poly, a: number): Fraction => polyEvalExact(p, a)

function tangentValues({ w, a }: TangentSetup): TangentValues {
  const ga = evalP(w.g, a)
  const g2 = ga.mul(ga)
  const fa = evalP(w.f, a).div(ga)
  const Na = evalP(w.N, a)
  const m = Na.div(g2)
  const gpa = evalP(w.gp, a)
  const negNot = padd(psub(w.A, w.B), pscale(restOf(w.B), 2))
  const slopes: Record<SlopeMistake, Fraction | null> = {
    'used-h-of-a': fa,
    'reversed-order': m.neg(),
    'denominator-not-squared': Na.div(ga),
    'plus-instead-of-minus': evalP(padd(w.A, w.B), a).div(g2),
    'g-prime-in-denominator': gpa.isZero() ? null : Na.div(gpa.mul(gpa)),
    'quotient-of-derivatives': gpa.isZero() ? null : evalP(w.fp, a).div(gpa),
    'negative-not-distributed': evalP(negNot, a).div(g2),
  }
  // y = mx + b through (a, h(a)): h(a) = m(a) + b, so b = h(a) - m(a)
  const through = (slope: Fraction): Line => ({ m: slope, b: fa.sub(slope.mul(a)) })
  const correct = through(m)
  const carried = Object.fromEntries(SLOPE_MISTAKES.map((id) => [id, slopes[id] === null ? null : through(slopes[id] as Fraction)])) as Record<SlopeMistake, Line | null>
  return {
    fa,
    m,
    b: correct.b,
    slopes,
    lines: {
      ...carried,
      correct,
      // y = mx
      'forgot-b': { m, b: new Fraction(0) },
      // b = h(a) + m(a): moved m(a) across without changing its sign
      'b-sign-error': a === 0 ? null : { m, b: fa.add(m.mul(a)) },
    },
  }
}

const fracsDistinct = (correct: Fraction, list: readonly (Fraction | null)[]): boolean => {
  const vals = list.filter((v): v is Fraction => v !== null)
  return vals.every((v, i) => !v.equals(correct) && vals.slice(0, i).every((o) => !o.equals(v)))
}
const sameLine = (l: Line, o: Line): boolean => l.m.equals(o.m) && l.b.equals(o.b)
const linesDistinct = (correct: Line, list: readonly (Line | null)[]): boolean => {
  if (list.some((l) => l === null)) return false
  const vals = list as Line[]
  return vals.every((v, i) => !sameLine(v, correct) && vals.slice(0, i).every((o) => !sameLine(o, v)))
}

/** The line mistakes listed in part (b): the four core ones, plus each carried-over slope that gives a line of its own. */
function lineMistakesFor(v: TangentValues): LineMistake[] {
  const out: LineMistake[] = [...LINE_MISTAKES]
  const seen: Line[] = [v.lines.correct, ...LINE_MISTAKES.map((id) => v.lines[id] as Line)]
  for (const id of CARRIED_SLOPES) {
    const l = v.lines[id]
    if (l === null || seen.some((o) => sameLine(o, l))) continue
    out.push(id)
    seen.push(l)
  }
  return out
}

function tangentFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return rng.pick(['lin-quad', 'lin-quad', 'lin-lin'] as const)
  if (d === 2) return rng.pick(['lin-pquad', 'quad-lin', 'lin-lin'] as const)
  return rng.pick(['quad-lin', 'quad-quad', 'lin-fullquad'] as const)
}

/**
 * Fallback, taken from an instance the generator accepts with a line part at difficulty 1
 * (the tightest limits): h = (4x - 9)/(x^2 + 4) at x = 1 gives m = 6/5, h(1) = -1, b = -11/5,
 * g'(1) = 2, and every wrong slope and wrong line is distinct.
 */
const TANGENT_FALLBACK: TangentSetup = { w: work([4, -9], [1, 0, 4]), a: 1 }

/** Largest denominator for the slope, and [denominator, numerator] for the y-intercept, by difficulty. */
const SLOPE_LIMIT: Record<Difficulty, number> = { 1: 16, 2: 16, 3: 25 }
const INTERCEPT_LIMIT: Record<Difficulty, [number, number]> = { 1: [16, 99], 2: [16, 99], 3: [25, 120] }

const fracDenOk = (f: Fraction, maxDen: number, maxNum = 99): boolean => f.den <= maxDen && Math.abs(f.num) <= maxNum

/** "\frac{5}{(3(2) + 4)^{2}} = \frac{5}{100} = \frac{1}{20}" — every step shown, no repeated "= x = x". */
function chain(parts: string[]): string {
  return parts.filter((p, i) => i === 0 || p !== parts[i - 1]).join(' = ')
}

/** The unreduced fraction n/d as it comes out of the substitution, sign moved off the bottom: 5/100, -7/3 (never 7/-3). */
const rawFrac = (n: Fraction, d: Fraction): string => {
  if (!n.isInteger() || !d.isInteger()) return num(n.div(d))
  const top = d.num < 0 ? -n.num : n.num
  const bot = Math.abs(d.num)
  return bot === 1 ? String(top) : `\\frac{${top}}{${bot}}`
}

/** `\left(-\frac{2}{3}\right)` for a negative or a fraction, plain otherwise (as in the power-rule lesson). */
const par = (f: Fraction): string => (f.sign() < 0 || !f.isInteger() ? `\\left(${num(f)}\\right)` : num(f))

function slopeSteps(s: TangentSetup, v: TangentValues, withDerivative: boolean): SolutionStep[] {
  const { w, a } = s
  const steps: SolutionStep[] = withDerivative ? fullSteps(w) : []
  const Na = evalP(w.N, a)
  const ga = evalP(w.g, a)
  const raw = rawFrac(Na, ga.mul(ga))
  steps.push({
    text: `The slope of the tangent at $x = ${a}$ is $h'(${a})$, so substitute $x = ${a}$ into $h'(x)$.`,
    math: `h'(${a}) = ${chain([`\\frac{${substitute(toTerms(w.N), a)}}{(${substitute(toTerms(w.g), a)})^{2}}`, raw, num(v.m)])}`,
  })
  steps.push({ text: `So the slope of the tangent at $x = ${a}$ is $m = ${num(v.m)}$.` })
  return steps
}

/** Part (b), the power-rule lesson's way: put m and the point into y = mx + b and solve for b. */
function lineSteps(s: TangentSetup, v: TangentValues): SolutionStep[] {
  const { w, a } = s
  const fa = evalP(w.f, a)
  const ga = evalP(w.g, a)
  const pt = `\\left(${a}, ${num(v.fa)}\\right)`
  const line = linearExpr(v.m, v.b)
  return [
    {
      text: `Find the point of tangency: substitute $x = ${a}$ into the original $h(x)$.`,
      math: `h(${a}) = ${chain([`\\frac{${substitute(toTerms(w.f), a)}}{${substitute(toTerms(w.g), a)}}`, rawFrac(fa, ga), num(v.fa)])}`,
    },
    {
      text: `Use $y = mx + b$ with the slope $m = ${num(v.m)}$ from part (a) and the point $${pt}$.`,
      math: `${num(v.fa)} = ${num(v.m)}(${a}) + b`,
    },
    { text: 'Solve for $b$.', math: `b = ${num(v.fa)} - ${par(v.m.mul(a))} = ${num(v.b)}` },
    { text: `Therefore, the equation of the tangent line at $x = ${a}$ is $y = ${line}$.`, math: `y = ${line}` },
  ]
}

function tangentInfo(id: LineMistake, s: TangentSetup, v: TangentValues, part: 'slope' | 'line'): MisconceptionInfo {
  const { w, a } = s
  const label = LABELS[id]
  const pt = `\\left(${a}, ${num(v.fa)}\\right)`
  switch (id) {
    case 'used-h-of-a':
      return {
        label,
        explanation: `$h(${a}) = ${num(v.fa)}$ is the height of the graph at $x = ${a}$, not its slope. Find $h'(x)$ with the quotient rule first, then substitute $x = ${a}$: the slope is $h'(${a}) = ${num(v.m)}$.`,
      }
    case 'forgot-b':
      return {
        label,
        explanation: `$y = ${term(v.m, 'x', 1)}$ goes through the origin, not through $${pt}$. Substitute the point into $y = mx + b$ to find $b = ${num(v.b)}$.`,
      }
    case 'b-sign-error': {
      const ma = v.m.mul(a)
      return {
        label,
        explanation: `From $${num(v.fa)} = ${num(v.m)}(${a}) + b$, move $${num(v.m)}(${a}) = ${num(ma)}$ to the other side, which changes its sign: $b = ${num(v.fa)} - ${par(ma)} = ${num(v.b)}$.`,
      }
    }
    default: {
      const info = quotientInfo(id, w)
      return part === 'line' && id !== 'reversed-order'
        ? { label, explanation: `${info.explanation} That gives the slope $m = h'(${a}) = ${num(v.m)}$ to use in $y = mx + b$.` }
        : info
    }
  }
}

function generateTangent(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  // A line misconception can only show up in a tangent-LINE question, so ask for the line.
  const withLine = d >= 2 || target === 'forgot-b' || target === 'b-sign-error'
  const setup = generateUntil(
    (): TangentSetup => {
      const q = makeFamily(rng, tangentFamily(rng, d))
      // x = 0 would make "solve for b" trivial (b = h(0)), so the line version never uses it
      return { w: work(q.f, q.g), a: withLine ? intExcept(rng, -3, 3, [0]) : rng.int(-3, 3) }
    },
    (s) => {
      if (!niceWork(s.w, 40)) return false
      const ga = evalP(s.w.g, s.a)
      if (Math.abs(ga.toNumber()) < 2) return false
      const v = tangentValues(s)
      if (v.m.isZero() || !fracDenOk(v.m, SLOPE_LIMIT[d]) || !fracDenOk(v.fa, 9)) return false
      const slopeList = SLOPE_MISTAKES.map((id) => v.slopes[id])
      if (!fracsDistinct(v.m, slopeList)) return false
      if (target && (SLOPE_MISTAKES as string[]).includes(target) && v.slopes[target as SlopeMistake] === null) return false
      if (withLine) {
        const [maxDen, maxNum] = INTERCEPT_LIMIT[d]
        if (v.b.isZero() || !fracDenOk(v.b, maxDen, maxNum)) return false
        if (!linesDistinct(v.lines.correct, LINE_MISTAKES.map((id) => v.lines[id]))) return false
      }
      return true
    },
    { attempts: 200, fallback: () => TANGENT_FALLBACK },
  )
  const v = tangentValues(setup)
  const { w, a } = setup

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Find the slope of the tangent to the graph of $y = h(x)$ at $x = ${a}$.`,
    answer: numericAnswer(v.m),
    misconceptions: SLOPE_MISTAKES.flatMap((id) => {
      const value = v.slopes[id]
      return value === null ? [] : [misconception(id, tangentInfo(id, setup, v, 'slope'), numericAnswer(value))]
    }),
    steps: slopeSteps(setup, v, true),
  }
  const parts: ProblemPart[] = [partA]
  if (withLine) {
    const lineAnswer = (l: Line) => expressionAnswer(linearExpr(l.m, l.b), { prefixLatex: 'y =' })
    parts.push({
      id: 'b',
      prompt: `Find the equation of the tangent line at $x = ${a}$. Write it in the form $y = mx + b$.`,
      answer: lineAnswer(v.lines.correct),
      misconceptions: lineMistakesFor(v).map((id) => misconception(id, tangentInfo(id, setup, v, 'line'), lineAnswer(v.lines[id] as Line))),
      steps: lineSteps(setup, v),
    })
  }

  const meta: Record<string, string | number> = {
    ...quotientMeta(w),
    a,
    slope: symFrac(v.m),
    point_y: symFrac(v.fa),
    part_a: symFrac(v.m),
  }
  if (withLine) {
    meta.intercept = symFrac(v.b)
    meta.line = `(${symFrac(v.m)})*x + (${symFrac(v.b)})`
    meta.part_b = meta.line
  }
  meta.answer = withLine ? (meta.line as string) : symFrac(v.m)
  meta.derivative = correctRat(w).sympy

  return makeProblem(TANGENT_ID, opts, {
    stem: `Let $h(x) = ${hLatex(w)}$.`,
    parts,
    hint: withLine
      ? "The slope is $m = h'(a)$: find $h'(x)$ with the quotient rule, then substitute. The point is $(a, h(a))$. Put both into $y = mx + b$ and solve for $b$."
      : "The slope of the tangent at $x = a$ is $h'(a)$: use the quotient rule to find $h'(x)$ first, then substitute.",
    video: videoFor(target, FROM_THE_START),
    estSeconds: withLine ? (d === 3 ? 260 : 240) : 180,
    category: 'APP',
    marks: withLine ? 5 : 3,
    meta,
  })
}

const tangentSlope: Skill = {
  id: TANGENT_ID,
  title: 'Tangent slope and tangent line',
  description: 'Use the quotient rule to find h′(a), then the tangent line y = mx + b at x = a.',
  lessonId: LESSON_ID,
  misconceptionIds: [...TANGENT_MISCONCEPTIONS],
  generate: generateTangent,
}

// ---------------------------------------------------------------------------
// Skill 4: error analysis (Thinking) — find and fix a student's mistake
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.quotient-rule.error-analysis'

type ShownError = 'reversed-order' | 'plus-instead-of-minus' | 'denominator-not-squared' | 'g-prime-in-denominator' | 'quotient-of-derivatives' | 'negative-not-distributed'
const SHOWN_ERRORS: ShownError[] = [
  'reversed-order',
  'denominator-not-squared',
  'quotient-of-derivatives',
  'negative-not-distributed',
  'g-prime-in-denominator',
  'plus-instead-of-minus',
]

const EA_DEFAULTS: Record<Difficulty, ShownError[]> = {
  1: ['denominator-not-squared', 'quotient-of-derivatives', 'g-prime-in-denominator', 'plus-instead-of-minus'],
  2: ['reversed-order', 'denominator-not-squared', 'negative-not-distributed', 'g-prime-in-denominator'],
  3: ['negative-not-distributed', 'reversed-order', 'plus-instead-of-minus'],
}

function eaFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-lin'
  if (d === 2) return rng.pick(['lin-quad', 'quad-lin', 'lin-fullquad'] as const)
  return rng.pick(['quad-lin', 'lin-pquad', 'lin-fullquad'] as const)
}

/** The student's work, line by line, with the error `e` built in. */
function studentWork(w: Work, e: ShownError): { lines: string[]; wrongLine: string; fixedLine: string; shownSympy: string } {
  const head = [`f(x) = ${P(w.f)} \\qquad g(x) = ${P(w.g)}`, `f'(x) = ${P(w.fp)} \\qquad g'(x) = ${P(w.gp)}`]
  const wrong = wrongRats(w)[e] as Rat
  const fs = `(${sym(w.fp)})*(${sym(w.g)})`
  const gs = `(${sym(w.f)})*(${sym(w.gp)})`
  switch (e) {
    case 'reversed-order': {
      const line = `h'(x) = \\frac{${fgpLatex(w)} - ${fpgLatex(w, false)}}{${sq(w.g)}}`
      return { lines: [...head, line, `= ${wrong.latex}`], wrongLine: line, fixedLine: substitutionLine(w), shownSympy: `(${gs} - ${fs})/${symSq(w.g)}` }
    }
    case 'plus-instead-of-minus': {
      const line = `h'(x) = \\frac{${fpgLatex(w)} + ${fgpLatex(w)}}{${sq(w.g)}}`
      return { lines: [...head, line, `= ${wrong.latex}`], wrongLine: line, fixedLine: substitutionLine(w), shownSympy: `(${fs} + ${gs})/${symSq(w.g)}` }
    }
    case 'denominator-not-squared': {
      const line = `h'(x) = \\frac{${substitutionTop(w)}}{${P(w.g)}}`
      return { lines: [...head, line, `= ${wrong.latex}`], wrongLine: line, fixedLine: substitutionLine(w), shownSympy: `(${fs} - ${gs})/(${sym(w.g)})` }
    }
    case 'g-prime-in-denominator': {
      const line = `h'(x) = \\frac{${substitutionTop(w)}}{${sq(w.gp)}}`
      return { lines: [...head, line, `= ${wrong.latex}`], wrongLine: line, fixedLine: substitutionLine(w), shownSympy: `(${fs} - ${gs})/${symSq(w.gp)}` }
    }
    case 'quotient-of-derivatives': {
      const raw = `\\frac{${P(w.fp)}}{${P(w.gp)}}`
      const line = `h'(x) = \\frac{f'(x)}{g'(x)} = ${raw}`
      const lines = [...head, raw === wrong.latex ? line : `${line} = ${wrong.latex}`]
      return { lines, wrongLine: line, fixedLine: substitutionLine(w), shownSympy: `(${sym(w.fp)})/(${sym(w.gp)})` }
    }
    case 'negative-not-distributed': {
      const negLatex = joinTerms([...termLatexes(w.A), ...termLatexes(pscale(leadOnly(w.B), -1)), ...termLatexes(restOf(w.B))])
      const line = `= ${over(negLatex, w)}`
      return {
        lines: [...head, substitutionLine(w), `= ${over(expandTop(w), w)}`, line, `= ${wrong.latex}`],
        wrongLine: line,
        fixedLine: `= ${over(negativeTop(w), w)}`,
        shownSympy: wrong.sympy,
      }
    }
  }
}

/** True statement of what went wrong (the correct choice). */
function errorDiagnosis(w: Work, e: ShownError): string {
  switch (e) {
    case 'reversed-order':
      return "The top is in the wrong order: it must be $f'g - fg'$, with $f'(x)\\,g(x)$ first."
    case 'plus-instead-of-minus':
      return "The top needs a minus, not a plus: $f'g - fg'$."
    case 'denominator-not-squared':
      return `The bottom must be $g(x)$ squared: $${sq(w.g)}$.`
    case 'g-prime-in-denominator':
      return `The bottom must be $g(x)$ squared, $${sq(w.g)}$, not $g'(x)$ squared.`
    case 'quotient-of-derivatives':
      return "You can't just divide the two primes; the answer comes from $\\frac{f'g - fg'}{g^{2}}$."
    case 'negative-not-distributed':
      return `The negative must go to every term in the bracket: $-${br(w.B)} = ${P(pscale(w.B, -1))}$.`
  }
}

/** False "fixes" a student might believe (wrong choices), each tied to the misconception it reveals. */
function falseClaim(w: Work, id: ShownError): string {
  switch (id) {
    case 'reversed-order':
      return "The top should start with $f(x)\\,g'(x)$: it should be $fg' - f'g$."
    case 'plus-instead-of-minus':
      return 'The two products on top should be added, like in the product rule.'
    case 'denominator-not-squared':
      return `The bottom should not be squared; it should be just $g(x) = ${P(w.g)}$.`
    case 'g-prime-in-denominator':
      return `The bottom should be $g'(x)$ squared: $${sq(w.gp)}$.`
    case 'quotient-of-derivatives':
      return "There's a shortcut: $h'(x)$ is just $\\frac{f'(x)}{g'(x)}$."
    case 'negative-not-distributed':
      return 'When you apply the negative, only the first term in the bracket changes sign.'
  }
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const shown: ShownError = target && (SHOWN_ERRORS as string[]).includes(target) ? (target as ShownError) : rng.pick(EA_DEFAULTS[d])
  const others = SHOWN_ERRORS.filter((id) => id !== shown)
  // Part (b) recognises every error we can compute; they must all differ.
  const w = quotientInstance(rng, () => eaFamily(rng, d), SHOWN_ERRORS, shown, 40)
  const correct = correctRat(w)
  const sw = studentWork(w, shown)

  const claims = rng.shuffle(others).slice(0, 2)
  const choices = choiceShuffle(rng, [
    { label: errorDiagnosis(w, shown), correct: true },
    { label: NO_MISTAKE, misconceptionId: shown },
    ...claims.map((id) => ({ label: falseClaim(w, id), misconceptionId: id })),
  ])
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices },
    misconceptions: [shown, ...claims].map((id) => misconception(id, quotientInfo(id, w))),
    steps: [
      {
        text: "Check each line against the quotient rule the way we set it up: $f'(x)$ times $g(x)$ first, minus $f(x)$ times $g'(x)$, all divided by $g(x)$ squared, then apply the negative to every term.",
        math: sw.wrongLine,
      },
      { text: `${errorDiagnosis(w, shown)} The line should be:`, math: sw.fixedLine },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Find the correct $h'(x)$.",
    answer: ratAnswer(correct),
    misconceptions: quotientMisconceptions(w, SHOWN_ERRORS),
    steps: fullSteps(w),
  }
  const work$ = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $h(x) = ${hLatex(w)}$. Here is their work:\n\n${work$}`,
    parts: [partA, partB],
    hint: "Compare each line with $\\frac{f'g - fg'}{g^{2}}$: order on top, the minus, the bottom squared, and the negative on every term.",
    video: videoFor(shown, { t: T.plugIn, label: 'Plug into the quotient rule' }),
    estSeconds: d === 1 ? 180 : d === 2 ? 200 : 220,
    category: 'TH',
    marks: d === 1 ? 3 : 4,
    meta: {
      ...quotientMeta(w),
      error: shown,
      shown_wrong: (wrongRats(w)[shown] as Rat).sympy,
      shown_line: sw.shownSympy,
      correct_line: `((${sym(w.fp)})*(${sym(w.g)}) - (${sym(w.f)})*(${sym(w.gp)}))/${symSq(w.g)}`,
      part_b: correct.sympy,
    },
  })
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a quotient-rule error: order, the minus, the squared bottom, or the negative.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------
// Skill 5: simplify the answer (Communication)
// ---------------------------------------------------------------------------

const SIMPLIFY_ID = 'mcv4u.quotient-rule.simplify'

/**
 * Multiple choice on purpose: the answer is checked by numeric equivalence, so a typed
 * answer would accept the unsimplified line copied from the stem. Every choice is in the
 * form he ends with (top collected, bottom left as (g)^2); none is factored, because
 * factoring is optional ("if you want ... but it is not required").
 */
type SimplifyMistake = 'negative-not-distributed' | 'like-terms-slip' | 'denominator-not-squared' | 'denominator-expanded-wrong'
const SIMPLIFY_MISTAKES: SimplifyMistake[] = ['negative-not-distributed', 'like-terms-slip', 'denominator-not-squared', 'denominator-expanded-wrong']

function simplifyFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-quad'
  if (d === 2) return rng.pick(['lin-pquad', 'lin-fullquad', 'quad-lin'] as const)
  return rng.pick(['quad-lin', 'quad-quad'] as const)
}

/** The highest power that appears in both f'g and fg' and doesn't cancel (where "collect like terms" happens). */
function likePower(w: Work): number | null {
  const a = toTerms(w.A)
  const b = toTerms(w.B)
  for (const ta of a) {
    const tb = b.find((t) => t.pow === ta.pow)
    if (tb && (ta.coef as number) !== (tb.coef as number)) return ta.pow as number
  }
  return null
}

/** Each wrong choice, made by actually slipping on this instance (null when the slip can't happen here). */
function simplifyWrong(w: Work): Record<SimplifyMistake, Rat | null> {
  const G2 = pmul(w.g, w.g)
  const over2 = (top: Poly, den = sq(w.g)) => `\\dfrac{${P(top)}}{${den}}`
  const top = (N: Poly): Rat => ({ num: N, den: G2, latex: over2(N), sympy: `(${sym(N)})/${symSq(w.g)}` })
  const negNot = padd(psub(w.A, w.B), pscale(restOf(w.B), 2))
  // "2x^2 and -4x^2 give 2x^2": the collected like term with the wrong sign
  const p = likePower(w)
  const deg = w.N.length - 1
  const slip = p === null ? null : norm(w.N.map((c, i) => (deg - i === p ? -c : c)))
  // (x^2 - 3)^2 written as x^4 + 9: each term squared on its own
  const sumSq = toTerms(w.g).reduce<Poly>((acc, t) => padd(acc, pscale([1, ...new Array<number>(2 * (t.pow as number)).fill(0)], (t.coef as number) ** 2)), [0])
  return {
    'negative-not-distributed': top(negNot),
    'like-terms-slip': slip === null ? null : top(slip),
    'denominator-not-squared': { num: w.N, den: w.g, latex: over2(w.N, P(w.g)), sympy: `(${sym(w.N)})/(${sym(w.g)})` },
    'denominator-expanded-wrong': { num: w.N, den: sumSq, latex: over2(w.N, P(sumSq)), sympy: `(${sym(w.N)})/(${sym(sumSq)})` },
  }
}

function simplifyInfo(id: SimplifyMistake, w: Work): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'negative-not-distributed':
      return quotientInfo('negative-not-distributed', w)
    case 'like-terms-slip': {
      const p = likePower(w) as number
      const ca = (toTerms(w.A).find((t) => t.pow === p) as Term).coef as number
      const cb = -((toTerms(w.B).find((t) => t.pow === p) as Term).coef as number)
      return {
        label,
        explanation: `Collect like terms with their signs: $${term(ca, 'x', p)}$ and $${term(cb, 'x', p)}$ give $${term(ca + cb, 'x', p)}$, not $${term(-(ca + cb), 'x', p)}$.`,
      }
    }
    case 'denominator-not-squared':
      return { label, explanation: `The bottom stays $g(x)$ all squared on every line: $${sq(w.g)}$. Only the top changes while you simplify.` }
    case 'denominator-expanded-wrong':
      return { label, explanation: `Leave the bottom as $${sq(w.g)}$, the bottom function all squared, as in the video. Squaring each term on its own does not give the same thing.` }
  }
}

function generateSimplify(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const must = target && (SIMPLIFY_MISTAKES as string[]).includes(target) ? (target as SimplifyMistake) : undefined
  const w = generateUntil(
    () => {
      const q = makeFamily(rng, simplifyFamily(rng, d))
      return work(q.f, q.g)
    },
    (c) => {
      // like his example: there is a common factor he could take out (optional), and like terms to collect
      if (!niceWork(c, 48) || !canFactor(c.N) || termCount(c.B) < 2 || likePower(c) === null) return false
      const wrong = simplifyWrong(c)
      return distinctRats(
        correctRat(c),
        SIMPLIFY_MISTAKES.map((id) => wrong[id]),
        must ? [wrong[must]] : [],
      )
    },
    { attempts: 150, fallback: () => work([2, 3], [1, 0, -5]) },
  )
  const wrong = simplifyWrong(w)
  const available = SIMPLIFY_MISTAKES.filter((id) => wrong[id] !== null)
  const picked = must ? [must, ...rng.shuffle(available.filter((id) => id !== must)).slice(0, 2)] : rng.shuffle(available).slice(0, 3)
  const correct = correctRat(w)
  const choices = choiceShuffle(rng, [
    { label: `$\\dfrac{${P(w.N)}}{${sq(w.g)}}$`, correct: true },
    ...picked.map((id) => ({ label: `$${(wrong[id] as Rat).latex}$`, misconceptionId: id })),
  ])
  // difficulty 1 starts after "expand the top"; 2-3 start at the plugged-in line
  const startLine = d === 1 ? `h'(x) = ${over(expandTop(w), w)}` : substitutionLine(w)
  const steps = simplifySteps(w, d === 1 ? 'negative' : 'expand')
  steps.push({ text: `So the simplified answer is the choice with the collected top over $${sq(w.g)}$. Factoring is optional, so none of the choices is factored.` })

  const meta: Record<string, string> = {
    ...quotientMeta(w),
    answer: correct.sympy,
    collected: correct.sympy,
    start_line: d === 1 ? `(${sym(w.A)} - (${sym(w.B)}))/${symSq(w.g)}` : `((${sym(w.fp)})*(${sym(w.g)}) - (${sym(w.f)})*(${sym(w.gp)}))/${symSq(w.g)}`,
    factor: String(commonFactor(w.N)),
  }
  for (const id of picked) meta[`wrong_${id.replace(/-/g, '_')}`] = (wrong[id] as Rat).sympy

  return makeProblem(SIMPLIFY_ID, opts, {
    stem: `Using the quotient rule on $h(x) = ${hLatex(w)}$, a student got as far as\n\n$$${startLine}$$`,
    parts: [
      {
        id: 'a',
        prompt:
          d === 1
            ? 'Finish simplifying: apply the negative in, then collect like terms. Which is the simplified answer?'
            : 'Finish simplifying: expand the top, apply the negative in, then collect like terms. Which is the simplified answer?',
        answer: { kind: 'choice', choices },
        misconceptions: picked.map((id) => misconception(id, simplifyInfo(id, w))),
        steps,
      },
    ],
    hint: 'Apply the negative to every term in the bracket, then collect like terms with their signs. The bottom stays $(g(x))^{2}$.',
    video: videoFor(target, { t: T.expand, label: 'Expand the top, apply the negative, collect like terms' }),
    estSeconds: d === 1 ? 90 : d === 2 ? 110 : 130,
    category: 'COM',
    marks: d === 1 ? 1 : 2,
    meta,
  })
}

const simplify: Skill = {
  id: SIMPLIFY_ID,
  title: 'Simplify the answer',
  description: 'Expand the top, apply the negative to every term and collect like terms, leaving g² as it is. Factoring is optional.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SIMPLIFY_MISTAKES],
  generate: generateSimplify,
}

// ---------------------------------------------------------------------------
// Skill 6: write the lines clearly (Communication)
// ---------------------------------------------------------------------------

const NOTATION_ID = 'mcv4u.quotient-rule.notation'

type NotationMistake = 'missing-brackets' | 'bottom-not-bracketed' | 'prime-dropped' | 'equals-chain' | 'bottom-dropped'
const NOTATION_MISTAKES: NotationMistake[] = ['missing-brackets', 'bottom-not-bracketed', 'prime-dropped', 'equals-chain', 'bottom-dropped']
/** Wrong ways to write the plugged-in line (part a): three are shown. */
const PLUG_IN_SLIPS: NotationMistake[] = ['missing-brackets', 'bottom-not-bracketed', 'prime-dropped', 'equals-chain']
/** Wrong ways to write the expanded line (part b): all three are shown. */
const EXPAND_SLIPS: NotationMistake[] = ['missing-brackets', 'bottom-dropped', 'bottom-not-bracketed']

function notationFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return rng.pick(['lin-lin', 'lin-fullquad'] as const)
  if (d === 2) return rng.pick(['lin-fullquad', 'quad-lin', 'lin-pquad'] as const)
  return rng.pick(['quad-quad', 'quad-lin'] as const)
}

/** "x^{2} - 3^{2}": the square written without brackets, so only the last term is squared. */
const unbracketedSq = (p: Poly): string => `${P(p)}^{2}`

function notationInfo(id: NotationMistake, w: Work, part: 'a' | 'b'): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'missing-brackets':
      return part === 'a'
        ? {
            label,
            explanation: `Keep each product in brackets: $f(x)$ times $g'(x)$ is $${fgpLatex(w)}$. Without the brackets, the minus only reaches the first term of $f(x)$, and only its last term is multiplied by $g'(x)$.`,
          }
        : {
            label,
            explanation: `Keep the product you're subtracting in brackets until you apply the negative: $${P(w.A)} - ${br(w.B)}$. Without the brackets, the minus only reaches the first term.`,
          }
    case 'bottom-not-bracketed':
      return {
        label,
        explanation: `The bottom is $g(x)$ "all squared", so it needs brackets: $${sq(w.g)}$. Written as $${unbracketedSq(w.g)}$, only the last term is squared.`,
      }
    case 'prime-dropped':
      return {
        label,
        explanation: `This line is the derivative, so it starts with $h'(x) =$ ("h prime of x"). $h(x)$ is the original function, $${hLatex(w)}$.`,
      }
    case 'equals-chain':
      return {
        label,
        explanation: `An equals sign says both sides are the same, but $h(x)$ is not equal to its derivative. Start the new line with $h'(x) =$.`,
      }
    case 'bottom-dropped':
      return {
        label,
        explanation: `Each line is still the whole $h'(x)$, so keep writing the bottom: the top over $${sq(w.g)}$. Dropping it makes the line say something different.`,
      }
  }
}

function generateNotation(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const w = generateUntil(
    () => {
      const q = makeFamily(rng, notationFamily(rng, d))
      return work(q.f, q.g)
    },
    // a positive first term on top, so "- 2x + 1(2x)" reads as the slip it is
    (c) => niceWork(c, 48) && (c.f[0] as number) > 0 && termCount(c.B) >= 2,
    { fallback: () => work([3, 2], [1, 0, -5]) },
  )
  const top = substitutionTop(w)
  const bottom = sq(w.g)
  const plugged: Record<NotationMistake, string> = {
    'missing-brackets': `h'(x) = \\frac{${fpgLatex(w)} - ${P(w.f)}${br(w.gp)}}{${bottom}}`,
    'bottom-not-bracketed': `h'(x) = \\frac{${top}}{${unbracketedSq(w.g)}}`,
    'prime-dropped': `h(x) = \\frac{${top}}{${bottom}}`,
    'equals-chain': `h(x) = ${hLatex(w)} = \\frac{${top}}{${bottom}}`,
    'bottom-dropped': '',
  }
  const inA = target && (PLUG_IN_SLIPS as string[]).includes(target) ? (target as NotationMistake) : undefined
  const pickedA = inA ? [inA, ...rng.shuffle(PLUG_IN_SLIPS.filter((id) => id !== inA)).slice(0, 2)] : rng.shuffle(PLUG_IN_SLIPS).slice(0, 3)
  const expandedTop = expandTop(w)
  const dropped = joinTerms([...termLatexes(w.A), ...termLatexes(pscale(leadOnly(w.B), -1)), ...termLatexes(restOf(w.B))])
  const expanded: Record<NotationMistake, string> = {
    'missing-brackets': `= \\frac{${dropped}}{${bottom}}`,
    'bottom-dropped': `= ${expandedTop}`,
    'bottom-not-bracketed': `= \\frac{${expandedTop}}{${unbracketedSq(w.g)}}`,
    'prime-dropped': '',
    'equals-chain': '',
  }

  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which line writes the plugged-in quotient rule correctly?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${substitutionLine(w)}$`, correct: true }, ...pickedA.map((id) => ({ label: `$${plugged[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: pickedA.map((id) => misconception(id, notationInfo(id, w, 'a'))),
    steps: [
      {
        text: "Start with $h'(x) =$, since this is the derivative. On top, $f'(x)$ times $g(x)$, minus $f(x)$ times $g'(x)$, with each product in brackets. On the bottom, $g(x)$ all squared: the brackets make the whole bottom squared.",
        math: substitutionLine(w),
      },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: 'Next the student expands the top a little bit. Which line is written correctly?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$= ${over(expandedTop, w)}$`, correct: true }, ...EXPAND_SLIPS.map((id) => ({ label: `$${expanded[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: EXPAND_SLIPS.map((id) => misconception(id, notationInfo(id, w, 'b'))),
    steps: [
      {
        text: `Expand each product: $${fpgLatex(w)} = ${P(w.A)}$ and $${fgpLatex(w)} = ${P(w.B)}$. Keep the product we're subtracting in brackets until we apply the negative, and keep the bottom, $${bottom}$, on every line.`,
        math: `= ${over(expandedTop, w)}`,
      },
    ],
  }

  return makeProblem(NOTATION_ID, opts, {
    stem: `Communication: write each line the way a test expects. A student is using the quotient rule on $h(x) = ${hLatex(w)}$, with $f'(x) = ${P(w.fp)}$ and $g'(x) = ${P(w.gp)}$.`,
    parts: [partA, partB],
    hint: "Start with $h'(x) =$. Put each product in brackets, and put brackets around the bottom before squaring it.",
    video: videoFor(target, { t: T.plugIn, label: "h'(x) is equal to f'(x) g(x) ..." }),
    estSeconds: d === 1 ? 70 : d === 2 ? 80 : 90,
    category: 'COM',
    marks: 2,
    meta: {
      ...quotientMeta(w),
      correct_line: `((${sym(w.fp)})*(${sym(w.g)}) - (${sym(w.f)})*(${sym(w.gp)}))/${symSq(w.g)}`,
      expanded_line: `(${sym(w.A)} - (${sym(w.B)}))/${symSq(w.g)}`,
    },
  })
}

const notation: Skill = {
  id: NOTATION_ID,
  title: 'Write the quotient rule clearly',
  description: "Start with h′(x) =, keep each product in brackets and put brackets around the bottom before squaring it.",
  lessonId: LESSON_ID,
  misconceptionIds: [...NOTATION_MISTAKES],
  generate: generateNotation,
}

// ---------------------------------------------------------------------------

export const quotientRuleSkills: Skill[] = [linearOverQuadratic, differentiate, tangentSlope, errorAnalysis, simplify, notation]

/** Skill ids, for the lesson file. */
export const QUOTIENT_RULE_SKILL_IDS = {
  linearOverQuadratic: LOQ_ID,
  differentiate: DIFF_ID,
  tangentSlope: TANGENT_ID,
  errorAnalysis: EA_ID,
  simplify: SIMPLIFY_ID,
  notation: NOTATION_ID,
} as const
