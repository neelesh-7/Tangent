/**
 * Skills for the lesson in ../lessons/the-number-e.ts ("The Number e"). Every solution follows the teacher's
 * method in the video (media/analysis/IMG_7724_15MB.json, IMG_7724_289MB.json, IMG_7724_464MB.json):
 *
 *   y = eˣ  →  y′ = eˣ   "As we all know ... the derivative is itself" (stated, not derived)
 *   e^(g(x)): "almost every single time ... you're going to have to use the chain rule", in two layouts:
 *     Leibniz notation (Examples 1 and 3): y′ = d(e^g)/d(g) · d(g)/dx = e^g · g′ ("deriving with respect
 *       to what's inside, it's going to become e to the 8x again"), then a number or one term moves to
 *       the front (8e^(8x)) and a sum stays in brackets after e^g ("If you want, you can put this in
 *       front, but it's the same answer");
 *     f(g(x)) (Example 2, and his side note in Example 1): f(x) = eˣ, g(x) = the inside; "copy that down"
 *       and "multiply it by the derivative of what's inside": y′ = e^(x²) · 2x = 2xe^(x²).
 *   xⁿ · e^(kx) (Example 4): "the product rule as well, because both of these terms have x's in them":
 *     f′g + fg′ with a Leibniz chain inside the second term, then factor out what BOTH terms share
 *     (xe^(−x), after a false start with 2x).
 *   y″ of x · e^(kx) (Example 5): y′ = 1 · e^(kx) + x(e^(kx) · k) without Leibniz notation; then y″ one term
 *     at a time with his trick: kxe^(kx) = k(xe^(kx)), keep the k out, and the derivative of xe^(kx) is
 *     the first derivative already found; expand, collect and, "if we want", factor.
 *
 * His order in every solution: e^g first, times g′ second, then tidy (the class summary box puts g′
 * first). Every derivative line here says y′ and every sum is bracketed: his board leaves out the prime
 * on Examples 2 to 4 and the brackets on Example 3's last line, and the lesson covers both with callouts.
 *
 * Worksheets (docs/curriculum/unit-3-logarithmic.md Day 1, the Unit 3 test, extra-set-2 and extra-set-3):
 * e^(kx) and e^(polynomial) one-liners ("Differentiate. Simplify final answers."), the composition and
 * Leibniz layouts by name (test Q3, Q4), xⁿ · e^(kx) by the product rule in factored form (Day 1 #4), and
 * a second derivative of a product with e^(kx) in factored form (test Q6's type, with his x · e^(kx)).
 * Their own functions, his five board examples and the functions of the lesson notes' quick checks are
 * never asked (`isListedE`, the product and y″ filters and pools). Not in this video, so left out: a number times e^(g) (3e^(x⁴), test Q2a), quotients with e,
 * tangent lines, motion, implicit differentiation with e^y, "show that y″ = k²y", horizontal tangents,
 * ln with e, roots or fractions in the power, a constant term in the power, and the limit definition of e.
 *
 * Answers are checked by numeric equivalence, so every equivalent form is accepted, and every generated
 * part is run through the checker before it is used (`soundPart`, via `firstSound`).
 */
import { choiceShuffle, gcd, numParen, poly } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, GenerateOptions, Problem, ProblemPart, Rng, Skill } from '../../../engine/types'
import {
  CHAIN_SETUP_MISTAKES,
  type ChainSetupMistake,
  type Poly,
  type Wrong,
  P,
  brP,
  degOf,
  exprPart,
  firstSound,
  leadOf,
  mono,
  padd,
  pderiv,
  pequal,
  setupInfo,
  setupLines,
  sym,
  targetOf,
  termCount,
} from './derivative-of-b-to-the-x'

const LESSON_ID = 'mcv4u.u3.the-number-e'

/**
 * Final-video seconds for each step: each source time below mapped through
 * media/edl/the-number-e.render.json and checked against the captions and frame grabs of the render.
 * A = IMG_7724_289MB, B = IMG_7724_464MB.
 */
