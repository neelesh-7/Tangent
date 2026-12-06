/**
 * Skills for the lesson in ../lessons/product-rule.ts. Every generator follows the method
 * the teacher uses in the video (media/analysis/newbatch3_274MB.json, newbatch2_495MB.json):
 *
 *   (f·g)' = f'g + fg'  ("the derivative of the first times the second plus the derivative
 *                         of the second times the first")
 *   1. identify f and g "by the brackets"; a square root is rewritten as a power first
 *      (sqrt x = x^(1/2));
 *   2. take the two primes FIRST with the power rule ("just like first principles"); constants
 *      go to 0;
 *   3. plug in: f'(x) times g(x), plus f(x) times g'(x), each factor in brackets;
 *   4. expand each product: "multiply the coefficients and then add the powers";
 *   5. collect like terms; optionally write the powers in order.
 *
 * Every solution ends with a "∴ …" line (class convention; it doesn't change his steps).
 * His Example 1 board drops + 9x^2 - 1 when expanding (x^2 + 1)(9x^2 - 1); that exact slip is
 * the 'partial-expansion' misconception, and the solutions always multiply EVERY term.
 *
 * Worksheets (docs/curriculum/unit-1-derivatives.md Day 5, the Unit 1 tests, extra-*.md): the
 * products look like the handout's and the tests' (a quadratic times a cubic or a higher power,
 * a root times a polynomial, negative powers "as written"), with their wording ("Differentiate",
 * "Determine y′"). Their own products and his two board examples are never asked
 * (`isWorksheetProduct`). Held back until a video teaches them: three factors (extended product
 * rule), products with an unknown function (x^4·g(x)), tangents, the proof, and combining with
 * the quotient or chain rule.
 *
 * Answers are checked by numeric equivalence, so any equivalent form (expanded in another order,
 * factored, positive exponents) is accepted.
 */
import { choiceShuffle, Fraction, gcd, generateUntil, joinTerms, naturalTerm, poly, term, type Term } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u1.product-rule'

/**
 * Final-video seconds (media/edl/product-rule.render.json: final = final_start + (t - in)),
 * each a little before the first word of that step, checked against the captions and frames.
 */
