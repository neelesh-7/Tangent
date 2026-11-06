/**
 * Skills for the lesson in ../lessons/chain-rule.ts. Every generator follows the method the teacher uses
 * in the video (media/analysis/newbatch1_976MB.json, newbatch4_151MB.json, IMG_7686_1_48MB.json):
 *
 *   f(g(x))' = f'(g(x))·g'(x): the derivative of the outside, with whatever is inside left in,
 *   multiplied by the derivative of the inside.
 *   With f and g (Examples 1 and 2):
 *     1. if needed, rewrite first: 1/(g)^m = (g)^-m ("bring it up to the numerator and switch
 *        the sign on the power"), sqrt(g) = (g)^(1/2);
 *     2. name f(x) = x^n (the outside shell) and g(x) (the inside);
 *     3. f'(x) with the power rule;
 *     4. f'(g(x)): "take the x out and put g(x) in", like f(x + h) in first principles;
 *     5. g'(x); 6. multiply (multiplying the numbers, e.g. -4 times 5 = -20);
 *     7. optionally write a negative power as a fraction.
 *   The power case (Examples 2 again and 3): [g(x)^n]' = n[g(x)]^(n-1)·g'(x) in one line, no f and
 *   g needed: bring the power forward, keep the inside, subtract 1, times the inside's derivative.
 *
 * In this unit every chain-rule question is the power case (he says so in the video), so the outer
 * function is always a power: a whole number, a negative power from 1/(g)^m, or 1/2 from a square
 * root (the three kinds in the video). Leibniz notation, products or quotients of powers, abstract
 * functions and nested chains are other class lessons and are held back.
 *
 * Worksheets (docs/curriculum/unit-1-derivatives.md Days 7-8, the Unit 1 tests): the stems use their
 * wording ("Differentiate", "Determine y′", "Find f and g so that y = f(g(x))") and their kinds of
 * inside functions; their own functions and his board examples are never asked (`isWorksheetChain`).
 * Every solution ends with a "∴ …" line.
 */
import { choiceShuffle, Fraction, gcd, generateUntil, poly } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u1.chain-rule'

/**
 * Final-video seconds (media/edl/chain-rule.render.json: final = final_start + (t - in)), each a
 * little before the first word of that step, checked against the captions and frames.
 */
