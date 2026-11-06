/**
 * Skills for the lesson in ../lessons/higher-order-derivatives.ts. Every generator follows the
 * method the teacher uses in the video (media/analysis/IMG_7708_358MB.json, IMG_7709_508MB.json):
 *
 *   - a higher derivative is the derivative "one more time": differentiate, write the result
 *     on its own line, simplify it ("we should probably expand this one first"), then go again;
 *   - roots are rewritten as powers first ("as always"), and each step keeps the number out as
 *     a factor in front of the power rule: 6(7x^6) = 42x^6, (3/2)(-(1/2)x^(-3/2)) = -(3/4)x^(-3/2);
 *   - notation: d^2y/dx^2 has "the 2 before the y on top and after the x on the bottom";
 *     f'' can also be written f^(2), f''' as f^(3) ("they mean the exact same thing");
 *   - a quotient is differentiated twice with the quotient rule (f = top, g = bottom, primes
 *     first, (f'g - fg')/g^2), simplifying and reducing in between, then the value at a point
 *     is found by substituting x = a into y'' ("wherever we have x").
 *
 * Every solution ends with a "∴ …" line (class convention). A negative or fractional power may
 * be written back as a root at the end; he calls it optional, and the checker accepts both.
 *
 * Worksheets (docs/curriculum/unit-2-related-rates.md, Day 1, the Unit 2 tests and
 * extra-set-3-and-ap.md): the questions use the handouts' shapes and wording ("Find d²y/dx²",
 * "Find the second derivative of f(x) = …", "Find y‴", "Determine d³y/dx³", "find f″(2)", "Find
 * y″" of a quotient) with different functions; the handouts' own functions and his board
 * examples are never asked (`isWorksheetFunction`, `isWorksheetQuotient`). Velocity and
 * acceleration (s, v, a) have their own lesson and stay out, and so do products such as
 * (x² + k)√x (test Q1), which need the product rule or x^a·x^b.
 */
import { choiceShuffle, combineLikeTerms, Fraction, gcd, generateUntil, joinTerms, naturalPoly, num, poly, substitute, term, type Term } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

export const HIGHER_ORDER_LESSON_ID = 'mcv4u.u2.higher-order-derivatives'
const LESSON_ID = HIGHER_ORDER_LESSON_ID
const P = 'mcv4u.higher-order-derivatives.'

/** Final-video seconds (media/edl/higher-order-derivatives.render.json), checked against a transcript of the render. */
const T = {
  /** "For our first example, we're tasked with finding the second derivative using Leibniz notation" */
  example1: 7.0,
  /** "So we're going to take the 6 out as a factor and then apply the power rule" */
  factorOut: 23.6,
  /** "And then we're going to take the derivative of this one more time" */
  again: 38.8,
  /** "the 2 is before the y in the numerator and then after the x in the denominator" */
  leibniz: 45.8,
  /** "Now, for our next example, we're tasked with getting the third derivative of 3 square root x" */
  example2: 68.8,
  /** "First, as always, let's rewrite this instead of a square root as a power" */
  rewrite: 76.5,
  /** "When we subtract that 1 from the half, we're going to get left with negative half" */
  subtract: 90.7,
  /** "So we're going to drive it again for our second derivative" */
  second: 101.7,
  /** "Also, we could write this instead as a 2 here ... They mean the exact same thing" */
  dashes: 120.8,
  /** "We should probably expand this one first" */
  simplifyFirst: 129.4,
  /** "Taking our third derivative to get our answer" */
  third: 141.6,
  /** "if you do not want to write this x as a fraction and negative power" */
  backToRoot: 162.7,
  /** "For our third example, we have y equals x squared plus 1 over x" */
  example3: 176.6,
  /** "And here our x is the g and our f is the numerator" */
  identify: 237.2,
  /** "Now we can plug it in to find our y prime" */
  plugIn: 274.3,
  /** "So we're going to have to take this one more time ... the quotient rule again" */
  quotientAgain: 316.5,
  /** "This is all going to be over g squared. g is x squared, so g squared will be x to the power of 4" */
  gSquared: 378.1,
  /** "You can reduce it by 1x" */
  reduce: 412.3,
  /** "which means our answer for our y double prime when x equals 1" */
  evaluate: 423.0,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Sums of powers c·x^n (n rational), high power → low
// ---------------------------------------------------------------------------

type Fn = Term[]

const F = (n: number, d = 1): Fraction => new Fraction(n, d)
const fc = (t: Term): Fraction => Fraction.of(t.coef)
const fp = (t: Term): Fraction => Fraction.of(t.pow)

/** Like terms added, zero terms dropped, powers high → low. */
function tidy(ts: readonly Term[]): Fn {
  return combineLikeTerms(ts).sort((a, b) => fp(b).compare(fp(a)))
}

/** Power rule term by term (constants go to 0). */
const deriv = (f: Fn): Fn => tidy(f.filter((t) => !fp(t).isZero()).map((t) => ({ coef: fc(t).mul(fp(t)), pow: fp(t).sub(1) })))

/** The k-th derivative, k = 0, 1, 2, 3. */
function nth(f: Fn, k: number): Fn {
  let g = f
  for (let i = 0; i < k; i++) g = deriv(g)
  return g
}

/** "3x^{\frac{1}{2}} - 2x^{-2}" (the power form he works in). */
const pow = (f: Fn): string => (f.length === 0 ? '0' : poly(f))
/** "3\sqrt{x} - \frac{2}{x^{2}}" (as the question is written, or written back at the end). */
const nat = (f: Fn): string => (f.length === 0 ? '0' : naturalPoly(f))

const isWhole = (f: Fn): boolean => f.every((t) => fp(t).isInteger() && fp(t).sign() >= 0)
const constOf = (f: Fn): Fraction => f.find((t) => fp(t).isZero())?.coef as Fraction | undefined ?? F(0)

/** Value at x > 0 (fractional powers need a positive x). */
const evalFn = (f: Fn, x: number): number => f.reduce((s, t) => s + fc(t).toNumber() * x ** fp(t).toNumber(), 0)

/** SymPy/JS syntax: "(3/2)*x**(1/2) + (-2/1)*x**(-2/1)" (sympify reads 3/2 as an exact Rational). */
const symFn = (f: Fn): string => (f.length === 0 ? '0' : f.map((t) => `(${fc(t).num}/${fc(t).den})*x**(${fp(t).num}/${fp(t).den})`).join(' + '))

/** Sample points on the answer checker's range. */
const PTS = [0.63, 0.97, 1.41, 1.88, 2.37, 2.86]
const SAMPLE: [number, number] = [0.5, 3]

type Val = (x: number) => number
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))
const sameVal = (f: Val, g: Val): boolean => PTS.every((x) => close(f(x), g(x)))
/** Every listed value differs from the correct one and from each other (nulls ignored). */
function allDifferent(correct: Val, wrong: readonly (Val | null)[]): boolean {
  const list = wrong.filter((w): w is Val => w !== null)
  return list.every((w, i) => !sameVal(w, correct) && list.slice(0, i).every((o) => !sameVal(o, w)))
}

// ---------------------------------------------------------------------------
// His layout for one derivative line: c(n x^{n-1}), then multiply
// ---------------------------------------------------------------------------

/** "6\left(7x^{6}\right)", "\frac{3}{2}\left(-\frac{1}{2}x^{-\frac{3}{2}}\right)"; a linear term goes straight to its number. */
function powerRuleLine(f: Fn): string {
  const pieces = f.flatMap((t) => {
    const c = fc(t)
    const n = fp(t)
    if (n.isZero()) return []
    if (n.equals(1)) return [c.toLatex()]
    const inner = term(n, 'x', n.sub(1))
    if (c.equals(1)) return [inner]
    if (c.equals(-1)) return [`-\\left(${inner}\\right)`]
    return [`${c.toLatex()}\\left(${inner}\\right)`]
  })
  return pieces.length > 0 ? joinTerms(pieces) : '0'
}

/** "1/2 − 1 = −1/2" for the first fractional or negative power (his "subtract that 1 from the half"). */
function exponentNote(f: Fn): string {
  const t = f.find((s) => !fp(s).isZero() && !(fp(s).isInteger() && fp(s).sign() > 0))
  if (!t) return ''
  const n = fp(t)
  return ` For the power, subtract 1: $${n.toLatex()} - 1 = ${n.sub(1).toLatex()}$.`
}

