/**
 * Skills for the lesson in ../lessons/natural-logarithm.ts ("The Natural Logarithm"). Every solution
 * follows the teacher's method in the video (media/analysis/IMG_7725_221MB.json and IMG_7725_443MB.json):
 *
 *   y = ln x  →  y′ = 1/x   stated, not proved ("the derivative when y equals ln of x is 1 over x"), then
 *       "just like our e to the x case ... it's going to be in a chain rule format":
 *   ln(kxⁿ): Leibniz notation, dy/dx = d(ln 8x)/d(8x) · d(8x)/dx = 1/(8x) · 8, "these 8s cancel out" → 1/x;
 *       ln(2x³) in Example 3 gives 1/(2x³) · 6x², cancel the powers of x and the numbers → 3/x
 *   ln(polynomial): f′(x) = 1/(inside) · (inside′), "the derivative of the outside multiplied by the
 *       derivative of what's on the inside" ("that 1 goes to 0"), then one fraction, inside′ over inside
 *   ln(axⁿ)/(cxᵐ): the quotient rule, f on top and g on the bottom, "get our f prime, our g prime, and then
 *       plug them in" (f′ by the chain rule, simplified first), f′g − fg′ over g², multiply out, cancel
 *   ln(xᵐ e^(kx)): "a ln on the outside ... a chain rule. And then inside, we have a product rule":
 *       1/(inside) · (first′ · second + first · second′), one fraction, divide out e^(kx)
 *
 * Worksheets (docs/curriculum/unit-3-logarithmic.md Day 2 and the Unit 3 tests; extra-set-2, extra-set-3):
 * ln(constant · x) one-liners (test Q2b), ln(polynomial) as stuff′/stuff (Day 2 #3, #4b; another test's
 * ln(2x⁵ + 7x)), and (ln x²)/(3x) by the quotient rule (Day 2 #4d). Their own functions and his four board
 * examples are never asked (the `isListed*` filters). Not in this video, so not practiced here: the proof
 * of d/dx ln x = 1/x, ln as the inverse of eˣ, log laws before differentiating, the composition-of-functions
 * layout, ln e and ln 1, ln of a quotient, ln as a factor or raised to a power, tangents and f′(a).
 *
 * Answers are checked by numeric equivalence, so every equivalent form is accepted (factored or not,
 * e^(kx) divided out or not). Every generated part must get the checker's verdict before it is used
 * (`soundPart` in engine/sound.ts, via `firstSound`).
 */
import { choiceShuffle, numParen } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, GenerateOptions, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'
import {
  CHAIN_SETUP_MISTAKES,
  type ChainSetupMistake,
  type Poly,
  P,
  constOf,
  degOf,
  exprPart,
  firstSound,
  mono,
  norm,
  padd,
  pderiv,
  pequal,
  pscale,
  setupInfo,
  setupLines,
  sym,
  targetOf,
  termCount,
  type Wrong,
} from './derivative-of-b-to-the-x'
import { positiveRange } from './derivative-of-log-b'

const LESSON_ID = 'mcv4u.u3.natural-logarithm'

/**
 * Final-video seconds for each step, from media/edl/natural-logarithm.render.json as rendered on Nov 15
 * (341.4 s; final = final_start + (t − in)). Source times are Whisper turbo word starts, which run up to
 * about 0.4 s early; check them against the captions and frame grabs, and re-map if the render changes.
 */