const T = {
  /** "As we know, this is the formal definition of the chain rule, but I'll also show you the power case" */
  definition: 8.0,
  /** "What this is saying right here ... a composite function is when we have a function inside another function" */
  whatItSays: 29.4,
  /** "how we get its derivative is first by taking the derivative of the outside" */
  outsideInside: 41.2,
  /** "every single chain rule question you guys are going to be given is going to fall under the power case" */
  whyPowerCase: 59.0,
  /** "here we can tell that our f of x function will be x to the power of 5" */
  nameFG: 112.8,
  /** "our g of x is the inside function because it's encapsulated by our power of five" */
  insideOutside: 126.0,
  /** "take the derivative, the f of x derivative ... 5x to the 4" */
  fPrime: 143.3,
  /** "plug in our g of x in place of where this x is ... like f of x plus h" */
  plugG: 154.7,
  /** "the second thing we're gonna need is our g prime of x" */
  gPrime: 193.6,
  /** "So now we have f prime of g of x and g prime of x. So we can just multiply" */
  multiply: 212.5,
  /** "this already follows the power case to a T" */
  example1PowerCase: 246.6,
  /** "we don't like our equation being in the denominator ... switch the sign on the power" */
  rewriteNegative: 284.6,
  /** "so our f of x here will equal x to the negative 4 and our g of x will equal 5x minus 2" */
  ex2FG: 302.4,
  /** "f prime of x will equal negative 4x to the negative 5, because we bring that forward and subtract 1" */
  ex2fPrime: 321.4,
  /** "Multiplying these two together, we get h prime of x" */
  ex2Multiply: 357.6,
  /** "For this example I just want to do the power case" */
  powerCase: 402.5,
  /** "we can just bring the negative 4 forwards and then have 5x minus 2 and then subtract 1" */
  powerCaseSteps: 435.4,
  /** "And then we can multiply g prime of x" */
  timesGPrime: 445.2,
  /** Example 3: "And we have to first, as always, change the square root into a power" */
  rewriteRoot: 493.8,
  /** "take the power rule with respect to what's inside ... negative 1 over 2" */
  rootPowerCase: 506.1,
  /** "this will become 3x squared plus 4 over 2 times the square root" */
  rootFraction: 530.2,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Inside functions: integer polynomials (coefficients high power -> low)
// ---------------------------------------------------------------------------

type Poly = number[]

function norm(p: readonly number[]): Poly {
  let i = 0
  while (i < p.length - 1 && p[i] === 0) i++
  const out = p.slice(i).map((c) => c + 0)
  return out.length > 0 ? out : [0]
}
const pderiv = (p: Poly): Poly => {
  const deg = p.length - 1
  if (deg < 1) return [0]
  return norm(p.slice(0, -1).map((c, i) => c * (deg - i)))
}
const pequal = (p: Poly, q: Poly): boolean => {
  const a = norm(p)
  const b = norm(q)
  return a.length === b.length && a.every((c, i) => c === b[i])
}
const pneg = (p: Poly): Poly => norm(p.map((c) => -c))
const pEval = (p: Poly, x: number): number => p.reduce((acc, c) => acc * x + c, 0)
const termCount = (p: Poly): number => p.filter((c) => c !== 0).length
const isConst = (p: Poly): boolean => norm(p).length === 1
const content = (p: Poly): number => p.reduce((g, c) => gcd(g, c), 0)
const P = (p: Poly): string => poly(p)
const br = (p: Poly): string => `(${P(p)})`

/** SymPy/JS: [2, -3, 0] -> "2*x**2 - 3*x" (never a bare "-x**2"). */
function symP(p: Poly): string {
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

const F = (n: number, d = 1): Fraction => new Fraction(n, d)
const HALF = F(1, 2)
const fracSym = (f: Fraction): string => (f.den === 1 ? String(f.num) : `${f.num}/${f.den}`)
/** Exponent LaTeX: 4 -> "^{4}", 1 -> "", -1/2 -> "^{-\frac{1}{2}}". */
const ex = (p: Fraction): string => (p.equals(1) ? '' : `^{${p.toLatex()}}`)

// ---------------------------------------------------------------------------
// One composite y = (g(x))^n, worked the way the video does it
// ---------------------------------------------------------------------------

/** How the question writes the power: (g)^n, 1/(g)^m, or sqrt(g). */
type Shape = 'power' | 'reciprocal' | 'root'

interface Work {
  g: Poly
  gp: Poly
  /** the power after rewriting: n >= 2, n = -m, or 1/2 */
  n: Fraction
  shape: Shape
}

const work = (g: Poly, n: Fraction): Work => ({
  g,
  gp: pderiv(g),
  n,
  shape: n.equals(HALF) ? 'root' : n.sign() < 0 ? 'reciprocal' : 'power',
})

/** The function as the question writes it. */
function asked(w: Work): string {
  if (w.shape === 'root') return `\\sqrt{${P(w.g)}}`
  if (w.shape === 'reciprocal') return w.n.equals(-1) ? `\\dfrac{1}{${P(w.g)}}` : `\\dfrac{1}{${br(w.g)}${ex(w.n.neg())}}`
  return `${br(w.g)}${ex(w.n)}`
}
/** The rewritten power form, e.g. (5x - 2)^{-4}. */
const rewritten = (w: Work): string => `${br(w.g)}${ex(w.n)}`

/** A value of the form k·(g)^p·E(x), with E a polynomial factor (or 1). */
interface Val {
  k: Fraction
  p: Fraction
  E: Poly
}

/** "-20(5x - 2)^{-5}", "5(2x^{2} - 3x)^{4}(4x - 3)", "10x(x^{2} + 4)^{4}". */
function valLatex(v: Val, base: Poly): string {
  const E = norm(v.E)
  const lone = termCount(E) === 1
  // a one-term factor (a number or kx^j) is multiplied into the coefficient, as he does (-4 times 5)
  let coef = v.k
  let mono = ''
  if (lone) {
    const deg = E.length - 1
    coef = coef.mul(E[0] as number)
    mono = deg === 0 ? '' : deg === 1 ? 'x' : `x^{${deg}}`
  }
  const powerPart = v.p.isZero() ? '' : `${br(base)}${ex(v.p)}`
  const factor = lone ? '' : br(E)
  const rest = `${mono}${powerPart}${factor}`
  if (rest === '') return coef.toLatex()
  const c = coef.equals(1) ? '' : coef.equals(-1) ? '-' : coef.toLatex()
  return `${c}${rest}`
}

function valSym(v: Val, base: Poly): string {
  return `(${fracSym(v.k)})*(${symP(base)})**(${fracSym(v.p)})*(${symP(norm(v.E))})`
}

function valFn(v: Val, base: Poly): (x: number) => number {
  const k = v.k.toNumber()
  const p = v.p.toNumber()
  const E = norm(v.E)
  return (x) => k * Math.pow(pEval(base, x), p) * pEval(E, x)
}

/** The correct derivative: n(g)^(n-1)·g'. */
const derivVal = (w: Work): Val => ({ k: w.n, p: w.n.sub(1), E: w.gp })

/** Fraction form of a negative power, as he writes it: \frac{-20}{(5x - 2)^{5}}. */
function fractionForm(v: Val, base: Poly): string {
  const E = norm(v.E)
  const lone = termCount(E) === 1
  let coef = v.k
  let mono = ''
  if (lone) {
    const deg = E.length - 1
    coef = coef.mul(E[0] as number)
    mono = deg === 0 ? '' : deg === 1 ? 'x' : `x^{${deg}}`
  }
  const neg = v.p.neg()
  const den = coef.den === 1 ? '' : String(coef.den)
  const topCoef = coef.num
  const sign = (k: number): string => (k === 1 ? '' : k === -1 ? '-' : String(k))
  // a whole bracket on top keeps its brackets only when a number multiplies it
  const top = lone ? (mono === '' ? String(topCoef) : `${sign(topCoef)}${mono}`) : topCoef === 1 ? P(E) : `${sign(topCoef)}${br(E)}`
  if (neg.equals(HALF)) return `\\frac{${top}}{${den}\\sqrt{${P(base)}}}`
  return `\\frac{${top}}{${den}${br(base)}${ex(neg)}}`
}

/** The answer in his final form: power form, or for a square root the fraction with a root. */
function finalLatex(w: Work): string {
  const v = derivVal(w)
  return w.shape === 'root' ? fractionForm(v, w.g) : valLatex(v, w.g)
}

// ---------------------------------------------------------------------------
// Mistakes, made on the instance
// ---------------------------------------------------------------------------

type ChainMistake =
  | 'forgot-inner-derivative'
  | 'power-not-reduced'
  | 'inside-differentiated'
  | 'sign-not-switched'
  | 'negative-power-step'

/** The wrong derivative each mistake gives (null when it can't happen for this shape). */
function wrongVals(w: Work): Record<ChainMistake, { v: Val; base: Poly } | null> {
  const n = w.n
  return {
    'forgot-inner-derivative': { v: { k: n, p: n.sub(1), E: [1] }, base: w.g },
    'power-not-reduced': { v: { k: n, p: n, E: w.gp }, base: w.g },
    // differentiated the inside inside the bracket: n(g')^(n-1)
    'inside-differentiated': isConst(w.gp) ? null : { v: { k: n, p: n.sub(1), E: [1] }, base: w.gp },
    // 1/(g)^m rewritten as (g)^m: m(g)^(m-1)·g'
    'sign-not-switched': w.shape === 'reciprocal' ? { v: { k: n.neg(), p: n.neg().sub(1), E: w.gp }, base: w.g } : null,
    // -m - 1 done as -m + 1
    'negative-power-step': w.shape === 'reciprocal' ? { v: { k: n, p: n.add(1), E: w.gp }, base: w.g } : null,
  }
}

const RANGE_ANY: [number, number] = [-3, 3]
const RANGE_POS: [number, number] = [0.5, 3]
const rangeOf = (w: Work): [number, number] => (w.shape === 'root' ? RANGE_POS : RANGE_ANY)

/** Probe points inside the answer's sample range (away from poles). */
function probes(w: Work): number[] {
  const [lo, hi] = rangeOf(w)
  const xs: number[] = []
  for (let i = 0; i < 9; i++) xs.push(lo + ((hi - lo) * (i + 0.37)) / 9)
  return xs.filter((x) => Math.abs(pEval(w.g, x)) > 0.3 && (isConst(w.gp) || Math.abs(pEval(w.gp, x)) > 0.3))
}

/** Values differ as functions: some probe point where they are clearly apart. */
function differ(a: (x: number) => number, b: (x: number) => number, xs: readonly number[]): boolean {
  return xs.some((x) => {
    const u = a(x)
    const v = b(x)
    if (!Number.isFinite(u) || !Number.isFinite(v)) return false
    return Math.abs(u - v) > 1e-4 * Math.max(1, Math.abs(u), Math.abs(v))
  })
}

/** Defined (finite) at most probe points, so the checker can compare it (a root of a negative is not). */
const mostlyFinite = (f: (x: number) => number, xs: readonly number[]): boolean => xs.filter((x) => Number.isFinite(f(x))).length >= Math.max(5, xs.length - 2)

/** Every listed wrong answer (and each `extra` one) differs from the right one and from each other. */
function distinctFns(right: (x: number) => number, fns: readonly ((x: number) => number)[], xs: readonly number[]): boolean {
  if (xs.length < 5 || !mostlyFinite(right, xs)) return false
  return fns.every((f, i) => mostlyFinite(f, xs) && differ(f, right, xs) && fns.slice(0, i).every((o) => differ(o, f, xs)))
}

function distinctWrong(w: Work, ids: readonly ChainMistake[], mustExist: readonly ChainMistake[] = []): boolean {
  const wrong = wrongVals(w)
  if (mustExist.some((id) => wrong[id] === null)) return false
  const fns = ids.flatMap((id) => {
    const t = wrong[id]
    return t ? [valFn(t.v, t.base)] : []
  })
  return distinctFns(valFn(derivVal(w), w.g), fns, probes(w))
}

/** Part "find f'(g(x))": the right one, "g not put in" and "power not lowered" all differ. */
function distinctFOfG(w: Work): boolean {
  const right = valFn({ k: w.n, p: w.n.sub(1), E: [1] }, w.g)
  return distinctFns(right, [valFn({ k: w.n, p: w.n.sub(1), E: [1] }, [1, 0]), valFn({ k: w.n, p: w.n, E: [1] }, w.g)], probes(w))
}

const LABELS: Record<ChainMistake | 'f-and-g-swapped' | 'g-not-substituted' | 'constant-not-zero' | 'f-is-derivative' | 'root-as-square', string> = {
  'forgot-inner-derivative': "Forgot to multiply by $g'(x)$, the inside's derivative",
  'power-not-reduced': 'Did not subtract 1 from the power',
  'inside-differentiated': 'Differentiated the inside inside the bracket',
  'sign-not-switched': 'Did not switch the sign of the power when bringing it up',
  'negative-power-step': 'Subtracted 1 from a negative power wrongly',
  'f-and-g-swapped': 'Mixed up the outside and the inside',
  'g-not-substituted': "Did not put $g(x)$ in for $x$ in $f'(x)$",
  'constant-not-zero': "A constant didn't go to $0$",
  'f-is-derivative': "Used $f'(x)$ as the outside function",
  'root-as-square': 'Read the square root as a square',
}

function mistakeInfo(id: ChainMistake, w: Work): MisconceptionInfo {
  const label = LABELS[id]
  const right = finalLatex(w)
  switch (id) {
    case 'forgot-inner-derivative':
      return { label, explanation: `The chain rule has two pieces: the outside's derivative **times** the derivative of the inside. Multiply by $g'(x) = ${P(w.gp)}$: $${right}$.` }
    case 'power-not-reduced':
      return { label, explanation: `Bring the power forward **and** subtract 1 from it: the power becomes $${w.n.toLatex()} - 1 = ${w.n.sub(1).toLatex()}$.` }
    case 'inside-differentiated':
      return { label, explanation: `Keep the inside as it is, $${P(w.g)}$, inside the bracket. Its derivative goes at the end, as a separate factor: $${right}$.` }
    case 'sign-not-switched':
      return { label, explanation: `Bringing $${br(w.g)}${ex(w.n.neg())}$ up to the numerator switches the sign of the power: $${rewritten(w)}$.` }
    case 'negative-power-step':
      return { label, explanation: `Subtracting 1 from a negative power makes it more negative: $${w.n.toLatex()} - 1 = ${w.n.sub(1).toLatex()}$.` }
  }
}

// ---------------------------------------------------------------------------
// Worked solutions in his steps
// ---------------------------------------------------------------------------

interface Names {
  fn: string
  prime: string
}
const NAMES: readonly Names[] = [
  { fn: 'y', prime: "y'" },
  { fn: 'h(x)', prime: "h'(x)" },
]

/** "Bring it up to the numerator and switch the sign on the power" / "change the square root into a power". */
function rewriteStep(w: Work, n: Names): SolutionStep | null {
  if (w.shape === 'reciprocal') return { text: "We don't want the bracket in the denominator: bring it up to the numerator and switch the sign on the power.", math: `${n.fn} = ${rewritten(w)}` }
  if (w.shape === 'root') return { text: 'First, as always, change the square root into a power: a square root is the power $\\frac{1}{2}$.', math: `${n.fn} = ${rewritten(w)}` }
  return null
}

const fPrimeLatex = (w: Work): string => {
  const p = w.n.sub(1)
  const c = w.n.equals(1) ? '' : w.n.toLatex()
  return p.isZero() ? c : `${c}x${ex(p)}`
}
const fOfGLatex = (w: Work): string => {
  const p = w.n.sub(1)
  return `${w.n.toLatex()}${br(w.g)}${ex(p)}`
}

/** With f and g (his Examples 1 and 2). */
function fgSteps(w: Work, n: Names): SolutionStep[] {
  const steps: SolutionStep[] = []
  const rw = rewriteStep(w, n)
  if (rw) steps.push(rw)
  steps.push({ text: `Name the outside and the inside: $f(x) = x${ex(w.n)}$ is the outside shell and $g(x)$ is what's inside the bracket.`, math: `f(x) = x${ex(w.n)} \\qquad g(x) = ${P(w.g)}` })
  steps.push({ text: `Power rule: bring the $${w.n.toLatex()}$ forward and subtract 1 from the power.`, math: `f'(x) = ${fPrimeLatex(w)}` })
  steps.push({ text: "Now take the $x$ out of $f'(x)$ and put $g(x)$ in, like finding $f(x + h)$ in first principles.", math: `f'(g(x)) = ${fOfGLatex(w)}` })
  steps.push({ text: `Power rule on the inside${isConst(w.gp) ? '; the constant goes to $0$' : ''}.`, math: `g'(x) = ${P(w.gp)}` })
  steps.push(...multiplySteps(w, n))
  return steps
}

/** "Multiplying these two together": f'(g(x))·g'(x), the numbers multiplied, then the optional fraction form. */
function multiplySteps(w: Work, n: Names): SolutionStep[] {
  const v = derivVal(w)
  const product = `${fOfGLatex(w)}\\cdot ${isConst(w.gp) ? P(w.gp) : br(w.gp)}`
  const steps: SolutionStep[] = []
  const lone = termCount(w.gp) === 1
  const simplified = valLatex(v, w.g)
  if (w.shape === 'root') {
    steps.push({ text: "Multiply: $f'(g(x))$ times $g'(x)$.", math: `${n.prime} = ${product}` })
    steps.push({ text: 'If you want, put it back in fraction and square-root form: the negative power goes to the bottom as a square root.', math: `\\therefore ${n.prime} = ${fractionForm(v, w.g)}` })
    return steps
  }
  if (lone) {
    steps.push({ text: `Multiply: $f'(g(x))$ times $g'(x)$. Multiply the numbers in front: $${w.n.toLatex()} \\cdot ${P(w.gp)}$.`, math: `${n.prime} = ${product} = ${simplified}` })
  } else {
    steps.push({ text: "Multiply: $f'(g(x))$ times $g'(x)$.", math: `${n.prime} = ${simplified}` })
  }
  if (w.shape === 'reciprocal') {
    steps.push({ text: 'If you want to write it as a fraction, the negative power goes back to the bottom.', math: `\\therefore ${n.prime} = ${fractionForm(v, w.g)}` })
  } else {
    const last = steps[steps.length - 1] as SolutionStep
    steps[steps.length - 1] = { ...last, math: `\\therefore ${last.math}` }
  }
  return steps
}

/** The power case in one line (his Example 2 again, and Example 3). */
function powerCaseSteps(w: Work, n: Names): SolutionStep[] {
  const steps: SolutionStep[] = []
  const rw = rewriteStep(w, n)
  if (rw) steps.push(rw)
  const v = derivVal(w)
  const line = `${fOfGLatex(w)}\\cdot ${isConst(w.gp) ? P(w.gp) : br(w.gp)}`
  steps.push({
    text: `Power case: no need for $f$ and $g$. Bring the $${w.n.toLatex()}$ forward, keep the inside, subtract 1 from the power ($${w.n.toLatex()} - 1 = ${w.n.sub(1).toLatex()}$), then multiply by the derivative of the inside, $${P(w.gp)}$.`,
    math: `${n.prime} = ${line}`,
  })
  if (w.shape === 'root') {
    steps.push({ text: 'If you want, put it in fraction and square-root form.', math: `\\therefore ${n.prime} = ${fractionForm(v, w.g)}` })
  } else if (w.shape === 'reciprocal') {
    steps.push({ text: 'Multiply the numbers; if you want, write it as a fraction.', math: `\\therefore ${n.prime} = ${valLatex(v, w.g)} = ${fractionForm(v, w.g)}` })
  } else {
    const lone = termCount(w.gp) === 1
    steps.push({ text: lone ? 'Multiply the numbers in front.' : 'That is our answer.', math: `\\therefore ${n.prime} = ${valLatex(v, w.g)}` })
  }
  return steps
}

// ---------------------------------------------------------------------------
// Families (the inside functions the class uses)
// ---------------------------------------------------------------------------

/**
 * Inside functions like the handout's and the tests': linear (5x - 2, 3x + 1), a quadratic with no
 * constant (2x^2 - 3x) or no middle term (x^2 + 5), a trinomial (3x^2 - 5x + 4), a cubic (x^3 + 4x).
 */
type Inner = 'lin' | 'quad-bx' | 'quad-c' | 'tri' | 'cubic'

function makeInner(rng: Rng, kind: Inner): Poly {
  switch (kind) {
    case 'lin':
      return [rng.pick([2, 3, 4, 5, 6, 7]), rng.nonZeroInt(-9, 9)]
    case 'quad-bx':
      return [rng.pick([1, 2, 3, 4]), rng.nonZeroInt(-7, 7), 0]
    case 'quad-c':
      return [rng.pick([1, 1, 2, 3]), 0, rng.nonZeroInt(-9, 9)]
    case 'tri':
      return [rng.pick([1, 2, 3]), rng.nonZeroInt(-6, 6), rng.nonZeroInt(-8, 8)]
    case 'cubic':
      return rng.bool(0.5) ? [1, 0, rng.pick([1, 2, 3, 4, 5]), 0] : [rng.pick([1, 2]), 0, 0, rng.nonZeroInt(-8, 8)]
  }
}

/** His three board examples. */
const VIDEO_CHAINS: readonly { g: Poly; n: Fraction }[] = [
  { g: [2, -3, 0], n: F(5) },
  { g: [5, -2], n: F(-4) },
  { g: [1, 0, 4, 0], n: HALF },
]

/** The class's handout and test functions of this kind (never asked as they are). */
const WORKSHEET_CHAINS: readonly { g: Poly; n: Fraction }[] = [
  { g: [3, 0, 0, -7], n: HALF }, // Day 7a a)
  { g: [2, 5, 0, 7], n: F(5) }, // Day 7a c)
  { g: [1, 0, 5], n: F(8) }, // Day 7b a)
  { g: [5, 7], n: F(4) }, // Day 7b b)
  { g: [3, 1], n: F(-8) }, // Day 7b d)
  { g: [3, -2, 0], n: F(7) }, // Day 8a #1a
  { g: [5, -1, 2], n: HALF }, // Day 8a #1b
  { g: [3, 1], n: F(7) }, // Day 8b #1a
  { g: [1, 0, -5], n: F(7) }, // Day 9 #1a
  { g: [1, 0, 2, -1], n: F(5) }, // Set 1 test Q10
  { g: [3, 7], n: F(5) }, // Set 3 test Q10
  { g: [-1, 4], n: HALF }, // Set 3 test Q1
  { g: [1, 0, 5], n: F(3) }, // Day 8b #2
  { g: [1, 4], n: F(3) }, // Day 8b #4
  { g: [1, -3], n: F(6) }, // Day 8b #4
  { g: [3, -5], n: F(4) }, // Day 9 #2a
  { g: [2, 0, 3], n: F(3) }, // Day 9 #2a
  { g: [1, 0, -3], n: F(5) }, // Day 9 #2b
]

export const isWorksheetChain = (g: Poly, n: Fraction): boolean =>
  [...VIDEO_CHAINS, ...WORKSHEET_CHAINS].some((q) => q.n.equals(n) && (pequal(q.g, g) || pequal(q.g, pneg(g))))

/** Shared filter: no common factor inside, not a handout's or his function, small numbers, defined on the range. */
function niceWork(w: Work, maxCoef = 60): boolean {
  if (termCount(w.g) < 2 || (isConst(w.gp) && w.gp[0] === 0)) return false
  if (Math.abs(content(w.g)) !== 1) return false
  if (isWorksheetChain(w.g, w.n)) return false
  const k = derivVal(w).k.mul(termCount(w.gp) === 1 ? (norm(w.gp)[0] as number) : 1)
  if (Math.abs(k.toNumber()) > maxCoef) return false
  if (w.shape === 'root') {
    // the square root must be defined across the sample range
    for (let i = 0; i <= 20; i++) {
      const x = RANGE_POS[0] + ((RANGE_POS[1] - RANGE_POS[0]) * i) / 20
      if (pEval(w.g, x) < 0.25) return false
    }
  }
  return true
}

/**
 * The answer box for f'(g(x)) has no prefix: the checker reads an answer label with one level of
 * brackets (f'(x) =) but not f'(g(x)) =, so the prompt names it instead ("Find f'(g(x))").
 */
const F_OF_G_PREFIX = ''
const exprAnswer = (latex: string, prefix: string, w: Work): ExpressionAnswer => expressionAnswer(latex, { prefixLatex: prefix, sampleRange: rangeOf(w) })
const valAnswer = (v: Val, base: Poly, prefix: string, w: Work): ExpressionAnswer => exprAnswer(valLatex(v, base), prefix, w)

function chainMisconceptions(w: Work, ids: readonly ChainMistake[], prefix: string): Misconception[] {
  const wrong = wrongVals(w)
  return ids.flatMap((id) => {
    const t = wrong[id]
    return t ? [misconception(id, mistakeInfo(id, w), valAnswer(t.v, t.base, prefix, w))] : []
  })
}

function meta(w: Work): Record<string, string> {
  return {
    var: 'x',
    inner: symP(w.g),
    inner_prime: symP(w.gp),
    n: fracSym(w.n),
    function: `(${symP(w.g)})**(${fracSym(w.n)})`,
    answer: valSym(derivVal(w), w.g),
  }
}

/** Pick a power for the shape. */
function powerFor(rng: Rng, shape: Shape, small = false): Fraction {
  if (shape === 'root') return HALF
  if (shape === 'reciprocal') return F(-(small ? rng.pick([1, 2, 3]) : rng.pick([2, 3, 4, 5])))
  return F(small ? rng.pick([2, 3, 4]) : rng.pick([3, 4, 5, 6, 7, 8]))
}

const NEG_ONLY: readonly string[] = ['sign-not-switched', 'negative-power-step']

type MistakeId = ChainMistake | 'f-and-g-swapped' | 'g-not-substituted' | 'constant-not-zero' | 'f-is-derivative' | 'root-as-square'
const MISTAKE_VIDEO: Partial<Record<MistakeId, { t: number; label: string }>> = {
  'forgot-inner-derivative': { t: T.multiply, label: "Multiply f'(g(x)) by g'(x)" },
  'power-not-reduced': { t: T.fPrime, label: 'Bring the power forward, subtract 1' },
  'inside-differentiated': { t: T.plugG, label: 'Keep the inside in the bracket' },
  'sign-not-switched': { t: T.rewriteNegative, label: 'Bring it up: switch the sign on the power' },
  'negative-power-step': { t: T.ex2fPrime, label: '-4 - 1 = -5' },
  'f-and-g-swapped': { t: T.insideOutside, label: 'g is the inside, f is the outside shell' },
  'g-not-substituted': { t: T.plugG, label: 'Take the x out, put g(x) in' },
  'constant-not-zero': { t: T.gPrime, label: "g'(x) with the power rule" },
  'f-is-derivative': { t: T.nameFG, label: 'Name f and g' },
  'root-as-square': { t: T.rewriteRoot, label: 'A square root is the power 1/2' },
}
function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

/** A targeted mistake needs the right kind of instance: a fraction for the negative-power slips, a non-linear inside for "inside differentiated", a constant inside for "constant not zero". */
function shaped(c: { shape: Shape; inner: Inner; small?: boolean }, target: string | undefined): { shape: Shape; inner: Inner; small?: boolean } {
  let { shape, inner } = c
  if (target && NEG_ONLY.includes(target)) shape = 'reciprocal'
  if (target === 'inside-differentiated' && inner === 'lin') inner = 'quad-c'
  if (target === 'constant-not-zero' && (inner === 'quad-bx' || inner === 'cubic')) inner = 'tri'
  return { shape, inner, small: c.small }
}

/** Hand-checked instances that show every mistake (used only if sampling fails). */
const FALLBACK_POWER = (): Work => work([2, 0, 5], F(4))
const FALLBACK_RECIPROCAL = (): Work => work([1, 0, 3], F(-2))
const FALLBACK_ROOT = (): Work => work([1, 0, 3, 0], HALF)

/** Generate an instance from `pick` (by difficulty); every listed mistake visible and distinct. */
function chainInstance(rng: Rng, pick: () => { shape: Shape; inner: Inner; small?: boolean }, ids: readonly ChainMistake[], target: string | undefined, fallback: () => Work): Work {
  return generateUntil(
    () => {
      const c = shaped(pick(), target)
      return work(makeInner(rng, c.inner), powerFor(rng, c.shape, c.small))
    },
    (w) => {
      if (!niceWork(w)) return false
      if (target === 'constant-not-zero' && w.g[w.g.length - 1] === 0) return false
      const must = target && (ids as readonly string[]).includes(target) ? [target as ChainMistake] : []
      return distinctWrong(w, ids, must)
    },
    { attempts: 150, fallback: () => (target && NEG_ONLY.includes(target) ? FALLBACK_RECIPROCAL() : fallback()) },
  )
}

// ---------------------------------------------------------------------------
// Skill 1: name f and g (composite functions)
// ---------------------------------------------------------------------------

const NAME_ID = 'mcv4u.chain-rule.name-f-and-g'

function namePick(rng: Rng, d: Difficulty): { shape: Shape; inner: Inner; small?: boolean } {
  if (d === 1) return { shape: 'power', inner: rng.pick(['lin', 'quad-bx', 'quad-c'] as const) }
  if (d === 2) return { shape: rng.pick(['power', 'reciprocal'] as const), inner: rng.pick(['quad-bx', 'tri', 'lin'] as const) }
  return { shape: rng.pick(['reciprocal', 'root'] as const), inner: rng.pick(['tri', 'cubic', 'quad-c'] as const) }
}

function generateName(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const forced: Shape | undefined = target === 'root-as-square' ? 'root' : target === 'sign-not-switched' ? 'reciprocal' : undefined
  const w = generateUntil(
    () => {
      const c = namePick(rng, d)
      return work(makeInner(rng, c.inner), powerFor(rng, forced ?? c.shape))
    },
    (c) => niceWork(c) && distinctFOfG(c),
    { attempts: 120, fallback: () => (forced === 'root' ? FALLBACK_ROOT() : forced === 'reciprocal' ? FALLBACK_RECIPROCAL() : work([3, -1], F(6))) },
  )
  const n = NAMES[0] as Names
  const fOuter = `x${ex(w.n)}`
  // wrong pairs, each one a real slip
  const swapped = `$f(x) = ${P(w.g)}$ and $g(x) = ${fOuter}$`
  const deriv = `$f(x) = ${fPrimeLatex(w)}$ and $g(x) = ${P(w.g)}$`
  const signFlip = `$f(x) = x${ex(w.n.neg())}$ and $g(x) = ${P(w.g)}$`
  const square = `$f(x) = x^{2}$ and $g(x) = ${P(w.g)}$`
  const third = w.shape === 'reciprocal' ? { label: signFlip, id: 'sign-not-switched' } : w.shape === 'root' ? { label: square, id: 'root-as-square' } : { label: deriv, id: 'f-is-derivative' }
  const extra = w.shape === 'power' ? null : { label: deriv, id: 'f-is-derivative' }
  const choiceList = [
    { label: `$f(x) = ${fOuter}$ and $g(x) = ${P(w.g)}$`, correct: true },
    { label: swapped, misconceptionId: 'f-and-g-swapped' },
    { label: third.label, misconceptionId: third.id },
    ...(extra ? [{ label: extra.label, misconceptionId: extra.id }] : []),
  ]
  const infos: Record<string, MisconceptionInfo> = {
    'f-and-g-swapped': { label: LABELS['f-and-g-swapped'], explanation: `$g(x)$ is the inside function, $${P(w.g)}$, the part inside the bracket. $f(x)$ is the outside shell, the power: $f(x) = ${fOuter}$.` },
    'sign-not-switched': { label: LABELS['sign-not-switched'], explanation: `Rewrite first: $${asked(w)} = ${rewritten(w)}$. Bringing it up switches the sign, so the outside is $f(x) = ${fOuter}$.` },
    'root-as-square': { label: LABELS['root-as-square'], explanation: `A square root is the power $\\frac{1}{2}$, not 2: $${asked(w)} = ${rewritten(w)}$, so $f(x) = x^{\\frac{1}{2}}$.` },
    'f-is-derivative': { label: LABELS['f-is-derivative'], explanation: `$f(x)$ is the outside function itself, $${fOuter}$. Its derivative $${fPrimeLatex(w)}$ comes later, in $f'(g(x))$.` },
  }
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Which $f$ and $g$ give $${n.fn} = f(g(x))$?`,
    answer: { kind: 'choice', choices: choiceShuffle(rng, choiceList) },
    misconceptions: choiceList.filter((c) => c.misconceptionId).map((c) => misconception(c.misconceptionId as string, infos[c.misconceptionId as string] as MisconceptionInfo)),
    steps: [
      ...(rewriteStep(w, n) ? [rewriteStep(w, n) as SolutionStep] : []),
      {
        text: `$g(x)$ is the inside function, encapsulated by the power, and $f(x)$ is the outside shell. Check: $f(g(x)) = f(${P(w.g)}) = ${rewritten(w)}$.`,
        math: `\\therefore f(x) = ${fOuter} \\qquad g(x) = ${P(w.g)}`,
      },
    ],
  }
  const gNotIn = { v: { k: w.n, p: w.n.sub(1), E: [1] } as Val, base: [1, 0] as Poly }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Find $f'(g(x))$.",
    answer: exprAnswer(fOfGLatex(w), F_OF_G_PREFIX, w),
    misconceptions: [
      misconception('g-not-substituted', { label: LABELS['g-not-substituted'], explanation: `$f'(x) = ${fPrimeLatex(w)}$. Now take the $x$ out and put $g(x)$ in: $f'(g(x)) = ${fOfGLatex(w)}$.` }, valAnswer(gNotIn.v, gNotIn.base, F_OF_G_PREFIX, w)),
      misconception('power-not-reduced', mistakeInfo('power-not-reduced', w), valAnswer({ k: w.n, p: w.n, E: [1] }, w.g, F_OF_G_PREFIX, w)),
    ],
    steps: [
      { text: `Power rule on the outside: bring the $${w.n.toLatex()}$ forward and subtract 1.`, math: `f'(x) = ${fPrimeLatex(w)}` },
      { text: "Take the $x$ out and put $g(x)$ in, like $f(x + h)$ in first principles.", math: `\\therefore f'(g(x)) = ${fOfGLatex(w)}` },
    ],
  }
  return makeProblem(NAME_ID, opts, {
    stem: `Let $${n.fn} = ${asked(w)}$.`,
    parts: [partA, partB],
    hint: 'The inside function is what is inside the bracket (or the root). The outside is the power on it.',
    video: videoFor(target, { t: T.nameFG, label: 'Name f (the outside) and g (the inside)' }),
    estSeconds: d === 1 ? 60 : d === 2 ? 75 : 90,
    category: 'KU',
    marks: 2,
    meta: { ...meta(w), f_of_g_prime: valSym({ k: w.n, p: w.n.sub(1), E: [1] }, w.g) },
  })
}