const T = {
  /** "As we know, the product rule is when you have two functions..." */
  rule: 4.8,
  /** "So the first rule I always like to do ... is identify which is my f and which is my g" */
  identify: 19.1,
  /** "now before we plug in ... I like to first find just my f prime and my g prime" */
  primes: 37.9,
  /** "the constant rule for derivative is that ... a constant it goes to zero" */
  constant: 61.6,
  /** "and for my g prime of x here we're gonna take the power rule for both of these terms" */
  gPrime: 68.4,
  /** "now because we have all our components we can plug them in" */
  plugIn: 92.2,
  /** "is going to be F prime times G plus G prime times F" */
  formula: 99.6,
  /** "we can expand this" */
  expand: 123.8,
  /** "this will then simplify because of our like terms" */
  likeTerms: 135.0,
  /** Example 2: "For our next example, we have y equals square root of x plus 2..." */
  ex2: 146.4,
  /** "But here because we have a square root. Let's first rewrite it ... as a power" */
  rewrite: 176.1,
  /** "Then taking the derivative of just f of x here ... x to the 1 over 2" */
  ex2fPrime: 189.2,
  /** "And then here, we can plug both of these into our product rule now." */
  ex2Plug: 226.1,
  /** "don't be worried if you see weird powers of x ... multiply the coefficients and then we add the powers" */
  multiplyAdd: 267.0,
  /** "again let's expand these" */
  ex2Expand: 260.4,
  /** "we can add the x to the 5 over 2 and the x to the 5 over 2 terms" */
  collect: 339.6,
  /** "they usually like to do the x powers in order" */
  order: 364.6,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Sums of powers of x with rational coefficients and exponents
// ---------------------------------------------------------------------------

interface Tm {
  c: Fraction
  p: Fraction
}
/** A sum of terms, kept in the order written. */
type TP = Tm[]

const F = (n: number, d = 1): Fraction => new Fraction(n, d)
const tm = (c: number | Fraction, p: number | Fraction): Tm => ({ c: c instanceof Fraction ? c : F(c), p: p instanceof Fraction ? p : F(p) })

/** Like terms added (in order of first appearance), zero terms dropped. */
function combine(ts: readonly Tm[]): TP {
  const out: Tm[] = []
  for (const t of ts) {
    const same = out.find((o) => o.p.equals(t.p))
    if (same) same.c = same.c.add(t.c)
    else out.push({ c: t.c, p: t.p })
  }
  return out.filter((t) => !t.c.isZero())
}

const sortDesc = (ts: readonly Tm[]): TP => [...ts].sort((a, b) => b.p.compare(a.p))
const scaleTP = (ts: readonly Tm[], k: number): TP => ts.map((t) => ({ c: t.c.mul(k), p: t.p }))

/** Every term of a times every term of b, in the order he expands: a[0]·b[0], a[0]·b[1], …, a[1]·b[0], … */
function mulRaw(a: readonly Tm[], b: readonly Tm[], powers: 'add' | 'multiply' = 'add'): TP {
  return a.flatMap((s) => b.map((t) => ({ c: s.c.mul(t.c), p: powers === 'add' ? s.p.add(t.p) : s.p.mul(t.p) })))
}

/** Power rule on every term (constants go to 0). */
const deriv = (ts: readonly Tm[]): TP => ts.filter((t) => !t.p.isZero()).map((t) => ({ c: t.c.mul(t.p), p: t.p.sub(1) }))

/** The power-rule slip "multiplied by the exponent but kept it": 3x^3 -> 9x^3. */
const keptExponent = (ts: readonly Tm[]): TP => ts.filter((t) => !t.p.isZero()).map((t) => ({ c: t.c.mul(t.p), p: t.p }))

const equalTP = (a: readonly Tm[], b: readonly Tm[]): boolean => {
  const x = sortDesc(combine(a))
  const y = sortDesc(combine(b))
  return x.length === y.length && x.every((t, i) => t.c.equals((y[i] as Tm).c) && t.p.equals((y[i] as Tm).p))
}

const constOf = (ts: readonly Tm[]): Fraction => ts.find((t) => t.p.isZero())?.c ?? F(0)
const toTerms = (ts: readonly Tm[]): Term[] => ts.map((t) => ({ coef: t.c, pow: t.p }))
/** LaTeX as written: x^{\frac{1}{2}}, x^{-2}. */
const L = (ts: readonly Tm[]): string => (ts.length > 0 ? poly(toTerms(ts)) : '0')
/** LaTeX as the question writes it: a square root is shown as \sqrt{x}; negative powers stay x^{-1}. */
const Q = (ts: readonly Tm[]): string => joinTerms(ts.map((t) => (t.p.equals(F(1, 2)) ? naturalTerm(t.c, 'x', t.p) : term(t.c, 'x', t.p))))
const br = (ts: readonly Tm[]): string => `(${L(ts)})`
/** gcd of the (integer) coefficients; 1 when any coefficient is a fraction. */
const content = (ts: readonly Tm[]): number => (ts.every((t) => t.c.isInteger()) ? ts.reduce((g, t) => gcd(g, t.c.num), 0) : 1)
const maxCoef = (ts: readonly Tm[]): number => Math.max(0, ...ts.map((t) => Math.abs(t.c.toNumber())))
const hasFractionalPower = (ts: readonly Tm[]): boolean => ts.some((t) => !t.p.isInteger())
const hasNegativePower = (ts: readonly Tm[]): boolean => ts.some((t) => t.p.sign() < 0)

/** SymPy/JS syntax: "(7/2)*x**(5/2) + 6*x**(2) - (3/2)*x**(1/2) - 2" (never a bare "-x**2"). */
function sym(ts: readonly Tm[]): string {
  if (ts.length === 0) return '0'
  return ts
    .map((t, i) => {
      const neg = t.c.sign() < 0
      const a = t.c.abs()
      const coef = a.den === 1 ? String(a.num) : `(${a.num}/${a.den})`
      const pow = t.p.den === 1 ? String(t.p.num) : `${t.p.num}/${t.p.den}`
      const body = t.p.isZero() ? coef : `${coef}*x**(${pow})`
      if (i === 0) return neg ? `-${body}` : body
      return neg ? `- ${body}` : `+ ${body}`
    })
    .join(' ')
}

// ---------------------------------------------------------------------------
// One product P(x) = f(x)·g(x), worked the way the video does it
// ---------------------------------------------------------------------------

interface Work {
  f: TP
  g: TP
  fp: TP
  gp: TP
  /** f'(x)·g(x), every term multiplied, not yet collected */
  A: TP
  /** f(x)·g'(x), every term multiplied */
  B: TP
  /** like terms collected, in order of first appearance (his collect line) */
  N: TP
  /** N with the powers in order (his optional last line) */
  D: TP
}

function work(f: TP, g: TP): Work {
  const fp = deriv(f)
  const gp = deriv(g)
  const A = mulRaw(fp, g)
  const B = mulRaw(f, gp)
  const N = combine([...A, ...B])
  return { f, g, fp, gp, A, B, N, D: sortDesc(N) }
}

/** "2x(3x^{3} - x)" when f' is one term (as on his board), else "(2x - 3)(x^{5} + 3)". */
const firstProduct = (w: Work): string => (w.fp.length === 1 ? `${L(w.fp)}${br(w.g)}` : `${br(w.fp)}${br(w.g)}`)
/** "(x^{2} + 1)(9x^{2} - 1)": both factors in brackets, as on his board. */
const secondProduct = (w: Work): string => `${br(w.f)}${br(w.gp)}`
const plugged = (w: Work): string => `${firstProduct(w)} + ${secondProduct(w)}`
const expanded = (w: Work): string => joinTerms([...w.A, ...w.B].map((t) => term(t.c, 'x', t.p)))
const stemProduct = (w: Work): string => `(${Q(w.f)})(${Q(w.g)})`

// ---------------------------------------------------------------------------
// Mistakes, made on the instance
// ---------------------------------------------------------------------------

type ProductMistake =
  | 'product-of-derivatives'
  | 'one-product-only'
  | 'partial-expansion'
  | 'constant-not-zero'
  | 'kept-exponent'
  | 'powers-multiplied'

/** The wrong P'(x) each mistake gives on this instance (null when it can't happen here). */
function wrongTPs(w: Work): Record<ProductMistake, TP | null> {
  const lead = w.f.slice(0, 1)
  const kf = constOf(w.f)
  const kg = constOf(w.g)
  // a constant that didn't go to 0: in f' if f has one, otherwise in g'
  const constWrong = !kf.isZero()
    ? combine([...mulRaw([...w.fp, tm(kf, 0)], w.g), ...w.B])
    : !kg.isZero()
      ? combine([...w.A, ...mulRaw(w.f, [...w.gp, tm(kg, 0)])])
      : null
  const kept = keptExponent(w.g)
  return {
    'product-of-derivatives': combine(mulRaw(w.fp, w.gp)),
    'one-product-only': combine(w.A),
    // his Example 1 slip: only the first term of f is multiplied by g'
    'partial-expansion': w.f.length >= 2 ? combine([...w.A, ...mulRaw(lead, w.gp)]) : null,
    'constant-not-zero': constWrong,
    'kept-exponent': w.g.some((t) => !t.p.isZero() && !t.p.equals(F(1))) ? combine([...w.A, ...mulRaw(w.f, kept)]) : null,
    'powers-multiplied': combine([...mulRaw(w.fp, w.g, 'multiply'), ...mulRaw(w.f, w.gp, 'multiply')]),
  }
}

/** All listed wrong answers exist (when required), differ from the right one and from each other. */
function distinctTPs(correct: TP, list: readonly (TP | null)[], mustExist: readonly (TP | null)[] = []): boolean {
  if (mustExist.some((t) => t === null)) return false
  const xs = list.filter((t): t is TP => t !== null)
  return xs.every((t, i) => !equalTP(t, correct) && xs.slice(0, i).every((o) => !equalTP(o, t)))
}

const LABELS: Record<ProductMistake | 'f-and-g-swapped' | 'like-terms-slip', string> = {
  'product-of-derivatives': "Multiplied the two derivatives ($f'g'$)",
  'one-product-only': "Only wrote $f'g$ (forgot $+ fg'$)",
  'partial-expansion': 'Multiplied only the first term of the bracket',
  'constant-not-zero': "A constant didn't go to $0$",
  'kept-exponent': 'Kept the exponent in the power rule',
  'powers-multiplied': 'Multiplied the powers instead of adding them',
  'f-and-g-swapped': 'Mixed up $f$ and $g$',
  'like-terms-slip': 'Sign slip when collecting like terms',
}

function mistakeInfo(id: ProductMistake, w: Work): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'product-of-derivatives':
      return {
        label,
        explanation: `The derivative of a product is not the product of the derivatives. Use $f'g + fg'$: $${plugged(w)}$.`,
      }
    case 'one-product-only':
      return { label, explanation: `There are two products: $f'(x)$ times $g(x)$, **plus** $f(x)$ times $g'(x)$. Add $${secondProduct(w)}$ too.` }
    case 'partial-expansion':
      return {
        label,
        explanation: `Multiply **every** term of $${L(w.f)}$ by $${br(w.gp)}$: $${secondProduct(w)} = ${L(mulRaw(w.f, w.gp))}$. Leaving out a term is the slip the teacher makes on the board in Example 1.`,
      }
    case 'constant-not-zero': {
      const which = !constOf(w.f).isZero() ? `in $f(x) = ${L(w.f)}$ the $${constOf(w.f).toLatex()}$` : `in $g(x) = ${L(w.g)}$ the $${constOf(w.g).toLatex()}$`
      return { label, explanation: `Constants always go to $0$: ${which} goes to $0$, so $f'(x) = ${L(w.fp)}$ and $g'(x) = ${L(w.gp)}$.` }
    }
    case 'kept-exponent':
      return {
        label,
        explanation: `Power rule: bring the power in front **and** subtract 1 from it. $g(x) = ${L(w.g)}$ gives $g'(x) = ${L(w.gp)}$, not $${L(keptExponent(w.g))}$.`,
      }
    case 'powers-multiplied':
      return {
        label,
        explanation: `When you multiply powers of $x$, multiply the coefficients and **add** the powers: $x^{a}\\cdot x^{b} = x^{a+b}$. So $${firstProduct(w)} + ${secondProduct(w)} = ${expanded(w)}$.`,
      }
  }
}