const T = {
  /** Example 1: "Here, let's use Leibniz notation to show you what I mean." (221MB src 33.25) */
  ex1: 32.5,
  /** "If we have [dy/dx] equals d of ln of 8x, we're going to have to first take it over d of 8x" (221MB src 35.87) */
  ex1Leibniz: 35.1,
  /** "and then multiply it by d of 8x over d of x" (221MB src 45.30) */
  ex1Second: 44.5,
  /** "Taking [the derivative of] the ln of 8x will give us 1 over 8x" (221MB src 50.72) */
  ex1Outer: 49.9,
  /** "times the derivative of 8x, which is just 8" (221MB src 57.60) */
  ex1Inner: 56.8,
  /** Example 2: "In our next example here, we have f of x equals ln of 5x cubed plus 3x plus 1" (221MB src 73.00) */
  ex2: 72.2,
  /** "we will again have to take the chain rule ... the derivative of the outside multiplied by the derivative of what's on the inside" (221MB src 79.66) */
  outsideInside: 78.9,
  /** "15x squared plus 3 because that 1 goes to 0" (221MB src 105.31) */
  constantZero: 104.5,
  /** "We then get 15x squared plus 3 over 5x cubed plus 3x plus 1 as our final answer" (221MB src 108.32) */
  ex2Final: 107.5,
  /** Example 3: "On to our third example here, we have h of x equals ln 2x cubed over x squared" (443MB src 0.95) */
  ex3: 117.7,
  /** "Here we can simplify ... So we'll get 3 over x" (443MB src 43.44) */
  ex3Simplify: 158.6,
  /** "Now we have f prime and g prime. We can plug them into our f over g prime" (443MB src 60.65) */
  ex3Plug: 175.8,
  /** "g is x squared, so it's going to be x to the 4" (443MB src 80.11) */
  ex3GSquared: 192.2,
  /** Example 4: "The last one here, we have a ln on the outside ... chain rule ... inside, we have a product rule" (443MB src 124.00) */
  ex4: 236.1,
  /** "So to begin ... we're going to take the derivative of just the ln ... that's going to give us 1 over x e to the 2x" (443MB src 131.68) */
  ex4Outer: 243.7,
  /** "Then we're going to multiply the inside with a product rule" (443MB src 141.64) */
  ex4Product: 253.7,
  /** "And then we're adding x times the derivative of e to the 2x" (443MB src 159.06) */
  ex4Adding: 271.1,
  /** "the derivative of e to the 2x, which is e to the 2x times 2" (443MB src 163.00) */
  ex4ExpDeriv: 275.1,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** "\ln 8x" for kx (as on the board), "\ln\left(3x^{4}\right)" for a power. */
const lnMono = (k: number, n: number): string => (n === 1 ? `\\ln ${P(mono(k, 1))}` : `\\ln\\left(${P(mono(k, n))}\\right)`)
/** Always bracketed, as in Example 3: "\ln\left(2x^{3}\right)". */
const lnMonoBr = (k: number, n: number): string => `\\ln\\left(${P(mono(k, n))}\\right)`
/**
 * "\ln(6x^{3} + 2x^{2} + 5)" in a stem's sentence: plain brackets, not \left( \right), so KaTeX may end a
 * line after a + or a − inside them. A \left…\right bracket is one box: "f(x) = ln(6x³ + 2x² + 5)." ran
 * 5 px past a worksheet stem's 169 px column at 320 px. Display lines keep \left( \right).
 */
const lnPoly = (g: Poly): string => `\\ln(${P(g)})`
/** "x^{2}" etc., or "" for a coefficient of 1 (so "\ln" is not preceded by "1"). */
const coef = (latex: string): string => (latex === '1' ? '' : latex)
/**
 * "\cdot\left(15x^{2} + 3\right)" when the inside's derivative is a sum (Example 2), "\cdot 6x^{2}" when it
 * is a single term (Example 3's f′), as on his board.
 */
const timesInside = (gp: Poly): string => (termCount(gp) > 1 || (norm(gp)[0] ?? 0) < 0 ? `\\cdot\\left(${P(gp)}\\right)` : `\\cdot ${P(gp)}`)
/** " + 3x" or " - 3x" for a signed term written after another. */
const plusTerm = (k: number, body: string): string => `${k < 0 ? ' - ' : ' + '}${Math.abs(k) === 1 && body !== '' ? '' : Math.abs(k)}${body}`

/** gcd of the coefficients */
function contentOf(p: Poly): number {
  return p.reduce((acc, c) => {
    let a = Math.abs(acc)
    let b = Math.abs(c)
    while (b) [a, b] = [b, a % b]
    return a
  }, 0)
}

/** p and p′ share a factor (a repeated root, real or complex), so p′/p would reduce. */
function hasRepeatedRoot(p: Poly): boolean {
  const unit = (q: number[]): number[] => {
    const m = Math.max(...q.map(Math.abs))
    return q.map((c) => c / m)
  }
  const trim = (q: number[]): number[] => {
    const out = q.slice()
    while (out.length > 0 && Math.abs(out[0] as number) < 1e-9) out.shift()
    return out
  }
  const rem = (a: number[], b: number[]): number[] => {
    let r = a.slice()
    while (r.length >= b.length && r.length > 0) {
      const f = (r[0] as number) / (b[0] as number)
      r = trim(r.map((c, i) => (i < b.length ? c - f * (b[i] as number) : c)))
    }
    return r
  }
  let a = unit(norm(p))
  let b = unit(norm(pderiv(p)))
  while (b.length > 0) {
    const r = trim(rem(a, b))
    a = b
    b = r.length > 0 ? unit(r) : r
  }
  return a.length - 1 >= 1
}

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

type MistakeId =
  | ChainSetupMistake
  | 'leibniz-left-y'
  | 'forgot-inner'
  | 'forgot-outer'
  | 'wrong-inside'
  | 'one-over-x'
  | 'constant-kept'
  | 'upside-down'
  | 'quotient-order'
  | 'plus-sign'
  | 'not-squared'
  | 'product-times'
  | 'product-of-derivatives'
  | 'no-k'
  | 'minus-sign'

const LABELS: Record<Exclude<MistakeId, ChainSetupMistake>, string> = {
  'leibniz-left-y': 'Wrote $y$ on the left instead of $\\frac{dy}{dx}$',
  'forgot-inner': 'Forgot the derivative of the inside',
  'forgot-outer': 'Left out one over the inside',
  'wrong-inside': 'Used $\\frac{1}{x}$ instead of one over the inside',
  'one-over-x': 'Gave $\\frac{1}{x}$ as if the inside were a number times $x$',
  'constant-kept': "A constant in the inside didn't go to $0$",
  'upside-down': 'Put the inside on top',
  'quotient-order': 'Quotient rule in the wrong order',
  'plus-sign': 'Added the two products in the quotient rule',
  'not-squared': 'Bottom not squared',
  'product-times': 'Multiplied the two products instead of adding them',
  'product-of-derivatives': 'Multiplied the two derivatives',
  'no-k': 'Left out the number from the derivative of the exponential',
  'minus-sign': 'Used a minus in the product rule',
}

/** Where to send a student who made this mistake. */
const MISTAKE_VIDEO: Record<MistakeId, { t: number; label: string }> = {
  'leibniz-dx-first': { t: T.ex1Leibniz, label: 'd of ln 8x over d of 8x' },
  'leibniz-one-factor': { t: T.ex1Second, label: 'Multiplied by d(8x)/dx' },
  'leibniz-upside-down': { t: T.ex1Leibniz, label: 'd of ln 8x over d of 8x' },
  'leibniz-left-y': { t: T.ex1Leibniz, label: 'The Leibniz line (its left side is dy/dx)' },
  'forgot-inner': { t: T.ex1Inner, label: 'Times the derivative of 8x, which is 8' },
  'forgot-outer': { t: T.ex4Outer, label: 'The derivative of the ln gives 1 over xe^(2x)' },
  'wrong-inside': { t: T.ex1Outer, label: 'ln 8x gives 1 over 8x' },
  'one-over-x': { t: T.ex3Simplify, label: '1 over 2x³ times 6x² simplifies to 3 over x' },
  'constant-kept': { t: T.constantZero, label: 'That 1 goes to 0' },
  'upside-down': { t: T.ex2Final, label: "The inside's derivative over the inside" },
  'quotient-order': { t: T.ex3Plug, label: "Plug in: f'g minus fg', all over g squared" },
  'plus-sign': { t: T.ex3Plug, label: "Plug in: f'g minus fg', all over g squared" },
  'not-squared': { t: T.ex3GSquared, label: 'g is x², so g squared is x⁴' },
  'product-times': { t: T.ex4Adding, label: 'And then we are adding x times the derivative of e^(2x)' },
  'product-of-derivatives': { t: T.ex4Product, label: 'Multiply the inside with a product rule' },
  'no-k': { t: T.ex4ExpDeriv, label: 'The derivative of e^(2x) is e^(2x) times 2' },
  'minus-sign': { t: T.ex4Adding, label: 'And then we are adding x times the derivative of e^(2x)' },
}

function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

// ---------------------------------------------------------------------------
// Skill 1: ln(kxⁿ) in Leibniz notation (Example 1, and Example 3's f′; Day 2 #4a; test Q2b's type)
// ---------------------------------------------------------------------------

const LEIBNIZ_ID = 'mcv4u.ln.leibniz'
const LEIBNIZ_MISTAKES = ['forgot-inner', 'wrong-inside', 'one-over-x'] as const
type LeibnizMistake = (typeof LEIBNIZ_MISTAKES)[number]
type SetupMistake = ChainSetupMistake | 'leibniz-left-y'
const SETUP_MISTAKES: readonly SetupMistake[] = [...CHAIN_SETUP_MISTAKES, 'leibniz-left-y']

interface MonoCase {
  k: number
  n: number
}

/** ln 8x (board), ln 5x (Day 2 #4a and #4e), ln 7x (a test parallel), ln 2x³ (Example 3's f). */
const LISTED_MONO: readonly MonoCase[] = [
  { k: 8, n: 1 },
  { k: 5, n: 1 },
  { k: 7, n: 1 },
  { k: 2, n: 3 },
]
const isListedMono = (mc: MonoCase): boolean => LISTED_MONO.some((l) => l.k === mc.k && l.n === mc.n)

function leibnizCase(rng: Rng, d: Difficulty, needPower: boolean): MonoCase {
  const k = rng.int(2, 9)
  if (d === 1) return { k, n: needPower ? rng.pick([2, 3]) : 1 }
  if (d === 2) return { k, n: rng.pick([2, 3]) }
  return { k, n: rng.pick([4, 5, 6]) }
}

/** The answer to ln(kxⁿ)′ and its wrong answers (shared with Example 3's f′ in Skill 3). */
function monoWrongs(mc: MonoCase): Wrong<LeibnizMistake>[] {
  const { k, n } = mc
  const wrongs: Wrong<LeibnizMistake>[] = [
    { id: 'forgot-inner', latex: `\\frac{1}{${P(mono(k, n))}}` },
    // (1/x) · (knxⁿ⁻¹) = kn xⁿ⁻²
    { id: 'wrong-inside', latex: n === 1 ? `\\frac{${k}}{x}` : P(mono(k * n, n - 2)) },
  ]
  if (n >= 2) wrongs.push({ id: 'one-over-x', latex: '\\frac{1}{x}' })
  return wrongs
}

function monoInfo(id: LeibnizMistake, mc: MonoCase): MisconceptionInfo {
  const { k, n } = mc
  const inside = P(mono(k, n))
  const insideD = P(mono(k * n, n - 1))
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `This is our chain rule: after $\\frac{1}{${inside}}$, multiply by the derivative of the inside, $${insideD}$. Then simplify.` }
    case 'wrong-inside':
      return { label, explanation: `The derivative of $\\ln$ is one over what's inside it: $\\frac{1}{${inside}}$, not $\\frac{1}{x}$. Then multiply by $${insideD}$.` }
    case 'one-over-x':
      return { label, explanation: `$\\frac{1}{x}$ only comes out when the inside is a number times $x$. Here the inside is $${inside}$, with derivative $${insideD}$: $\\frac{1}{${inside}}\\cdot ${insideD} = \\frac{${n}}{x}$.` }
  }
}