/** Why-text for differentiating `g` once with the power rule. */
function powerRuleText(g: Fn, again: boolean): string {
  const lead = again ? 'Take the derivative one more time with the power rule' : 'Take the derivative with the power rule'
  const single = g.length === 1 ? (g[0] as Term) : null
  let s: string
  if (single && !fc(single).equals(1)) {
    s = `${lead}: keep $${fc(single).toLatex()}$ out as a factor and bring the power down in front of $x$, subtracting 1 from it. Then multiply.`
  } else {
    s = `${lead}, term by term: keep each number out as a factor, bring the power down in front of $x$ and subtract 1 from it, then multiply.`
  }
  if (!constOf(g).isZero()) s += ` The constant $${constOf(g).toLatex()}$ goes to $0$.`
  return s + exponentNote(g)
}

// ---------------------------------------------------------------------------
// Notation
// ---------------------------------------------------------------------------

type Style = 'leibniz' | 'prime-f' | 'prime-y'

const PRIMES = ["'", "''", "'''"]
function label(style: Style, k: number): string {
  if (style === 'leibniz') return k === 1 ? '\\frac{dy}{dx}' : `\\frac{d^{${k}}y}{dx^{${k}}}`
  if (style === 'prime-f') return `f${PRIMES[k - 1] ?? ''}(x)`
  return `y${PRIMES[k - 1] ?? ''}`
}
const lhs0 = (style: Style): string => (style === 'prime-f' ? 'f(x)' : 'y')
const ORDINAL = ['', 'first', 'second', 'third']

// ---------------------------------------------------------------------------
// Misconceptions shared by the repeated-differentiation skills
// ---------------------------------------------------------------------------

type DerivMistake = 'stopped-early' | 'squared-derivative' | 'kept-exponent' | 'exponent-sign-slip' | 'coefficient-lost' | 'constant-kept'

const DERIV_LABELS: Record<DerivMistake, string> = {
  'stopped-early': 'Stopped one derivative too early',
  'squared-derivative': 'Squared the first derivative',
  'kept-exponent': 'Kept the old power',
  'exponent-sign-slip': 'Added 1 to the power instead of subtracting',
  'coefficient-lost': 'Dropped the number in front',
  'constant-kept': "A constant didn't go to $0$",
}

/** Power-rule slips made on the last differentiation, g → g′ (null when the slip can't happen here). */
function slipFns(g: Fn): Record<'kept-exponent' | 'exponent-sign-slip' | 'coefficient-lost' | 'constant-kept', Fn | null> {
  const live = g.filter((t) => !fp(t).isZero())
  const kept = tidy(live.map((t) => ({ coef: fc(t).mul(fp(t)), pow: fp(t) })))
  const plus = tidy(live.map((t) => ({ coef: fc(t).mul(fp(t)), pow: fp(t).add(1) })))
  // the number in front dropped, its sign kept: -3x^3 -> -3x^2
  const lost = tidy(live.map((t) => ({ coef: fp(t).mul(fc(t).sign()), pow: fp(t).sub(1) })))
  const k = constOf(g)
  return {
    'kept-exponent': kept,
    'exponent-sign-slip': plus,
    'coefficient-lost': live.some((t) => !fc(t).equals(1)) ? lost : null,
    'constant-kept': k.isZero() ? null : tidy([...deriv(g), { coef: k, pow: F(0) }]),
  }
}

function derivInfo(id: DerivMistake, g: Fn, gp: Fn, style: Style, k: number): MisconceptionInfo {
  const label_ = DERIV_LABELS[id]
  const name = label(style, k)
  switch (id) {
    case 'stopped-early':
      return { label: label_, explanation: `$${label(style, k - 1)} = ${pow(g)}$ is the ${ORDINAL[k - 1]} derivative. Take the derivative one more time to get $${name} = ${pow(gp)}$.` }
    case 'squared-derivative':
      return {
        label: label_,
        explanation: `The 2s in $\\frac{d^{2}y}{dx^{2}}$ are notation, not a square: it means take the derivative of $\\frac{dy}{dx}$ one more time. So $\\frac{d^{2}y}{dx^{2}} = ${pow(gp)}$, not $\\left(${pow(g)}\\right)^{2}$.`,
      }
    case 'kept-exponent':
      return { label: label_, explanation: `With the power rule, bring the power down in front and subtract 1 from it: from $${pow(g)}$ you get $${name} = ${pow(gp)}$.` }
    case 'exponent-sign-slip':
      return { label: label_, explanation: `The power always goes down by 1, also when it is negative or a fraction.${exponentNote(g) || ' '} So $${name} = ${pow(gp)}$.` }
    case 'coefficient-lost':
      return { label: label_, explanation: `Keep the number in front out as a factor and multiply it in, like $6(7x^{6}) = 42x^{6}$ in the video: $${name} = ${pow(gp)}$.` }
    case 'constant-kept':
      return { label: label_, explanation: `$${constOf(g).toLatex()}$ is a constant, and constants go to $0$: $${name} = ${pow(gp)}$.` }
  }
}

const exprAns = (f: Fn | string, prefix: string): ExpressionAnswer =>
  expressionAnswer(typeof f === 'string' ? f : pow(f), { prefixLatex: `${prefix} =`, sampleRange: SAMPLE })

/** Wrong answers for "find the k-th derivative" given the correct (k−1)-th derivative g. */
function derivWrongs(g: Fn, style: Style, k: number, prev: Fn | null): Record<DerivMistake, { latex: string; val: Val } | null> {
  const slips = slipFns(g)
  const asW = (f: Fn | null) => (f ? { latex: pow(f), val: (x: number) => evalFn(f, x) } : null)
  return {
    'stopped-early': k >= 2 ? asW(g) : null,
    'squared-derivative':
      k === 2 && style === 'leibniz' && prev ? { latex: `\\left(${pow(g)}\\right)^{2}`, val: (x: number) => evalFn(g, x) ** 2 } : null,
    'kept-exponent': asW(slips['kept-exponent']),
    'exponent-sign-slip': asW(slips['exponent-sign-slip']),
    'coefficient-lost': asW(slips['coefficient-lost']),
    'constant-kept': asW(slips['constant-kept']),
  }
}

const DERIV_MISTAKES: DerivMistake[] = ['stopped-early', 'squared-derivative', 'kept-exponent', 'exponent-sign-slip', 'coefficient-lost', 'constant-kept']

// ---------------------------------------------------------------------------
// Families (power functions)
// ---------------------------------------------------------------------------

/** A term as numbers: c·x^(p/q). */
const tm = (c: number, p: number, q = 1): Term => ({ coef: F(c), pow: F(p, q) })

/** His board examples and the handouts' functions: never asked (also with every sign flipped). */
const WORKSHEET_FUNCTIONS: readonly Fn[] = [
  [tm(6, 7)], // video Example 1
  [tm(3, 1, 2)], // video Example 2
  [tm(1, 7)], // Day 1 Ex 1
  [tm(3, 2), tm(-5, 1, 2)], // Day 1 Ex 2
  [tm(2, 5), tm(-3, 4), tm(6, 0)], // Day 1 Ex 4
  [tm(3, 5), tm(-2, 4), tm(4, 1)], // Day 1b
  [tm(3, 4), tm(2, -3), tm(16, 1, 2)], // Set 3 test Q1
]
const fnEqual = (a: Fn, b: Fn): boolean => a.length === b.length && a.every((t, i) => fc(t).equals(fc(b[i] as Term)) && fp(t).equals(fp(b[i] as Term)))
const negFn = (f: Fn): Fn => f.map((t) => ({ coef: fc(t).neg(), pow: fp(t) }))
export const isWorksheetFunction = (f: Fn): boolean => WORKSHEET_FUNCTIONS.some((w) => fnEqual(tidy(f), tidy(w)) || fnEqual(tidy(f), tidy(negFn(w))))

type PowerFamily = 'mono' | 'poly' | 'poly-linear' | 'root' | 'mixed'

const nz = (rng: Rng, lo: number, hi: number): number => rng.nonZeroInt(lo, hi)