// ---------------------------------------------------------------------------
// Worked solution in his steps
// ---------------------------------------------------------------------------

const fracCoef = (c: Fraction): string => c.toLatex()

/** "$3x^{3}$ goes to $9x^{2}$" for each term; constants go to 0. */
function primeSentence(ts: readonly Tm[]): string {
  const bits: string[] = []
  for (const t of ts) {
    if (t.p.isZero()) continue
    const from = term(t.c, 'x', t.p)
    const to = term(t.c.mul(t.p), 'x', t.p.sub(1))
    bits.push(t.p.isInteger() && t.p.num > 1 ? `$${from}$ goes to $${to}$` : t.p.equals(F(1)) ? `$${from}$ goes to $${to}$` : `$${from}$ goes to $${to}$ (bring the $${fracCoef(t.p)}$ forward and subtract 1 from the power)`)
  }
  let s = bits.length > 0 ? `${bits.join(', and ')}.` : ''
  const k = constOf(ts)
  if (!k.isZero()) s += ` The $${k.toLatex()}$ is a constant, so it goes to $0$.`
  return s.trim()
}

interface Names {
  /** the question's function name, e.g. "P(x)" or "y" */
  fn: string
  /** its derivative, e.g. "P'(x)" or "y'" */
  prime: string
}

const NAMES: readonly Names[] = [
  { fn: 'P(x)', prime: "P'(x)" },
  { fn: 'h(x)', prime: "h'(x)" },
  { fn: 'y', prime: "y'" },
]

function identifyStep(w: Work, rootRewrite: boolean): SolutionStep {
  const lines = `f(x) = ${L(w.f)} \\qquad g(x) = ${L(w.g)}`
  return rootRewrite
    ? {
        text: 'Identify $f$ and $g$ by the brackets. Because of the square root, first rewrite it as a power: $\\sqrt{x} = x^{\\frac{1}{2}}$.',
        math: lines,
      }
    : { text: 'Identify $f$ and $g$: you can tell them apart by the brackets.', math: lines }
}

const primesStep = (w: Work): SolutionStep => ({
  text: `Take the two primes first, with the power rule. For $f$: ${primeSentence(w.f)} For $g$: ${primeSentence(w.g)}`,
  math: `f'(x) = ${L(w.fp)} \\qquad g'(x) = ${L(w.gp)}`,
})

const plugStep = (w: Work, n: Names): SolutionStep => ({
  text: "Plug into the product rule: $f'(x)$ times $g(x)$, plus $f(x)$ times $g'(x)$. Keep each factor in brackets.",
  math: `${n.prime} = ${plugged(w)}`,
})

function expandStep(w: Work): SolutionStep {
  const powers = hasFractionalPower([...w.A, ...w.B]) || hasNegativePower([...w.A, ...w.B])
  return {
    text: powers
      ? `Expand each product: multiply the coefficients and add the powers. Multiply every term: $${firstProduct(w)} = ${L(w.A)}$ and $${secondProduct(w)} = ${L(w.B)}$.`
      : `Expand each product, multiplying every term: $${firstProduct(w)} = ${L(w.A)}$ and $${secondProduct(w)} = ${L(w.B)}$.`,
    math: `= ${expanded(w)}`,
  }
}

/** "the $6x^{4}$ and the $9x^{4}$ give $15x^{4}$" for each power that appears more than once. */
function likeTermsText(w: Work): string {
  const all = [...w.A, ...w.B]
  const pairs: string[] = []
  for (const t of w.N) {
    const group = all.filter((s) => s.p.equals(t.p))
    if (group.length < 2) continue
    pairs.push(`${group.map((s) => `$${term(s.c, 'x', s.p)}$`).join(' and ')} give $${term(t.c, 'x', t.p)}$`)
  }
  const cancelled = combine(all).length < new Set(all.map((s) => s.p.toString())).size
  const base = pairs.length > 0 ? `Collect like terms: ${pairs.join('; ')}.` : 'There are no like terms to collect.'
  return cancelled ? `${base} Any power whose terms add to $0$ drops out.` : base
}

/** From "plug in" to the end: expand, collect, (optionally) order the powers, then ∴. */
function finishSteps(w: Work, n: Names, from: 'plug' | 'expand' = 'plug'): SolutionStep[] {
  const steps: SolutionStep[] = []
  if (from === 'plug') steps.push(plugStep(w, n))
  steps.push(expandStep(w))
  if (equalOrder(w.N, w.D)) {
    steps.push({ text: likeTermsText(w), math: `\\therefore ${n.prime} = ${L(w.D)}` })
  } else {
    steps.push({ text: likeTermsText(w), math: `= ${L(w.N)}` })
    steps.push({ text: 'If you want, write the powers in order, from the highest power down.', math: `\\therefore ${n.prime} = ${L(w.D)}` })
  }
  return steps
}

const equalOrder = (a: readonly Tm[], b: readonly Tm[]): boolean => a.length === b.length && a.every((t, i) => t.p.equals((b[i] as Tm).p) && t.c.equals((b[i] as Tm).c))

const fullSteps = (w: Work, n: Names, rootRewrite: boolean): SolutionStep[] => [identifyStep(w, rootRewrite), primesStep(w), ...finishSteps(w, n)]

// ---------------------------------------------------------------------------
// Families of products (worksheet shapes)
// ---------------------------------------------------------------------------

/**
 * Shapes from Day 5 and the tests: (x^2 + 1)(3x^3 - x) and (x^2 - 3x)(x^5 + 3) are 'quad-cubic' and
 * 'quad-high'; (sqrt x + 1)(3x^2 - 5x) is 'root-quad'; (x^-1 - 2x)(3x^-3 + 10) is 'neg'.
 */
type Family = 'lin-quad' | 'quad-quad' | 'quad-cubic' | 'quad-high' | 'root-lin' | 'root-quad' | 'root-cubic' | 'neg'

const nz = (rng: Rng, lo: number, hi: number): number => rng.nonZeroInt(lo, hi)