const nameFG: Skill = {
  id: NAME_ID,
  title: 'Name the outside and the inside',
  description: 'Write y = f(g(x)) with f the outside power and g the inside, then find f′(g(x)) by putting g(x) in for x.',
  lessonId: LESSON_ID,
  misconceptionIds: ['f-and-g-swapped', 'sign-not-switched', 'root-as-square', 'f-is-derivative', 'g-not-substituted', 'power-not-reduced'],
  generate: generateName,
}

// ---------------------------------------------------------------------------
// Skill 2: the chain rule with f and g, step by step (his Examples 1 and 2)
// ---------------------------------------------------------------------------

const FG_ID = 'mcv4u.chain-rule.f-and-g'
const FG_MISTAKES: ChainMistake[] = ['forgot-inner-derivative', 'power-not-reduced', 'inside-differentiated', 'sign-not-switched', 'negative-power-step']

function fgPick(rng: Rng, d: Difficulty): { shape: Shape; inner: Inner; small?: boolean } {
  if (d === 1) return { shape: 'power', inner: 'lin', small: true }
  if (d === 2) return { shape: 'power', inner: rng.pick(['quad-bx', 'quad-c', 'tri'] as const) }
  return { shape: 'reciprocal', inner: rng.pick(['lin', 'quad-c', 'quad-bx'] as const) }
}