function setupMistakeInfo(id: SetupMistake, outer: string, inner: string): MisconceptionInfo {
  if (id === 'leibniz-left-y')
    return {
      label: LABELS['leibniz-left-y'],
      explanation: `The left side is the derivative, $\\frac{dy}{dx}$. $y$ is the function itself, $${outer}$, so writing $y =$ would say the function equals its own derivative.`,
    }
  return setupInfo(id, outer, inner)
}

/** "These 8s cancel out." / "Cancel: x² over x³ leaves one x on the bottom, and 12 over 3 is 4." */
function cancelText(mc: MonoCase): string {
  const { k, n } = mc
  if (n === 1) return `These $${k}$s cancel out.`
  const powers = `$${P(mono(1, n - 1))}$ over $x^{${n}}$ leaves one $x$ on the bottom`
  return k === 1 ? `Cancel: ${powers}.` : `Cancel: ${powers}, and $${k * n}$ over $${k}$ is $${n}$.`
}

function buildLeibniz(mc: MonoCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { k, n } = mc
  const outer = lnMono(k, n)
  const inner = P(mono(k, n))
  const innerD = P(mono(k * n, n - 1))
  const lines = setupLines(outer, inner)
  const leftY = setupLines(outer, inner, 'y').right
  const choiceLine = (id: SetupMistake): string => (id === 'leibniz-left-y' ? leftY : lines[id])
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which line sets up $\\frac{dy}{dx}$ in Leibniz notation?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${lines.right}$`, correct: true }, ...SETUP_MISTAKES.map((id) => ({ label: `$${choiceLine(id)}$`, misconceptionId: id }))]),
    },
    misconceptions: SETUP_MISTAKES.map((id) => misconception(id, setupMistakeInfo(id, outer, inner))),
    steps: [
      {
        text: `$\\ln$ is a function, so we're using the chain rule. The outside is $\\ln$ and the inside is $${inner}$: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$. The left side is $\\frac{dy}{dx}$.`,
        math: `\\therefore ${lines.right}`,
      },
    ],
  }
  const answer = expressionAnswer(`\\frac{${n}}{x}`, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: [0.5, 3.5] })
  const partB = exprPart<LeibnizMistake>('b', 'Find $\\frac{dy}{dx}$.', answer, monoWrongs(mc), (id) => monoInfo(id, mc), [
    { text: 'Our chain rule in Leibniz notation, from part (a).', math: lines.right },
    {
      text: `The first fraction: the derivative of $\\ln$ is one over the inside, so $\\frac{1}{${inner}}$ (just like the derivative of $\\ln x$ is $\\frac{1}{x}$). The second: the derivative of $${inner}$, which is ${n === 1 ? 'just ' : ''}$${innerD}$.`,
      math: `= \\frac{1}{${inner}}\\cdot ${innerD}`,
    },
    { text: cancelText(mc), math: `\\therefore \\frac{dy}{dx} = \\frac{${n}}{x}` },
  ])
  return makeProblem(LEIBNIZ_ID, opts, {
    stem: `Differentiate $y = ${outer}$ using Leibniz notation.`,
    parts: [partA, partB],
    hint: 'Leibniz: $\\frac{d(\\text{whole})}{d(\\text{inside})}\\cdot\\frac{d(\\text{inside})}{dx}$. The derivative of $\\ln$ is one over the inside; then multiply by the derivative of the inside and cancel.',
    video: videoFor(opts.targetMisconception, { t: T.ex1, label: 'Example 1: ln 8x in Leibniz notation' }),
    estSeconds: d === 1 ? 100 : d === 2 ? 115 : 125,
    category: 'COM',
    marks: 3,
    meta: { var: 'x', positive: true, f: `log(${k}*x**${n})`, answer: `${n}/x`, part_b: `${n}/x` },
  })
}

const LEIBNIZ_FALLBACK: Record<Difficulty, MonoCase> = {
  1: { k: 6, n: 1 },
  2: { k: 3, n: 2 },
  3: { k: 4, n: 5 },
}

function generateLeibniz(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const needPower = targetOf(opts, LEIBNIZ_MISTAKES) === 'one-over-x'
  return firstSound(
    () => leibnizCase(rng, d, needPower),
    (mc) => buildLeibniz(mc, rng, opts),
    { ok: (mc) => !isListedMono(mc) && (!needPower || mc.n >= 2), fallback: needPower && d === 1 ? { k: 4, n: 2 } : LEIBNIZ_FALLBACK[d] },
  )
}

const leibniz: Skill = {
  id: LEIBNIZ_ID,
  title: 'The derivative of ln: Leibniz notation',
  description: 'Set up d(ln of the inside)/d(inside) · d(inside)/dx for ln(kxⁿ), then cancel to n/x.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SETUP_MISTAKES, ...LEIBNIZ_MISTAKES],
  generate: generateLeibniz,
}

// ---------------------------------------------------------------------------
// Skill 2: ln(polynomial) as one fraction (Example 2; Day 2 #3, #4b; test Q2b's type; another test's Q3)
// ---------------------------------------------------------------------------

const CHAIN_ID = 'mcv4u.ln.chain'
const CHAIN_MISTAKES = ['forgot-inner', 'wrong-inside', 'upside-down', 'constant-kept'] as const
type ChainMistake = (typeof CHAIN_MISTAKES)[number]

/**
 * ln(5x³ + 3x + 1) (board), ln(x² + 5x + 2) (Day 2 #4b), ln(5x³ + 7x) (Day 2 #3), ln(2x⁵ + 7x) (another
 * class test), ln(x² + 2x) and ln(x² − 1) (other tests' ln|u| items): never asked.
 */
const LISTED_POLY: readonly Poly[] = [
  [5, 0, 3, 1],
  [1, 5, 2],
  [5, 0, 7, 0],
  [2, 0, 0, 0, 7, 0],
  [1, 2, 0],
  [1, 0, -1],
]
const isListedPoly = (g: Poly): boolean => LISTED_POLY.some((l) => pequal(l, g))

/** Shapes from the board and the handouts: a quadratic, a cubic like 5x³ + 3x + 1, then degree 4 or 5. */
function chainCase(rng: Rng, d: Difficulty, needConstant: boolean): Poly {
  if (d === 1) {
    if (rng.bool(0.3)) return [rng.int(1, 5), 0, rng.int(1, 9)]
    return [rng.int(1, 4), rng.int(1, 9), rng.int(1, 9)]
  }
  if (d === 2) {
    const a = rng.int(2, 6)
    const b = rng.int(1, 9)
    const c = needConstant ? rng.int(1, 9) : rng.int(0, 9)
    return rng.bool(0.65) ? [a, 0, b, c] : [a, b, 0, c]
  }
  const n = rng.pick([4, 5])
  const j = rng.pick([1, 2])
  const g = padd(padd(mono(rng.int(1, 3), n), mono(rng.nonZeroInt(-7, 7), j)), [needConstant || rng.bool(0.7) ? rng.int(1, 9) : 0])
  return g
}

function chainInfo(id: ChainMistake, g: Poly): MisconceptionInfo {
  const gp = pderiv(g)
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `This is our chain rule: the derivative of the outside, $\\frac{1}{${P(g)}}$, multiplied by the derivative of what's on the inside, $${P(gp)}$.` }
    case 'wrong-inside':
      return { label, explanation: `The derivative of $\\ln$ is one over the whole inside: $\\frac{1}{${P(g)}}$, not $\\frac{1}{x}$. Then multiply by $${P(gp)}$.` }
    case 'upside-down':
      return { label, explanation: `The inside stays on the bottom ($\\frac{1}{${P(g)}}$) and its derivative goes on top: $\\frac{${P(gp)}}{${P(g)}}$.` }
    case 'constant-kept':
      return { label, explanation: `The $${constOf(g)}$ is a constant, so it goes to $0$: the derivative of the inside is $${P(gp)}$.` }
  }
}