const T = {
  /** "As we all know, when you have y equals e to the x, the derivative is itself" (A 1.23) */
  rule: 7.4,
  /** "almost every single time you're taking a derivative of e to some variable, you're going to have to use the chain rule" (A 10.85) */
  chainIdea: 17.0,
  /** Example 1: "y equals e to the 8x ... falls under f of g of x where f of x is equal to e to the x and g of x is 8x" (A 21.45) */
  ex1: 27.6,
  /** "it's pretty easy to visualize with Leibniz notation ... y prime equals d e to the 8x over d 8x" (A 48.14) */
  ex1Leibniz: 54.3,
  /** Example 2: "this time just with the f of g of x equals f prime of g of x times g prime of x" (A 87.82) */
  ex2: 94.0,
  /** "you would have e to the x squared. We're just going to copy that down. We're going to multiply it by the derivative of what's inside" (A 102.95) */
  ex2Copy: 109.1,
  /** Example 3: "let's use Leibniz again" (A 117.39) */
  ex3: 123.5,
  /** "e to the 3x squared plus 7x times 6x plus 7" (A 139.07) */
  ex3Result: 145.2,
  /** Example 3's last line, "= e^(3x² + 7x) · 6x + 7", written without brackets; the correction callout follows at 2:32.5 (A 146.0) */
  ex3Board: 152.2,
  /** "If you want, you can put this in front, but it's the same answer" (A 149.55) */
  ex3Front: 155.7,
  /** Example 4: "we have y equals x squared times e to the negative x ... the product rule as well" (B 0.0) */
  ex4: 159.45,
  /** "So if we want to use Leibniz notation, we can have here d of x squared over dx" (B 19.98) */
  ex4Leibniz: 179.4,
  /** "plus x squared ... e to the negative x times the derivative of negative x, which is a minus one" (B 55.24) */
  ex4Second: 214.7,
  /** "we're factoring out x e to the negative x here and x e to the negative x here ... 2 minus x" (B 95.75) */
  ex4Factor: 236.5,
  /** Example 5: "Now on to our final example ... the second derivative of y equals x times e to the 2x" (B 103.56) */
  ex5: 244.3,
  /** "We start by taking our first derivative ... this time let's not use Leibniz notation" (B 121.93) */
  ex5First: 252.8,
  /** "[The product] rule tells us we need f prime times g of x plus f times g prime of x" (B 128.08) */
  productRule: 259.0,
  /** "the derivative of the first term is e to the 2x times 2" (B 166.36) */
  ex5Second: 291.5,
  /** "we can actually do a trick here ... keep that 2 out" (B 171.9) */
  ex5Trick: 297.0,
  /** "expanding that further we get 2e to the 2x plus 2e to the 2x plus 4x e to the 2x" (B 206.15) */
  ex5Expand: 329.3,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// e to a power
// ---------------------------------------------------------------------------

/** "e^{3x^{2} + 7x}" */
const ex = (g: Poly): string => `e^{${P(g)}}`
/** "exp(3*x**2 + 7*x)" (SymPy and JS) */
const symEx = (g: Poly): string => `exp(${sym(g)})`

/** A factor written in front of e: "8", "2x", "-" for −1, "" for 1, and a sum in brackets. */
function front(p: Poly): string {
  if (degOf(p) === 0) {
    const c = leadOf(p)
    return c === 1 ? '' : c === -1 ? '-' : String(c)
  }
  return termCount(p) > 1 ? `\\left(${P(p)}\\right)` : P(p)
}

/** His tidy-up: a number or one term goes in front (8e^{8x}, 2xe^{x^{2}}); a sum stays in brackets after e^g. */
const tidy = (g: Poly, gp: Poly): string => (termCount(gp) > 1 ? `${ex(g)}\\left(${P(gp)}\\right)` : `${front(gp)}${ex(g)}`)

/** "3e^{2x} - 9x^{2}e^{2x}" from [coefficient, power of x] pairs; zero terms are dropped. */
function eSum(terms: readonly (readonly [number, number])[], e: string): string {
  const out: string[] = []
  for (const [c, p] of terms) {
    if (c === 0) continue
    const abs = Math.abs(c)
    const body = p === 0 ? `${abs === 1 ? '' : abs}${e}` : `${P(mono(abs, p))}${e}`
    out.push(out.length === 0 ? `${c < 0 ? '-' : ''}${body}` : `${c < 0 ? ' - ' : ' + '}${body}`)
  }
  return out.length > 0 ? out.join('') : '0'
}

/**
 * "e^{8x}" etc. from his board, the class's Day 1 handout and test, the curriculum doc's parallel, and the
 * quick checks in the lesson's notes (as insides). The notes' other check functions (x³e^(7x) and
 * xe^(−10x)) are outside the product and y″ pools, and the test file guards all of them.
 */
const LISTED_INSIDES: readonly Poly[] = [
  [8, 0], // video Example 1: e^(8x)
  [1, 0, 0], // video Example 2: e^(x²); test Q2a: −5e^(x²)
  [3, 7, 0], // video Example 3: e^(3x² + 7x)
  [4, 0], // Day 1: e^(4x)
  [4, 5, 0], // Day 1: e^(4x² + 5x)
  [1, 0, 0, 0, 0], // Day 1: 3e^(x⁴)
  [1, 0, 0, 0], // docs/curriculum/unit-3-logarithmic.md's parallel for test Q2: 3e^(x³)
  [-1, 0], // notes check e-ex4-check: e^(−x), the e part of video Example 4
  [-8, 0], // notes check e-ex1-check: e^(−8x)
  [6, 0, 0, 0], // notes check e-chain-check: e^(6x³)
  [1, 0, 0, 0, 0, 0], // notes check e-ex2-check: e^(x⁵)
  [6, -5, 0], // notes check e-ex3-check: e^(6x² − 5x)
]
/** e^g and e^h are the same function exactly when g = h. */
export const isListedE = (g: Poly): boolean => LISTED_INSIDES.some((h) => pequal(g, h))

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

type MistakeId =
  | 'forgot-inner'
  | 'inner-in-exponent'
  | 'missing-brackets'
  | 'power-rule'
  | 'swapped-f-g'
  | 'whole-as-outer'
  | 'derivative-as-inside'
  | ChainSetupMistake
  | 'product-of-derivatives'
  | 'times-not-plus'
  | 'minus-sign'
  | 'factor-first-term'
  | 'factor-too-much'
  | 'factor-lost-n'
  | 'trick-lost-k'

const LABELS: Record<Exclude<MistakeId, ChainSetupMistake>, string> = {
  'forgot-inner': 'Forgot the derivative of the inside',
  'inner-in-exponent': 'Changed the power to the derivative of the inside',
  'missing-brackets': 'Left out the brackets',
  'power-rule': 'Used the power rule on $e$ to a power',
  'swapped-f-g': 'Swapped the outside and the inside',
  'whole-as-outer': 'Took the whole function as the outside',
  'derivative-as-inside': "Took the inside's derivative as $g(x)$",
  'product-of-derivatives': 'Multiplied the two derivatives',
  'times-not-plus': 'Multiplied the two products instead of adding them',
  'minus-sign': 'Used a minus in the product rule',
  'factor-first-term': 'Factored out the whole first term',
  'factor-too-much': 'Factored out more than both terms share',
  'factor-lost-n': 'Wrong number left in the bracket',
  'trick-lost-k': 'Lost the number kept out in front',
}

const MINUS_SIGN_NOTE =
  "The product rule adds the two products, $f'g + fg'$. A minus only shows up when the derivative of the inside is negative, like the $-1$ from $e^{-x}$ in Example 4."

/** "From us": the power-rule slip is not in the video, only the rule that fixes it. */
const POWER_RULE_TIP = '*From us (not in the video):* the power rule is for $x^{n}$, where $x$ is the base. In $e$ to a power, the $x$ is in the power.'

/**
 * The answer box (MathLive, smartSuperscript) leaves a power after a first digit, so typing e^8x gives
 * e⁸x, which is marked wrong; a bracketed power, e^(8x), is accepted. Like the "Type ln 7 as ln(7)"
 * stems in the aˣ and logₐ x lessons.
 */
const TYPE_POWER = 'Type the power of $e$ in brackets, like e^(3x).'

type VideoLink = { t: number; label: string }

/** Where to send a student who made this mistake. */
const MISTAKE_VIDEO: Record<MistakeId, VideoLink> = {
  'forgot-inner': { t: T.ex2Copy, label: "Copy it down, then multiply by the derivative of what's inside" },
  'inner-in-exponent': { t: T.ex2Copy, label: 'Example 2: copy e^(x²) down as it is' },
  'missing-brackets': { t: T.ex3Board, label: 'Example 3: e^(3x² + 7x) times (6x + 7)' },
  'power-rule': { t: T.rule, label: 'The derivative of eˣ is itself' },
  'swapped-f-g': { t: T.ex1, label: 'Example 1: f(x) = eˣ and g(x) = 8x' },
  'whole-as-outer': { t: T.ex1, label: 'Example 1: f(x) = eˣ and g(x) = 8x' },
  'derivative-as-inside': { t: T.ex1, label: 'Example 1: f(x) = eˣ and g(x) = 8x' },
  'leibniz-dx-first': { t: T.ex1Leibniz, label: 'Example 1 in Leibniz notation' },
  'leibniz-one-factor': { t: T.ex1Leibniz, label: 'Example 1 in Leibniz notation' },
  'leibniz-upside-down': { t: T.ex1Leibniz, label: 'Example 1 in Leibniz notation' },
  'product-of-derivatives': { t: T.productRule, label: 'The product rule: f′g + fg′' },
  'times-not-plus': { t: T.productRule, label: 'The product rule: f′g + fg′' },
  'minus-sign': { t: T.productRule, label: 'The product rule: f′g + fg′' },
  'factor-first-term': { t: T.ex4Factor, label: 'Example 4: factor xe^(−x) out of both terms' },
  'factor-too-much': { t: T.ex4Factor, label: 'Example 4: factor xe^(−x) out of both terms' },
  'factor-lost-n': { t: T.ex4Factor, label: 'Example 4: factor xe^(−x) out of both terms' },
  'trick-lost-k': { t: T.ex5Trick, label: 'Example 5: keep the 2 out' },
}

function videoFor(target: string | undefined, fallback: VideoLink, overrides: Partial<Record<MistakeId, VideoLink>> = {}) {
  const id = target as MistakeId | undefined
  const v = (id && (overrides[id] ?? MISTAKE_VIDEO[id])) || fallback
  return video(v.t, v.label)
}

/** Feedback for a chain-rule slip on e^(g), with the inside g and its derivative gp. */
function chainInfo(id: 'forgot-inner' | 'inner-in-exponent' | 'missing-brackets' | 'power-rule', g: Poly, gp: Poly): MisconceptionInfo {
  const e = ex(g)
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `The power is $${P(g)}$, not just $x$, so use the chain rule: copy $${e}$ down, then multiply it by the derivative of what's inside, $${P(gp)}$.` }
    case 'inner-in-exponent':
      return { label, explanation: `The power stays the same: copy $${e}$ down as it is. The derivative of the inside, $${P(gp)}$, is a factor you multiply by; it doesn't go in the power.` }
    case 'missing-brackets':
      return { label, explanation: `Put the derivative of the inside in brackets: $${e}\\left(${P(gp)}\\right)$. Without them, only the first term is multiplied by $${e}$.` }
    case 'power-rule':
      return { label, explanation: `${POWER_RULE_TIP} The derivative of $e^{x}$ is itself, so copy $${e}$ down and multiply it by the derivative of what's inside, $${P(gp)}$.` }
  }
}