function generateFG(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const n = rng.pick(NAMES)
  const w = chainInstance(rng, () => fgPick(rng, d), FG_MISTAKES, target, d === 3 ? FALLBACK_RECIPROCAL : FALLBACK_POWER)
  const fOfG = fOfGLatex(w)
  const kg = w.g[w.g.length - 1] as number
  const keptConst = norm([...w.gp.slice(0, -1), (w.gp[w.gp.length - 1] as number) + kg])
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Name $f$ (the outside) and $g$ (the inside), then find $f'(g(x))$.`,
    answer: exprAnswer(fOfG, F_OF_G_PREFIX, w),
    misconceptions: [
      misconception('g-not-substituted', { label: LABELS['g-not-substituted'], explanation: `$f'(x) = ${fPrimeLatex(w)}$. Now take the $x$ out and put $g(x) = ${P(w.g)}$ in: $f'(g(x)) = ${fOfG}$.` }, valAnswer({ k: w.n, p: w.n.sub(1), E: [1] }, [1, 0], F_OF_G_PREFIX, w)),
      misconception('power-not-reduced', mistakeInfo('power-not-reduced', w), valAnswer({ k: w.n, p: w.n, E: [1] }, w.g, F_OF_G_PREFIX, w)),
    ],
    steps: fgSteps(w, n)
      .slice(0, rewriteStep(w, n) ? 4 : 3)
      .map((s, i, arr) => (i === arr.length - 1 ? { ...s, math: `\\therefore ${s.math}` } : s)),
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Find $g'(x)$.",
    answer: exprAnswer(P(w.gp), "g'(x) =", w),
    misconceptions:
      kg !== 0
        ? [misconception('constant-not-zero', { label: LABELS['constant-not-zero'], explanation: `Constants go to $0$: the $${kg}$ in $g(x) = ${P(w.g)}$ disappears, so $g'(x) = ${P(w.gp)}$.` }, exprAnswer(P(keptConst), "g'(x) =", w))]
        : [],
    steps: [{ text: `Power rule on the inside${kg !== 0 ? '; the constant goes to $0$' : ''}.`, math: `\\therefore g'(x) = ${P(w.gp)}` }],
  }
  const partC: ProblemPart = {
    id: 'c',
    prompt: `Use the chain rule, $f'(g(x))\\cdot g'(x)$, to find $${n.prime}$.`,
    answer: exprAnswer(finalLatex(w), `${n.prime} =`, w),
    misconceptions: chainMisconceptions(w, FG_MISTAKES, `${n.prime} =`),
    steps: [{ text: "We have $f'(g(x))$ from part (a) and $g'(x)$ from part (b).", math: `f'(g(x)) = ${fOfG} \\qquad g'(x) = ${P(w.gp)}` }, ...multiplySteps(w, n)],
  }
  return makeProblem(FG_ID, opts, {
    stem: n.fn === 'y' ? `Differentiate $y = ${asked(w)}$ using $f$ and $g$.` : `Differentiate $h(x) = ${asked(w)}$ using composite functions.`,
    parts: [partA, partB, partC],
    hint: "Name the outside $f$ and the inside $g$. Find $f'(x)$, put $g(x)$ in for $x$, find $g'(x)$, then multiply.",
    video: videoFor(target, { t: T.nameFG, label: 'Name f and g, then f′(g(x)) and g′(x)' }),
    estSeconds: d === 1 ? 110 : d === 2 ? 140 : 170,
    category: 'KU',
    marks: 4,
    meta: { ...meta(w), part_a: valSym({ k: w.n, p: w.n.sub(1), E: [1] }, w.g), part_b: symP(w.gp), part_c: valSym(derivVal(w), w.g) },
  })
}