function makeFamily(rng: Rng, fam: Family): { f: TP; g: TP } {
  switch (fam) {
    case 'lin-quad':
      // (3x - 2)(x^2 + 5)
      return { f: [tm(rng.pick([2, 3, 4, 5]), 1), tm(nz(rng, -7, 7), 0)], g: [tm(rng.pick([1, 1, 2, 3]), 2), tm(nz(rng, -9, 9), 0)] }
    case 'quad-quad':
      // (x^2 - 4)(2x^2 + 3x)
      return { f: [tm(rng.pick([1, 1, 2, 3]), 2), tm(nz(rng, -9, 9), 0)], g: [tm(rng.pick([1, 2, 3]), 2), tm(nz(rng, -6, 6), 1)] }
    case 'quad-cubic':
      // like his (x^2 + 1)(3x^3 - x)
      return rng.bool(0.6)
        ? { f: [tm(rng.pick([1, 1, 2, 3]), 2), tm(nz(rng, -6, 6), 0)], g: [tm(rng.pick([1, 2, 3, 4]), 3), tm(nz(rng, -5, 5), 1)] }
        : { f: [tm(rng.pick([1, 2, 3]), 2), tm(nz(rng, -6, 6), 1)], g: [tm(rng.pick([1, 2]), 3), tm(nz(rng, -8, 8), 0)] }
    case 'quad-high':
      // like Day 5 #1a (x^2 - 3x)(x^5 + 3)
      return { f: [tm(rng.pick([1, 1, 2]), 2), tm(nz(rng, -5, 5), 1)], g: [tm(rng.pick([1, 1, 2]), rng.pick([4, 5])), tm(nz(rng, -6, 6), 0)] }
    case 'root-lin':
      // (sqrt x + 3)(2x - 5)
      return { f: [tm(1, F(1, 2)), tm(nz(rng, -5, 5), 0)], g: [tm(rng.pick([2, 3, 4, 6]), 1), tm(nz(rng, -8, 8), 0)] }
    case 'root-quad':
      // like (sqrt x + 1)(3x^2 - 5x)
      return { f: [tm(rng.pick([1, 1, 2, 4]), F(1, 2)), tm(nz(rng, -5, 5), 0)], g: [tm(rng.pick([1, 2, 3, 4]), 2), tm(nz(rng, -6, 6), 1)] }
    case 'root-cubic':
      // like his (sqrt x + 2)(x^3 - x)
      return rng.bool(0.5)
        ? { f: [tm(rng.pick([1, 2, 4]), F(1, 2)), tm(nz(rng, -5, 5), 0)], g: [tm(rng.pick([1, 2]), 3), tm(nz(rng, -6, 6), 1)] }
        : { f: [tm(rng.pick([1, 2]), F(1, 2)), tm(nz(rng, -5, 5), 0)], g: [tm(rng.pick([1, 2]), 3), tm(nz(rng, -8, 8), 0)] }
    case 'neg':
      // like the test's (x^-1 - 2x)(3x^-3 + 10), "do not rewrite before differentiating"
      return {
        f: [tm(rng.pick([1, 2, 3]), -1), tm(nz(rng, -4, 4), 1)],
        g: [tm(rng.pick([1, 2, 3, 4]), rng.pick([-2, -2, -3])), tm(nz(rng, -9, 9), 0)],
      }
  }
}

const FALLBACK: Record<Family, { f: TP; g: TP }> = {
  'lin-quad': { f: [tm(3, 1), tm(-2, 0)], g: [tm(1, 2), tm(5, 0)] },
  'quad-quad': { f: [tm(1, 2), tm(-4, 0)], g: [tm(2, 2), tm(3, 1)] },
  'quad-cubic': { f: [tm(1, 2), tm(-2, 0)], g: [tm(2, 3), tm(3, 1)] },
  'quad-high': { f: [tm(1, 2), tm(4, 1)], g: [tm(1, 4), tm(-2, 0)] },
  'root-lin': { f: [tm(1, F(1, 2)), tm(3, 0)], g: [tm(2, 1), tm(-5, 0)] },
  'root-quad': { f: [tm(1, F(1, 2)), tm(-3, 0)], g: [tm(2, 2), tm(4, 1)] },
  'root-cubic': { f: [tm(1, F(1, 2)), tm(-1, 0)], g: [tm(2, 3), tm(3, 1)] },
  neg: { f: [tm(2, -1), tm(3, 1)], g: [tm(1, -2), tm(-4, 0)] },
}

/** His two board examples. */
const VIDEO_EXAMPLES: readonly { f: TP; g: TP }[] = [
  { f: [tm(1, 2), tm(1, 0)], g: [tm(3, 3), tm(-1, 1)] },
  { f: [tm(1, F(1, 2)), tm(2, 0)], g: [tm(1, 3), tm(-1, 1)] },
]

/** Products on the class's Day 5 handout and the Unit 1 tests (as functions, so any order or sign flip is caught). */
const WORKSHEET_PRODUCTS: readonly { f: TP; g: TP }[] = [
  { f: [tm(1, 2), tm(2, 0)], g: [tm(1, 1), tm(5, 0)] }, // Day 5 motivation
  { f: [tm(1, 2), tm(-3, 1)], g: [tm(1, 5), tm(3, 0)] }, // Day 5 #1a
  { f: [tm(1, F(1, 2)), tm(1, 0)], g: [tm(3, 2), tm(-5, 1)] }, // Day 5 #1b
  { f: [tm(1, 3), tm(-5, 1), tm(2, 0)], g: [tm(3, 2), tm(-2, 1)] }, // Day 5 #2 (tangent)
  { f: [tm(1, -1), tm(-2, 1)], g: [tm(3, -3), tm(10, 0)] }, // Unit 1 test Q10a
  { f: [tm(1, 3), tm(-2, 1)], g: [tm(1, -4), tm(1, -2)] }, // Set 1 test Q7a (in v)
]

const productOf = (q: { f: TP; g: TP }): TP => combine(mulRaw(q.f, q.g))
export const isWorksheetProduct = (f: TP, g: TP): boolean => {
  const p = productOf({ f, g })
  return [...WORKSHEET_PRODUCTS, ...VIDEO_EXAMPLES].some((q) => equalTP(p, productOf(q)) || equalTP(p, scaleTP(productOf(q), -1)))
}

/** Shared filter: two terms each, no common factor in a bracket, numbers small, never his example or a handout's product. */
function niceWork(w: Work, limit = 40): boolean {
  if (w.f.length < 2 || w.g.length < 2) return false
  // no "2x + 2" or "3x^2 + 6x": a common factor in a bracket would look like a different question
  if (content(w.f) !== 1 || content(w.g) !== 1) return false
  if (isWorksheetProduct(w.f, w.g)) return false
  if (w.N.length < 2) return false
  // like his examples: at least one pair of like terms to collect
  if (w.N.length >= w.A.length + w.B.length) return false
  return maxCoef(w.A) <= limit && maxCoef(w.B) <= limit && maxCoef(w.N) <= limit
}

const POSITIVE: [number, number] = [0.5, 3]
const ANY: [number, number] = [-3, 3]
const rangeFor = (w: Work): [number, number] => (hasFractionalPower(w.f) || hasFractionalPower(w.g) || hasNegativePower(w.f) || hasNegativePower(w.g) ? POSITIVE : ANY)
const exprAnswer = (latex: string, prefix: string, range: [number, number]): ExpressionAnswer => expressionAnswer(latex, { prefixLatex: prefix, sampleRange: range })