// ---------------------------------------------------------------------------
// Skill 1: the rule, e^(kx) and e^(axⁿ) one-liners (Examples 1 and 2; Day 1; test Q2a's type)
// ---------------------------------------------------------------------------

const RULE_ID = 'mcv4u.number-e.rule'
const RULE_MISTAKES = ['forgot-inner', 'inner-in-exponent', 'power-rule'] as const
type RuleMistake = (typeof RULE_MISTAKES)[number]

interface RuleCase {
  /** part (a): y = e^(kx) */
  k: number
  /** part (b): f(x) = e^(a xⁿ) */
  a: number
  n: number
}

function ruleCase(rng: Rng, d: Difficulty): RuleCase {
  if (d === 1) return { k: rng.pick([2, 3, 5, 6, 7, 9]), a: rng.pick([2, 3, 4, 5]), n: 2 }
  // never −1: e^(−x) is the e part of his Example 4 and the notes' quick check on it
  if (d === 2) return { k: rng.pick([-2, -3, -5, -6]), a: rng.pick([2, 3, 4]), n: rng.pick([3, 4]) }
  return { k: rng.pick([-4, -7, -9, 10, 12]), a: rng.pick([-2, -3, -4, -5]), n: rng.pick([2, 3, 4]) }
}

function ruleInfoA(id: 'forgot-inner' | 'power-rule', k: number): MisconceptionInfo {
  const kx = P([k, 0])
  const e = ex([k, 0])
  if (id === 'forgot-inner') return { label: LABELS[id], explanation: `The power is $${kx}$, not just $x$, so use the chain rule: copy $${e}$ down, then multiply it by the derivative of what's inside, $${k}$.` }
  return { label: LABELS[id], explanation: `${POWER_RULE_TIP} The derivative of $e^{x}$ is itself, so copy $${e}$ down and multiply it by the derivative of $${kx}$, which is $${k}$.` }
}

function buildRule(rc: RuleCase, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { k, a, n } = rc
  const kx: Poly = [k, 0]
  const ek = ex(kx)
  const ansA = `${front([k])}${ek}`
  const partA = exprPart<'forgot-inner' | 'power-rule'>(
    'a',
    `$y = ${ek}$`,
    expressionAnswer(ansA, { prefixLatex: "y' =", sampleRange: [-1, 1] }),
    [
      { id: 'forgot-inner', latex: ek },
      { id: 'power-rule', latex: `${P(kx)}e^{${P(padd(kx, [-1]))}}` },
    ],
    (id) => ruleInfoA(id, k),
    [
      {
        text: `The derivative of $e^{x}$ is itself, but here the power is $${P(kx)}$, not just $x$, so we use the chain rule: copy $${ek}$ down, then multiply it by the derivative of what's inside. The power rule on $${P(kx)}$ gives $${k}$.`,
        math: `y' = ${ek}\\cdot ${numParen(k)}`,
      },
      { text: 'Move the number to the front.', math: `\\therefore y' = ${ansA}` },
    ],
  )
  const g = mono(a, n)
  const gp = pderiv(g)
  const e = ex(g)
  const ansB = tidy(g, gp)
  const partB = exprPart<RuleMistake>(
    'b',
    `$f(x) = ${e}$`,
    expressionAnswer(ansB, { prefixLatex: "f'(x) =", sampleRange: [-1, 1] }),
    [
      { id: 'forgot-inner', latex: e },
      { id: 'inner-in-exponent', latex: `${front(gp)}e^{${P(gp)}}` },
      { id: 'power-rule', latex: `${brP(g)}e^{${P(padd(g, [-1]))}}\\cdot ${brP(gp)}` },
    ],
    (id) => chainInfo(id, g, gp),
    [
      {
        text: `The power is $${P(g)}$, so this is $e$ to a function of $x$: copy $${e}$ down, then multiply it by the derivative of what's inside. The power rule on $${P(g)}$ gives $${P(gp)}$.`,
        math: `f'(x) = ${e}\\cdot ${brP(gp)}`,
      },
      { text: 'Put the derivative of the inside in front.', math: `\\therefore f'(x) = ${ansB}` },
    ],
  )
  return makeProblem(RULE_ID, opts, {
    stem: `Differentiate. Simplify final answers. ${TYPE_POWER}`,
    parts: [partA, partB],
    hint: "The derivative of $e^{x}$ is itself. If the power is a function of $x$, copy $e$ to that power down and multiply by the derivative of what's inside (chain rule).",
    video: videoFor(opts.targetMisconception, { t: T.rule, label: 'The rule: the derivative of eˣ is itself' }),
    estSeconds: d === 1 ? 75 : d === 2 ? 85 : 95,
    category: 'KU',
    marks: 2,
    meta: {
      var: 'x',
      f: `${symEx(kx)} ; ${symEx(g)}`,
      f_a: symEx(kx),
      answer_a: `${k}*${symEx(kx)}`,
      f_b: symEx(g),
      answer_b: `(${sym(gp)})*${symEx(g)}`,
    },
  })
}

const RULE_FALLBACK: Record<Difficulty, RuleCase> = {
  1: { k: 5, a: 3, n: 2 },
  2: { k: -3, a: 2, n: 3 },
  3: { k: -7, a: -4, n: 2 },
}

function generateRule(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => ruleCase(rng, d),
    (rc) => buildRule(rc, opts),
    { ok: (rc) => !isListedE([rc.k, 0]) && !isListedE(mono(rc.a, rc.n)), fallback: RULE_FALLBACK[d] },
  )
}

const rule: Skill = {
  id: RULE_ID,
  title: 'The derivative of eˣ',
  description: "Differentiate e^(kx) and e^(axⁿ): copy e to that power down, then multiply by the derivative of what's inside.",
  lessonId: LESSON_ID,
  misconceptionIds: [...RULE_MISTAKES],
  generate: generateRule,
}

// ---------------------------------------------------------------------------
// Shared: e^(polynomial) for the two layouts
// ---------------------------------------------------------------------------

const CHAIN_MISTAKES = ['forgot-inner', 'inner-in-exponent', 'missing-brackets', 'power-rule'] as const
type ChainMistake = (typeof CHAIN_MISTAKES)[number]

/** The wrong answers for y = e^g (missing brackets only when g′ is a sum, which is what his board shows). */
function chainWrongs(g: Poly, gp: Poly): Wrong<ChainMistake>[] {
  const e = ex(g)
  const wrongs: Wrong<ChainMistake>[] = [
    { id: 'forgot-inner', latex: e },
    { id: 'inner-in-exponent', latex: `${front(gp)}e^{${P(gp)}}` },
    { id: 'power-rule', latex: `${brP(g)}e^{${P(padd(g, [-1]))}}\\cdot ${brP(gp)}` },
  ]
  if (termCount(gp) > 1 && leadOf(gp) > 0) wrongs.push({ id: 'missing-brackets', latex: `${e}\\cdot ${P(gp)}` })
  return wrongs
}

/** Every coefficient of g′ stays small (the class's sizes), and the inside is never one of the listed ones. */
const insideOk = (g: Poly): boolean => !isListedE(g) && Math.max(...pderiv(g).map(Math.abs)) <= 24

const tidyText = (gp: Poly): string =>
  termCount(gp) > 1
    ? "Keep the derivative of the inside in brackets after $e$ to the power. If you want, you can put it in front: it's the same answer."
    : 'Put the derivative of the inside in front.'

// ---------------------------------------------------------------------------
// Skill 2: f′(g(x)) · g′(x) (Example 2 and his Example 1 side note; Day 1 p.2; test Q3's layout)
// ---------------------------------------------------------------------------

const COMP_ID = 'mcv4u.number-e.composition'
const NAME_MISTAKES = ['swapped-f-g', 'whole-as-outer', 'derivative-as-inside'] as const
type NameMistake = (typeof NAME_MISTAKES)[number]