const fAndG: Skill = {
  id: FG_ID,
  title: 'Chain rule with f and g, step by step',
  description: 'Name f and g, find f′(g(x)) by putting g(x) in for x, find g′(x), then multiply, as in Examples 1 and 2.',
  lessonId: LESSON_ID,
  misconceptionIds: [...FG_MISTAKES, 'g-not-substituted', 'constant-not-zero'],
  generate: generateFG,
}

// ---------------------------------------------------------------------------
// Skill 3: the power case in one line
// ---------------------------------------------------------------------------

const PC_ID = 'mcv4u.chain-rule.power-case'
const PC_MISTAKES: ChainMistake[] = ['forgot-inner-derivative', 'power-not-reduced', 'inside-differentiated', 'sign-not-switched', 'negative-power-step']

function pcPick(rng: Rng, d: Difficulty): { shape: Shape; inner: Inner; small?: boolean } {
  if (d === 1) return { shape: 'power', inner: 'lin' }
  if (d === 2) return rng.bool(0.6) ? { shape: 'power', inner: rng.pick(['quad-bx', 'tri', 'quad-c'] as const) } : { shape: 'reciprocal', inner: 'lin' }
  return rng.bool(0.55) ? { shape: 'root', inner: rng.pick(['cubic', 'quad-c', 'tri'] as const) } : { shape: 'reciprocal', inner: rng.pick(['quad-c', 'quad-bx'] as const) }
}