function productInstance(rng: Rng, pick: () => Family, ids: readonly ProductMistake[], target: string | undefined, limit = 40): Work {
  let fam = pick()
  return generateUntil(
    () => {
      fam = pick()
      const q = makeFamily(rng, fam)
      return work(q.f, q.g)
    },
    (c) => {
      if (!niceWork(c, limit)) return false
      const wrong = wrongTPs(c)
      const must = target && (ids as readonly string[]).includes(target) ? [wrong[target as ProductMistake]] : []
      return distinctTPs(c.D, ids.map((id) => wrong[id]), must)
    },
    { attempts: 120, fallback: () => work(FALLBACK[fam].f, FALLBACK[fam].g) },
  )
}

function productMisconceptions(w: Work, ids: readonly ProductMistake[], prefix: string): Misconception[] {
  const wrong = wrongTPs(w)
  return ids.flatMap((id) => {
    const t = wrong[id]
    return t ? [misconception(id, mistakeInfo(id, w), exprAnswer(L(sortDesc(t)), prefix, rangeFor(w)))] : []
  })
}

const meta = (w: Work): Record<string, string> => ({
  var: 'x',
  f: sym(w.f),
  g: sym(w.g),
  fprime: sym(w.fp),
  gprime: sym(w.gp),
  answer: sym(w.D),
})

const HINT = "Identify $f$ and $g$ by the brackets, take the two primes first, then plug into $f'g + fg'$ and expand every term."

type MistakeId = ProductMistake | 'f-and-g-swapped' | 'like-terms-slip'
const MISTAKE_VIDEO: Partial<Record<MistakeId, { t: number; label: string }>> = {
  'product-of-derivatives': { t: T.formula, label: "f' times g plus g' times f" },
  'one-product-only': { t: T.formula, label: "f' times g plus g' times f" },
  'partial-expansion': { t: T.expand, label: 'Expand: multiply every term' },
  'constant-not-zero': { t: T.constant, label: 'Constants go to 0' },
  'kept-exponent': { t: T.gPrime, label: "g'(x) with the power rule" },
  'powers-multiplied': { t: T.multiplyAdd, label: 'Multiply the coefficients, add the powers' },
  'f-and-g-swapped': { t: T.identify, label: 'Identify f and g by the brackets' },
  'like-terms-slip': { t: T.likeTerms, label: 'Collect like terms' },
}
const FROM_THE_START = { t: T.identify, label: 'Identify f and g, take the two primes, plug in' }
function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

/** The class ends every part with a ∴ line. */
function concluded(steps: SolutionStep[], lhs: string): SolutionStep[] {
  const last = steps[steps.length - 1]
  if (!last?.math) return steps
  const m = last.math.trim()
  if (m.startsWith('\\therefore')) return steps
  return [...steps.slice(0, -1), { ...last, math: m.startsWith('=') ? `\\therefore ${lhs} ${m}` : `\\therefore ${m}` }]
}

// ---------------------------------------------------------------------------
// Skill 1: his Example 1, step by step: f'(x), g'(x), then P'(x)
// ---------------------------------------------------------------------------

const STEPS_ID = 'mcv4u.product-rule.step-by-step'
const STEPS_MISTAKES: ProductMistake[] = ['product-of-derivatives', 'one-product-only', 'partial-expansion', 'powers-multiplied']

function stepsFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-quad'
  if (d === 2) return 'quad-cubic'
  return rng.pick(['quad-high', 'quad-quad'] as const)
}

const STEPS_FALLBACK: Record<Difficulty, Family> = { 1: 'lin-quad', 2: 'quad-cubic', 3: 'quad-quad' }

function generateSteps(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const n = rng.pick(NAMES.slice(0, 2))
  const target = opts.targetMisconception
  const w = generateUntil(
    () => {
      const q = makeFamily(rng, stepsFamily(rng, d))
      return work(q.f, q.g)
    },
    (c) => {
      if (!niceWork(c, 40)) return false
      const wrong = wrongTPs(c)
      if (!distinctTPs(c.D, STEPS_MISTAKES.map((id) => wrong[id]), STEPS_MISTAKES.map((id) => wrong[id]))) return false
      // parts (a) and (b): the wrong derivatives differ from the right ones and from each other
      const aWrong = [c.gp, ...(constOf(c.f).isZero() ? [] : [[...c.fp, tm(constOf(c.f), 0)]])]
      const bWrong = [c.fp, keptExponent(c.g), ...(constOf(c.g).isZero() ? [] : [[...c.gp, tm(constOf(c.g), 0)]])]
      const ok = (right: TP, list: TP[]) => list.every((p, i) => !equalTP(p, right) && list.slice(0, i).every((o) => !equalTP(o, p)))
      if (!ok(c.fp, aWrong) || !ok(c.gp, bWrong)) return false
      if (target === 'constant-not-zero' && constOf(c.f).isZero() && constOf(c.g).isZero()) return false
      return true
    },
    { attempts: 150, fallback: () => work(FALLBACK[STEPS_FALLBACK[d]].f, FALLBACK[STEPS_FALLBACK[d]].g) },
  )
  const range = rangeFor(w)
  const swapped: MisconceptionInfo = { label: LABELS['f-and-g-swapped'], explanation: `$f(x)$ is the first bracket, $${L(w.f)}$, and $g(x)$ is the second, $${L(w.g)}$.` }
  const fConst = constOf(w.f)
  const gConst = constOf(w.g)
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Identify $f(x)$, the first bracket, and find $f'(x)$.",
    answer: exprAnswer(L(w.fp), "f'(x) =", range),
    misconceptions: [
      misconception('f-and-g-swapped', { ...swapped, explanation: `${swapped.explanation} You found $g'(x)$; for part (a) take the prime of the first bracket: $f'(x) = ${L(w.fp)}$.` }, exprAnswer(L(w.gp), "f'(x) =", range)),
      ...(fConst.isZero()
        ? []
        : [misconception('constant-not-zero', { label: LABELS['constant-not-zero'], explanation: `Constants always go to $0$: the $${fConst.toLatex()}$ in $f(x) = ${L(w.f)}$ goes to $0$, so $f'(x) = ${L(w.fp)}$.` }, exprAnswer(L([...w.fp, tm(fConst, 0)]), "f'(x) =", range))]),
    ],
    steps: concluded([identifyStep(w, false), { text: `Take the prime of $f$ with the power rule. ${primeSentence(w.f)}`, math: `f'(x) = ${L(w.fp)}` }], "f'(x)"),
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Identify $g(x)$, the second bracket, and find $g'(x)$.",
    answer: exprAnswer(L(w.gp), "g'(x) =", range),
    misconceptions: [
      misconception('f-and-g-swapped', { ...swapped, explanation: `${swapped.explanation} You found $f'(x)$; for part (b) take the prime of the second bracket: $g'(x) = ${L(w.gp)}$.` }, exprAnswer(L(w.fp), "g'(x) =", range)),
      misconception('kept-exponent', mistakeInfo('kept-exponent', w), exprAnswer(L(keptExponent(w.g)), "g'(x) =", range)),
      ...(gConst.isZero()
        ? []
        : [misconception('constant-not-zero', { label: LABELS['constant-not-zero'], explanation: `Constants always go to $0$: the $${gConst.toLatex()}$ in $g(x) = ${L(w.g)}$ goes to $0$, so $g'(x) = ${L(w.gp)}$.` }, exprAnswer(L([...w.gp, tm(gConst, 0)]), "g'(x) =", range))]),
    ],
    steps: concluded([{ text: `$g(x) = ${L(w.g)}$. Take its prime with the power rule. ${primeSentence(w.g)}`, math: `g'(x) = ${L(w.gp)}` }], "g'(x)"),
  }
  const partC: ProblemPart = {
    id: 'c',
    prompt: `Use the product rule to find $${n.prime}$. Expand and collect like terms.`,
    answer: exprAnswer(L(w.D), `${n.prime} =`, range),
    misconceptions: productMisconceptions(w, STEPS_MISTAKES, `${n.prime} =`),
    steps: [
      { text: "Now we have all our components from parts (a) and (b).", math: `f(x) = ${L(w.f)},\\ f'(x) = ${L(w.fp)} \\qquad g(x) = ${L(w.g)},\\ g'(x) = ${L(w.gp)}` },
      ...finishSteps(w, n),
    ],
  }
  return makeProblem(STEPS_ID, opts, {
    stem: `Differentiate $${n.fn} = ${stemProduct(w)}$.`,
    parts: [partA, partB, partC],
    hint: HINT,
    video: videoFor(target, FROM_THE_START),
    estSeconds: d === 1 ? 120 : d === 2 ? 170 : 200,
    category: 'KU',
    marks: 4,
    meta: { ...meta(w), part_a: sym(w.fp), part_b: sym(w.gp), part_c: sym(w.D) },
  })
}