function compCase(rng: Rng, d: Difficulty, needSum: boolean): Poly {
  if (d === 1) return needSum ? [rng.pick([1, 2, 3, 4, 5]), rng.nonZeroInt(-9, 9), 0] : mono(rng.pick([1, 2, 3, 4, 5]), rng.pick([2, 3, 4]))
  if (d === 2) return rng.bool(0.5) ? [rng.pick([1, 2, 3, 4, 5]), rng.nonZeroInt(-9, 9), 0] : [rng.pick([1, 2, 3]), 0, rng.nonZeroInt(-9, 9), 0]
  return rng.bool(0.5) ? [rng.pick([1, 2]), rng.nonZeroInt(-6, 6), rng.nonZeroInt(-9, 9), 0] : [rng.pick([1, 2]), 0, rng.nonZeroInt(-6, 6), 0, 0]
}

function nameInfo(id: NameMistake, g: Poly): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'swapped-f-g':
      return { label, explanation: `The outside is $e$ to a power, so $f(x) = e^{x}$. The inside is the power, so $g(x) = ${P(g)}$.` }
    case 'whole-as-outer':
      return { label, explanation: `$f$ is the outside shell only: $f(x) = e^{x}$. Putting $g(x) = ${P(g)}$ into it gives $${ex(g)}$.` }
    case 'derivative-as-inside':
      return { label, explanation: `$g(x)$ is the inside itself, the power $${P(g)}$. Its derivative only comes in later, as $g'(x)$.` }
  }
}

function buildComp(g: Poly, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const gp = pderiv(g)
  const e = ex(g)
  const ans = tidy(g, gp)
  const pair = (f: string, h: string) => `$f(x) = ${f}$ and $g(x) = ${h}$`
  const choiceLabels: Record<'right' | NameMistake, string> = {
    right: pair('e^{x}', P(g)),
    'swapped-f-g': pair(P(g), 'e^{x}'),
    'whole-as-outer': pair(e, P(g)),
    'derivative-as-inside': pair('e^{x}', P(gp)),
  }
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which $f$ and $g$ give $y = f(g(x))$?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: choiceLabels.right, correct: true }, ...NAME_MISTAKES.map((id) => ({ label: choiceLabels[id], misconceptionId: id }))]),
    },
    misconceptions: NAME_MISTAKES.map((id) => misconception(id, nameInfo(id, g))),
    steps: [
      {
        text: `$e$ to a power is always in the composite form $f(g(x))$. The outside is $e$ to the power, and the inside is the power, $${P(g)}$.`,
        math: `\\therefore f(x) = e^{x},\\quad g(x) = ${P(g)}`,
      },
    ],
  }
  const partB = exprPart<ChainMistake>(
    'b',
    "Find $y'$.",
    expressionAnswer(ans, { prefixLatex: "y' =", sampleRange: [-1.2, 1.2] }),
    chainWrongs(g, gp),
    (id) => chainInfo(id, g, gp),
    [
      { text: 'Name the outside and the inside, from part (a).', math: `y = f(g(x)),\\quad f(x) = e^{x},\\quad g(x) = ${P(g)}` },
      {
        text: `The derivative of $e^{x}$ is itself, so $f'(g(x))$ is $${e}$: copy it down. Then multiply it by the derivative of what's inside: the power rule gives $g'(x) = ${P(gp)}$.`,
        math: `y' = f'(g(x))\\cdot g'(x) = ${e}\\cdot ${brP(gp)}`,
      },
      { text: tidyText(gp), math: `\\therefore y' = ${ans}` },
    ],
  )
  return makeProblem(COMP_ID, opts, {
    stem: `Differentiate $y = ${e}$ using composition of functions, $f'(g(x))\\cdot g'(x)$. ${TYPE_POWER}`,
    parts: [partA, partB],
    hint: "Name $f(x) = e^{x}$ and $g(x)$, the power. Copy $e$ to the power down, then multiply by $g'(x)$.",
    video: videoFor(opts.targetMisconception, { t: T.ex2, label: "Example 2: f′(g(x)) · g′(x) for e^(x²)" }),
    estSeconds: d === 1 ? 110 : d === 2 ? 130 : 150,
    category: 'COM',
    marks: 3,
    meta: { var: 'x', f: symEx(g), answer: `(${sym(gp)})*${symEx(g)}` },
  })
}

const COMP_FALLBACK: Record<Difficulty, Poly> = {
  1: [3, 0, 0],
  2: [2, -5, 0],
  3: [1, 2, -6, 0],
}

function generateComp(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const needSum = targetOf(opts, ['missing-brackets'] as const) !== undefined
  return firstSound(
    () => compCase(rng, d, needSum),
    (g) => buildComp(g, rng, opts),
    { ok: (g) => insideOk(g) && (!needSum || termCount(pderiv(g)) > 1), fallback: needSum && d === 1 ? [2, -5, 0] : COMP_FALLBACK[d] },
  )
}

const composition: Skill = {
  id: COMP_ID,
  title: 'e to a power: f′(g(x)) · g′(x)',
  description: 'Name f(x) = eˣ and g(x), the power, copy e to the power down, multiply by g′(x), then tidy up.',
  lessonId: LESSON_ID,
  misconceptionIds: [...NAME_MISTAKES, ...CHAIN_MISTAKES],
  generate: generateComp,
}

// ---------------------------------------------------------------------------
// Skill 3: Leibniz notation (Examples 1 and 3; Day 1 p.3; test Q4's layout)
// ---------------------------------------------------------------------------

const LEIBNIZ_ID = 'mcv4u.number-e.leibniz'

/** Example 3's shape at difficulty 1, a cubic with two terms at 2, three terms at 3; never a constant term. */
function leibnizCase(rng: Rng, d: Difficulty): Poly {
  if (d === 1) return [rng.pick([1, 2, 3, 4, 5]), rng.nonZeroInt(-9, 9), 0]
  if (d === 2) return rng.bool(0.5) ? [rng.pick([1, 2, 3]), 0, rng.nonZeroInt(-9, 9), 0] : [rng.pick([1, 2]), rng.nonZeroInt(-6, 6), 0, 0]
  return [rng.pick([1, 2, 3]), rng.nonZeroInt(-6, 6), rng.nonZeroInt(-9, 9), 0]
}