function generatePowerCase(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const w = chainInstance(rng, () => pcPick(rng, d), PC_MISTAKES, target, d === 3 ? FALLBACK_ROOT : FALLBACK_POWER)
  const n = rng.pick(NAMES)
  const stem = n.fn === 'y' ? `Determine $y'$ given $y = ${asked(w)}$. Use the power case.` : `Differentiate $h(x) = ${asked(w)}$ using the power case of the chain rule.`
  return makeProblem(PC_ID, opts, {
    stem,
    parts: [
      {
        id: 'a',
        prompt: `Find $${n.prime}$.`,
        answer: exprAnswer(finalLatex(w), `${n.prime} =`, w),
        misconceptions: chainMisconceptions(w, PC_MISTAKES, `${n.prime} =`),
        steps: powerCaseSteps(w, n),
      },
    ],
    hint: "Power case: $n[g(x)]^{n-1}\\cdot g'(x)$. Rewrite a root or a fraction as a power first.",
    video: videoFor(target, w.shape === 'root' ? { t: T.rewriteRoot, label: 'Example 3: change the root into a power' } : { t: T.powerCase, label: 'The power case' }),
    estSeconds: d === 1 ? 70 : d === 2 ? 90 : 120,
    category: 'KU',
    marks: 3,
    meta: meta(w),
  })
}