const stepByStep: Skill = {
  id: STEPS_ID,
  title: "Product rule step by step: f′, g′, then the derivative",
  description: 'Identify f and g by the brackets, take the two primes first, then plug into f′g + fg′, as in Example 1.',
  lessonId: LESSON_ID,
  misconceptionIds: [...STEPS_MISTAKES, 'f-and-g-swapped', 'kept-exponent', 'constant-not-zero'],
  generate: generateSteps,
}

// ---------------------------------------------------------------------------
// Skill 2: differentiate a product (one answer)
// ---------------------------------------------------------------------------

const DIFF_ID = 'mcv4u.product-rule.differentiate'
const DIFF_MISTAKES: ProductMistake[] = ['product-of-derivatives', 'one-product-only', 'partial-expansion', 'constant-not-zero', 'powers-multiplied']

/** Day 5 and the tests: a quadratic times a cubic or a 4th/5th power; negative powers "as written" (test Q10a). */
function diffFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return rng.pick(['lin-quad', 'lin-quad', 'quad-quad'] as const)
  if (d === 2) return rng.pick(['quad-cubic', 'quad-high', 'quad-quad'] as const)
  return rng.pick(['neg', 'neg', 'quad-high'] as const)
}

function generateDifferentiate(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const w = productInstance(rng, () => diffFamily(rng, d), DIFF_MISTAKES, target)
  const negative = hasNegativePower(w.f) || hasNegativePower(w.g)
  const n = negative ? NAMES[2] as Names : rng.pick(NAMES)
  const stem = negative
    ? `Differentiate $y = ${stemProduct(w)}$. Do not expand before differentiating.`
    : n.fn === 'y'
      ? `Determine $y'$ given $y = ${stemProduct(w)}$.`
      : `Differentiate $${n.fn} = ${stemProduct(w)}$.`
  return makeProblem(DIFF_ID, opts, {
    stem,
    parts: [
      {
        id: 'a',
        prompt: `Find $${n.prime}$. Expand and collect like terms.`,
        answer: exprAnswer(L(w.D), `${n.prime} =`, rangeFor(w)),
        misconceptions: productMisconceptions(w, DIFF_MISTAKES, `${n.prime} =`),
        steps: fullSteps(w, n, false),
      },
    ],
    hint: negative ? `${HINT} Negative powers use the power rule too: $x^{-1} \\to -x^{-2}$.` : HINT,
    video: videoFor(target, FROM_THE_START),
    estSeconds: d === 1 ? 90 : d === 2 ? 140 : 180,
    category: 'KU',
    marks: d === 3 ? 4 : 3,
    meta: meta(w),
  })
}

const differentiate: Skill = {
  id: DIFF_ID,
  title: 'Differentiate a product',
  description: 'Use f′g + fg′ on products of polynomials, including higher powers and negative powers written as given.',
  lessonId: LESSON_ID,
  misconceptionIds: [...DIFF_MISTAKES],
  generate: generateDifferentiate,
}

// ---------------------------------------------------------------------------
// Skill 3: a product with a square root (his Example 2)
// ---------------------------------------------------------------------------

const ROOT_ID = 'mcv4u.product-rule.root'
const ROOT_MISTAKES: ProductMistake[] = ['product-of-derivatives', 'one-product-only', 'partial-expansion', 'powers-multiplied']

function rootFamily(d: Difficulty): Family {
  if (d === 1) return 'root-lin'
  if (d === 2) return 'root-quad'
  return 'root-cubic'
}

function generateRoot(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const w = productInstance(rng, () => rootFamily(d), ROOT_MISTAKES, target, 30)
  const n = NAMES[2] as Names
  const range = POSITIVE
  // part (a): f'(x) after rewriting; the tempting slips are leaving x^(1/2) or getting the power wrong
  const rootTerm = w.f.find((t) => !t.p.isInteger()) as Tm
  const keptHalf: TP = [{ c: rootTerm.c.mul(F(1, 2)), p: F(1, 2) }] // brought the 1/2 forward but kept the power
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Rewrite $f(x)$, the first bracket, with a power, and find $f'(x)$.",
    answer: exprAnswer(L(w.fp), "f'(x) =", range),
    misconceptions: [
      misconception(
        'kept-exponent',
        {
          label: LABELS['kept-exponent'],
          explanation: `Rewrite $\\sqrt{x} = x^{\\frac{1}{2}}$, then bring the $\\frac{1}{2}$ forward **and** subtract 1 from the power: $\\frac{1}{2} - 1 = -\\frac{1}{2}$. So $f'(x) = ${L(w.fp)}$.`,
        },
        exprAnswer(L(keptHalf), "f'(x) =", range),
      ),
    ],
    steps: concluded(
      [
        { text: 'Because we have a square root, first rewrite it as a power: $\\sqrt{x} = x^{\\frac{1}{2}}$.', math: `f(x) = ${L(w.f)}` },
        { text: `Power rule: ${primeSentence(w.f)}`, math: `f'(x) = ${L(w.fp)}` },
      ],
      "f'(x)",
    ),
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Find $y'$. Expand and collect like terms.",
    answer: exprAnswer(L(w.D), "y' =", range),
    misconceptions: productMisconceptions(w, ROOT_MISTAKES, "y' ="),
    steps: [
      { text: `$g(x) = ${L(w.g)}$ is already in power form, so take its prime straight away. ${primeSentence(w.g)}`, math: `g'(x) = ${L(w.gp)}` },
      { ...plugStep(w, n), text: "Plug into the product rule, writing $f(x)$ as a power too (it makes the expanding easier): $f'(x)$ times $g(x)$, plus $f(x)$ times $g'(x)$." },
      ...finishSteps(w, n, 'expand'),
    ],
  }
  return makeProblem(ROOT_ID, opts, {
    stem: `Differentiate $y = ${stemProduct(w)}$.`,
    parts: [partA, partB],
    hint: "Rewrite $\\sqrt{x}$ as $x^{\\frac{1}{2}}$ first. When you expand, multiply the coefficients and add the powers.",
    video: target === 'kept-exponent' ? video(T.ex2fPrime, "f'(x): bring the 1/2 forward, subtract 1") : videoFor(target, { t: T.rewrite, label: 'Rewrite the square root as a power, then the primes' }),
    estSeconds: d === 1 ? 140 : d === 2 ? 180 : 210,
    category: 'KU',
    marks: 4,
    meta: { ...meta(w), part_a: sym(w.fp), part_b: sym(w.D) },
  })
}