/** A root or reciprocal term, with a coefficient that keeps three derivatives' numbers small. */
function radicalTerm(rng: Rng): Term {
  const kind = rng.pick(['sqrt', 'sqrt', 'cbrt', 'over1', 'over2', 'overSqrt', 'over3'] as const)
  switch (kind) {
    case 'sqrt':
      return tm(rng.sign() * rng.pick([2, 4, 6, 8, 3, 5]), 1, 2)
    case 'cbrt':
      return tm(rng.sign() * rng.pick([3, 6, 9]), 1, 3)
    case 'over1':
      return tm(rng.sign() * rng.pick([2, 3, 4, 5, 6]), -1)
    case 'over2':
      return tm(rng.sign() * rng.pick([2, 3, 4, 5]), -2)
    case 'overSqrt':
      return tm(rng.sign() * rng.pick([2, 4, 6, 8]), -1, 2)
    case 'over3':
      return tm(rng.sign() * rng.pick([1, 2, 3]), -3)
  }
}

function makePower(rng: Rng, fam: PowerFamily, minDegree: number): Fn {
  switch (fam) {
    case 'mono':
      return [tm(nz(rng, -9, 9), rng.int(Math.max(3, minDegree), 8))]
    case 'poly':
    case 'poly-linear': {
      const top = rng.int(Math.max(4, minDegree), 6)
      const second = rng.int(Math.max(2, minDegree - 1), top - 1)
      const ts: Term[] = [tm(nz(rng, -6, 6), top), tm(nz(rng, -9, 9), second)]
      if (fam === 'poly-linear') ts.push(tm(nz(rng, -9, 9), 1))
      else if (rng.bool(0.5)) ts.push(tm(nz(rng, -9, 9), rng.pick([0, 1])))
      return tidy(ts)
    }
    case 'root':
      return [radicalTerm(rng)]
    case 'mixed':
      return tidy([tm(nz(rng, -5, 5), rng.int(Math.max(2, minDegree), 5)), radicalTerm(rng)])
  }
}

/** Small numbers in every line (so the work is like the handouts'), the k-th derivative not 0, never a handout's function. */
function nicePower(f: Fn, order: number): boolean {
  if (f.length === 0 || isWorksheetFunction(f)) return false
  const last = nth(f, order)
  if (last.length === 0) return false
  for (let k = 0; k <= order; k++) {
    for (const t of nth(f, k)) {
      const c = fc(t)
      if (c.den > 27 || Math.abs(c.num) > 400) return false
    }
  }
  return true
}

const FALLBACK_POWER: Record<PowerFamily, Fn> = {
  mono: [tm(5, 6)],
  poly: [tm(2, 5), tm(-4, 3), tm(7, 1)],
  'poly-linear': [tm(-3, 4), tm(5, 2), tm(-6, 1)],
  root: [tm(4, 1, 2)],
  mixed: [tm(2, 3), tm(-6, -1)],
}

// ---------------------------------------------------------------------------
// Worked solution for repeated differentiation, in his order
// ---------------------------------------------------------------------------

const hasRewrite = (f: Fn): boolean => !isWhole(f)

function rewriteStep(f: Fn, style: Style): SolutionStep {
  return {
    text: 'First, as always, rewrite each root and fraction as a power, with the number staying in front.',
    math: `${lhs0(style)} = ${pow(f)}`,
  }
}

/** One step per derivative: label = c(n x^{n−1}) = simplified, simplified before the next one. */
function derivStep(g: Fn, k: number, style: Style): SolutionStep {
  const gp = deriv(g)
  const line = powerRuleLine(g)
  const simplified = pow(gp)
  const math = line === simplified ? `${label(style, k)} = ${simplified}` : `${label(style, k)} = ${line} = ${simplified}`
  const text = powerRuleText(g, k >= 2) + (k >= 2 ? ' Simplify each derivative before taking the next one.' : '')
  return { text, math }
}

/** The ∴ line of a part; the last one adds the positive-power (root/fraction) form when it looks different. */
function conclusion(f: Fn, k: number, style: Style, last = true): SolutionStep {
  const p = pow(f)
  const n = nat(f)
  if (p === n || !last) return { text: `That is the ${ORDINAL[k]} derivative.`, math: `\\therefore ${label(style, k)} = ${p}` }
  return {
    text: `That is the ${ORDINAL[k]} derivative. If you want, write it back with positive powers (roots and fractions). It is not required, and either form is marked correct.`,
    math: `\\therefore ${label(style, k)} = ${p} = ${n}`,
  }
}

/** Parts (a), (b), … for the 1st … `order`-th derivative; the misconceptions of each part come from the line before. */
function derivParts(f: Fn, order: number, style: Style): ProblemPart[] {
  const parts: ProblemPart[] = []
  for (let k = 1; k <= order; k++) {
    const g = nth(f, k - 1)
    const gp = nth(f, k)
    const wrong = derivWrongs(g, style, k, k >= 2 ? nth(f, k - 2) : null)
    const misconceptions: Misconception[] = DERIV_MISTAKES.flatMap((id) => {
      const w = wrong[id]
      return w ? [misconception(id, derivInfo(id, g, gp, style, k), exprAns(w.latex, label(style, k)))] : []
    })
    const steps: SolutionStep[] = []
    if (k === 1 && hasRewrite(f)) steps.push(rewriteStep(f, style))
    if (k >= 2) steps.push({ text: `Start from the ${ORDINAL[k - 1]} derivative.`, math: `${label(style, k - 1)} = ${pow(g)}` })
    steps.push(derivStep(g, k, style))
    steps.push(conclusion(gp, k, style, k === order))
    parts.push({
      id: String.fromCharCode(96 + k),
      prompt: k === 1 ? `Find $${label(style, 1)}$.` : `Take the derivative one more time: find $${label(style, k)}$.`,
      answer: exprAns(gp, label(style, k)),
      misconceptions,
      steps,
    })
  }
  return parts
}

/** Values of every part's misconceptions, for the distinctness check. */
function derivPartsOk(f: Fn, order: number, style: Style, target: string | undefined): boolean {
  let targetSeen = !target
  for (let k = 1; k <= order; k++) {
    const g = nth(f, k - 1)
    const gp = nth(f, k)
    const wrong = derivWrongs(g, style, k, k >= 2 ? nth(f, k - 2) : null)
    const vals = DERIV_MISTAKES.map((id) => wrong[id]?.val ?? null)
    if (!allDifferent((x) => evalFn(gp, x), vals)) return false
    if (target && wrong[target as DerivMistake]) targetSeen = true
  }
  return targetSeen
}

const powerMeta = (f: Fn, order: number): Record<string, string> => {
  const meta: Record<string, string> = { var: 'x', f: symFn(f), answer: symFn(nth(f, order)) }
  for (let k = 1; k <= order; k++) meta[`part_${String.fromCharCode(96 + k)}`] = symFn(nth(f, k))
  return meta
}

// ---------------------------------------------------------------------------
// Skill 1: the second derivative (his Example 1)
// ---------------------------------------------------------------------------

const SECOND_ID = `${P}second-derivative`

function secondFamily(rng: Rng, d: Difficulty, target: string | undefined): PowerFamily {
  if (target === 'constant-kept') return 'poly-linear'
  if (d === 1) return 'mono'
  if (d === 2) return rng.pick(['poly', 'poly', 'poly-linear', 'root'] as const)
  return 'mixed'
}

function secondStyle(rng: Rng, target: string | undefined): Style {
  if (target === 'squared-derivative') return 'leibniz'
  return rng.pick(['leibniz', 'leibniz', 'prime-f', 'prime-y'] as const)
}

function generateSecond(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  let fam = secondFamily(rng, d, target)
  const style = secondStyle(rng, target)
  const f = generateUntil(
    () => {
      fam = secondFamily(rng, d, target)
      return makePower(rng, fam, 2)
    },
    (c) => nicePower(c, 2) && derivPartsOk(c, 2, style, target),
    { attempts: 200, fallback: () => FALLBACK_POWER[target === 'constant-kept' ? 'poly-linear' : fam] },
  )
  // the handouts' wordings: "find d²y/dx²" (his board), "Find the second derivative of f(x) = …", "Find y″"
  const stem =
    style === 'leibniz'
      ? `If $y = ${nat(f)}$, find $\\frac{d^{2}y}{dx^{2}}$.`
      : style === 'prime-f'
        ? `Find the second derivative of $f(x) = ${nat(f)}$.`
        : `Find $y''$ for $y = ${nat(f)}$.`
  return makeProblem(SECOND_ID, opts, {
    stem,
    parts: derivParts(f, 2, style),
    hint: 'Differentiate once and simplify, then take the derivative one more time. Rewrite roots and fractions as powers first.',
    video: style === 'leibniz' && d === 1 ? video(T.example1, 'Example 1: the second derivative in Leibniz notation') : video(T.again, 'Take the derivative one more time'),
    estSeconds: d === 1 ? 70 : d === 2 ? 95 : 120,
    category: 'KU',
    marks: d === 1 ? 2 : 3,
    meta: powerMeta(f, 2),
  })
}