/** The ln(polynomial) part, in function notation as on the board. */
function chainPart(g: Poly, id: string, name: string, prompt: string): ProblemPart {
  const gp = pderiv(g)
  const r = constOf(g)
  const answer = expressionAnswer(`\\frac{${P(gp)}}{${P(g)}}`, { prefixLatex: `${name}'(x) =`, sampleRange: positiveRange(g) })
  const wrongs: Wrong<ChainMistake>[] = [
    { id: 'forgot-inner', latex: `\\frac{1}{${P(g)}}` },
    { id: 'wrong-inside', latex: `\\frac{${P(gp)}}{x}` },
    { id: 'upside-down', latex: `\\frac{${P(g)}}{${P(gp)}}` },
  ]
  if (r !== 0) wrongs.push({ id: 'constant-kept', latex: `\\frac{${P(padd(gp, [r]))}}{${P(g)}}` })
  // common factor of the top, e.g. 12x³ − 8x = 4x(3x² − 2); only shown when the top has two or more terms
  const content = contentOf(gp)
  const top = norm(gp)
  let lowPow = 0
  while (lowPow < top.length - 1 && top[top.length - 1 - lowPow] === 0) lowPow++
  const common = termCount(gp) > 1 && (content >= 2 || lowPow >= 1) ? P(mono(content, lowPow)) : ''
  const reduced = pscale(top.slice(0, top.length - lowPow), 1 / content)
  const factored = common !== '' ? ` = \\frac{${common}\\left(${P(reduced)}\\right)}{${P(g)}}` : ''
  return exprPart<ChainMistake>(id, prompt, answer, wrongs, (m) => chainInfo(m, g), [
    {
      text: `$\\ln$ on the outside, so we take the chain rule: the derivative of the outside multiplied by the derivative of what's on the inside. The derivative of the outside is one over the inside. The derivative of the inside is $${P(gp)}$${r !== 0 ? ` (that $${r}$ goes to $0$)` : ''}.`,
      math: `${name}'(x) = \\frac{1}{${P(g)}}${timesInside(gp)}`,
    },
    {
      text: `Write it as one fraction: the inside's derivative on top, the inside on the bottom.${common !== '' ? ` From us (not in the video): tests often ask for factored form, so take out the common factor $${common}$. Both forms are accepted here.` : ''}`,
      math: `\\therefore ${name}'(x) = \\frac{${P(gp)}}{${P(g)}}${factored}`,
    },
  ])
}

function buildChain(g: Poly, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const part = chainPart(g, 'a', 'f', "Find $f'(x)$ as a single fraction.")
  return makeProblem(CHAIN_ID, opts, {
    stem: `Differentiate $f(x) = ${lnPoly(g)}$.`,
    parts: [part],
    hint: "The derivative of the outside times the derivative of the inside: $\\frac{1}{\\text{inside}}\\cdot(\\text{inside})'$. Then write it as one fraction.",
    video: videoFor(opts.targetMisconception, { t: T.ex2, label: 'Example 2: ln(5x³ + 3x + 1)' }),
    estSeconds: d === 1 ? 70 : d === 2 ? 80 : 95,
    category: 'KU',
    marks: 2,
    meta: { var: 'x', positive: true, f: `log(${sym(g)})`, answer: `(${sym(pderiv(g))})/(${sym(g)})` },
  })
}

const CHAIN_FALLBACK: Record<Difficulty, Poly> = {
  1: [2, 3, 4],
  2: [4, 0, 6, 3],
  3: [1, 0, 0, 0, -5, 8],
}

function chainOk(g: Poly, needConstant: boolean): boolean {
  const [lo, hi] = positiveRange(g)
  return degOf(g) >= 2 && contentOf(g) === 1 && !hasRepeatedRoot(g) && !isListedPoly(g) && hi - lo >= 1.5 && (!needConstant || constOf(g) !== 0)
}

function generateChain(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const needConstant = targetOf(opts, CHAIN_MISTAKES) === 'constant-kept'
  return firstSound(() => chainCase(rng, d, needConstant), (g) => buildChain(g, opts), { ok: (g) => chainOk(g, needConstant), fallback: CHAIN_FALLBACK[d] })
}

const chain: Skill = {
  id: CHAIN_ID,
  title: 'ln of a polynomial',
  description: 'Differentiate ln of a polynomial: one over the inside, times the derivative of the inside, written as one fraction.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CHAIN_MISTAKES],
  generate: generateChain,
}

// ---------------------------------------------------------------------------
// Skill 3: ln(axⁿ) over cxᵐ by the quotient rule (Example 3; Day 2 #4d)
// ---------------------------------------------------------------------------

const QUOTIENT_ID = 'mcv4u.ln.quotient'
const QUOTIENT_MISTAKES = ['quotient-order', 'plus-sign', 'not-squared', 'forgot-inner'] as const
type QuotientMistake = (typeof QUOTIENT_MISTAKES)[number]

interface QuotientCase {
  /** h(x) = ln(a xⁿ) / (c xᵐ) */
  a: number
  n: number
  c: number
  m: number
}

/** ln(2x³)/x² (board) and (ln x²)/(3x) (Day 2 #4d). */
const isListedQuotient = (qc: QuotientCase): boolean =>
  (qc.a === 2 && qc.n === 3 && qc.c === 1 && qc.m === 2) || (qc.a === 1 && qc.n === 2 && qc.c === 3 && qc.m === 1)

function quotientCase(rng: Rng, d: Difficulty, needPower: boolean): QuotientCase {
  if (d === 1) return needPower ? { a: rng.int(2, 6), n: rng.pick([2, 3]), c: 1, m: rng.pick([1, 2]) } : { a: rng.int(2, 9), n: 1, c: 1, m: rng.pick([1, 2, 3]) }
  if (d === 2) return { a: rng.int(1, 6), n: rng.pick([2, 3, 4]), c: 1, m: rng.pick([2, 3]) }
  return { a: rng.int(1, 5), n: rng.pick([2, 3]), c: rng.int(2, 5), m: rng.pick([1, 2]) }
}

interface QuotientParts {
  F: string
  G: string
  Gp: string
  G2: string
  /** the right answer */
  answer: string
}

function quotientLatex(qc: QuotientCase): QuotientParts {
  const { a, n, c, m } = qc
  const F = lnMonoBr(a, n)
  const den = P(mono(c, m + 1))
  return {
    F,
    G: P(mono(c, m)),
    Gp: P(mono(c * m, m - 1)),
    G2: P(mono(c * c, 2 * m)),
    answer: `\\frac{${n} - ${m === 1 ? '' : m}${F}}{${den}}`,
  }
}

function quotientInfo(id: QuotientMistake, qc: QuotientCase): MisconceptionInfo {
  const q = quotientLatex(qc)
  const label = LABELS[id]
  switch (id) {
    case 'quotient-order':
      return { label, explanation: `The quotient rule is $\\frac{f'g - fg'}{g^{2}}$: $f'g$ comes first, then minus $fg'$. Here that is $\\frac{${qc.n}}{x}\\cdot ${q.G}$ minus $${q.F}\\cdot ${q.Gp}$.` }
    case 'plus-sign':
      return { label, explanation: `The quotient rule subtracts: $f'g$ minus $fg'$, all over $g^{2}$.` }
    case 'not-squared':
      return { label, explanation: `The bottom is $g^{2}$. $g$ is $${q.G}$, so $g^{2}$ is $${q.G2}$.` }
    case 'forgot-inner':
      return { label, explanation: `$f$ is $\\ln$ of $${P(mono(qc.a, qc.n))}$, so $f'$ needs the chain rule: $\\frac{1}{${P(mono(qc.a, qc.n))}}\\cdot ${P(mono(qc.a * qc.n, qc.n - 1))} = \\frac{${qc.n}}{x}$.` }
  }
}