const rootProduct: Skill = {
  id: ROOT_ID,
  title: 'Products with a square root',
  description: 'Rewrite √x as x^(1/2), take the primes, plug into f′g + fg′, and expand by multiplying coefficients and adding powers.',
  lessonId: LESSON_ID,
  misconceptionIds: [...ROOT_MISTAKES, 'kept-exponent'],
  generate: generateRoot,
}

// ---------------------------------------------------------------------------
// Skill 4: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.product-rule.error-analysis'
type ShownError = 'product-of-derivatives' | 'one-product-only' | 'partial-expansion' | 'constant-not-zero' | 'powers-multiplied'
const SHOWN_ERRORS: ShownError[] = ['product-of-derivatives', 'one-product-only', 'partial-expansion', 'constant-not-zero', 'powers-multiplied']
const EA_DEFAULTS: Record<Difficulty, ShownError[]> = {
  1: ['product-of-derivatives', 'one-product-only', 'constant-not-zero'],
  2: ['partial-expansion', 'constant-not-zero', 'product-of-derivatives'],
  3: ['partial-expansion', 'powers-multiplied'],
}

function eaFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return 'lin-quad'
  if (d === 2) return rng.pick(['quad-cubic', 'quad-quad'] as const)
  return rng.pick(['root-quad', 'quad-cubic'] as const)
}

/** The student's lines with the error built in, the wrong line, and its fix. */
function studentWork(w: Work, e: ShownError, n: Names): { lines: string[]; wrongLine: string; fixedLine: string } {
  const head = `f(x) = ${L(w.f)} \\qquad g(x) = ${L(w.g)}`
  const primes = `f'(x) = ${L(w.fp)} \\qquad g'(x) = ${L(w.gp)}`
  const wrong = sortDesc(wrongTPs(w)[e] as TP)
  const okPlug = `${n.prime} = ${plugged(w)}`
  switch (e) {
    case 'product-of-derivatives': {
      const line = `${n.prime} = ${br(w.fp)}${br(w.gp)}`
      return { lines: [head, primes, line, `= ${L(wrong)}`], wrongLine: line, fixedLine: okPlug }
    }
    case 'one-product-only': {
      const line = `${n.prime} = ${firstProduct(w)}`
      return { lines: [head, primes, line, `= ${L(wrong)}`], wrongLine: line, fixedLine: okPlug }
    }
    case 'constant-not-zero': {
      const kf = constOf(w.f)
      const badFp = kf.isZero() ? w.fp : [...w.fp, tm(kf, 0)]
      const badGp = kf.isZero() ? [...w.gp, tm(constOf(w.g), 0)] : w.gp
      const line = `f'(x) = ${L(badFp)} \\qquad g'(x) = ${L(badGp)}`
      const bw: Work = { ...w, fp: badFp, gp: badGp }
      return { lines: [head, line, `${n.prime} = ${plugged(bw)}`, `= ${L(wrong)}`], wrongLine: line, fixedLine: primes }
    }
    case 'partial-expansion': {
      const bad = joinTerms([...w.A, ...mulRaw(w.f.slice(0, 1), w.gp)].map((t) => term(t.c, 'x', t.p)))
      const line = `= ${bad}`
      return { lines: [head, primes, okPlug, line, `= ${L(wrong)}`], wrongLine: line, fixedLine: `= ${expanded(w)}` }
    }
    case 'powers-multiplied': {
      const bad = joinTerms([...mulRaw(w.fp, w.g, 'multiply'), ...mulRaw(w.f, w.gp, 'multiply')].map((t) => term(t.c, 'x', t.p)))
      const line = `= ${bad}`
      return { lines: [head, primes, okPlug, line, `= ${L(wrong)}`], wrongLine: line, fixedLine: `= ${expanded(w)}` }
    }
  }
}

function diagnosis(w: Work, e: ShownError): string {
  switch (e) {
    case 'product-of-derivatives':
      return "The rule is $f'g + fg'$, not $f'$ times $g'$."
    case 'one-product-only':
      return "The second product is missing: add $f(x)$ times $g'(x)$."
    case 'constant-not-zero':
      return 'A constant did not go to $0$ when taking the primes.'
    case 'partial-expansion':
      return `When expanding $${secondProduct(w)}$, only the first term of $${L(w.f)}$ was multiplied.`
    case 'powers-multiplied':
      return 'When expanding, the powers were multiplied instead of added.'
  }
}