const secondDerivative: Skill = {
  id: SECOND_ID,
  title: 'The second derivative',
  description: 'Differentiate, simplify, then differentiate one more time: d²y/dx², f″(x) or y″.',
  lessonId: LESSON_ID,
  misconceptionIds: [...DERIV_MISTAKES],
  generate: generateSecond,
}

// ---------------------------------------------------------------------------
// Skill 2: the third derivative (his Example 2)
// ---------------------------------------------------------------------------

const THIRD_ID = `${P}third-derivative`
const THIRD_MISTAKES: DerivMistake[] = ['stopped-early', 'kept-exponent', 'exponent-sign-slip', 'coefficient-lost', 'constant-kept']

function thirdFamily(rng: Rng, d: Difficulty, target: string | undefined): PowerFamily {
  if (target === 'constant-kept') return 'poly-linear'
  if (d === 1) return rng.pick(['poly', 'poly-linear'] as const)
  if (d === 2) return 'root'
  return 'mixed'
}

function generateThird(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  let fam = thirdFamily(rng, d, target)
  // his board: "f(x) = 3√x, find f^(3)(x)"; Day 1b: "find y‴"; Set 3: "d³y/dx³"
  const style: Style = rng.pick(['prime-f', 'prime-f', 'prime-y', 'leibniz'] as const)
  const f = generateUntil(
    () => {
      fam = thirdFamily(rng, d, target)
      return makePower(rng, fam, 3)
    },
    (c) => nicePower(c, 3) && (d !== 1 || nth(c, 3).length >= 1) && derivPartsOk(c, 3, style, target),
    { attempts: 200, fallback: () => FALLBACK_POWER[target === 'constant-kept' ? 'poly-linear' : fam] },
  )
  const stem =
    style === 'prime-f'
      ? `$f(x) = ${nat(f)}$. Find $f^{(3)}(x)$.`
      : style === 'prime-y'
        ? `Find $y'''$ for $y = ${nat(f)}$.`
        : `Determine $\\frac{d^{3}y}{dx^{3}}$ for $y = ${nat(f)}$.`
  const parts = derivParts(f, 3, style).map((p) => ({ ...p, misconceptions: p.misconceptions.filter((m) => (THIRD_MISTAKES as string[]).includes(m.id)) }))
  return makeProblem(THIRD_ID, opts, {
    stem,
    parts,
    hint: 'Rewrite as powers first. Take one derivative per line and simplify each line before the next one.',
    video: d === 1 ? video(T.third, 'Taking the third derivative') : video(T.rewrite, 'Example 2: rewrite as a power, then three derivatives'),
    estSeconds: d === 1 ? 110 : d === 2 ? 135 : 175,
    category: 'KU',
    marks: d === 3 ? 4 : 3,
    meta: powerMeta(f, 3),
  })
}

const thirdDerivative: Skill = {
  id: THIRD_ID,
  title: 'The third derivative',
  description: 'Rewrite as powers, then take three derivatives, simplifying each line: f⁽³⁾(x), y‴ or d³y/dx³.',
  lessonId: LESSON_ID,
  misconceptionIds: [...THIRD_MISTAKES],
  generate: generateThird,
}

// ---------------------------------------------------------------------------
// Quotients y = top/(k x^m), differentiated twice with the quotient rule (his Example 3)
// ---------------------------------------------------------------------------

/** k·x^m */
interface Mono {
  k: number
  m: number
}
/** y = top / (k x^m); top has whole-number powers. */
interface Quot {
  top: Fn
  bot: Mono
}

const monoLatex = (b: Mono): string => term(b.k, 'x', b.m)
const monoFn = (b: Mono): Fn => [tm(b.k, b.m)]
/** "\frac{x^{2} - 1}{x^{2}}"; a single term on top is written as one term: -4/x^2, 3/(2x^2), 3. */
function quotLatex(q: Quot): string {
  if (q.bot.k === 1 && q.bot.m === 0) return pow(q.top)
  if (q.top.length === 1) {
    const t = q.top[0] as Term
    const c = fc(t).div(q.bot.k)
    const n = fp(t).sub(q.bot.m)
    if (n.sign() >= 0) return term(c, 'x', n)
    const sign = c.sign() < 0 ? '-' : ''
    return `${sign}\\frac{${Math.abs(c.num)}}{${c.den === 1 ? '' : c.den}${term(1, 'x', n.neg())}}`
  }
  return `\\frac{${pow(q.top)}}{${monoLatex(q.bot)}}`
}
const quotVal = (q: Quot): Val => (x) => evalFn(q.top, x) / (q.bot.k * x ** q.bot.m)
const symQuot = (q: Quot): string => `(${symFn(q.top)})/((${q.bot.k})*x**${q.bot.m})`
const mulMono = (f: Fn, b: Mono): Fn => tidy(f.map((t) => ({ coef: fc(t).mul(b.k), pow: fp(t).add(b.m) })))
const sub = (a: Fn, b: Fn): Fn => tidy([...a, ...negFn(b)])
const add = (a: Fn, b: Fn): Fn => tidy([...a, ...b])

/** One application of the quotient rule, exactly as he lays it out. */
interface QStep {
  q: Quot
  f: Fn
  g: Mono
  fp: Fn
  gp: Mono
  /** f′g, expanded */
  A: Fn
  /** f g′, expanded */
  B: Fn
  /** A − B, collected */
  N: Fn
  /** g squared */
  g2: Mono
  /** N/g² reduced by the common number and power of x */
  out: Quot
  /** what he cancels: the number and the power of x */
  cancel: { k: number; m: number }
}

function quotientStep(q: Quot): QStep {
  const f = q.top
  const g = q.bot
  const fpr = deriv(f)
  const gp: Mono = { k: g.k * g.m, m: g.m - 1 }
  const A = mulMono(fpr, g)
  const B = mulMono(f, gp)
  const N = sub(A, B)
  const g2: Mono = { k: g.k * g.k, m: 2 * g.m }
  // reduce: the lowest power of x on top, and the gcd of the numbers (the bottom stays positive)
  const minPow = N.length > 0 ? Math.min(...N.map((t) => fp(t).toNumber())) : 0
  const r = Math.min(minPow, g2.m)
  const content = N.reduce((s, t) => gcd(s, fc(t).num), 0)
  const kNum = gcd(content, g2.k) || 1
  const outTop = tidy(N.map((t) => ({ coef: fc(t).div(kNum), pow: fp(t).sub(r) })))
  return { q, f, g, fp: fpr, gp, A, B, N, g2, out: { top: outTop, bot: { k: g2.k / kNum, m: g2.m - r } }, cancel: { k: kNum, m: r } }
}

const br = (latex: string): string => `(${latex})`
/** "(2x)(x)" / "0(x^{2})": each factor in brackets, as on the quotient-rule board. */
const prodLatex = (a: Fn, b: string): string => (a.length === 0 ? `0${br(b)}` : `${br(pow(a))}${br(b)}`)