const powerCase: Skill = {
  id: PC_ID,
  title: 'The power case in one line',
  description: 'Use n[g(x)]ⁿ⁻¹·g′(x) on powers, fractions and square roots of polynomials.',
  lessonId: LESSON_ID,
  misconceptionIds: [...PC_MISTAKES],
  generate: generatePowerCase,
}

// ---------------------------------------------------------------------------
// Skill 4: rewrite as a power first (Communication)
// ---------------------------------------------------------------------------

const RW_ID = 'mcv4u.chain-rule.rewrite'
const RW_MISTAKES: ChainMistake[] = ['forgot-inner-derivative', 'power-not-reduced', 'sign-not-switched', 'negative-power-step']

function rwPick(rng: Rng, d: Difficulty): { shape: Shape; inner: Inner; small?: boolean } {
  if (d === 1) return { shape: 'reciprocal', inner: 'lin', small: true }
  if (d === 2) return { shape: rng.pick(['reciprocal', 'root'] as const), inner: rng.pick(['lin', 'quad-c'] as const) }
  return { shape: rng.pick(['reciprocal', 'root'] as const), inner: rng.pick(['tri', 'cubic', 'quad-bx'] as const) }
}

function generateRewrite(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const ids = RW_MISTAKES
  const forced: Shape | undefined =
    target === 'root-as-square' || target === 'root-in-denominator' ? 'root' : target === 'negative-in-front' || (target && NEG_ONLY.includes(target)) ? 'reciprocal' : undefined
  const w = generateUntil(
    () => {
      const c = rwPick(rng, d)
      return work(makeInner(rng, c.inner), powerFor(rng, forced ?? c.shape, c.small))
    },
    (c) => {
      if (!niceWork(c)) return false
      const must = target && (ids as readonly string[]).includes(target) ? [target as ChainMistake] : []
      return distinctWrong(c, ids, must)
    },
    { attempts: 150, fallback: () => (forced === 'root' ? FALLBACK_ROOT() : work([3, 4], F(-2))) },
  )
  const n = NAMES[1] as Names
  const right = rewritten(w)
  const wrongA =
    w.shape === 'reciprocal'
      ? [
          { label: `$${br(w.g)}${ex(w.n.neg())}$`, misconceptionId: 'sign-not-switched' },
          { label: `$-${br(w.g)}${ex(w.n.neg())}$`, misconceptionId: 'negative-in-front' },
        ]
      : [
          { label: `$${br(w.g)}^{2}$`, misconceptionId: 'root-as-square' },
          { label: `$${br(w.g)}^{-\\frac{1}{2}}$`, misconceptionId: 'root-in-denominator' },
        ]
  const infoA: Record<string, MisconceptionInfo> = {
    'sign-not-switched': mistakeInfo('sign-not-switched', w),
    'negative-in-front': { label: 'Put the negative in front instead of on the power', explanation: `The negative goes on the power, not in front: $${asked(w)} = ${right}$. The function is still positive where the bracket is.` },
    'root-as-square': { label: LABELS['root-as-square'], explanation: `A square root is the power $\\frac{1}{2}$: $${asked(w)} = ${right}$.` },
    'root-in-denominator': { label: 'Gave the root a negative power', explanation: `The root is on top, so its power is positive: $${asked(w)} = ${right}$. A negative power would mean $\\frac{1}{\\sqrt{\\ }}$.` },
  }
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Rewrite $${n.fn}$ as a power of the inside function.`,
    answer: { kind: 'choice', choices: choiceShuffle(rng, [{ label: `$${right}$`, correct: true }, ...wrongA]) },
    misconceptions: wrongA.map((c) => misconception(c.misconceptionId, infoA[c.misconceptionId] as MisconceptionInfo)),
    steps: [{ ...(rewriteStep(w, n) as SolutionStep), math: `\\therefore ${(rewriteStep(w, n) as SolutionStep).math}` }],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Now use the power case to find $${n.prime}$.`,
    answer: exprAnswer(finalLatex(w), `${n.prime} =`, w),
    misconceptions: chainMisconceptions(w, ids, `${n.prime} =`),
    steps: powerCaseSteps(w, n).slice(1),
  }
  return makeProblem(RW_ID, opts, {
    stem: `Let $${n.fn} = ${asked(w)}$.`,
    parts: [partA, partB],
    hint: 'A bracket in the denominator comes up with the sign of its power switched; a square root is the power $\\frac{1}{2}$.',
    video: videoFor(target, w.shape === 'root' ? { t: T.rewriteRoot, label: 'Change the square root into a power' } : { t: T.rewriteNegative, label: 'Bring it up: switch the sign on the power' }),
    estSeconds: d === 1 ? 70 : d === 2 ? 90 : 110,
    category: 'COM',
    marks: 2,
    meta: { ...meta(w), part_b: valSym(derivVal(w), w.g) },
  })
}