/** Parts (a) f′(x) and (b) h′(x), in his order: f′ (simplified) and g′ first, then plug in. */
function quotientParts(qc: QuotientCase): [ProblemPart, ProblemPart] {
  const { a, n, c, m } = qc
  const q = quotientLatex(qc)
  const inside = P(mono(a, n))
  const insideD = P(mono(a * n, n - 1))
  const mc: MonoCase = { k: a, n }
  const aAns = expressionAnswer(`\\frac{${n}}{x}`, { prefixLatex: "f'(x) =", sampleRange: [0.5, 3] })
  const partA = exprPart<LeibnizMistake>('a', 'The top is $f$ and the bottom is $g$. Find $f\'(x)$ and simplify.', aAns, monoWrongs(mc), (id) => monoInfo(id, mc), [
    {
      text: `A fraction, so our quotient rule. Label the top $f = ${q.F}$ and the bottom $g = ${q.G}$. Get $f'$ and $g'$ first, then plug them in.`,
      math: `\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^{2}}`,
    },
    {
      text: `$f$ is $\\ln$ of $${inside}$, so it needs the chain rule: one over the inside, times the inside's derivative, $${insideD}$.`,
      math: `f'(x) = \\frac{1}{${inside}}\\cdot ${insideD}`,
    },
    { text: `Simplify it here, before plugging in. ${cancelText(mc)}`, math: `\\therefore f'(x) = \\frac{${n}}{x}` },
  ])
  const plug = `\\frac{\\frac{${n}}{x}\\cdot ${q.G} - ${q.F}\\cdot ${q.Gp}}{${q.G2}}`
  const top1 = P(mono(c * n, m - 1))
  const top2 = coef(P(mono(c * m, m - 1)))
  const multiplied = `\\frac{${top1} - ${top2}${q.F}}{${q.G2}}`
  const bAns = expressionAnswer(q.answer, { prefixLatex: "h'(x) =", sampleRange: [0.5, 3] })
  const bWrongs: Wrong<QuotientMistake>[] = [
    { id: 'quotient-order', latex: `\\frac{${q.F}\\cdot ${q.Gp} - \\frac{${n}}{x}\\cdot ${q.G}}{${q.G2}}` },
    { id: 'plus-sign', latex: `\\frac{\\frac{${n}}{x}\\cdot ${q.G} + ${q.F}\\cdot ${q.Gp}}{${q.G2}}` },
    { id: 'not-squared', latex: `\\frac{\\frac{${n}}{x}\\cdot ${q.G} - ${q.F}\\cdot ${q.Gp}}{${q.G}}` },
    { id: 'forgot-inner', latex: `\\frac{\\frac{1}{${inside}}\\cdot ${q.G} - ${q.F}\\cdot ${q.Gp}}{${q.G2}}` },
  ]
  const shared: string[] = []
  if (c > 1) shared.push(`the $${c}$`)
  if (m >= 2) shared.push(m === 2 ? 'an $x$' : `$x^{${m - 1}}$`)
  const shareText = shared.join(' and ')
  const stepsB: SolutionStep[] = [
    { text: `$g'$ by the power rule.`, math: `g'(x) = ${q.Gp}` },
    {
      text: `Now we have $f'$ and $g'$, so plug them in: $f'g$ minus $fg'$, all over $g^{2}$. $g$ is $${q.G}$, so $g^{2}$ is $${q.G2}$.`,
      math: `h'(x) = ${plug}`,
    },
  ]
  const multiplyText = `Multiply out: $\\frac{${n}}{x}\\cdot ${q.G} = ${top1}$. ${top2 === '' ? `The second term is just $${q.F}$, kept whole.` : `Write the second term as $${top2}${q.F}$, with $${top2}$ in front of the $\\ln$.`}`
  if (shared.length === 0) stepsB.push({ text: multiplyText, math: `\\therefore h'(x) = ${multiplied}` })
  else {
    stepsB.push({ text: multiplyText, math: `= ${multiplied}` })
    stepsB.push({
      text: `${shareText.charAt(0).toUpperCase()}${shareText.slice(1)} in each term on top and in the bottom can factor out.`,
      math: `\\therefore h'(x) = ${q.answer}`,
    })
  }
  const partB = exprPart<QuotientMistake>('b', "Find $h'(x)$. Simplify fully.", bAns, bWrongs, (id) => quotientInfo(id, qc), stepsB)
  return [partA, partB]
}

const symQuotient = (qc: QuotientCase): { f: string; answer: string; fPrime: string } => ({
  f: `log(${qc.a}*x**${qc.n})/(${qc.c}*x**${qc.m})`,
  answer: `(${qc.n} - ${qc.m}*log(${qc.a}*x**${qc.n}))/(${qc.c}*x**${qc.m + 1})`,
  fPrime: `${qc.n}/x`,
})

function buildQuotient(qc: QuotientCase, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const q = quotientLatex(qc)
  const s = symQuotient(qc)
  return makeProblem(QUOTIENT_ID, opts, {
    stem: `Differentiate $h(x) = \\frac{${q.F}}{${q.G}}$.`,
    parts: quotientParts(qc),
    hint: "Label the top $f$ and the bottom $g$. Find $f'$ (chain rule) and $g'$ first, then plug them into $\\frac{f'g - fg'}{g^{2}}$.",
    video: videoFor(opts.targetMisconception, { t: T.ex3, label: 'Example 3: ln(2x³) over x²' }),
    estSeconds: d === 1 ? 150 : d === 2 ? 170 : 190,
    category: 'APP',
    marks: 4,
    meta: { var: 'x', positive: true, f: s.f, answer: s.answer, f_prime: s.fPrime },
  })
}

const QUOTIENT_FALLBACK: Record<Difficulty, QuotientCase> = {
  1: { a: 3, n: 1, c: 1, m: 2 },
  2: { a: 4, n: 2, c: 1, m: 3 },
  3: { a: 2, n: 3, c: 4, m: 1 },
}

function generateQuotient(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const needPower = targetOf(opts, [...LEIBNIZ_MISTAKES, ...QUOTIENT_MISTAKES]) === 'one-over-x'
  return firstSound(
    () => quotientCase(rng, d, needPower),
    (qc) => buildQuotient(qc, opts),
    {
      ok: (qc) => !isListedQuotient(qc) && (qc.n >= 2 || qc.a >= 2) && (!needPower || qc.n >= 2),
      fallback: needPower && d === 1 ? { a: 5, n: 2, c: 1, m: 1 } : QUOTIENT_FALLBACK[d],
    },
  )
}

const quotient: Skill = {
  id: QUOTIENT_ID,
  title: 'ln in a quotient',
  description: "Use the quotient rule when ln(axⁿ) is on top: find f′ with the chain rule and g′ first, plug them in, then cancel.",
  lessonId: LESSON_ID,
  misconceptionIds: [...new Set<string>([...LEIBNIZ_MISTAKES, ...QUOTIENT_MISTAKES])],
  generate: generateQuotient,
}

// ---------------------------------------------------------------------------
// Skill 4: ln of a product, the chain rule with the product rule inside (Example 4)
// ---------------------------------------------------------------------------

const PRODUCT_ID = 'mcv4u.ln.product-inside'
const PRODUCT_STEP_MISTAKES = ['product-times', 'forgot-inner', 'no-k', 'product-of-derivatives'] as const
const PRODUCT_MISTAKES = ['forgot-inner', 'forgot-outer', 'no-k', 'minus-sign', 'product-of-derivatives', 'product-times'] as const
type ProductMistake = (typeof PRODUCT_MISTAKES)[number]