/** The steps of one quotient-rule application, from "identify f and g" to the reduced result. */
function quotientSteps(s: QStep, name: string, again: boolean): SolutionStep[] {
  const steps: SolutionStep[] = []
  steps.push({
    text: again
      ? `Use the quotient rule again, now on $${label('prime-y', 1)}$: the new $f$ is its top and the new $g$ is its bottom.`
      : 'Use the quotient rule, $\\left(\\frac{f}{g}\\right)\' = \\frac{f\'g - fg\'}{g^{2}}$: $f$ is the top and $g$ is the bottom.',
    math: `f(x) = ${pow(s.f)} \\qquad g(x) = ${monoLatex(s.g)}`,
  })
  const constNote = !constOf(s.f).isZero() ? ` The constant $${constOf(s.f).toLatex()}$ goes to $0$.` : ''
  steps.push({
    text: `Find the two primes first, with the power rule.${constNote}`,
    math: `f'(x) = ${pow(s.fp)} \\qquad g'(x) = ${monoLatex(s.gp)}`,
  })
  const g2 = monoLatex(s.g2)
  steps.push({
    text: `Plug in: $f'(x)$ times $g(x)$, minus $f(x)$ times $g'(x)$, all over $g$ squared: $(${monoLatex(s.g)})^{2} = ${g2}$.`,
    math: `${name} = \\frac{${prodLatex(s.fp, monoLatex(s.g))} - ${prodLatex(s.f, monoLatex(s.gp))}}{${g2}}`,
  })
  const expanded = joinTerms([...s.A.map((t) => term(t.coef, 'x', t.pow)), ...negFn(s.B).map((t) => term(t.coef, 'x', t.pow))])
  steps.push({
    text: 'Expand the top, with the negative in front of $f(x)g\'(x)$ applied to every term.',
    math: `= \\frac{${expanded}}{${g2}}`,
  })
  const collected = `\\frac{${pow(s.N)}}{${g2}}`
  if (collected !== `\\frac{${expanded}}{${g2}}`) steps.push({ text: 'Collect the like terms on top.', math: `= ${collected}` })
  if (s.cancel.k !== 1 || s.cancel.m !== 0) {
    const what = [s.cancel.m > 0 ? (s.cancel.m === 1 ? 'one $x$' : `$x^{${s.cancel.m}}$`) : '', s.cancel.k !== 1 ? `$${s.cancel.k}$` : ''].filter(Boolean).join(' and ')
    steps.push({ text: `Reduce: divide the top and the bottom by ${what}.`, math: `= ${quotLatex(s.out)}` })
  }
  return steps
}

type QuotFamily = 'lin-over-x' | 'quad-over-x' | 'quad-over-x2' | 'cubic-over-x' | 'lin-over-kx'

function makeQuot(rng: Rng, fam: QuotFamily): Quot {
  switch (fam) {
    case 'lin-over-x':
      return { top: tidy([tm(nz(rng, -6, 6), 1), tm(nz(rng, -9, 9), 0)]), bot: { k: 1, m: 1 } }
    case 'quad-over-x':
      return { top: tidy([tm(nz(rng, -4, 5), 2), tm(rng.bool(0.4) ? 0 : nz(rng, -6, 6), 1), tm(nz(rng, -9, 9), 0)]), bot: { k: 1, m: 1 } }
    case 'quad-over-x2':
      return { top: tidy([tm(nz(rng, -4, 4), 2), tm(nz(rng, -5, 5), 1), tm(nz(rng, -6, 6), 0)]), bot: { k: 1, m: 2 } }
    case 'cubic-over-x':
      return { top: tidy([tm(nz(rng, -3, 3), 3), tm(nz(rng, -8, 8), 0)]), bot: { k: 1, m: 1 } }
    case 'lin-over-kx':
      return { top: tidy([tm(nz(rng, -6, 6), 1), tm(nz(rng, -9, 9), 0)]), bot: { k: rng.pick([2, 3]), m: 1 } }
  }
}

/** His Example 3 and the Day 1 handout's quotient, never asked (also with the top negated). */
const WORKSHEET_QUOTIENTS: readonly Quot[] = [
  { top: [tm(1, 2), tm(1, 0)], bot: { k: 1, m: 1 } }, // video Example 3: (x² + 1)/x
  { top: [tm(5, 1), tm(-3, 0)], bot: { k: 2, m: 1 } }, // Day 1 Ex 3: (5x − 3)/(2x)
]
export const isWorksheetQuotient = (q: Quot): boolean =>
  WORKSHEET_QUOTIENTS.some((w) => w.bot.k === q.bot.k && w.bot.m === q.bot.m && (fnEqual(tidy(q.top), tidy(w.top)) || fnEqual(tidy(q.top), tidy(negFn(w.top)))))

const FALLBACK_QUOT: Record<QuotFamily, Quot> = {
  'lin-over-x': { top: [tm(3, 1), tm(4, 0)], bot: { k: 1, m: 1 } },
  'quad-over-x': { top: [tm(2, 2), tm(-3, 1), tm(5, 0)], bot: { k: 1, m: 1 } },
  'quad-over-x2': { top: [tm(1, 2), tm(3, 1), tm(-2, 0)], bot: { k: 1, m: 2 } },
  'cubic-over-x': { top: [tm(2, 3), tm(-5, 0)], bot: { k: 1, m: 1 } },
  'lin-over-kx': { top: [tm(4, 1), tm(5, 0)], bot: { k: 3, m: 1 } },
}

type QuotMistake = 'stopped-early' | 'reversed-order' | 'plus-instead-of-minus' | 'denominator-not-squared' | 'quotient-of-derivatives'
const QUOT_MISTAKES: QuotMistake[] = ['stopped-early', 'reversed-order', 'plus-instead-of-minus', 'denominator-not-squared', 'quotient-of-derivatives']

const QUOT_LABELS: Record<QuotMistake, string> = {
  'stopped-early': 'Stopped after the first derivative',
  'reversed-order': "Subtracted in the wrong order ($fg' - f'g$)",
  'plus-instead-of-minus': 'Added the two products instead of subtracting',
  'denominator-not-squared': 'Forgot to square the bottom',
  'quotient-of-derivatives': 'Divided the two derivatives',
}

interface Wrong {
  latex: string
  val: Val
}

/** Wrong results of one quotient-rule application (`prevOut` is what "stopping early" would give). */
function quotWrongs(s: QStep, prevOut: Quot | null): Record<QuotMistake, Wrong | null> {
  const g = s.g
  const asQ = (top: Fn, bot: Mono): Wrong => {
    const q = { top, bot }
    return { latex: quotLatex(q), val: quotVal(q) }
  }
  const fOverG = (): Wrong | null => {
    if (s.gp.k === 0) return null
    if (s.fp.length === 0) return { latex: '0', val: () => 0 }
    const q: Quot = { top: s.fp, bot: s.gp }
    return { latex: quotLatex(q), val: quotVal(q) }
  }
  return {
    'stopped-early': prevOut ? { latex: quotLatex(prevOut), val: quotVal(prevOut) } : null,
    'reversed-order': asQ(negFn(s.N), s.g2),
    // with f' = 0 the plus and the reversed order give the same thing: keep only one
    'plus-instead-of-minus': s.A.length === 0 ? null : asQ(add(s.A, s.B), s.g2),
    'denominator-not-squared': asQ(s.N, g),
    'quotient-of-derivatives': fOverG(),
  }
}

function quotInfo(id: QuotMistake, s: QStep, name: string): MisconceptionInfo {
  const label_ = QUOT_LABELS[id]
  switch (id) {
    case 'stopped-early':
      return { label: label_, explanation: `That is $y'$. For $y''$, use the quotient rule one more time on $y' = ${quotLatex(s.q)}$.` }
    case 'reversed-order':
      return { label: label_, explanation: `Order matters on top: $f'(x)g(x)$ first, then subtract $f(x)g'(x)$. Swapping them flips the sign of $${name}$.` }
    case 'plus-instead-of-minus':
      return { label: label_, explanation: `The quotient rule has a minus between the two products: $f'g - fg'$, all over $g^{2}$.` }
    case 'denominator-not-squared':
      return { label: label_, explanation: `The bottom is $g$ squared: $(${monoLatex(s.g)})^{2} = ${monoLatex(s.g2)}$.` }
    case 'quotient-of-derivatives':
      return { label: label_, explanation: `You can't just divide $f'$ by $g'$. Plug $f$, $f'$, $g$ and $g'$ into $\\frac{f'g - fg'}{g^{2}}$.` }
  }
}

const ratAns = (latex: string, prefix: string): ExpressionAnswer => expressionAnswer(latex, { prefixLatex: `${prefix} =`, sampleRange: SAMPLE })

interface QuotWork {
  q: Quot
  first: QStep
  second: QStep
}
const quotWork = (q: Quot): QuotWork => {
  const first = quotientStep(q)
  return { q, first, second: quotientStep(first.out) }
}

/** Small numbers, a nonzero y″, every wrong answer visible and distinct. */
function niceQuot(w: QuotWork, target: string | undefined): boolean {
  if (isWorksheetQuotient(w.q) || w.first.N.length === 0 || w.second.N.length === 0) return false
  const big = (f: Fn) => f.some((t) => Math.abs(fc(t).num) > 60 || fc(t).den !== 1)
  if (big(w.first.N) || big(w.second.N) || big(w.second.A) || big(w.second.B)) return false
  const a = quotWrongs(w.first, null)
  const b = quotWrongs(w.second, w.first.out)
  if (!allDifferent(quotVal(w.first.out), QUOT_MISTAKES.map((id) => a[id]?.val ?? null))) return false
  if (!allDifferent(quotVal(w.second.out), QUOT_MISTAKES.map((id) => b[id]?.val ?? null))) return false
  return !target || a[target as QuotMistake] !== null || b[target as QuotMistake] !== null
}