function buildLeibniz(g: Poly, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const gp = pderiv(g)
  const e = ex(g)
  const inner = P(g)
  const lines = setupLines(e, inner, "y'")
  const ans = tidy(g, gp)
  const partA: ProblemPart = {
    id: 'a',
    prompt: "Which line sets up $y'$ in Leibniz notation?",
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${lines.right}$`, correct: true }, ...CHAIN_SETUP_MISTAKES.map((id) => ({ label: `$${lines[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: CHAIN_SETUP_MISTAKES.map((id) => misconception(id, setupInfo(id, e, inner))),
    steps: [
      {
        text: `The outside is $e$ to a power and the inside is the power, $${inner}$. In Leibniz notation: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$.`,
        math: `\\therefore ${lines.right}`,
      },
    ],
  }
  const partB = exprPart<ChainMistake>(
    'b',
    "Find $y'$.",
    expressionAnswer(ans, { prefixLatex: "y' =", sampleRange: [-1.2, 1.2] }),
    chainWrongs(g, gp),
    (id) => chainInfo(id, g, gp),
    [
      { text: 'Leibniz notation, from part (a).', math: lines.right },
      {
        text: `The first fraction: deriving with respect to what's inside, it becomes $${e}$ again (the derivative of $e^{x}$ is itself). The second fraction: the power rule on the inside gives $${P(gp)}$.`,
        math: `= ${e}\\cdot ${brP(gp)}`,
      },
      { text: tidyText(gp), math: `\\therefore y' = ${ans}` },
    ],
  )
  return makeProblem(LEIBNIZ_ID, opts, {
    stem: `Differentiate $y = ${e}$ using Leibniz notation. ${TYPE_POWER}`,
    parts: [partA, partB],
    hint: "Leibniz: $\\frac{d(\\text{whole})}{d(\\text{inside})}\\cdot\\frac{d(\\text{inside})}{dx}$. The first fraction gives $e$ to the same power; the second is the power rule on the power.",
    video: videoFor(opts.targetMisconception, { t: T.ex3, label: 'Example 3: e^(3x² + 7x) in Leibniz notation' }),
    estSeconds: d === 1 ? 120 : d === 2 ? 140 : 165,
    category: 'COM',
    marks: 3,
    meta: { var: 'x', f: symEx(g), answer: `(${sym(gp)})*${symEx(g)}` },
  })
}

const LEIBNIZ_FALLBACK: Record<Difficulty, Poly> = {
  1: [2, 5, 0],
  2: [1, 0, -6, 0],
  3: [2, -3, 4, 0],
}

function generateLeibniz(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => leibnizCase(rng, d),
    (g) => buildLeibniz(g, rng, opts),
    { ok: insideOk, fallback: LEIBNIZ_FALLBACK[d] },
  )
}

const leibniz: Skill = {
  id: LEIBNIZ_ID,
  title: 'e to a power: Leibniz notation',
  description: 'Set up d(whole)/d(inside) · d(inside)/dx, then e to the same power times the derivative of the inside.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CHAIN_SETUP_MISTAKES, ...CHAIN_MISTAKES],
  generate: generateLeibniz,
}

// ---------------------------------------------------------------------------
// Skill 4: product rule, c·xⁿ·e^(kx), factored (Example 4; Day 1 #4; extra-set-3 Q7's type)
// ---------------------------------------------------------------------------

const PRODUCT_ID = 'mcv4u.number-e.product'
const PRODUCT_MISTAKES = ['product-of-derivatives', 'times-not-plus', 'forgot-inner', 'minus-sign', 'power-rule'] as const
const FACTOR_MISTAKES = ['factor-first-term', 'factor-too-much', 'factor-lost-n'] as const
type ProductMistake = (typeof PRODUCT_MISTAKES)[number]
type FactorMistake = (typeof FACTOR_MISTAKES)[number]

interface ProductCase {
  /** number in front of xⁿ */
  c: number
  n: number
  /** e^(kx), k ≠ 0, 1 */
  k: number
}

function productCase(rng: Rng, d: Difficulty): ProductCase {
  if (d === 1) return { c: 1, n: rng.pick([2, 3]), k: rng.pick([-1, -2, -3, 2, 3, 4, 5]) }
  if (d === 2) return { c: 1, n: rng.pick([2, 3, 4]), k: rng.pick([-1, -2, -3, -4, -5, 2, 3, 5]) }
  return { c: rng.pick([2, 3, 4, 5]), n: rng.pick([2, 3, 4]), k: rng.pick([-1, -2, -3, -4, -5, 2, 3, 5]) }
}

/** What both terms of y′ share: G·xⁿ⁻¹·e^(kx), leaving (a + bx). */
function factorParts(pc: ProductCase): { G: number; a: number; b: number } {
  const { c, n, k } = pc
  const G = gcd(c * n, Math.abs(c * k))
  return { G, a: (c * n) / G, b: (c * k) / G }
}

/** "2 - x", "3 + 2x" (his order: the number first). */
const bracket = (a: number, b: number): string => poly([{ coef: a, pow: 0 }, { coef: b, pow: 1 }])

/**
 * His false start in Example 4 ("factor out a 2x ... we'll be left with one, oh wait") only shows up
 * as a wrong choice when the first term's coefficient is more than both terms share, i.e. n doesn't divide k.
 */
const productOk = (pc: ProductCase): boolean =>
  pc.k % pc.n !== 0 && !(pc.c === 1 && pc.n === 2 && pc.k === -1) && !(pc.c === 5 && pc.n === 3 && pc.k === 2)

function productInfo(id: ProductMistake, pc: ProductCase): MisconceptionInfo {
  const { c, n, k } = pc
  const label = LABELS[id]
  const E = ex([k, 0])
  const f = P(mono(c, n))
  const fp = P(mono(c * n, n - 1))
  switch (id) {
    case 'product-of-derivatives':
      return { label, explanation: `The derivative of a product isn't the two derivatives multiplied. Product rule: $f'g + fg'$, so $${fp}\\cdot ${E}$ plus $${f}$ times the derivative of $${E}$.` }
    case 'times-not-plus':
      return { label, explanation: `The product rule adds the two products: $f'g + fg'$. Here that is $${fp}${E}$ plus $${f}\\left(${E}\\cdot ${numParen(k)}\\right)$, not the two multiplied together.` }
    case 'forgot-inner':
      return k === -1
        ? { label, explanation: `The derivative of $${E}$ is $${E}$ times the derivative of $-x$, which is $-1$. So the second term is subtracted: $${fp}${E} - ${f}${E}$.` }
        : { label, explanation: `The derivative of $${E}$ is $${E}$ times the derivative of what's inside, $${P([k, 0])}$, which is $${k}$. Multiply the second term by $${k}$.` }
    case 'minus-sign':
      return { label, explanation: `${MINUS_SIGN_NOTE} Here the derivative of the inside is $${k}$.` }
    case 'power-rule':
      return { label, explanation: `${POWER_RULE_TIP} Only $${f}$ uses the power rule. The derivative of $${E}$ is $${E}\\cdot ${numParen(k)}$.` }
  }
}

function factorInfo(id: FactorMistake, pc: ProductCase): MisconceptionInfo {
  const { c, n, k } = pc
  const { G, a } = factorParts(pc)
  const E = ex([k, 0])
  const out = `${P(mono(G, n - 1))}${E}`
  const label = LABELS[id]
  switch (id) {
    case 'factor-first-term':
      return { label, explanation: `$${P(mono(c * n, n - 1))}${E}$ doesn't go into the second term, $${eSum([[c * k, n]], E)}$. Take out only what both terms share, $${out}$ (in Example 4 he takes out $xe^{-x}$, not $2x$).` }
    case 'factor-too-much':
      return { label, explanation: `The first term only has $${P(mono(1, n - 1))}$, so you can take out $${P(mono(1, n - 1))}$, not $${P(mono(1, n))}$.` }
    case 'factor-lost-n':
      return { label, explanation: `Taking $${out}$ out of the first term, $${P(mono(c * n, n - 1))}${E}$, leaves $${a}$, not $1$.` }
  }
}

function buildProduct(pc: ProductCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { c, n, k } = pc
  const kx: Poly = [k, 0]
  const E = ex(kx)
  const f = P(mono(c, n))
  const fp = P(mono(c * n, n - 1))
  const answer = eSum([
    [c * n, n - 1],
    [c * k, n],
  ], E)
  const wrongs: Wrong<ProductMistake>[] = [
    { id: 'product-of-derivatives', latex: eSum([[c * n * k, n - 1]], E) },
    { id: 'times-not-plus', latex: `\\left(${fp}${E}\\right)\\left(${eSum([[c * k, n]], E)}\\right)` },
    { id: 'forgot-inner', latex: eSum([[c * n, n - 1], [c, n]], E) },
    { id: 'power-rule', latex: `${fp}${E} + ${f}\\cdot ${brP(kx)}e^{${P(padd(kx, [-1]))}}` },
  ]
  // with k = −1, a minus in the product rule gives the same answer as leaving out the −1
  if (k !== -1) wrongs.push({ id: 'minus-sign', latex: eSum([[c * n, n - 1], [-c * k, n]], E) })
  const partA = exprPart<ProductMistake>(
    'a',
    "Find $y'$.",
    expressionAnswer(answer, { prefixLatex: "y' =", sampleRange: [-1.5, 1.5] }),
    wrongs,
    (id) => productInfo(id, pc),
    [
      {
        text: `Both factors have $x$'s in them, so we use the product rule as well: $f'g + fg'$, with $f = ${f}$ and $g = ${E}$. In Leibniz notation, the $e$ part gets its own chain rule.`,
        math: `y' = \\frac{d\\left(${f}\\right)}{dx}\\cdot ${E} + ${f}\\left(\\frac{d\\left(${E}\\right)}{d\\left(${P(kx)}\\right)}\\cdot\\frac{d\\left(${P(kx)}\\right)}{dx}\\right)`,
      },
      {
        text: `The power rule on $${f}$ gives $${fp}$. Deriving with respect to what's inside, $${E}$ stays $${E}$, times the derivative of $${P(kx)}$, which is $${k}$.`,
        math: `= ${fp}${E} + ${f}\\left(${E}\\cdot ${numParen(k)}\\right)`,
      },
      { text: k < 0 ? 'Multiply out the second term. The minus from the inside makes it a subtraction.' : 'Multiply out the second term.', math: `\\therefore y' = ${answer}` },
    ],
  )
  const { G, a, b } = factorParts(pc)
  const out = `${P(mono(G, n - 1))}${E}`
  const right = `${out}\\left(${bracket(a, b)}\\right)`
  const factorChoices: Record<FactorMistake, string> = {
    'factor-first-term': `${P(mono(c * n, n - 1))}${E}\\left(${bracket(1, b)}\\right)`,
    'factor-too-much': `${P(mono(G, n))}${E}\\left(${bracket(a, b)}\\right)`,
    'factor-lost-n': `${out}\\left(${bracket(1, b)}\\right)`,
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Factor out what both terms have in common. Which is $y'$ in factored form?",
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${right}$`, correct: true }, ...FACTOR_MISTAKES.map((id) => ({ label: `$${factorChoices[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: FACTOR_MISTAKES.map((id) => misconception(id, factorInfo(id, pc))),
    steps: [
      {
        text: `Both terms have $${out}$ in common. Take it out of both terms: the first leaves $${a}$ and the second leaves $${P([b, 0])}$.`,
        math: `\\therefore y' = ${right}`,
      },
    ],
  }
  return makeProblem(PRODUCT_ID, opts, {
    stem: `Differentiate $y = ${f}${E}$. Express the final answer in factored form. ${TYPE_POWER}`,
    parts: [partA, partB],
    hint: "Product rule: $f'g + fg'$. The derivative of $e^{kx}$ is $e^{kx}$ times $k$, the derivative of the inside.",
    video: videoFor(opts.targetMisconception, { t: T.ex4, label: 'Example 4: x² · e^(−x) with the product rule' }, {
      'forgot-inner': { t: T.ex4Second, label: 'Example 4: the derivative of −x is −1' },
    }),
    estSeconds: d === 1 ? 160 : d === 2 ? 180 : 205,
    category: 'APP',
    marks: 4,
    meta: {
      var: 'x',
      f: `${c}*x**${n}*${symEx(kx)}`,
      answer: `${c * n}*x**${n - 1}*${symEx(kx)} + ${c * k}*x**${n}*${symEx(kx)}`,
      factored: `${G}*x**${n - 1}*${symEx(kx)}*(${a} + ${b}*x)`,
    },
  })
}

const PRODUCT_FALLBACK: Record<Difficulty, ProductCase> = {
  1: { c: 1, n: 3, k: -2 },
  2: { c: 1, n: 4, k: 3 },
  3: { c: 3, n: 2, k: -3 },
}

function generateProduct(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const needNotMinusOne = targetOf(opts, ['minus-sign'] as const) !== undefined
  return firstSound(
    () => productCase(rng, d),
    (pc) => buildProduct(pc, rng, opts),
    { ok: (pc) => productOk(pc) && (!needNotMinusOne || pc.k !== -1), fallback: PRODUCT_FALLBACK[d] },
  )
}

const product: Skill = {
  id: PRODUCT_ID,
  title: 'Product rule with e',
  description: 'Differentiate xⁿ · e^(kx) with the product rule and the chain rule, then factor out what both terms share.',
  lessonId: LESSON_ID,
  misconceptionIds: [...PRODUCT_MISTAKES, ...FACTOR_MISTAKES],
  generate: generateProduct,
}

// ---------------------------------------------------------------------------
// Skill 5: y″ of x·e^(kx) (Example 5; test Q6's type with his function family)
// ---------------------------------------------------------------------------

const SECOND_ID = 'mcv4u.number-e.second-derivative'
const FIRST_MISTAKES = ['product-of-derivatives', 'forgot-inner', 'times-not-plus', 'minus-sign'] as const
const SECOND_MISTAKES = ['forgot-inner', 'trick-lost-k', 'product-of-derivatives'] as const
type FirstMistake = (typeof FIRST_MISTAKES)[number]
type SecondMistake = (typeof SECOND_MISTAKES)[number]

/** k never 1 (no chain rule) or 2 (his example). */
function secondCase(rng: Rng, d: Difficulty): number {
  if (d === 1) return rng.pick([3, 4, 5, 6])
  if (d === 2) return rng.pick([-1, -2, -3, 7, 8])
  return rng.pick([-4, -5, -6, -7, 9, 10])
}

/** y″ = 2k·e^(kx) + k²x·e^(kx) = G·e^(kx)(a + bx), with G the largest number both terms share. */
function secondFactor(k: number): { G: number; a: number; b: number } {
  const G = gcd(Math.abs(2 * k), k * k)
  return { G, a: (2 * k) / G, b: (k * k) / G }
}

function firstInfo(id: FirstMistake, k: number): MisconceptionInfo {
  const E = ex([k, 0])
  const label = LABELS[id]
  switch (id) {
    case 'product-of-derivatives':
      return { label, explanation: `$y = x\\cdot ${E}$ is a product: use $f'g + fg'$ with $f = x$, $f' = 1$, $g = ${E}$ and $g' = ${E}\\cdot ${numParen(k)}$. Not $f'g'$.` }
    case 'forgot-inner':
      return { label, explanation: `$g' = ${E}\\cdot ${numParen(k)}$: copy $${E}$ down and multiply by the derivative of $${P([k, 0])}$, which is $${k}$.` }
    case 'times-not-plus':
      return { label, explanation: `The product rule adds: $f'g + fg' = 1\\cdot ${E} + x\\left(${E}\\cdot ${numParen(k)}\\right)$. The two products aren't multiplied together.` }
    case 'minus-sign':
      return { label, explanation: `${MINUS_SIGN_NOTE} Here $g' = ${E}\\cdot ${numParen(k)}$.` }
  }
}

function secondInfo(id: SecondMistake, k: number): MisconceptionInfo {
  const E = ex([k, 0])
  const label = LABELS[id]
  const kTerm = eSum([[k, 1]], E)
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `The first term of $y'$ is $${E}$. Its derivative is $${E}\\cdot ${numParen(k)}$, not $${E}$: multiply by the derivative of what's inside.` }
    case 'trick-lost-k':
      return { label, explanation: `$${kTerm}$ is $${k === -1 ? '-' : k}\\left(x${E}\\right)$. Keep the $${k}$ out in front of the derivative of $x${E}$, which is $y'$.` }
    case 'product-of-derivatives':
      return { label, explanation: `The second term of $y'$, $${kTerm}$, is a product too. Use the trick: it is $${k === -1 ? '-' : k}\\left(x${E}\\right)$, and the derivative of $x${E}$ is the $y'$ you already found.` }
  }
}

function buildSecond(k: number, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const kx: Poly = [k, 0]
  const E = ex(kx)
  const yPrime = eSum([[1, 0], [k, 1]], E)
  const firstWrongs: Wrong<FirstMistake>[] = [
    { id: 'product-of-derivatives', latex: eSum([[k, 0]], E) },
    { id: 'forgot-inner', latex: eSum([[1, 0], [1, 1]], E) },
    { id: 'times-not-plus', latex: `${P(mono(k, 1))}${ex([2 * k, 0])}` },
  ]
  // with k = −1, a minus in the product rule gives the same y′ as leaving out the −1
  if (k !== -1) firstWrongs.push({ id: 'minus-sign', latex: eSum([[1, 0], [-k, 1]], E) })
  const partA = exprPart<FirstMistake>(
    'a',
    "Find $y'$.",
    expressionAnswer(yPrime, { prefixLatex: "y' =", sampleRange: [-1.5, 1.5] }),
    firstWrongs,
    (id) => firstInfo(id, k),
    [
      {
        text: `Two functions multiplied together, so the product rule, $f'g + fg'$ (this time without Leibniz notation). $f = x$, so $f' = 1$. $g = ${E}$, so $g' = ${E}\\cdot ${numParen(k)}$ (copy it down, times the derivative of what's inside).`,
        math: `y' = 1\\cdot ${E} + x\\left(${E}\\cdot ${numParen(k)}\\right)`,
      },
      { text: 'Tidy up the second term.', math: `\\therefore y' = ${yPrime}` },
    ],
  )
  const { G, a, b } = secondFactor(k)
  const br = a > 0 ? bracket(a, b) : poly([{ coef: b, pow: 1 }, { coef: a, pow: 0 }])
  const factored = `${G === 1 ? '' : G}${E}\\left(${br}\\right)`
  const kOut = k === -1 ? '-' : k < 0 ? `- ${-k}` : `+ ${k}`
  const secondWrongs: Wrong<SecondMistake>[] = [
    { id: 'forgot-inner', latex: eSum([[1 + k, 0], [k * k, 1]], E) },
    { id: 'trick-lost-k', latex: eSum([[k + 1, 0], [k, 1]], E) },
  ]
  // with k = −1 the slip gives 0, which no one would write down
  if (k !== -1) secondWrongs.push({ id: 'product-of-derivatives', latex: eSum([[k + k * k, 0]], E) })
  const partB = exprPart<SecondMistake>(
    'b',
    "Find $y''$.",
    expressionAnswer(factored, { prefixLatex: "y'' =", sampleRange: [-1.5, 1.5] }),
    secondWrongs,
    (id) => secondInfo(id, k),
    [
      {
        text: `Differentiate $y'$ one term at a time. The first term: $\\left(${E}\\right)' = ${E}\\cdot ${numParen(k)}$. The second term, a trick: $${eSum([[k, 1]], E)}$ is $${k === -1 ? '-' : k}\\left(x${E}\\right)$, so keep the $${k}$ out. The derivative of $x${E}$ is the first derivative we already found, $${yPrime}$.`,
        math: `y'' = ${E}\\cdot ${numParen(k)} ${kOut}\\left(${yPrime}\\right)`,
      },
      { text: 'Expand.', math: `= ${eSum([[k, 0], [k, 0], [k * k, 1]], E)}` },
      { text: 'Collect like terms.', math: `= ${eSum([[2 * k, 0], [k * k, 1]], E)}` },
      { text: 'If we want, factor out what both terms have in common.', math: `\\therefore y'' = ${factored}` },
    ],
  )
  return makeProblem(SECOND_ID, opts, {
    stem: `If $y = x${E}$, determine $y''$. State the final answer in factored form. ${TYPE_POWER}`,
    parts: [partA, partB],
    hint: "Product rule for $y'$. For $y''$, go one term at a time. Keep the number in front of the second term out: the derivative of $x$ times $e$ to the power is the $y'$ you already found.",
    video: videoFor(opts.targetMisconception, { t: T.ex5, label: 'Example 5: the second derivative of x · e^(2x)' }, {
      'forgot-inner': { t: T.ex5Second, label: 'Example 5: the derivative of e^(2x) is e^(2x) · 2' },
    }),
    estSeconds: d === 1 ? 200 : d === 2 ? 220 : 240,
    category: 'APP',
    marks: 5,
    meta: {
      var: 'x',
      f: `x*${symEx(kx)}`,
      answer_a: `${symEx(kx)} + ${k}*x*${symEx(kx)}`,
      answer: `${2 * k}*${symEx(kx)} + ${k * k}*x*${symEx(kx)}`,
      factored: `${G}*${symEx(kx)}*(${a} + ${b}*x)`,
    },
  })
}

const SECOND_FALLBACK: Record<Difficulty, number> = { 1: 3, 2: -3, 3: -5 }

function generateSecond(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  // with k = −1 the minus-sign slip is left out (it gives the same y′ as leaving out the −1)
  const needNotMinusOne = targetOf(opts, ['minus-sign'] as const) !== undefined
  return firstSound(
    () => secondCase(rng, d),
    (k) => buildSecond(k, opts),
    { ok: (k) => !(needNotMinusOne && k === -1), fallback: SECOND_FALLBACK[d] },
  )
}

const secondDerivative: Skill = {
  id: SECOND_ID,
  title: 'The second derivative of x · e^(kx)',
  description: 'Find y′ with the product rule, then y″ one term at a time, keeping the number out in front, and factor.',
  lessonId: LESSON_ID,
  misconceptionIds: [...new Set<string>([...FIRST_MISTAKES, ...SECOND_MISTAKES])],
  generate: generateSecond,
}

// ---------------------------------------------------------------------------
// Skill 6: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.number-e.error-analysis'
const EA_ERRORS = ['forgot-inner', 'inner-in-exponent', 'missing-brackets', 'power-rule', 'product-of-derivatives', 'times-not-plus', 'minus-sign'] as const
type EaError = (typeof EA_ERRORS)[number]
const EA_CHAIN_ERRORS: readonly EaError[] = ['forgot-inner', 'inner-in-exponent', 'missing-brackets', 'power-rule']
const EA_PRODUCT_ERRORS: readonly EaError[] = ['product-of-derivatives', 'times-not-plus', 'forgot-inner', 'minus-sign']

const EA_DEFAULTS: Record<Difficulty, readonly EaError[]> = {
  1: ['forgot-inner', 'inner-in-exponent', 'power-rule'],
  2: ['missing-brackets', 'inner-in-exponent', 'forgot-inner'],
  3: ['times-not-plus', 'product-of-derivatives', 'forgot-inner'],
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

/** A true diagnosis of each error (the correct choice) and a false "fix" (a wrong choice). */
function eaDiagnosis(id: EaError): { right: string; claim: string } {
  switch (id) {
    case 'forgot-inner':
      return {
        right: "The derivative of the inside is missing: copy $e$ to the power down, then multiply it by the derivative of what's inside.",
        claim: 'The derivative of the inside should not be multiplied in, because the derivative of $e^{x}$ is itself.',
      }
    case 'inner-in-exponent':
      return {
        right: 'The power changed. $e$ to the power stays exactly the same; the derivative of the inside is only a factor in front.',
        claim: 'The power should become the derivative of the inside.',
      }
    case 'missing-brackets':
      return {
        right: 'The derivative of the inside needs brackets. Without them, only its first term is multiplied by $e$ to the power.',
        claim: "Brackets around the derivative of the inside don't change the answer.",
      }
    case 'power-rule':
      return {
        right: 'It uses the power rule on $e$ to a power. The derivative of $e^{x}$ is itself, so nothing comes down and the power stays the same.',
        claim: 'Bring the power down in front and subtract 1 from it, like $x^{n}$.',
      }
    case 'product-of-derivatives':
      return { right: "This is a product: use $f'g + fg'$, not the two derivatives multiplied.", claim: 'The derivative of a product is the two derivatives multiplied together.' }
    case 'times-not-plus':
      return { right: "The product rule adds the two products, $f'g + fg'$. It doesn't multiply them.", claim: 'The two products in the product rule should be multiplied together.' }
    case 'minus-sign':
      return { right: 'The product rule adds the two products; there should be a plus, not a minus.', claim: 'The product rule subtracts the second product from the first.' }
  }
}

interface EaCase {
  kind: 'chain' | 'product'
  g: Poly
  prod: ProductCase
  error: EaError
}

const isProductError = (d: Difficulty, error: EaError): boolean =>
  error === 'product-of-derivatives' || error === 'times-not-plus' || error === 'minus-sign' || (d === 3 && error === 'forgot-inner')

/** The student's lines (with the error), the wrong line, the line it should be, and the wrong answer. */
function eaLines(ec: EaCase): { lines: string[]; wrongLine: string; fixedLine: string; wrongLatex: string } {
  if (ec.kind === 'chain') {
    const g = ec.g
    const gp = pderiv(g)
    const e = ex(g)
    const setup = setupLines(e, P(g), "y'").right
    const shown = chainWrongs(g, gp).find((w) => w.id === ec.error)?.latex ?? e
    return { lines: [setup, `= ${shown}`], wrongLine: `= ${shown}`, fixedLine: `= ${e}\\cdot ${brP(gp)}`, wrongLatex: shown }
  }
  const { c, n, k } = ec.prod
  const E = ex([k, 0])
  const f = P(mono(c, n))
  const fp = P(mono(c * n, n - 1))
  const shownBy: Record<string, string> = {
    'product-of-derivatives': `${fp}\\cdot ${E}\\cdot ${numParen(k)}`,
    'times-not-plus': `${fp}${E}\\cdot ${f}\\left(${E}\\cdot ${numParen(k)}\\right)`,
    'forgot-inner': eSum([[c * n, n - 1], [c, n]], E),
    'minus-sign': `${fp}${E} - ${f}\\left(${E}\\cdot ${numParen(k)}\\right)`,
  }
  const shown = shownBy[ec.error] as string
  return { lines: [`y' = ${shown}`], wrongLine: `y' = ${shown}`, fixedLine: `y' = ${fp}${E} + ${f}\\left(${E}\\cdot ${numParen(k)}\\right)`, wrongLatex: shown }
}

function eaCase(rng: Rng, d: Difficulty, target: EaError | undefined): EaCase {
  const error = target ?? rng.pick(EA_DEFAULTS[d])
  const kind = isProductError(d, error) ? 'product' : 'chain'
  const chainD: Difficulty = d === 3 ? 2 : d
  // the dropped −1 of Example 4 is the usual way to forget the inside of a product
  const k = error === 'forgot-inner' ? rng.pick([-1, -1, -3, 2, 3]) : rng.pick([-3, -2, 2, 3, 5])
  const prod: ProductCase = { c: rng.pick([1, 1, 2, 3]), n: rng.pick([2, 3, 4]), k }
  return { kind, g: leibnizCase(rng, chainD), prod, error }
}

function buildEa(ec: EaCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const sw = eaLines(ec)
  const errors =
    ec.kind === 'chain'
      ? EA_CHAIN_ERRORS
      : EA_PRODUCT_ERRORS.filter((id) => id !== 'minus-sign' || ec.prod.k !== -1)
  const others = errors.filter((id) => id !== ec.error)
  const claims = rng.shuffle(others).slice(0, 2)
  const choices = choiceShuffle(rng, [
    { label: eaDiagnosis(ec.error).right, correct: true },
    { label: NO_MISTAKE, misconceptionId: ec.error },
    ...claims.map((id) => ({ label: eaDiagnosis(id).claim, misconceptionId: id })),
  ])
  const infoFor = (id: EaError): MisconceptionInfo =>
    ec.kind === 'chain' ? chainInfo(id as ChainMistake, ec.g, pderiv(ec.g)) : productInfo(id as ProductMistake, ec.prod)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices },
    misconceptions: [ec.error, ...claims].map((id) => misconception(id, infoFor(id))),
    steps: [
      {
        text:
          ec.kind === 'chain'
            ? "Check the line against the method: copy $e$ to the same power down, then multiply by the derivative of what's inside, in brackets if it is a sum. This line is wrong:"
            : "Check the line against the product rule, $f'g + fg'$, and remember the derivative of $e^{kx}$ is $e^{kx}$ times $k$. This line is wrong:",
        math: sw.wrongLine,
      },
      { text: 'It should be:', math: sw.fixedLine },
      // why the power rule is wrong here is not in the video, so that part carries the "From us" label
      { text: `$\\therefore$ ${eaDiagnosis(ec.error).right}${ec.error === 'power-rule' ? ` ${POWER_RULE_TIP}` : ''}` },
    ],
  }
  let partB: ProblemPart
  let fLatex: string
  let symF: string
  let symAns: string
  const keep = new Set<string>(errors)
  if (ec.kind === 'chain') {
    const p = buildLeibniz(ec.g, rng, opts)
    const pb = p.parts[1] as ProblemPart
    partB = { ...pb, prompt: "Find the correct $y'$.", misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = ex(ec.g)
    symF = String(p.meta?.f)
    symAns = String(p.meta?.answer)
  } else {
    const p = buildProduct(ec.prod, rng, opts)
    const pa = p.parts[0] as ProblemPart
    partB = { ...pa, id: 'b', prompt: "Find the correct $y'$.", misconceptions: pa.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = `${P(mono(ec.prod.c, ec.prod.n))}${ex([ec.prod.k, 0])}`
    symF = String(p.meta?.f)
    symAns = String(p.meta?.answer)
  }
  const work = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $y = ${fLatex}$. Here is their work:\n\n${work}\n\n${TYPE_POWER}`,
    parts: [partA, partB],
    hint:
      ec.kind === 'chain'
        ? "Check each piece: $e$ to the same power, times the derivative of what's inside, with brackets around a sum."
        : "Check the product rule, $f'g + fg'$, and the derivative of $e^{kx}$: $e^{kx}$ times $k$.",
    video: videoFor(ec.error, { t: T.ex3Result, label: 'Example 3: e to the same power, times the derivative of the inside' }, ec.kind === 'product' ? { 'forgot-inner': { t: T.ex4Second, label: 'Example 4: the derivative of −x is −1' } } : {}),
    estSeconds: d === 1 ? 140 : d === 2 ? 160 : 185,
    category: 'TH',
    marks: 3,
    meta: { var: 'x', f: symF, error: ec.error, shown_wrong: sw.wrongLatex, answer: symAns },
  })
}

const EA_FALLBACK = (d: Difficulty, error: EaError): EaCase => ({
  kind: isProductError(d, error) ? 'product' : 'chain',
  g: d === 1 ? LEIBNIZ_FALLBACK[1] : LEIBNIZ_FALLBACK[2],
  prod: { c: 1, n: 3, k: error === 'forgot-inner' ? -1 : -2 },
  error,
})

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, EA_ERRORS)
  let error: EaError = target ?? rng.pick(EA_DEFAULTS[d])
  return firstSound(
    () => {
      const ec = eaCase(rng, d, target)
      error = ec.error
      return ec
    },
    (ec) => buildEa(ec, rng, opts),
    {
      ok: (ec) => {
        if (ec.kind === 'chain') return insideOk(ec.g)
        return productOk(ec.prod) && !(ec.error === 'minus-sign' && ec.prod.k === -1)
      },
      fallback: EA_FALLBACK(d, target ?? error),
    },
  )
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake: a missing inside derivative, a changed power, missing brackets, the power rule on e, or a product-rule slip.',
  lessonId: LESSON_ID,
  misconceptionIds: [...EA_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const theNumberESkills: Skill[] = [rule, composition, leibniz, product, secondDerivative, errorAnalysis]

/** Skill ids, for the lesson file. */
export const E_SKILL_IDS = {
  rule: RULE_ID,
  composition: COMP_ID,
  leibniz: LEIBNIZ_ID,
  product: PRODUCT_ID,
  secondDerivative: SECOND_ID,
  errorAnalysis: EA_ID,
} as const