interface ProductCase {
  /** ln(xᵐ e^(kx)) when lin is false; ln((px + q) e^(kx)) when lin is true */
  lin: boolean
  m: number
  p: number
  q: number
  k: number
}

function productCase(rng: Rng, d: Difficulty): ProductCase {
  const sk = (lo: number, hi: number) => rng.int(lo, hi) * rng.sign()
  if (d === 1) return { lin: false, m: 1, p: 0, q: 0, k: rng.int(3, 9) }
  if (d === 2) return { lin: false, m: rng.pick([2, 3]), p: 0, q: 0, k: sk(2, 5) }
  return rng.bool(0.6) ? { lin: true, m: 0, p: rng.int(1, 3), q: rng.int(1, 9), k: sk(2, 5) } : { lin: false, m: rng.pick([1, 2, 3]), p: 0, q: 0, k: -rng.int(2, 6) }
}

interface ProductLatex {
  E: string
  first: string
  firstBr: string
  fp: string
  inside: string
  /** y in a stem's sentence, with plain brackets as in lnPoly: "\ln((2x + 7)e^{3x})" */
  yInline: string
  kk: string
  /** the inside's derivative, in his layout: first′ · second + first · second′ */
  step: string
  answer: string
}

function productLatex(pc: ProductCase): ProductLatex {
  const { lin, m, p, q, k } = pc
  const E = `e^{${k}x}`
  const first = lin ? P([p, q]) : P(mono(1, m))
  const firstBr = lin ? `\\left(${first}\\right)` : first
  const fp = lin ? String(p) : P(mono(m, m - 1))
  const inside = `${firstBr}${E}`
  const kk = numParen(k)
  const answer = lin ? `\\frac{${P([k * p, p + k * q])}}{${first}}` : `\\frac{${m}${plusTerm(k, 'x')}}{x}`
  const yInline = `\\ln(${lin ? `(${first})` : first}${E})`
  return { E, first, firstBr, fp, inside, yInline, kk, step: `${fp}\\cdot ${E} + ${firstBr}${E}\\cdot ${kk}`, answer }
}

function productInfo(id: ProductMistake, pc: ProductCase): MisconceptionInfo {
  const L = productLatex(pc)
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `$\\ln$ on the outside means the chain rule: one over the whole inside, $\\frac{1}{${L.inside}}$, multiplied by the inside's derivative. The inside is a product, so its derivative comes from the product rule: $${L.step}$.` }
    case 'forgot-outer':
      return { label, explanation: `That is only the inside's derivative. The derivative of the $\\ln$ on the outside is one over the whole inside, $\\frac{1}{${L.inside}}$, and it multiplies the inside's derivative. Then divide out $${L.E}$.` }
    case 'no-k':
      return { label, explanation: `The derivative of $${L.E}$ is $${L.E}$ times the derivative of $${P([pc.k, 0])}$, which is $${pc.k}$: $${L.E}\\cdot ${L.kk}$.` }
    case 'minus-sign':
      return { label, explanation: "The product rule adds: the first's derivative times the second, plus the first times the second's derivative." }
    case 'product-of-derivatives':
      return { label, explanation: `The derivative of a product is not the two derivatives multiplied. Use the product rule: $${L.step}$.` }
    case 'product-times':
      return { label, explanation: `The two products are added, not multiplied: $${L.fp}\\cdot ${L.E}$ plus $${L.firstBr}${L.E}\\cdot ${L.kk}$. (In the video the teacher says "times" here, but the board shows the plus.)` }
  }
}

/** The four first-step lines: right, and with each step mistake. */
function productStepLines(pc: ProductCase): Record<'right' | (typeof PRODUCT_STEP_MISTAKES)[number], string> {
  const L = productLatex(pc)
  const one = `\\frac{1}{${L.inside}}`
  return {
    right: `y' = ${one}\\cdot\\left(${L.step}\\right)`,
    'product-times': `y' = ${one}\\cdot\\left(${L.fp}\\cdot ${L.E}\\right)\\left(${L.firstBr}${L.E}\\cdot ${L.kk}\\right)`,
    'forgot-inner': `y' = ${one}`,
    'no-k': `y' = ${one}\\cdot\\left(${L.fp}\\cdot ${L.E} + ${L.firstBr}${L.E}\\right)`,
    'product-of-derivatives': `y' = ${one}\\cdot\\left(${L.fp}\\cdot ${L.E}\\cdot ${L.kk}\\right)`,
  }
}

function productFirstSteps(pc: ProductCase): SolutionStep[] {
  const L = productLatex(pc)
  return [
    {
      text: `Assess what's on the outside and what's on the inside: $\\ln$ on the outside, so the chain rule. Inside, $${L.firstBr}$ times $${L.E}$, so a product rule for the inside's derivative.`,
    },
    {
      text: `The derivative of the outside is one over the whole inside, $\\frac{1}{${L.inside}}$. Multiply it by the inside's derivative with the product rule: the first's derivative times the second, plus the first times the second's derivative. The derivative of $${L.first}$ is $${L.fp}$, and the derivative of $${L.E}$ is $${L.E}\\cdot ${L.kk}$.`,
      math: `\\therefore ${productStepLines(pc).right}`,
    },
  ]
}

function productSimplifySteps(pc: ProductCase): SolutionStep[] {
  const { lin, m, p, k } = pc
  const L = productLatex(pc)
  const A = lin ? `${coef(String(p))}${L.E}` : `${coef(L.fp)}${L.E}`
  const B = lin ? `${plusTerm(k, `\\left(${L.first}\\right)${L.E}`)}` : `${plusTerm(k, `${coef(P(mono(1, m)))}${L.E}`)}`
  const oneFraction = `y' = \\frac{${A}${B}}{${L.inside}}`
  if (lin)
    return [
      { text: 'Multiply it out as one fraction.', math: oneFraction },
      {
        text: `Divide $${L.E}$ out of each term, then expand the top.`,
        math: `\\therefore y' = \\frac{${p}${plusTerm(k, `\\left(${L.first}\\right)`)}}{${L.first}} = ${L.answer}`,
      },
    ]
  return [
    { text: 'Multiply it out as one fraction.', math: oneFraction },
    {
      text: m === 1 ? `Divide $${L.E}$ out of each term.` : `Divide $${L.E}$ out of each term, and cancel $${P(mono(1, m - 1))}$ too, which leaves one $x$ on the bottom.`,
      math: `\\therefore y' = ${L.answer}`,
    },
  ]
}

function productPartB(pc: ProductCase, prompt: string, steps: SolutionStep[]): ProblemPart {
  const { lin, m, p, q, k } = pc
  const L = productLatex(pc)
  const spec = expressionAnswer(L.answer, { prefixLatex: "y' =", sampleRange: [0.3, 2] })
  // forgot-inner: one over the inside with nothing after it; forgot-outer: the inside's derivative alone
  const wrongs: Wrong<ProductMistake>[] = lin
    ? [
        { id: 'forgot-inner', latex: `\\frac{1}{${L.inside}}` },
        { id: 'forgot-outer', latex: `${L.E}\\left(${P([k * p, p + k * q])}\\right)` },
        { id: 'no-k', latex: `\\frac{${P([p, p + q])}}{${L.first}}` },
        { id: 'minus-sign', latex: `\\frac{${P([-k * p, p - k * q])}}{${L.first}}` },
        { id: 'product-of-derivatives', latex: `\\frac{${p * k}}{${L.first}}` },
        { id: 'product-times', latex: `${p * k}${L.E}` },
      ]
    : [
        { id: 'forgot-inner', latex: `\\frac{1}{${L.inside}}` },
        { id: 'forgot-outer', latex: `${L.E}\\left(${P(padd(mono(k, m), mono(m, m - 1)))}\\right)` },
        { id: 'no-k', latex: `\\frac{${m} + x}{x}` },
        { id: 'minus-sign', latex: `\\frac{${m}${plusTerm(-k, 'x')}}{x}` },
        { id: 'product-of-derivatives', latex: `\\frac{${m * k}}{x}` },
        { id: 'product-times', latex: `${P(mono(m * k, m - 1))}${L.E}` },
      ]
  return exprPart<ProductMistake>('b', prompt, spec, wrongs, (id) => productInfo(id, pc), steps)
}