const QUOT_ID = `${P}quotient-twice`

function quotFamily(rng: Rng, d: Difficulty): QuotFamily {
  if (d === 1) return 'lin-over-x'
  if (d === 2) return rng.pick(['quad-over-x', 'quad-over-x', 'lin-over-kx'] as const)
  return rng.pick(['cubic-over-x', 'quad-over-x2'] as const)
}

function quotMisconceptions(s: QStep, prev: Quot | null, name: string): Misconception[] {
  const wrong = quotWrongs(s, prev)
  return QUOT_MISTAKES.flatMap((id) => {
    const w = wrong[id]
    return w ? [misconception(id, quotInfo(id, s, name), ratAns(w.latex, name))] : []
  })
}

function generateQuotient(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  let fam = quotFamily(rng, d)
  const w = generateUntil(
    () => {
      fam = quotFamily(rng, d)
      return quotWork(makeQuot(rng, fam))
    },
    (c) => niceQuot(c, target),
    { attempts: 200, fallback: () => quotWork(FALLBACK_QUOT[fam]) },
  )
  const y1 = quotLatex(w.first.out)
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Find $y'$. Simplify it before you go on.",
    answer: ratAns(y1, "y'"),
    misconceptions: quotMisconceptions(w.first, null, "y'"),
    steps: [...quotientSteps(w.first, "y'", false), { text: 'That is the first derivative.', math: `\\therefore y' = ${y1}` }],
  }
  const y2 = quotLatex(w.second.out)
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Take the derivative one more time: find $y''$.",
    answer: ratAns(y2, "y''"),
    misconceptions: quotMisconceptions(w.second, w.first.out, "y''"),
    steps: [
      { text: 'Start from the first derivative.', math: `y' = ${y1}` },
      ...quotientSteps(w.second, "y''", true),
      { text: 'That is the second derivative.', math: `\\therefore y'' = ${y2}` },
    ],
  }
  return makeProblem(QUOT_ID, opts, {
    // Day 1 Ex 3's wording: "Find y″ for y = …"
    stem: `Find $y''$ for $y = ${quotLatex(w.q)}$.`,
    parts: [partA, partB],
    hint: "Quotient rule for $y'$ ($f$ = top, $g$ = bottom, primes first), simplify, then the quotient rule again on $y'$.",
    video: video(target === 'stopped-early' ? T.quotientAgain : T.example3, target === 'stopped-early' ? 'The quotient rule again' : "Example 3: y'' with the quotient rule twice"),
    estSeconds: d === 1 ? 170 : d === 2 ? 200 : 230,
    category: 'KU',
    marks: 4,
    meta: { var: 'x', y: symQuot(w.q), part_a: symQuot(w.first.out), part_b: symQuot(w.second.out), answer: symQuot(w.second.out) },
  })
}

const quotientTwice: Skill = {
  id: QUOT_ID,
  title: 'The second derivative of a quotient',
  description: 'Use the quotient rule for y′, simplify, then use it again for y″.',
  lessonId: LESSON_ID,
  misconceptionIds: [...QUOT_MISTAKES],
  generate: generateQuotient,
}

// ---------------------------------------------------------------------------
// Skill 4: the value of a higher derivative at a point (his y″(1))
// ---------------------------------------------------------------------------

const AT_ID = `${P}value-at-a-point`
type AtMistake = 'used-first-derivative' | 'used-function' | 'substituted-first'
const AT_MISTAKES: AtMistake[] = ['used-first-derivative', 'used-function', 'substituted-first']

const AT_LABELS: Record<AtMistake, string> = {
  'used-first-derivative': 'Used the first derivative',
  'used-function': 'Used the original function',
  'substituted-first': 'Substituted before differentiating',
}

/** Exact value of c·x^n terms at x = a (roots only at perfect powers), or null. */
function exactAt(f: Fn, a: number): Fraction | null {
  let s = F(0)
  for (const t of f) {
    const n = fp(t)
    const root = n.den === 1 ? a : n.den === 2 ? (a > 0 && Number.isInteger(Math.sqrt(a)) ? Math.sqrt(a) : null) : n.den === 3 ? Math.round(Math.cbrt(a)) ** 3 === a ? Math.round(Math.cbrt(a)) : null : null
    if (root === null || (root === 0 && n.num < 0)) return null
    s = s.add(fc(t).mul(F(root).pow(n.num)))
  }
  return s
}
const exactQuotAt = (q: Quot, a: number): Fraction | null => {
  const top = exactAt(q.top, a)
  return top && a !== 0 ? top.div(F(q.bot.k).mul(F(a).pow(q.bot.m))) : null
}

interface AtCase {
  kind: 'power' | 'quot'
  f: Fn
  q: Quot | null
  a: number
  style: Style
  value: Fraction
  values: Record<AtMistake, Fraction>
}

function atCase(rng: Rng, d: Difficulty): AtCase | null {
  if (d === 3) {
    const q = makeQuot(rng, rng.pick(['quad-over-x', 'lin-over-x', 'cubic-over-x'] as const))
    const w = quotWork(q)
    const a = rng.pick([1, 2, -1, -2])
    const v2 = exactQuotAt(w.second.out, a)
    const v1 = exactQuotAt(w.first.out, a)
    const v0 = exactQuotAt(q, a)
    if (!v2 || !v1 || !v0 || isWorksheetQuotient(q) || w.second.N.length === 0) return null
    return { kind: 'quot', f: [], q, a, style: 'prime-y', value: v2, values: { 'used-first-derivative': v1, 'used-function': v0, 'substituted-first': F(0) } }
  }
  const f = d === 1 ? makePower(rng, rng.pick(['poly', 'poly-linear'] as const), 2) : makePower(rng, rng.pick(['mixed', 'root'] as const), 2)
  const a = d === 1 ? rng.pick([-2, -1, 1, 2, 3]) : rng.pick([1, 4, 9, 1, 4, 8, 2])
  if (!nicePower(f, 2)) return null
  const v2 = exactAt(nth(f, 2), a)
  const v1 = exactAt(nth(f, 1), a)
  const v0 = exactAt(f, a)
  if (!v2 || !v1 || !v0) return null
  return { kind: 'power', f, q: null, a, style: rng.pick(['prime-f', 'prime-f', 'prime-y'] as const), value: v2, values: { 'used-first-derivative': v1, 'used-function': v0, 'substituted-first': F(0) } }
}

const AT_FALLBACK = (): AtCase => {
  const f: Fn = [tm(2, 4), tm(-5, 3), tm(3, 1)]
  return {
    kind: 'power',
    f,
    q: null,
    a: 2,
    style: 'prime-f',
    value: exactAt(nth(f, 2), 2) as Fraction,
    values: { 'used-first-derivative': exactAt(nth(f, 1), 2) as Fraction, 'used-function': exactAt(f, 2) as Fraction, 'substituted-first': F(0) },
  }
}

function atInfo(id: AtMistake, c: AtCase, name: string): MisconceptionInfo {
  const at = `${name.replace('(x)', '')}(${c.a})`
  switch (id) {
    case 'used-first-derivative':
      return { label: AT_LABELS[id], explanation: `$${num(c.values[id])}$ is the first derivative at $x = ${c.a}$. Take the derivative one more time first, then substitute: $${at} = ${num(c.value)}$.` }
    case 'used-function':
      return { label: AT_LABELS[id], explanation: `$${num(c.values[id])}$ is the original function at $x = ${c.a}$. Find the second derivative first, then substitute $x = ${c.a}$.` }
    case 'substituted-first':
      return {
        label: AT_LABELS[id],
        explanation: `If you put $x = ${c.a}$ in first you get a number, and the derivative of a number is $0$. Find the second derivative first, then substitute $x = ${c.a}$ wherever there is an $x$.`,
      }
  }
}