const rewrite: Skill = {
  id: RW_ID,
  title: 'Rewrite as a power first',
  description: 'Bring a bracket up from the denominator (switch the sign of the power) or write a square root as the power 1/2, then use the power case.',
  lessonId: LESSON_ID,
  misconceptionIds: [...RW_MISTAKES, 'negative-in-front', 'root-as-square', 'root-in-denominator'],
  generate: generateRewrite,
}

// ---------------------------------------------------------------------------
// Skill 5: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.chain-rule.error-analysis'
type ShownError = 'forgot-inner-derivative' | 'power-not-reduced' | 'inside-differentiated' | 'sign-not-switched' | 'negative-power-step'
const SHOWN_ERRORS: ShownError[] = ['forgot-inner-derivative', 'power-not-reduced', 'inside-differentiated', 'sign-not-switched', 'negative-power-step']
const EA_DEFAULTS: Record<Difficulty, ShownError[]> = {
  1: ['forgot-inner-derivative', 'power-not-reduced'],
  2: ['forgot-inner-derivative', 'inside-differentiated', 'sign-not-switched'],
  3: ['negative-power-step', 'sign-not-switched', 'inside-differentiated'],
}

function eaPick(rng: Rng, d: Difficulty, shown: ShownError): { shape: Shape; inner: Inner; small?: boolean } {
  const neg = shown === 'sign-not-switched' || shown === 'negative-power-step'
  const inner: Inner = shown === 'inside-differentiated' ? rng.pick(['quad-bx', 'quad-c', 'tri'] as const) : d === 1 ? 'lin' : rng.pick(['lin', 'quad-bx', 'tri'] as const)
  return { shape: neg ? 'reciprocal' : 'power', inner }
}

function diagnosis(e: ShownError): string {
  switch (e) {
    case 'forgot-inner-derivative':
      return "The last line is missing the derivative of the inside, $g'(x)$."
    case 'power-not-reduced':
      return 'The power was not lowered by 1 after bringing it forward.'
    case 'inside-differentiated':
      return 'The inside was differentiated inside the bracket; it should stay as it is.'
    case 'sign-not-switched':
      return 'When the bracket came up from the denominator, the sign of its power was not switched.'
    case 'negative-power-step':
      return 'Subtracting 1 from the negative power was done wrong.'
  }
}

function falseClaim(e: ShownError): string {
  switch (e) {
    case 'forgot-inner-derivative':
      return "You don't need to multiply by the inside's derivative in the power case."
    case 'power-not-reduced':
      return 'The power should stay the same after bringing it forward.'
    case 'inside-differentiated':
      return 'The inside should be replaced by its derivative inside the bracket.'
    case 'sign-not-switched':
      return 'A bracket keeps the sign of its power when it moves to the numerator.'
    case 'negative-power-step':
      return 'Subtracting 1 from $-4$ gives $-3$.'
  }
}

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const shown: ShownError = target && (SHOWN_ERRORS as string[]).includes(target) ? (target as ShownError) : rng.pick(EA_DEFAULTS[d])
  const n = rng.pick(NAMES)
  const ids = SHOWN_ERRORS.filter((id) => !NEG_ONLY.includes(id) || NEG_ONLY.includes(shown))
  const w = generateUntil(
    () => {
      const c = eaPick(rng, d, shown)
      return work(makeInner(rng, c.inner), powerFor(rng, c.shape))
    },
    (c) => niceWork(c) && distinctWrong(c, ids, [shown]),
    { attempts: 150, fallback: () => (NEG_ONLY.includes(shown) ? FALLBACK_RECIPROCAL() : FALLBACK_POWER()) },
  )
  const wrong = wrongVals(w)[shown] as { v: Val; base: Poly }
  const lines: string[] = []
  const rw = rewriteStep(w, n)
  if (shown === 'sign-not-switched') lines.push(`${n.fn} = ${br(w.g)}${ex(w.n.neg())}`)
  else if (rw) lines.push(rw.math as string)
  lines.push(`${n.prime} = ${valLatex(wrong.v, wrong.base)}`)
  const others = ids.filter((id) => id !== shown)
  const claims = rng.shuffle(others).slice(0, 2)
  const choices = choiceShuffle(rng, [
    { label: diagnosis(shown), correct: true },
    { label: 'There is no mistake. The work is correct.', misconceptionId: shown },
    ...claims.map((id) => ({ label: falseClaim(id), misconceptionId: id })),
  ])
  const workMd = lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student used the power case to differentiate $${n.fn} = ${asked(w)}$:\n\n${workMd}`,
    parts: [
      {
        id: 'a',
        prompt: 'What mistake did the student make?',
        answer: { kind: 'choice', choices },
        misconceptions: [shown, ...claims].map((id) => misconception(id, mistakeInfo(id, w))),
        steps: [
          { text: 'Check against the power case: bring the power forward, keep the inside, subtract 1 from the power, then multiply by the derivative of the inside.', math: `${n.prime} = ${fOfGLatex(w)}\\cdot ${isConst(w.gp) ? P(w.gp) : br(w.gp)}` },
          { text: `$\\therefore$ ${diagnosis(shown)}` },
        ],
      },
      {
        id: 'b',
        prompt: `Find the correct $${n.prime}$.`,
        answer: exprAnswer(finalLatex(w), `${n.prime} =`, w),
        misconceptions: chainMisconceptions(w, ids, `${n.prime} =`),
        steps: powerCaseSteps(w, n),
      },
    ],
    hint: 'Check each piece of $n[g(x)]^{n-1}\\cdot g\'(x)$: the power forward, the inside kept, the power lowered by 1, and the inside\'s derivative.',
    video: videoFor(shown, { t: T.powerCase, label: 'The power case' }),
    estSeconds: d === 1 ? 110 : d === 2 ? 140 : 160,
    category: 'TH',
    marks: d === 1 ? 3 : 4,
    meta: { ...meta(w), error: shown, shown_wrong: valSym(wrong.v, wrong.base), part_b: valSym(derivVal(w), w.g) },
  })
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: "Spot and fix a chain-rule error: a missing g′(x), the power not lowered, the inside changed, or a negative power slip.",
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const chainRuleSkills: Skill[] = [nameFG, fAndG, powerCase, rewrite, errorAnalysis]

/** Skill ids, for the lesson file. */
export const CHAIN_RULE_SKILL_IDS = {
  nameFG: NAME_ID,
  fAndG: FG_ID,
  powerCase: PC_ID,
  rewrite: RW_ID,
  errorAnalysis: EA_ID,
} as const