const symProduct = (pc: ProductCase): { f: string; answer: string } =>
  pc.lin
    ? { f: `log((${pc.p}*x + ${pc.q})*exp(${pc.k}*x))`, answer: `(${pc.p} + (${pc.k})*(${pc.p}*x + ${pc.q}))/(${pc.p}*x + ${pc.q})` }
    : { f: `log(x**${pc.m}*exp(${pc.k}*x))`, answer: `(${pc.m} + (${pc.k})*x)/x` }

function buildProduct(pc: ProductCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const L = productLatex(pc)
  const lines = productStepLines(pc)
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Which line is the first step for $y'$: one over the inside, times the inside's derivative?",
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${lines.right}$`, correct: true }, ...PRODUCT_STEP_MISTAKES.map((id) => ({ label: `$${lines[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: PRODUCT_STEP_MISTAKES.map((id) => misconception(id, productInfo(id, pc))),
    steps: productFirstSteps(pc),
  }
  const partB = productPartB(pc, "Simplify $y'$ to a single fraction.", productSimplifySteps(pc))
  const s = symProduct(pc)
  return makeProblem(PRODUCT_ID, opts, {
    stem: `Differentiate $y = ${L.yInline}$.`,
    parts: [partA, partB],
    hint: "$\\ln$ on the outside: one over the inside, times the inside's derivative. The inside is a product, so its derivative uses the product rule: first′ · second + first · second′.",
    video: videoFor(opts.targetMisconception, { t: T.ex4, label: 'Example 4: ln(xe^(2x))' }),
    estSeconds: d === 1 ? 150 : d === 2 ? 165 : 180,
    category: 'APP',
    marks: 4,
    meta: { var: 'x', positive: true, f: s.f, answer: s.answer },
  })
}

const PRODUCT_FALLBACK: Record<Difficulty, ProductCase> = {
  1: { lin: false, m: 1, p: 0, q: 0, k: 3 },
  2: { lin: false, m: 2, p: 0, q: 0, k: -3 },
  3: { lin: true, m: 0, p: 2, q: 5, k: 3 },
}

/** ln(xe^(2x)) is the board's Example 4. */
const isListedProduct = (pc: ProductCase): boolean => !pc.lin && pc.m === 1 && pc.k === 2

function generateProduct(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => productCase(rng, d),
    (pc) => buildProduct(pc, rng, opts),
    { ok: (pc) => !isListedProduct(pc) && Math.abs(pc.k) >= 2 && (!pc.lin || contentOf([pc.p, pc.q]) === 1), fallback: PRODUCT_FALLBACK[d] },
  )
}

const productInside: Skill = {
  id: PRODUCT_ID,
  title: 'ln of a product',
  description: 'Differentiate ln(xᵐe^(kx)) or ln((px + q)e^(kx)): one over the inside, times the product rule on the inside, then divide out e^(kx).',
  lessonId: LESSON_ID,
  misconceptionIds: [...new Set<string>([...PRODUCT_STEP_MISTAKES, ...PRODUCT_MISTAKES])],
  generate: generateProduct,
}

// ---------------------------------------------------------------------------
// Skill 5: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.ln.error-analysis'
const CHAIN_ERRORS = ['forgot-inner', 'constant-kept', 'wrong-inside'] as const
const QUOTIENT_ERRORS = ['quotient-order', 'plus-sign', 'not-squared'] as const
const PRODUCT_ERRORS = ['product-times', 'no-k'] as const
const EA_ERRORS = [...CHAIN_ERRORS, ...QUOTIENT_ERRORS, ...PRODUCT_ERRORS] as const
type EaError = (typeof EA_ERRORS)[number]
type EaKind = 'chain' | 'quotient' | 'product'

const kindOf = (e: EaError): EaKind =>
  (CHAIN_ERRORS as readonly string[]).includes(e) ? 'chain' : (QUOTIENT_ERRORS as readonly string[]).includes(e) ? 'quotient' : 'product'

/** The errors a claim may name for each kind (the product kind can also claim the chain step is wrong). */
const KIND_ERRORS: Record<EaKind, readonly EaError[]> = {
  chain: CHAIN_ERRORS,
  quotient: QUOTIENT_ERRORS,
  product: [...PRODUCT_ERRORS, 'forgot-inner'],
}