function generateAt(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const c = generateUntil(
    () => atCase(rng, d),
    (s): s is AtCase => {
      if (!s) return false
      if (s.value.isZero() || s.value.den > 64 || Math.abs(s.value.num) > 999) return false
      const vals = [s.value, ...AT_MISTAKES.map((id) => s.values[id])]
      return vals.every((v, i) => vals.slice(0, i).every((o) => !o.equals(v)))
    },
    { attempts: 300, fallback: AT_FALLBACK },
  ) as AtCase
  const name = c.kind === 'quot' ? "y''" : label(c.style, 2)
  const at = `${name.replace('(x)', '')}(${c.a})`
  let steps: SolutionStep[]
  let stem: string
  if (c.kind === 'quot' && c.q) {
    const w = quotWork(c.q)
    const y2 = w.second.out
    stem = `$y = ${quotLatex(c.q)}$. Find $y''(${c.a})$.`
    steps = [
      ...quotientSteps(w.first, "y'", false),
      ...quotientSteps(w.second, "y''", true),
      {
        text: `Now substitute $x = ${c.a}$ wherever there is an $x$ in $y''$.`,
        math: `${at} = \\frac{${substitute(y2.top, c.a)}}{${substitute(monoFn(y2.bot), c.a)}} = ${num(c.value)}`,
      },
      { text: 'That is the value of the second derivative there.', math: `\\therefore ${at} = ${num(c.value)}` },
    ]
  } else {
    const f2 = nth(c.f, 2)
    stem = c.style === 'prime-f' ? `Find $f''(${c.a})$ for $f(x) = ${nat(c.f)}$.` : `$y = ${nat(c.f)}$. Find $y''(${c.a})$.`
    steps = [
      ...(hasRewrite(c.f) ? [rewriteStep(c.f, c.style)] : []),
      derivStep(c.f, 1, c.style),
      derivStep(nth(c.f, 1), 2, c.style),
      { text: `Now substitute $x = ${c.a}$ wherever there is an $x$ in the second derivative.`, math: `${at} = ${substitute(f2, c.a)} = ${num(c.value)}` },
      { text: 'That is the value of the second derivative there.', math: `\\therefore ${at} = ${num(c.value)}` },
    ]
  }
  return makeProblem(AT_ID, opts, {
    stem,
    parts: [
      {
        id: 'a',
        prompt: `Find $${at}$.`,
        answer: numericAnswer(c.value),
        misconceptions: AT_MISTAKES.map((id) => misconception(id, atInfo(id, c, name), numericAnswer(c.values[id]))),
        steps,
      },
    ],
    hint: 'Find the second derivative first, then substitute the value of $x$ wherever there is an $x$.',
    video: video(T.evaluate, "Substitute x = 1 into y''"),
    estSeconds: d === 1 ? 95 : d === 2 ? 125 : 210,
    category: 'APP',
    marks: 3,
    meta: {
      var: 'x',
      ...(c.kind === 'quot' && c.q ? { y: symQuot(c.q), second: symQuot(quotWork(c.q).second.out) } : { f: symFn(c.f), second: symFn(nth(c.f, 2)) }),
      a: c.a,
      value: c.value.toString(),
      answer: c.value.toString(),
    },
  })
}

const valueAtPoint: Skill = {
  id: AT_ID,
  title: 'A second derivative at a point',
  description: 'Find f″(x) or y″ first, then substitute x = a.',
  lessonId: LESSON_ID,
  misconceptionIds: [...AT_MISTAKES],
  generate: generateAt,
}

// ---------------------------------------------------------------------------
// Skill 5: notation (Communication)
// ---------------------------------------------------------------------------

const NOTATION_ID = `${P}notation`
type NotationMistake = 'twos-misplaced' | 'two-on-top-only' | 'squared-derivative' | 'power-not-order' | 'times-not-order' | 'wrong-count'
const NOTATION_MISTAKES: NotationMistake[] = ['twos-misplaced', 'two-on-top-only', 'squared-derivative', 'power-not-order', 'times-not-order', 'wrong-count']

const NOTATION_INFO: Record<NotationMistake, MisconceptionInfo> = {
  'twos-misplaced': { label: 'The 2s are in the wrong places', explanation: 'In $\\frac{d^{2}y}{dx^{2}}$ the 2 goes before the $y$ on top and after the $x$ on the bottom.' },
  'two-on-top-only': { label: 'The bottom needs its 2 as well', explanation: 'Both 2s are written: $d^{2}y$ on top and $dx^{2}$ on the bottom.' },
  'squared-derivative': {
    label: 'Squared the first derivative',
    explanation: '$\\frac{d^{2}y}{dx^{2}}$ is the derivative of $\\frac{dy}{dx}$ taken one more time. It is not $\\frac{dy}{dx}$ squared.',
  },
  'power-not-order': { label: 'A power, not a derivative', explanation: 'Without brackets, $f^{3}(x)$ reads as $f(x)$ cubed. The order of a derivative goes in brackets: $f^{(3)}(x)$.' },
  'times-not-order': { label: 'A multiple, not a derivative', explanation: "The number in brackets counts the derivatives. It doesn't multiply anything." },
  'wrong-count': { label: 'Wrong number of dashes', explanation: 'Each dash is one derivative: the number in brackets must match the number of dashes.' },
}

function generateNotation(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const f = generateUntil(
    () => makePower(rng, d === 1 ? 'mono' : d === 2 ? 'poly' : 'root', 2),
    (c) => nicePower(c, 2) && c.length <= 2,
    { fallback: () => FALLBACK_POWER.mono },
  )
  const f1 = nth(f, 1)
  const f2 = nth(f, 2)
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Which line writes the second derivative of $y = ${nat(f)}$ correctly in Leibniz notation?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$\\frac{d^{2}y}{dx^{2}} = ${pow(f2)}$`, correct: true },
        { label: `$\\frac{dy^{2}}{d^{2}x} = ${pow(f2)}$`, misconceptionId: 'twos-misplaced' },
        { label: `$\\frac{d^{2}y}{dx} = ${pow(f2)}$`, misconceptionId: 'two-on-top-only' },
        { label: `$\\frac{d^{2}y}{dx^{2}} = \\left(${pow(f1)}\\right)^{2}$`, misconceptionId: 'squared-derivative' },
      ]),
    },
    misconceptions: (['twos-misplaced', 'two-on-top-only', 'squared-derivative'] as const).map((id) => misconception(id, NOTATION_INFO[id])),
    steps: [
      { text: `The first derivative is $\\frac{dy}{dx} = ${pow(f1)}$. Take the derivative one more time.`, math: `\\frac{d^{2}y}{dx^{2}} = ${pow(f2)}` },
      { text: 'In the notation, the 2 is before the $y$ on top and after the $x$ on the bottom.', math: `\\therefore \\frac{d^{2}y}{dx^{2}} = ${pow(f2)}` },
    ],
  }
  const order = d === 3 ? 3 : rng.pick([2, 3])
  const dashes = order === 2 ? "f''(x)" : "f'''(x)"
  const otherDashes = order === 2 ? "f'''(x)" : "f''(x)"
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Which of these means the same as $${dashes}$?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$f^{(${order})}(x)$`, correct: true },
        { label: `$f^{${order}}(x)$`, misconceptionId: 'power-not-order' },
        { label: `$${order}f'(x)$`, misconceptionId: 'times-not-order' },
        { label: `$${otherDashes}$`, misconceptionId: 'wrong-count' },
      ]),
    },
    misconceptions: (['power-not-order', 'times-not-order', 'wrong-count'] as const).map((id) => misconception(id, NOTATION_INFO[id])),
    steps: [
      {
        text: `The number in brackets counts the derivatives, so $f^{(${order})}(x)$ is the ${ORDINAL[order]} derivative, the same as ${order} dashes. They mean the exact same thing.`,
        math: `\\therefore ${dashes} = f^{(${order})}(x)`,
      },
    ],
  }
  return makeProblem(NOTATION_ID, opts, {
    stem: 'Communication: write higher derivatives the way the video does.',
    parts: [partA, partB],
    hint: 'In $\\frac{d^{2}y}{dx^{2}}$ the 2 is before the $y$ on top and after the $x$ on the bottom; a number in brackets counts the derivatives.',
    video: video(opts.targetMisconception && ['power-not-order', 'times-not-order', 'wrong-count'].includes(opts.targetMisconception) ? T.dashes : T.leibniz, 'Notation for higher derivatives'),
    estSeconds: d === 1 ? 50 : d === 2 ? 60 : 70,
    category: 'COM',
    marks: 2,
    meta: { var: 'x', f: symFn(f), first: symFn(f1), second: symFn(f2), order },
  })
}