function falseClaim(e: ShownError): string {
  switch (e) {
    case 'product-of-derivatives':
      return "The derivative should just be $f'(x)$ times $g'(x)$."
    case 'one-product-only':
      return "Only $f'(x)$ times $g(x)$ is needed."
    case 'constant-not-zero':
      return 'The constants should stay in the primes.'
    case 'partial-expansion':
      return 'Only the first term of each bracket needs to be multiplied.'
    case 'powers-multiplied':
      return 'When multiplying powers of $x$, the powers should be multiplied.'
  }
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const shown: ShownError = target && (SHOWN_ERRORS as string[]).includes(target) ? (target as ShownError) : rng.pick(EA_DEFAULTS[d])
  const n = rng.pick(NAMES.slice(0, 2))
  const w = productInstance(rng, () => eaFamily(rng, d), SHOWN_ERRORS.filter((id) => id !== 'constant-not-zero' || shown === 'constant-not-zero'), shown, 40)
  const sw = studentWork(w, shown, n)
  const hasConst = !constOf(w.f).isZero() || !constOf(w.g).isZero()
  const others = SHOWN_ERRORS.filter((id) => id !== shown && (id !== 'constant-not-zero' || hasConst))
  const claims = rng.shuffle(others).slice(0, 2)
  const choices = choiceShuffle(rng, [
    { label: diagnosis(w, shown), correct: true },
    { label: NO_MISTAKE, misconceptionId: shown },
    ...claims.map((id) => ({ label: falseClaim(id), misconceptionId: id })),
  ])
  const ids = SHOWN_ERRORS.filter((id) => id !== 'constant-not-zero' || shown === 'constant-not-zero')
  const workMd = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $${n.fn} = ${stemProduct(w)}$. Here is their work:\n\n${workMd}`,
    parts: [
      {
        id: 'a',
        prompt: 'What mistake did the student make?',
        answer: { kind: 'choice', choices },
        misconceptions: [shown, ...claims].map((id) => misconception(id, mistakeInfo(id, w))),
        steps: [
          { text: "Check each line against the steps in the video: primes first (constants go to $0$), then $f'g + fg'$ in brackets, then multiply every term and add the powers.", math: sw.wrongLine },
          { text: 'The line should be:', math: sw.fixedLine },
          { text: `$\\therefore$ ${diagnosis(w, shown)}` },
        ],
      },
      {
        id: 'b',
        prompt: `Find the correct $${n.prime}$.`,
        answer: exprAnswer(L(w.D), `${n.prime} =`, rangeFor(w)),
        misconceptions: productMisconceptions(w, ids, `${n.prime} =`),
        steps: fullSteps(w, n, hasFractionalPower(w.f)),
      },
    ],
    hint: "Compare each line with $f'g + fg'$: the primes, both products, and every term multiplied with the powers added.",
    video: videoFor(shown, { t: T.plugIn, label: 'Plug in, then expand' }),
    estSeconds: d === 1 ? 120 : d === 2 ? 160 : 190,
    category: 'TH',
    marks: d === 1 ? 3 : 4,
    meta: { ...meta(w), error: shown, shown_wrong: sym(sortDesc(wrongTPs(w)[shown] as TP)), part_b: sym(w.D) },
  })
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: "Spot and fix a product-rule error: f′g′, a missing product, a constant, a term not multiplied, or powers multiplied.",
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------
// Skill 5: expand and collect (Communication)
// ---------------------------------------------------------------------------

/**
 * Multiple choice on purpose: a typed answer would accept the plugged-in line copied from the
 * stem (numeric equivalence). Every choice is collected, in his order (powers in order).
 */
const EXPAND_ID = 'mcv4u.product-rule.expand-collect'
type ExpandMistake = 'partial-expansion' | 'powers-multiplied' | 'like-terms-slip' | 'one-product-only'
const EXPAND_MISTAKES: ExpandMistake[] = ['partial-expansion', 'powers-multiplied', 'like-terms-slip', 'one-product-only']

function expandFamily(rng: Rng, d: Difficulty): Family {
  if (d === 1) return rng.pick(['lin-quad', 'quad-quad'] as const)
  if (d === 2) return rng.pick(['quad-cubic', 'quad-high'] as const)
  return rng.pick(['root-quad', 'root-cubic', 'neg'] as const)
}

/** The highest power where like terms meet and don't cancel: flip its sign for the slip. */
function likeSlip(w: Work): TP | null {
  const all = [...w.A, ...w.B]
  const hit = w.D.find((t) => all.filter((s) => s.p.equals(t.p)).length >= 2)
  return hit ? w.D.map((t) => (t === hit ? { c: t.c.neg(), p: t.p } : t)) : null
}

function expandWrong(w: Work): Record<ExpandMistake, TP | null> {
  const base = wrongTPs(w)
  return { 'partial-expansion': base['partial-expansion'], 'powers-multiplied': base['powers-multiplied'], 'like-terms-slip': likeSlip(w), 'one-product-only': base['one-product-only'] }
}

function expandInfo(id: ExpandMistake, w: Work): MisconceptionInfo {
  if (id === 'like-terms-slip') {
    const all = [...w.A, ...w.B]
    const hit = w.D.find((t) => all.filter((s) => s.p.equals(t.p)).length >= 2) as Tm
    const group = all.filter((s) => s.p.equals(hit.p))
    return {
      label: LABELS['like-terms-slip'],
      explanation: `Collect like terms with their signs: ${group.map((s) => `$${term(s.c, 'x', s.p)}$`).join(' and ')} give $${term(hit.c, 'x', hit.p)}$, not $${term(hit.c.neg(), 'x', hit.p)}$.`,
    }
  }
  return mistakeInfo(id, w)
}

function generateExpand(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const must = target && (EXPAND_MISTAKES as string[]).includes(target) ? (target as ExpandMistake) : undefined
  const n = rng.pick(NAMES)
  const w = generateUntil(
    () => {
      const q = makeFamily(rng, expandFamily(rng, d))
      return work(q.f, q.g)
    },
    (c) => {
      if (!niceWork(c, 40) || likeSlip(c) === null) return false
      const wrong = expandWrong(c)
      return distinctTPs(c.D, EXPAND_MISTAKES.map((id) => wrong[id]), must ? [wrong[must]] : [])
    },
    { attempts: 150, fallback: () => work(FALLBACK['quad-cubic'].f, FALLBACK['quad-cubic'].g) },
  )
  const wrong = expandWrong(w)
  const available = EXPAND_MISTAKES.filter((id) => wrong[id] !== null)
  const picked = must ? [must, ...rng.shuffle(available.filter((id) => id !== must)).slice(0, 2)] : rng.shuffle(available).slice(0, 3)
  const choices = choiceShuffle(rng, [
    { label: `$${L(w.D)}$`, correct: true },
    ...picked.map((id) => ({ label: `$${L(sortDesc(wrong[id] as TP))}$`, misconceptionId: id })),
  ])
  const steps = finishSteps(w, n, 'expand')
  const m: Record<string, string> = { ...meta(w), start_line: `${firstProductSym(w)} + ${secondProductSym(w)}` }
  for (const id of picked) m[`wrong_${id.replace(/-/g, '_')}`] = sym(sortDesc(wrong[id] as TP))
  return makeProblem(EXPAND_ID, opts, {
    stem: `Using the product rule on $${n.fn} = ${stemProduct(w)}$, a student got as far as\n\n$$${n.prime} = ${plugged(w)}$$`,
    parts: [
      {
        id: 'a',
        prompt: 'Finish it: expand each product, then collect like terms. Which is the answer?',
        answer: { kind: 'choice', choices },
        misconceptions: picked.map((id) => misconception(id, expandInfo(id, w))),
        steps,
      },
    ],
    hint: 'Multiply every term in each product (multiply the coefficients, add the powers), then collect like terms with their signs.',
    video: videoFor(target, { t: T.expand, label: 'Expand and collect like terms' }),
    estSeconds: d === 1 ? 60 : d === 2 ? 80 : 100,
    category: 'COM',
    marks: 2,
    meta: m,
  })
}

const firstProductSym = (w: Work): string => `(${sym(w.fp)})*(${sym(w.g)})`
const secondProductSym = (w: Work): string => `(${sym(w.f)})*(${sym(w.gp)})`

const expandCollect: Skill = {
  id: EXPAND_ID,
  title: 'Expand and collect',
  description: 'From the plugged-in line, multiply every term (coefficients multiply, powers add) and collect like terms.',
  lessonId: LESSON_ID,
  misconceptionIds: [...EXPAND_MISTAKES],
  generate: generateExpand,
}

// ---------------------------------------------------------------------------

export const productRuleSkills: Skill[] = [stepByStep, differentiate, rootProduct, errorAnalysis, expandCollect]

/** Skill ids, for the lesson file. */
export const PRODUCT_RULE_SKILL_IDS = {
  stepByStep: STEPS_ID,
  differentiate: DIFF_ID,
  root: ROOT_ID,
  errorAnalysis: EA_ID,
  expandCollect: EXPAND_ID,
} as const