const EA_DEFAULTS: Record<Difficulty, readonly EaError[]> = {
  1: ['forgot-inner', 'constant-kept', 'wrong-inside'],
  2: ['quotient-order', 'plus-sign', 'not-squared'],
  3: ['product-times', 'no-k', 'quotient-order'],
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

/** A true diagnosis of each error (the correct choice) and a false claim (a wrong choice). */
function eaDiagnosis(id: EaError, k: number): { right: string; claim: string } {
  switch (id) {
    case 'forgot-inner':
      return { right: 'The chain rule step is missing: multiply by the derivative of the inside.', claim: 'The derivative of the inside should not be multiplied in.' }
    case 'constant-kept':
      return { right: 'The constant in the inside should go to $0$ in its derivative.', claim: 'A constant in the inside keeps its value when you differentiate.' }
    case 'wrong-inside':
      return { right: 'The derivative of $\\ln$ is one over the whole inside, not $\\frac{1}{x}$.', claim: 'The first factor should be $\\frac{1}{x}$, whatever is inside the $\\ln$.' }
    case 'quotient-order':
      return { right: "The quotient rule is $f'g - fg'$: the two products are the wrong way round.", claim: "The quotient rule starts with $fg'$ and then subtracts $f'g$." }
    case 'plus-sign':
      return { right: "The quotient rule subtracts: it should be $f'g - fg'$, not a plus.", claim: 'The quotient rule adds the two products.' }
    case 'not-squared':
      return { right: 'The bottom should be $g^{2}$, not $g$.', claim: 'The bottom of the quotient rule is just $g$.' }
    case 'product-times':
      return { right: 'Inside the bracket the product rule adds the two products; it should be a plus, not times.', claim: 'The product rule multiplies the two products together.' }
    case 'no-k':
      return { right: `The derivative of $e^{${k}x}$ is missing the factor $${k}$.`, claim: `The derivative of $e^{${k}x}$ is just $e^{${k}x}$.` }
  }
}

interface EaCase {
  error: EaError
  chain: Poly
  quot: QuotientCase
  prod: ProductCase
}

function eaLines(ec: EaCase): { lines: string[]; wrongLine: string; fixedLine: string; wrongLatex: string } {
  const kind = kindOf(ec.error)
  if (kind === 'chain') {
    const g = ec.chain
    const gp = pderiv(g)
    const shown: Record<string, string> = {
      'forgot-inner': `\\frac{1}{${P(g)}}`,
      'constant-kept': `\\frac{1}{${P(g)}}${timesInside(padd(gp, [constOf(g)]))}`,
      'wrong-inside': `\\frac{1}{x}${timesInside(gp)}`,
    }
    const w = shown[ec.error] as string
    return { lines: [`f'(x) = ${w}`], wrongLine: `f'(x) = ${w}`, fixedLine: `f'(x) = \\frac{1}{${P(g)}}${timesInside(gp)}`, wrongLatex: w }
  }
  if (kind === 'quotient') {
    const qc = ec.quot
    const q = quotientLatex(qc)
    const fp = `\\frac{${qc.n}}{x}`
    const shown: Record<string, string> = {
      'quotient-order': `\\frac{${q.F}\\cdot ${q.Gp} - ${fp}\\cdot ${q.G}}{${q.G2}}`,
      'plus-sign': `\\frac{${fp}\\cdot ${q.G} + ${q.F}\\cdot ${q.Gp}}{${q.G2}}`,
      'not-squared': `\\frac{${fp}\\cdot ${q.G} - ${q.F}\\cdot ${q.Gp}}{${q.G}}`,
    }
    const w = shown[ec.error] as string
    return {
      lines: [`f'(x) = ${fp}`, `g'(x) = ${q.Gp}`, `h'(x) = ${w}`],
      wrongLine: `h'(x) = ${w}`,
      fixedLine: `h'(x) = \\frac{${fp}\\cdot ${q.G} - ${q.F}\\cdot ${q.Gp}}{${q.G2}}`,
      wrongLatex: w,
    }
  }
  const lines = productStepLines(ec.prod)
  const w = lines[ec.error as 'product-times' | 'no-k']
  return { lines: [w], wrongLine: w, fixedLine: lines.right, wrongLatex: w.replace(/^y' = /, '') }
}

function eaCase(rng: Rng, d: Difficulty, target: EaError | undefined): EaCase {
  const error = target ?? rng.pick(EA_DEFAULTS[d])
  const chainD: Difficulty = d === 1 ? 1 : 2
  return {
    error,
    chain: chainCase(rng, chainD, error === 'constant-kept'),
    quot: quotientCase(rng, d === 3 ? 2 : d, false),
    prod: productCase(rng, d === 1 ? 1 : d === 2 ? 2 : 3),
  }
}

function buildEa(ec: EaCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const kind = kindOf(ec.error)
  const sw = eaLines(ec)
  const errors = KIND_ERRORS[kind].filter((id) => id !== 'constant-kept' || constOf(ec.chain) !== 0)
  const keep = new Set<string>(errors)
  const claims = rng.shuffle(errors.filter((id) => id !== ec.error)).slice(0, 2)
  const diag = (id: EaError) => eaDiagnosis(id, ec.prod.k)
  const infoFor = (id: EaError): MisconceptionInfo =>
    kind === 'chain' ? chainInfo(id as ChainMistake, ec.chain) : kind === 'quotient' ? quotientInfo(id as QuotientMistake, ec.quot) : productInfo(id as ProductMistake, ec.prod)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: diag(ec.error).right, correct: true }, { label: NO_MISTAKE, misconceptionId: ec.error }, ...claims.map((id) => ({ label: diag(id).claim, misconceptionId: id }))]),
    },
    misconceptions: [ec.error, ...claims].map((id) => misconception(id, infoFor(id))),
    steps: [
      {
        text:
          kind === 'chain'
            ? "Check the line against the method: the derivative of the outside (one over the inside) multiplied by the derivative of what's on the inside, where a constant goes to $0$. This line is wrong:"
            : kind === 'quotient'
              ? "Check the line against the quotient rule: $f'g$ minus $fg'$, all over $g^{2}$. This line is wrong:"
              : "Check the line against the method: one over the inside, times the inside's derivative by the product rule (first′ · second plus first · second′). This line is wrong:",
        math: sw.wrongLine,
      },
      { text: 'It should be:', math: sw.fixedLine },
      { text: `$\\therefore$ ${diag(ec.error).right}` },
    ],
  }
  let partB: ProblemPart
  let fLatex: string
  let name: string
  let meta: Record<string, string | number | boolean>
  if (kind === 'chain') {
    const pb = chainPart(ec.chain, 'b', 'f', "Find the correct $f'(x)$ as a single fraction.")
    partB = { ...pb, misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = lnPoly(ec.chain)
    name = 'f(x)'
    meta = { var: 'x', positive: true, f: `log(${sym(ec.chain)})`, answer: `(${sym(pderiv(ec.chain))})/(${sym(ec.chain)})` }
  } else if (kind === 'quotient') {
    const [pa, pb] = quotientParts(ec.quot)
    partB = { ...pb, prompt: "Find the correct $h'(x)$. Simplify fully.", misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)), steps: [...pa.steps, ...pb.steps] }
    const q = quotientLatex(ec.quot)
    fLatex = `\\frac{${q.F}}{${q.G}}`
    name = 'h(x)'
    const s = symQuotient(ec.quot)
    meta = { var: 'x', positive: true, f: s.f, answer: s.answer }
  } else {
    const pb = productPartB(ec.prod, "Find the correct $y'$ as a single fraction.", [...productFirstSteps(ec.prod), ...productSimplifySteps(ec.prod)])
    partB = { ...pb, misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = productLatex(ec.prod).yInline
    name = 'y'
    const s = symProduct(ec.prod)
    meta = { var: 'x', positive: true, f: s.f, answer: s.answer }
  }
  meta.error = ec.error
  meta.shown_wrong = sw.wrongLatex
  const work = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  const fallback =
    kind === 'chain'
      ? { t: T.outsideInside, label: "The derivative of the outside times the derivative of what's on the inside" }
      : kind === 'quotient'
        ? { t: T.ex3Plug, label: "Example 3: plug f' and g' into the quotient rule" }
        : { t: T.ex4Product, label: 'Example 4: the product rule inside' }
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $${name} = ${fLatex}$. Here is their work:\n\n${work}`,
    parts: [partA, partB],
    hint:
      kind === 'chain'
        ? 'Check both factors: one over the inside, and the derivative of the inside.'
        : kind === 'quotient'
          ? "Check the order and the sign on top, and the bottom: $\\frac{f'g - fg'}{g^{2}}$."
          : "Check the product rule inside the bracket, and the derivative of the exponential.",
    video: videoFor(ec.error, fallback),
    estSeconds: d === 1 ? 130 : d === 2 ? 160 : 175,
    category: 'TH',
    marks: 3,
    meta,
  })
}

function eaOk(ec: EaCase): boolean {
  switch (kindOf(ec.error)) {
    case 'chain':
      return chainOk(ec.chain, ec.error === 'constant-kept')
    case 'quotient':
      return !isListedQuotient(ec.quot) && (ec.quot.n >= 2 || ec.quot.a >= 2)
    case 'product':
      return !isListedProduct(ec.prod) && Math.abs(ec.prod.k) >= 2 && (!ec.prod.lin || contentOf([ec.prod.p, ec.prod.q]) === 1)
  }
}

const EA_FALLBACK = (d: Difficulty, error: EaError): EaCase => ({
  error,
  chain: d === 1 ? CHAIN_FALLBACK[1] : CHAIN_FALLBACK[2],
  quot: QUOTIENT_FALLBACK[d === 3 ? 2 : d],
  prod: PRODUCT_FALLBACK[d],
})

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, EA_ERRORS)
  let error: EaError = target ?? (EA_DEFAULTS[d][0] as EaError)
  return firstSound(
    () => {
      const ec = eaCase(rng, d, target)
      error = ec.error
      return ec
    },
    (ec) => buildEa(ec, rng, opts),
    { ok: eaOk, fallback: EA_FALLBACK(d, target ?? error) },
  )
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake: a missing derivative of the inside, a constant kept, 1/x for every ln, the quotient rule in the wrong order, with a plus or with g instead of g², times instead of plus in the product rule, or the k missing from the derivative of e^(kx).',
  lessonId: LESSON_ID,
  misconceptionIds: [...EA_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const lnSkills: Skill[] = [leibniz, chain, quotient, productInside, errorAnalysis]

/** Skill ids, for the lesson file. */
export const LN_SKILL_IDS = {
  leibniz: LEIBNIZ_ID,
  chain: CHAIN_ID,
  quotient: QUOTIENT_ID,
  productInside: PRODUCT_ID,
  errorAnalysis: EA_ID,
} as const