const notation: Skill = {
  id: NOTATION_ID,
  title: 'Notation for higher derivatives',
  description: 'Write d²y/dx² with the 2s in the right places, and read f⁽²⁾ and f⁽³⁾ as derivatives.',
  lessonId: LESSON_ID,
  misconceptionIds: [...NOTATION_MISTAKES],
  generate: generateNotation,
}

// ---------------------------------------------------------------------------
// Skill 6: error analysis (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = `${P}error-analysis`
type ShownError = 'kept-exponent' | 'exponent-sign-slip' | 'coefficient-lost' | 'constant-kept' | 'squared-derivative'
const SHOWN_ERRORS: ShownError[] = ['kept-exponent', 'exponent-sign-slip', 'coefficient-lost', 'constant-kept', 'squared-derivative']

const EA_DEFAULTS: Record<Difficulty, ShownError[]> = {
  1: ['kept-exponent', 'coefficient-lost', 'squared-derivative'],
  2: ['constant-kept', 'kept-exponent', 'coefficient-lost', 'squared-derivative'],
  3: ['exponent-sign-slip', 'constant-kept', 'coefficient-lost'],
}

function eaFamily(rng: Rng, d: Difficulty, shown: ShownError): PowerFamily {
  if (shown === 'constant-kept') return 'poly-linear'
  if (shown === 'exponent-sign-slip') return rng.pick(['root', 'mixed'] as const)
  if (d === 1) return 'mono'
  if (d === 2) return rng.pick(['poly', 'poly-linear'] as const)
  return rng.pick(['root', 'mixed'] as const)
}

/** The student's (wrong) second derivative for the shown error. */
function shownSecond(f: Fn, e: ShownError): { latex: string; val: Val; line: string } {
  const f1 = nth(f, 1)
  if (e === 'squared-derivative') {
    const sq = `\\left(${pow(f1)}\\right)^{2}`
    return { latex: sq, val: (x) => evalFn(f1, x) ** 2, line: `\\frac{d^{2}y}{dx^{2}} = \\left(\\frac{dy}{dx}\\right)^{2} = ${sq}` }
  }
  const wrong = slipFns(f1)[e] as Fn
  // the line as the student writes it: the factor out front, then the slip inside the bracket
  const pieces = f1.flatMap((t) => {
    const c = fc(t)
    const n = fp(t)
    if (n.isZero()) return e === 'constant-kept' ? [c.toLatex()] : []
    const newPow = e === 'kept-exponent' ? n : e === 'exponent-sign-slip' ? n.add(1) : n.sub(1)
    const inner = term(n, 'x', newPow)
    if (e === 'coefficient-lost') return [c.sign() < 0 ? term(n.neg(), 'x', newPow) : inner]
    if (inner === 'x') return [term(c, 'x', 1)]
    return c.equals(1) ? [inner] : [`${c.toLatex()}\\left(${inner}\\right)`]
  })
  return { latex: pow(wrong), val: (x) => evalFn(wrong, x), line: `\\frac{d^{2}y}{dx^{2}} = ${joinTerms(pieces)} = ${pow(wrong)}` }
}

const EA_DIAGNOSIS: Record<ShownError, string> = {
  'kept-exponent': 'In the second derivative the power was not reduced: it has to go down by 1.',
  'exponent-sign-slip': 'In the second derivative 1 was added to the power instead of subtracted.',
  'coefficient-lost': 'In the second derivative the number in front was dropped instead of kept out as a factor and multiplied in.',
  'constant-kept': 'In the second derivative a constant was kept; constants go to $0$.',
  'squared-derivative': 'The first derivative was squared; $\\frac{d^{2}y}{dx^{2}}$ means take the derivative one more time.',
}
const EA_FALSE: Record<ShownError, string> = {
  'kept-exponent': 'The power should stay the same in the second derivative.',
  'exponent-sign-slip': 'For a negative power you add 1 instead of subtracting 1.',
  'coefficient-lost': 'The number in front should be dropped before taking the derivative again.',
  'constant-kept': 'A constant in the first derivative stays in the second derivative.',
  'squared-derivative': '$\\frac{d^{2}y}{dx^{2}}$ means the first derivative squared.',
}
const NO_MISTAKE = 'There is no mistake. The work is correct.'

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const shown: ShownError = target && (SHOWN_ERRORS as string[]).includes(target) ? (target as ShownError) : rng.pick(EA_DEFAULTS[d])
  const f = generateUntil(
    () => makePower(rng, eaFamily(rng, d, shown), 2),
    (c) => {
      if (!nicePower(c, 2)) return false
      const f1 = nth(c, 1)
      const f2 = nth(c, 2)
      const wrong = derivWrongs(f1, 'leibniz', 2, c)
      if (!wrong[shown]) return false
      const vals = SHOWN_ERRORS.map((id) => wrong[id]?.val ?? null)
      return allDifferent((x) => evalFn(f2, x), vals)
    },
    { attempts: 300, fallback: () => (shown === 'constant-kept' ? FALLBACK_POWER['poly-linear'] : shown === 'exponent-sign-slip' ? FALLBACK_POWER.root : FALLBACK_POWER.poly) },
  )
  const f1 = nth(f, 1)
  const f2 = nth(f, 2)
  const sw = shownSecond(f, shown)
  const lines = [...(hasRewrite(f) ? [`y = ${pow(f)}`] : []), derivStep(f, 1, 'leibniz').math as string, sw.line]
  const others = SHOWN_ERRORS.filter((id) => id !== shown)
  const claims = rng.shuffle(others).slice(0, 2)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: EA_DIAGNOSIS[shown], correct: true },
        { label: NO_MISTAKE, misconceptionId: shown },
        ...claims.map((id) => ({ label: EA_FALSE[id], misconceptionId: id })),
      ]),
    },
    misconceptions: [shown, ...claims].map((id) => misconception(id, derivInfo(id, f1, f2, 'leibniz', 2))),
    steps: [
      { text: 'Check the second derivative line by line: take the derivative of $\\frac{dy}{dx}$ one more time with the power rule.', math: sw.line },
      { text: 'It should be:', math: derivStep(f1, 2, 'leibniz').math as string },
      { text: `$\\therefore$ ${EA_DIAGNOSIS[shown]}` },
    ],
  }
  const wrong = derivWrongs(f1, 'leibniz', 2, f)
  const partB: ProblemPart = {
    id: 'b',
    prompt: 'Find the correct $\\frac{d^{2}y}{dx^{2}}$.',
    answer: exprAns(f2, '\\frac{d^{2}y}{dx^{2}}'),
    misconceptions: SHOWN_ERRORS.flatMap((id) => {
      const w = wrong[id]
      return w ? [misconception(id, derivInfo(id, f1, f2, 'leibniz', 2), exprAns(w.latex, '\\frac{d^{2}y}{dx^{2}}'))] : []
    }),
    steps: [{ text: 'Start from the first derivative.', math: `\\frac{dy}{dx} = ${pow(f1)}` }, derivStep(f1, 2, 'leibniz'), conclusion(f2, 2, 'leibniz')],
  }
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked for $\\frac{d^{2}y}{dx^{2}}$ when $y = ${nat(f)}$. Here is their work:\n\n${lines.map((l) => `$$${l}$$`).join('\n\n')}`,
    parts: [partA, partB],
    hint: 'Redo the second line yourself: the number in front stays out as a factor, the power goes down by 1, and constants go to $0$.',
    video: video(shown === 'squared-derivative' ? T.leibniz : shown === 'exponent-sign-slip' ? T.subtract : T.again, 'Take the derivative one more time'),
    estSeconds: d === 1 ? 110 : d === 2 ? 130 : 150,
    category: 'TH',
    marks: 3,
    meta: { var: 'x', f: symFn(f), first: symFn(f1), answer: symFn(f2), part_b: symFn(f2), error: shown, shown_wrong: shown === 'squared-derivative' ? `(${symFn(f1)})**2` : symFn(slipFns(f1)[shown] as Fn) },
  })
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake in a second derivative: the power, the number in front, a constant, or squaring dy/dx.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const higherOrderSkills: Skill[] = [secondDerivative, thirdDerivative, quotientTwice, valueAtPoint, notation, errorAnalysis]

/** Skill ids, for the lesson file. */
export const HIGHER_ORDER_SKILL_IDS = {
  secondDerivative: SECOND_ID,
  thirdDerivative: THIRD_ID,
  quotientTwice: QUOT_ID,
  valueAtPoint: AT_ID,
  notation: NOTATION_ID,
  errorAnalysis: EA_ID,
} as const
