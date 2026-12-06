/**
 * Skills for the lesson in ../lessons/derivative-of-log-b.ts ("Derivative of the Logarithmic Function
 * logₐ x"). Every solution follows the teacher's method in the video (media/analysis/IMG_7727_762MB.json):
 *
 *   y = log_a b  →  y′ = 1/(b ln a) · b′   "the exact same as when we were taking the derivatives of
 *                                           ln, but now ... we're multiplying by this ln of a factor"
 *   log_a(kx): 1/(kx ln a) · k, "these 5s will cancel out" → 1/(x ln a)
 *   log_a(g(x)): Leibniz notation, d(log_a g)/d(g) · d(g)/dx = 1/(g ln a) · g′, "if you want to put it on top"
 *   xⁿ · log_a x: the product rule (he calls it the "power rule" once), cancel the x, then "change of
 *       base on our log": log_a x = ln x / ln a, add over the same denominator; factoring "is not required"
 *   log_a(e^(g)): three Leibniz fractions: 1/(e^g ln a), "always just going to be" e^g, the power rule
 *       on g; the e^g's cancel.
 *
 * Worksheets (docs/curriculum/unit-3-logarithmic.md, Day 4, and the Unit 3 tests): log_b x, log_b(3x + 2),
 * log_b(polynomial) with Leibniz (test Q4), the triple chain log₇(4x + 1)³, and bˣ · log_b(kx) with
 * "natural logarithms only" (test Q5c). Their own functions and his four board examples are never
 * asked (`isListedLog`). Base-10 "log", log laws before differentiating, f′(a), tangent lines and
 * implicit differentiation wait for their videos.
 */
import { choiceShuffle } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'
import {
  BASES,
  CHAIN_SETUP_MISTAKES,
  type ChainSetupMistake,
  type Poly,
  P,
  brP,
  constOf,
  degOf,
  evalP,
  exprPart,
  firstSound,
  leadOf,
  mono,
  padd,
  pderiv,
  pequal,
  pscale,
  setupInfo,
  setupLines,
  sym,
  targetOf,
  termCount,
  typeLn,
  type Wrong,
} from './derivative-of-b-to-the-x'

const LESSON_ID = 'mcv4u.u3.derivative-of-log-b'

/**
 * Final-video seconds for each step, from media/edl/derivative-of-log-a.render.json
 * (final = final_start + (t − in)), checked against the captions and frame grabs.
 */
const T = {
  /** "Just so we know the form here, when y equals log a b, y prime equals 1 over b ln a times b prime" (src 3.08) */
  rule: 10.5,
  /** "the exact same as when we were taking the derivatives of ln, but now ... multiplying by this ln of a factor" (src 13.22) */
  factor: 20.6,
  /** Example 1: "So for our first example here" (src 31.66) */
  ex1: 39.1,
  /** "1 over 5x ln of 4 multiplied by the derivative of 5x, which is 5" (src 34.92) */
  ex1Form: 42.3,
  /** "These 5s will cancel out" (src 44.20) */
  ex1Cancel: 51.6,
  /** Example 2: "Next example, let's do our Leibniz notation" (src 50.42) */
  ex2: 57.8,
  /** "dy over dx here would equal d of log 3 ..." (src 53.08) */
  ex2Leibniz: 60.5,
  /** "and this is multiplied by d of 5x squared minus 2x over d of x" (src 68.08) */
  ex2Second: 75.5,
  /** "when we're doing log we need to multiply by the factor which is ln of 3 because our base is 3" (src 87.98) */
  ex2Factor: 91.8,
  /** "I'm going to multiply by the power rule for 5x squared minus 2x" (src 94.78) */
  ex2Power: 98.6,
  /** Example 3: "Going on to our next example" (src 122.59) */
  ex3: 126.4,
  /** "because it follows the form of two functions in our y function" (src 127.89) */
  productRule: 131.7,
  /** "x cubed will stay the same, and we're taking the derivative of log 5x" (src 148.82) */
  ex3Second: 152.6,
  /** "we have an x cubed and [an] x at the bottom" (src 168.50) */
  ex3Cancel: 172.3,
  /** "One last thing we can do here is we can do change of base on our log" (src 189.00) */
  changeBase: 192.8,
  /** "we can take this log ... instead, it can be ln x over ln 5" (src 217.28) */
  cobApply: 221.1,
  /** "We can add these two now because we have the same denominator" (src 240.90) */
  sameDen: 244.7,
  /** Example 4: "For our last example here" (src 271.50) */
  ex4: 264.4,
  /** "So here we'll have dy over dx. It's going to equal d of log base 7 ..." (src 285.28) */
  ex4Leibniz: 278.2,
  /** "in our first one we will have 1 over e x to the power of 5 times ln of 7" (src 331.96) */
  ex4First: 324.9,
  /** "the derivative of e x to the power of 5, and we know that it's always just going to be e x to the power of 5" (src 345.78) */
  ex4Exp: 338.7,
  /** "the power rule applied to x to the power of 5" (src 353.56) */
  ex4Power: 346.5,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------

const X: Poly = [1, 0]

/** "\log_{4} 5x" for one term (as on the board), "\log_{3}\left(5x^{2} - 2x\right)" for a sum. */
const logOf = (b: number, g: Poly): string => (termCount(g) > 1 ? `\\log_{${b}}\\left(${P(g)}\\right)` : `\\log_{${b}} ${P(g)}`)
/**
 * The same log in a sentence (a stem or a prompt): plain brackets, not \left( \right), so KaTeX may end a
 * line after a + or a − inside them. A \left…\right bracket is one box: "y = log₂(2x² − 2x − 5)." ran 15 px
 * past a worksheet stem's 169 px column at 320 px. Display lines and fractions keep \left( \right).
 */
const logInline = (b: number, g: Poly): string => (termCount(g) > 1 ? `\\log_{${b}}(${P(g)})` : `\\log_{${b}} ${P(g)}`)
/** "\ln 5x", "\ln\left(x + 2\right)" */
const lnOf = (g: Poly): string => (termCount(g) > 1 ? `\\ln\\left(${P(g)}\\right)` : `\\ln ${P(g)}`)
/** "(5x^{2} - 2x)\ln 3" or "5x\ln 4" — a denominator */
const denOf = (g: Poly, b: number): string => `${termCount(g) > 1 ? `\\left(${P(g)}\\right)` : P(g)}\\ln ${b}`
const symLog = (b: number, g: Poly): string => `log(${sym(g)})/log(${b})`

/**
 * An interval where g(x) ≥ 0.25 (so every log is defined), for the checker's sample points: the longest
 * run of a fine grid on [−6, 9] where g stays positive, cut to at most 2.5 wide and as close to
 * [0.2, 2.7] as the run allows.
 */
export function positiveRange(g: Poly, width = 2.5): [number, number] {
  const step = 0.05
  const runs: [number, number][] = []
  let start: number | null = null
  for (let i = 0; i <= 300; i++) {
    const x = -6 + i * step
    if (evalP(g, x) >= 0.25) start ??= x
    else if (start !== null) {
      runs.push([start, x - step])
      start = null
    }
  }
  if (start !== null) runs.push([start, 9])
  const best = runs.reduce<[number, number] | null>((acc, r) => (!acc || r[1] - r[0] > acc[1] - acc[0] ? r : acc), null)
  if (!best) return [0.5, 3]
  const w = Math.min(width, best[1] - best[0])
  const lo = Math.min(Math.max(0.2, best[0]), best[1] - w)
  return [Math.round(lo * 100) / 100, Math.round((lo + w) * 100) / 100]
}

/**
 * Functions from the video's board, the class's Day 4 handout and Unit 3 tests (and the parallels in
 * our notes), never asked as they are: log_b(g) as [b, g].
 */
const LISTED_LOG: readonly [number, Poly][] = [
  [4, [5, 0]], // video Example 1
  [3, [5, -2, 0]], // video Example 2
  [2, X], // Day 4 a)
  [5, [3, 2]], // Day 4 b)
  [4, [5, 0, 7, 0]], // Day 4 #2
  [5, [1, 0, 0, -3]], // test Q2c
  [5, [3, 2, -7]], // test Q4
  [3, [9, 0, -8]], // another class test
  [3, [1, 0, 0, 0, 2]], // parallel in our notes
  [3, [2, 6, -5]], // parallel in our notes
]
/** log_b(g) and log_c(h) are the same function (log₄ x² is log₂ x): ln g / ln b = ln h / ln c where both are defined. */
function sameLog(b: number, g: Poly, c: number, h: Poly): boolean {
  const pts = [0.6, 1.1, 1.7, 2.4, 3.2, 4.5].filter((x) => evalP(g, x) > 0 && evalP(h, x) > 0)
  return pts.length >= 3 && pts.every((x) => Math.abs(Math.log(evalP(g, x)) / Math.log(b) - Math.log(evalP(h, x)) / Math.log(c)) < 1e-9)
}
export const isListedLog = (b: number, g: Poly): boolean => LISTED_LOG.some(([lb, lg]) => sameLog(b, g, lb, lg))

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

type MistakeId =
  | 'forgot-ln-b'
  | 'forgot-inner'
  | 'ln-on-top'
  | 'log-10'
  | 'wrong-inside'
  | 'constant-kept'
  | ChainSetupMistake
  | 'product-of-derivatives'
  | 'minus-sign'
  | 'no-ln'
  | 'log-kept'
  | 'denominator-dropped'
  | 'x-not-cancelled'
  | 'numerator-slip'
  | 'stopped-early'
  | 'forgot-middle'

const LABELS: Record<MistakeId, string> = {
  'forgot-ln-b': 'Left out the $\\ln$ of the base',
  'forgot-inner': 'Forgot the derivative of the inside',
  'ln-on-top': 'Multiplied by $\\ln$ of the base instead of dividing',
  'log-10': 'Wrote $\\log$ instead of $\\ln$',
  'wrong-inside': 'Used $x$ instead of the inside',
  'constant-kept': "A constant in the inside didn't go to $0$",
  'leibniz-dx-first': 'First fraction over $dx$ instead of the inside',
  'leibniz-one-factor': 'Left out the second fraction of the chain rule',
  'leibniz-upside-down': 'First fraction upside down',
  'product-of-derivatives': 'Multiplied the two derivatives',
  'minus-sign': 'Used a minus in the product rule',
  'no-ln': 'Left out the $\\ln$ factor of the exponential',
  'log-kept': 'Changed only part of the expression to $\\ln$',
  'denominator-dropped': 'Lost the common denominator',
  'x-not-cancelled': "Didn't cancel the $x$",
  'numerator-slip': 'Top not multiplied by the new denominator',
  'stopped-early': 'Stopped before the last fraction',
  'forgot-middle': 'Skipped the middle fraction',
}

const MISTAKE_VIDEO: Record<MistakeId, { t: number; label: string }> = {
  'forgot-ln-b': { t: T.factor, label: 'Multiplying by this ln a factor' },
  'forgot-inner': { t: T.ex1Form, label: 'Multiplied by the derivative of 5x' },
  'ln-on-top': { t: T.rule, label: "y' = 1 over b ln a, times b'" },
  'log-10': { t: T.rule, label: "y' = 1 over b ln a, times b'" },
  'wrong-inside': { t: T.ex2Factor, label: '1 over the inside, times ln of the base' },
  'constant-kept': { t: T.ex2Power, label: 'The power rule on the inside' },
  'leibniz-dx-first': { t: T.ex2Leibniz, label: 'd of the whole thing over d of the inside' },
  'leibniz-one-factor': { t: T.ex2Second, label: 'Multiplied by d(inside)/dx' },
  'leibniz-upside-down': { t: T.ex2Leibniz, label: 'd of the whole thing over d of the inside' },
  'product-of-derivatives': { t: T.productRule, label: 'Two functions multiplied: the product rule' },
  'minus-sign': { t: T.productRule, label: 'Two functions multiplied: the product rule' },
  'no-ln': { t: T.productRule, label: 'The product rule, term by term' },
  'log-kept': { t: T.cobApply, label: 'Change of base: ln x over ln 5' },
  'denominator-dropped': { t: T.sameDen, label: 'Add them over the same denominator' },
  'x-not-cancelled': { t: T.ex3Cancel, label: 'An x cubed and an x at the bottom' },
  'numerator-slip': { t: T.sameDen, label: 'Add them over the same denominator' },
  'stopped-early': { t: T.ex4Power, label: 'The power rule on the innermost function' },
  'forgot-middle': { t: T.ex4Exp, label: 'The middle fraction' },
}

function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

/** The rule, in his letters: base a, inside b. */
const RULE_TEXT = "The rule: when $y = \\log_{a} b$, $y' = \\frac{1}{b\\ln a}\\cdot b'$. It is one over the inside times $\\ln$ of the base, multiplied by the derivative of the inside."

// ---------------------------------------------------------------------------
// Skill 1: the rule, log_b(kxⁿ) and log_c(px + q) (Example 1; Day 4 a, b; test Q2c's type)
// ---------------------------------------------------------------------------

const RULE_ID = 'mcv4u.log-b.rule'
const RULE_MISTAKES = ['forgot-ln-b', 'forgot-inner', 'ln-on-top', 'log-10', 'wrong-inside'] as const
type RuleMistake = (typeof RULE_MISTAKES)[number]

interface RuleCase {
  /** part (a): y = log_b(k xⁿ) */
  b: number
  ga: Poly
  /** part (b): f(x) = log_c(px + q) */
  c: number
  gb: Poly
}

function ruleCase(rng: Rng, d: Difficulty): RuleCase {
  const b = rng.pick(BASES)
  const c = rng.pick(BASES.filter((v) => v !== b))
  if (d === 1) return { b, ga: rng.bool(0.4) ? X : mono(rng.int(2, 9), 1), c, gb: [rng.pick([2, 3, 4, 5]), rng.int(1, 9)] }
  if (d === 2) return { b, ga: mono(rng.int(2, 9), 1), c, gb: [rng.pick([2, 3, 4, 5, 6]), rng.nonZeroInt(-9, 9)] }
  // a power inside (n/x after cancelling), and a line with a negative slope (positive on [0, 3])
  const p = rng.pick([2, 3, 4])
  return { b, ga: mono(rng.int(2, 6), rng.pick([2, 3, 4])), c, gb: rng.bool(0.5) ? [-p, rng.int(3 * p + 1, 3 * p + 6)] : [rng.pick([3, 5, 6, 7]), rng.nonZeroInt(-9, 9)] }
}

function ruleInfo(id: RuleMistake, b: number, g: Poly): MisconceptionInfo {
  const label = LABELS[id]
  const gp = pderiv(g)
  switch (id) {
    case 'forgot-ln-b':
      return { label, explanation: `For a log with base $${b}$, multiply by the $\\ln ${b}$ factor on the bottom: $\\frac{1}{${denOf(g, b)}}\\cdot ${brP(gp)}$.` }
    case 'forgot-inner':
      return { label, explanation: `After $\\frac{1}{${denOf(g, b)}}$, multiply by the derivative of the inside, $${P(gp)}$.` }
    case 'ln-on-top':
      return { label, explanation: `The $\\ln ${b}$ goes on the bottom, next to the inside: $\\frac{1}{${denOf(g, b)}}$. It is not multiplied on top.` }
    case 'log-10':
      return { label, explanation: `The factor is $\\ln ${b}$, the natural log (log base $e$). $\\log ${b}$ means base 10, a different number.` }
    case 'wrong-inside':
      return { label, explanation: `The bottom has the whole inside, $${P(g)}$, not just $x$: $\\frac{1}{${denOf(g, b)}}\\cdot ${brP(gp)}$.` }
  }
}

function rulePartA(rc: RuleCase): ProblemPart {
  const { b, ga } = rc
  const k = leadOf(ga)
  const n = degOf(ga)
  const gp = pderiv(ga)
  const answer = expressionAnswer(`\\frac{${n}}{x\\ln ${b}}`, { prefixLatex: "y' =", sampleRange: [0.5, 3.5] })
  const wrongs: Wrong<RuleMistake>[] = [
    { id: 'forgot-ln-b', latex: `\\frac{${n}}{x}` },
    { id: 'ln-on-top', latex: n === 1 ? `\\frac{\\ln ${b}}{x}` : `\\frac{${n}\\ln ${b}}{x}` },
    { id: 'log-10', latex: `\\frac{${n}}{x\\log ${b}}` },
  ]
  if (!pequal(ga, X)) wrongs.push({ id: 'forgot-inner', latex: `\\frac{1}{${denOf(ga, b)}}` })
  const steps: SolutionStep[] = [{ text: `${RULE_TEXT} Here the base is $${b}$ and the inside is $${P(ga)}$, with derivative $${P(gp)}$.`, math: `y' = \\frac{1}{${denOf(ga, b)}}\\cdot ${P(gp)}` }]
  if (pequal(ga, X)) steps[0] = { ...(steps[0] as SolutionStep), math: `\\therefore y' = \\frac{1}{x\\ln ${b}}\\cdot 1 = \\frac{1}{x\\ln ${b}}` }
  else if (n === 1) steps.push({ text: `These $${k}$'s cancel out.`, math: `\\therefore y' = \\frac{1}{x\\ln ${b}}` })
  else steps.push({ text: `${k === 1 ? '' : `The $${k}$'s cancel, and `}$${P(mono(1, n - 1))}$ over $x^{${n}}$ leaves one $x$ on the bottom.`, math: `\\therefore y' = \\frac{${n}}{x\\ln ${b}}` })
  return exprPart('a', `$y = ${logInline(b, ga)}$`, answer, wrongs, (id) => ruleInfo(id, b, ga), steps)
}

function rulePartB(rc: RuleCase): ProblemPart {
  const { c, gb } = rc
  const p = leadOf(gb)
  const answer = expressionAnswer(`\\frac{${p}}{${denOf(gb, c)}}`, { prefixLatex: "f'(x) =", sampleRange: positiveRange(gb) })
  const wrongs: Wrong<RuleMistake>[] = [
    { id: 'forgot-ln-b', latex: `\\frac{${p}}{${P(gb)}}` },
    { id: 'forgot-inner', latex: `\\frac{1}{${denOf(gb, c)}}` },
    { id: 'ln-on-top', latex: `\\frac{${p}\\ln ${c}}{${P(gb)}}` },
    { id: 'wrong-inside', latex: `\\frac{1}{x\\ln ${c}}` },
  ]
  return exprPart('b', `$f(x) = ${logInline(c, gb)}$`, answer, wrongs, (id) => ruleInfo(id, c, gb), [
    { text: `${RULE_TEXT} The inside is $${P(gb)}$; its derivative is $${p}$ (the $${constOf(gb)}$ is a constant, so it goes to $0$).`, math: `f'(x) = \\frac{1}{${denOf(gb, c)}}\\cdot ${p < 0 ? `(${p})` : p}` },
    { text: 'Put it on top.', math: `\\therefore f'(x) = \\frac{${p}}{${denOf(gb, c)}}` },
  ])
}

const RULE_FALLBACK: Record<Difficulty, RuleCase> = {
  1: { b: 6, ga: [3, 0], c: 2, gb: [3, 4] },
  2: { b: 3, ga: [7, 0], c: 5, gb: [4, -3] },
  3: { b: 2, ga: [3, 0, 0], c: 6, gb: [-2, 9] },
}

function generateRule(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => ruleCase(rng, d),
    (rc) =>
      makeProblem(RULE_ID, opts, {
        stem: 'Differentiate. Simplify final answers.',
        tip: typeLn(rc.b, rc.c),
        parts: [rulePartA(rc), rulePartB(rc)],
        hint: "$y = \\log_{a} b$ gives $y' = \\frac{1}{b\\ln a}\\cdot b'$: one over the inside times $\\ln$ of the base, times the inside's derivative.",
        video: videoFor(opts.targetMisconception, { t: T.ex1, label: 'Example 1: log₄ 5x' }),
        estSeconds: d === 1 ? 80 : d === 2 ? 95 : 110,
        category: 'KU',
        marks: 2,
        meta: {
          var: 'x',
          positive: true,
          f: `${symLog(rc.b, rc.ga)} ; ${symLog(rc.c, rc.gb)}`,
          f_a: symLog(rc.b, rc.ga),
          answer_a: `${degOf(rc.ga)}/(x*log(${rc.b}))`,
          f_b: symLog(rc.c, rc.gb),
          answer_b: `${leadOf(rc.gb)}/((${sym(rc.gb)})*log(${rc.c}))`,
        },
      }),
    // no common factor in the line (3x + 3 would look like a log-law question)
    { ok: (rc) => !isListedLog(rc.b, rc.ga) && !isListedLog(rc.c, rc.gb) && contentOf(rc.gb) === 1, fallback: RULE_FALLBACK[d] },
  )
}

const rule: Skill = {
  id: RULE_ID,
  title: 'The derivative of logₐ x',
  description: 'Differentiate logₐ(kx) and logₐ of a line: one over the inside times ln a, times the derivative of the inside.',
  lessonId: LESSON_ID,
  misconceptionIds: [...RULE_MISTAKES],
  generate: generateRule,
}

// ---------------------------------------------------------------------------
// Skill 2: log_b(polynomial) in Leibniz notation (Example 2; Day 4 #2; test Q2c, Q4)
// ---------------------------------------------------------------------------

const CHAIN_ID = 'mcv4u.log-b.chain'
const CHAIN_MISTAKES = ['forgot-inner', 'forgot-ln-b', 'ln-on-top', 'constant-kept'] as const
type ChainMistake = (typeof CHAIN_MISTAKES)[number]

interface ChainCase {
  b: number
  g: Poly
}

/** Shapes from the board and the tests: 5x² − 2x at difficulty 1, 3x² + 2x − 7 at 2, x³ − 3 or 5x³ + 7x at 3. */
function chainCase(rng: Rng, d: Difficulty, needConstant: boolean): ChainCase {
  const b = rng.pick(BASES)
  if (d === 1) {
    if (needConstant || rng.bool(0.4)) return { b, g: [rng.pick([2, 3, 4, 5]), 0, rng.int(1, 9)] }
    return { b, g: [rng.pick([2, 3, 4, 5, 6]), rng.nonZeroInt(-6, 6), 0] }
  }
  if (d === 2) return { b, g: [rng.pick([1, 2, 3, 4]), rng.nonZeroInt(-6, 6), rng.nonZeroInt(-9, 9)] }
  if (needConstant || rng.bool(0.5)) return { b, g: [rng.pick([1, 2, 3]), 0, rng.pick([0, rng.nonZeroInt(-6, 6)]), rng.nonZeroInt(-9, 9)] }
  return { b, g: [rng.pick([1, 2, 3, 4, 5]), 0, rng.nonZeroInt(-7, 7), 0] }
}

function chainInfo(id: ChainMistake, cc: ChainCase): MisconceptionInfo {
  const { b, g } = cc
  const gp = pderiv(g)
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `This is our chain rule: after $\\frac{1}{${denOf(g, b)}}$, multiply by $\\frac{d(${P(g)})}{dx} = ${P(gp)}$.` }
    case 'forgot-ln-b':
      return { label, explanation: `When we're doing log, we multiply by the factor $\\ln ${b}$ on the bottom, because our base is $${b}$.` }
    case 'ln-on-top':
      return { label, explanation: `The $\\ln ${b}$ goes on the bottom with the inside: $\\frac{1}{${denOf(g, b)}}\\cdot ${brP(gp)}$.` }
    case 'constant-kept':
      return { label, explanation: `The $${constOf(g)}$ is a constant, so it goes to $0$: $\\frac{d(${P(g)})}{dx} = ${P(gp)}$.` }
  }
}

/** gcd of the coefficients */
function contentOf(p: Poly): number {
  return p.reduce((acc, c) => {
    let a = Math.abs(acc)
    let bb = Math.abs(c)
    while (bb) [a, bb] = [bb, a % bb]
    return a
  }, 0)
}

/** 6x + 2 → 2, so the top can be written 2(3x + 1) (tests ask for factored form); 1 when there is none. */
function commonFactorOf(p: Poly): number {
  const g = contentOf(p)
  return g >= 2 ? g * Math.sign(leadOf(p)) : 1
}

function buildChain(cc: ChainCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, g } = cc
  const gp = pderiv(g)
  const r = constOf(g)
  const outer = logOf(b, g)
  const inner = P(g)
  const lines = setupLines(outer, inner)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which line sets up $\\frac{dy}{dx}$ in Leibniz notation?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${lines.right}$`, correct: true }, ...CHAIN_SETUP_MISTAKES.map((id) => ({ label: `$${lines[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: CHAIN_SETUP_MISTAKES.map((id) => misconception(id, setupInfo(id, outer, inner))),
    steps: [
      {
        text: `The outside is $\\log_{${b}}$ and the inside is $${inner}$. Our chain rule: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$.`,
        math: `\\therefore ${lines.right}`,
      },
    ],
  }
  const range = positiveRange(g)
  const answer = expressionAnswer(`\\frac{${P(gp)}}{${denOf(g, b)}}`, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: range })
  const wrongs: Wrong<ChainMistake>[] = [
    { id: 'forgot-inner', latex: `\\frac{1}{${denOf(g, b)}}` },
    { id: 'forgot-ln-b', latex: `\\frac{${P(gp)}}{${P(g)}}` },
    { id: 'ln-on-top', latex: `\\frac{\\left(${P(gp)}\\right)\\ln ${b}}{${P(g)}}` },
  ]
  if (r !== 0) wrongs.push({ id: 'constant-kept', latex: `\\frac{${P(padd(gp, [r]))}}{${denOf(g, b)}}` })
  const k = commonFactorOf(gp)
  const top = P(gp)
  const factored = k !== 1 ? ` = \\frac{${k === -1 ? '-' : k}\\left(${P(pscale(gp, 1 / k))}\\right)}{${denOf(g, b)}}` : ''
  const partB = exprPart<ChainMistake>('b', 'Find $\\frac{dy}{dx}$.', answer, wrongs, (id) => chainInfo(id, cc), [
    { text: 'Our chain rule in Leibniz notation, from part (a).', math: lines.right },
    {
      text: `The first fraction: one over the inside, multiplied by the factor $\\ln ${b}$ because our base is $${b}$. The second: the power rule on the inside gives $${top}$${r !== 0 ? `; the $${r}$ is a constant, so it goes to $0$` : ''}.`,
      math: `= \\frac{1}{${denOf(g, b)}}\\cdot\\left(${top}\\right)`,
    },
    {
      text: `If you want, put it on top.${k !== 1 ? ` Tests ask for factored form, so take out the common factor $${k}$.` : ''}`,
      math: `\\therefore \\frac{dy}{dx} = \\frac{${top}}{${denOf(g, b)}}${factored}`,
    },
  ])
  return makeProblem(CHAIN_ID, opts, {
    stem: `Differentiate $y = ${logInline(b, g)}$ using Leibniz notation.`,
    tip: typeLn(b),
    parts: [partA, partB],
    hint: 'Leibniz: $\\frac{d(\\text{whole})}{d(\\text{inside})}\\cdot\\frac{d(\\text{inside})}{dx}$. The first fraction is one over the inside times $\\ln$ of the base.',
    video: videoFor(opts.targetMisconception, { t: T.ex2, label: 'Example 2: Leibniz notation for log₃(5x² − 2x)' }),
    estSeconds: d === 1 ? 125 : d === 2 ? 145 : 165,
    category: 'COM',
    marks: 3,
    meta: { var: 'x', positive: true, f: symLog(b, g), answer: `(${sym(gp)})/((${sym(g)})*log(${b}))`, part_b: `(${sym(gp)})/((${sym(g)})*log(${b}))` },
  })
}

const CHAIN_FALLBACK: Record<Difficulty, ChainCase> = {
  1: { b: 6, g: [3, 0, 4] },
  2: { b: 2, g: [2, 3, -5] },
  3: { b: 7, g: [1, 0, 0, 5] },
}

function generateChain(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, CHAIN_MISTAKES)
  const needConstant = target === 'constant-kept'
  return firstSound(
    () => chainCase(rng, d, needConstant),
    (cc) => buildChain(cc, rng, opts),
    { ok: (cc) => degOf(cc.g) >= 2 && contentOf(cc.g) === 1 && !isListedLog(cc.b, cc.g) && (!needConstant || constOf(cc.g) !== 0), fallback: CHAIN_FALLBACK[d] },
  )
}

const chain: Skill = {
  id: CHAIN_ID,
  title: 'logₐ of a polynomial: Leibniz notation',
  description: 'Set up d(whole)/d(inside) · d(inside)/dx, then one over the inside times ln a, times the derivative of the inside.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CHAIN_SETUP_MISTAKES, ...CHAIN_MISTAKES],
  generate: generateChain,
}

// ---------------------------------------------------------------------------
// Skill 3: product rule with log_b, then natural logs only (Example 3; test Q5c)
// ---------------------------------------------------------------------------

const PRODUCT_ID = 'mcv4u.log-b.product-natural-logs'
const PRODUCT_MISTAKES = ['product-of-derivatives', 'forgot-ln-b', 'forgot-inner', 'minus-sign', 'no-ln'] as const
const NATURAL_MISTAKES = ['log-kept', 'denominator-dropped', 'x-not-cancelled', 'numerator-slip'] as const
type ProductMistake = (typeof PRODUCT_MISTAKES)[number]
type NaturalMistake = (typeof NATURAL_MISTAKES)[number]

interface ProductCase {
  /** y = xⁿ·log_b(kx) (n ≥ 1), or bˣ·log_b(kx) when exp is true */
  exp: boolean
  n: number
  b: number
  k: number
}

function productCase(rng: Rng, d: Difficulty, target: ProductMistake | NaturalMistake | undefined): ProductCase {
  const b = rng.pick(BASES)
  const wantsExp = target === 'no-ln' || target === 'numerator-slip'
  const wantsPower = target === 'x-not-cancelled'
  const needK = target === 'forgot-inner'
  if (wantsExp || (d === 3 && !wantsPower)) return { exp: true, n: 0, b, k: rng.int(2, 7) }
  if (d === 1 && !needK) return { exp: false, n: rng.pick([2, 3, 4]), b, k: 1 }
  return { exp: false, n: rng.pick([2, 3, 4, 5]), b, k: rng.int(2, 7) }
}

/** "\log_{5} x", "\log_{5} 3x" */
const logKx = (pc: ProductCase): string => logOf(pc.b, mono(pc.k, 1))
const lnKx = (pc: ProductCase): string => lnOf(mono(pc.k, 1))
const firstOf = (pc: ProductCase): string => (pc.exp ? `${pc.b}^{x}` : P(mono(1, pc.n)))

function productInfo(id: ProductMistake, pc: ProductCase): MisconceptionInfo {
  const label = LABELS[id]
  const first = firstOf(pc)
  const fp = pc.exp ? `${pc.b}^{x}\\ln ${pc.b}` : P(mono(pc.n, pc.n - 1))
  const kxd = `\\frac{1}{${pc.k === 1 ? '' : pc.k}x\\ln ${pc.b}}\\cdot ${pc.k}`
  switch (id) {
    case 'product-of-derivatives':
      return { label, explanation: `The derivative of a product is not the two derivatives multiplied. Use the derivative of the first times the second, plus the first times the derivative of the second: $${fp}\\cdot ${logKx(pc)} + ${first}\\cdot\\frac{1}{x\\ln ${pc.b}}$.` }
    case 'forgot-ln-b':
      return { label, explanation: `The derivative of $${logKx(pc)}$ has the $\\ln ${pc.b}$ factor on the bottom: $${kxd} = \\frac{1}{x\\ln ${pc.b}}$.` }
    case 'forgot-inner':
      return { label, explanation: `The inside of the log is $${pc.k}x$: multiply $\\frac{1}{${pc.k}x\\ln ${pc.b}}$ by its derivative, $${pc.k}$. The $${pc.k}$'s cancel, leaving $\\frac{1}{x\\ln ${pc.b}}$.` }
    case 'minus-sign':
      return { label, explanation: 'The product rule adds the two products: the derivative of the first times the second, plus the first times the derivative of the second.' }
    case 'no-ln':
      return { label, explanation: `The derivative of $${pc.b}^{x}$ is $${pc.b}^{x}\\ln ${pc.b}$: keep the $\\ln ${pc.b}$ in the first product.` }
  }
}

function naturalInfo(id: NaturalMistake, pc: ProductCase): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'log-kept':
      return { label, explanation: `Change of base turns $${logKx(pc)}$ into $\\frac{${lnKx(pc)}}{\\ln ${pc.b}}$. Natural logs only means no $\\log_{${pc.b}}$ is left anywhere.` }
    case 'denominator-dropped':
      return { label, explanation: `Both terms are over $${pc.exp ? `x\\ln ${pc.b}` : `\\ln ${pc.b}`}$ once the log is changed, so the single fraction keeps that denominator.` }
    case 'x-not-cancelled':
      return { label, explanation: `$x^{${pc.n}}\\cdot\\frac{1}{x\\ln ${pc.b}} = \\frac{x^{${pc.n - 1}}}{\\ln ${pc.b}}$: one $x$ cancels with the $x$ on the bottom.` }
    case 'numerator-slip':
      return { label, explanation: `To write $${pc.b}^{x}${lnKx(pc)}$ over $x\\ln ${pc.b}$, multiply its top by $x\\ln ${pc.b}$ too.` }
  }
}

function buildProduct(pc: ProductCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, k, n } = pc
  const first = firstOf(pc)
  const lg = logKx(pc)
  const ln = lnKx(pc)
  const range: [number, number] = [0.5, 3]
  let answer: ExpressionAnswer
  let wrongs: Wrong<ProductMistake>[]
  let steps: SolutionStep[]
  let natural: string
  let naturalWrong: Partial<Record<NaturalMistake, string>>
  let naturalSteps: SolutionStep[]
  let symAnswer: string
  let symNatural: string
  const kxd = k === 1 ? `\\frac{1}{x\\ln ${b}}` : `\\frac{1}{${k}x\\ln ${b}}\\cdot ${k}`
  if (!pc.exp) {
    const fp = P(mono(n, n - 1))
    const rest = P(mono(1, n - 1))
    answer = expressionAnswer(`${fp}${lg}+\\frac{${rest}}{\\ln ${b}}`, { prefixLatex: "y' =", sampleRange: range })
    wrongs = [
      { id: 'product-of-derivatives', latex: `\\frac{${P(mono(n, n - 2))}}{\\ln ${b}}` },
      { id: 'forgot-ln-b', latex: `${fp}${lg}+${rest}` },
      { id: 'minus-sign', latex: `${fp}${lg}-\\frac{${rest}}{\\ln ${b}}` },
    ]
    if (k !== 1) wrongs.push({ id: 'forgot-inner', latex: `${fp}${lg}+\\frac{${rest}}{${k}\\ln ${b}}` })
    steps = [
      {
        text: `Two functions multiplied together, so use the product rule. The derivative of the first is $${fp}$, multiplied by the second, $${lg}$. Then $${first}$ stays the same, times the derivative of $${lg}$: $${kxd}$.`,
        math: `y' = ${fp}\\cdot ${lg} + ${first}\\left(${kxd}\\right)`,
      },
      {
        text: `${k === 1 ? '' : `The $${k}$'s cancel, and `}$x^{${n}}$ over the $x$ at the bottom leaves $${rest}$.`,
        math: `\\therefore y' = ${fp}${lg} + \\frac{${rest}}{\\ln ${b}}`,
      },
    ]
    natural = `\\frac{${fp}${ln}+${rest}}{\\ln ${b}}`
    naturalWrong = {
      'log-kept': `\\frac{${fp}${lg}+${rest}}{\\ln ${b}}`,
      'denominator-dropped': `${fp}${ln}+${rest}`,
      'x-not-cancelled': `\\frac{${fp}${ln}+${P(mono(1, n))}}{\\ln ${b}}`,
    }
    naturalSteps = [
      {
        text: `Change of base: $\\log_{a} b = \\frac{\\log_{c} b}{\\log_{c} a}$ for any base $c$, and $\\ln$ is just log base $e$. So $${lg} = \\frac{${ln}}{\\ln ${b}}$.`,
        math: `y' = \\frac{${fp}${ln}}{\\ln ${b}} + \\frac{${rest}}{\\ln ${b}}`,
      },
      {
        text: `We can add these two now because they have the same denominator. (You can also factor out $${rest === '1' ? '1' : rest}$, but that is not required.)`,
        math: `\\therefore y' = ${natural}`,
      },
    ]
    symAnswer = `${n}*x**${n - 1}*log(${k}*x)/log(${b}) + x**${n - 1}/log(${b})`
    symNatural = `(${n}*x**${n - 1}*log(${k}*x) + x**${n - 1})/log(${b})`
  } else {
    const bx = `${b}^{x}`
    answer = expressionAnswer(`${bx}\\ln ${b}\\cdot ${lg}+\\frac{${bx}}{x\\ln ${b}}`, { prefixLatex: "y' =", sampleRange: range })
    wrongs = [
      { id: 'product-of-derivatives', latex: `\\frac{${bx}}{x}` },
      { id: 'forgot-ln-b', latex: `${bx}\\ln ${b}\\cdot ${lg}+\\frac{${bx}}{x}` },
      { id: 'minus-sign', latex: `${bx}\\ln ${b}\\cdot ${lg}-\\frac{${bx}}{x\\ln ${b}}` },
      { id: 'forgot-inner', latex: `${bx}\\ln ${b}\\cdot ${lg}+\\frac{${bx}}{${k}x\\ln ${b}}` },
      { id: 'no-ln', latex: `${bx}\\cdot ${lg}+\\frac{${bx}}{x\\ln ${b}}` },
    ]
    steps = [
      {
        text: `Two functions multiplied together, so use the product rule. The derivative of the first, $${bx}$, is $${bx}\\ln ${b}$, multiplied by the second, $${lg}$. Then $${bx}$ stays the same, times the derivative of $${lg}$: $${kxd}$.`,
        math: `y' = ${bx}\\ln ${b}\\cdot ${lg} + ${bx}\\left(${kxd}\\right)`,
      },
      { text: `The $${k}$'s cancel.`, math: `\\therefore y' = ${bx}\\ln ${b}\\cdot ${lg} + \\frac{${bx}}{x\\ln ${b}}` },
    ]
    natural = `\\frac{${bx}\\left(x\\ln ${b}\\cdot ${ln}+1\\right)}{x\\ln ${b}}`
    naturalWrong = {
      'log-kept': `\\frac{${bx}\\left(x\\ln ${b}\\cdot ${lg}+1\\right)}{x\\ln ${b}}`,
      'denominator-dropped': `${bx}\\left(x\\ln ${b}\\cdot ${ln}+1\\right)`,
      'numerator-slip': `\\frac{${bx}\\left(${ln}+1\\right)}{x\\ln ${b}}`,
    }
    naturalSteps = [
      {
        text: `Change of base: $${lg} = \\frac{${ln}}{\\ln ${b}}$ (any base works; $\\ln$ is log base $e$). The $\\ln ${b}$'s cancel in the first term.`,
        math: `y' = ${bx}${ln} + \\frac{${bx}}{x\\ln ${b}}`,
      },
      {
        text: `Make one fraction over $x\\ln ${b}$, then take out $${bx}$.`,
        math: `\\therefore y' = \\frac{x\\ln ${b}\\cdot ${bx}${ln} + ${bx}}{x\\ln ${b}} = ${natural}`,
      },
    ]
    symAnswer = `${b}**x*log(${b})*log(${k}*x)/log(${b}) + ${b}**x/(x*log(${b}))`
    symNatural = `${b}**x*(x*log(${b})*log(${k}*x) + 1)/(x*log(${b}))`
  }
  const partA = exprPart<ProductMistake>('a', "Find $y'$.", answer, wrongs, (id) => productInfo(id, pc), steps)
  const ids = (Object.keys(naturalWrong) as NaturalMistake[]).filter((id) => naturalWrong[id] !== undefined)
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Which is $y'$ written with natural logarithms only, as a single fraction?",
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${natural}$`, correct: true }, ...ids.map((id) => ({ label: `$${naturalWrong[id] as string}$`, misconceptionId: id }))]),
    },
    misconceptions: ids.map((id) => misconception(id, naturalInfo(id, pc))),
    steps: naturalSteps,
  }
  const fLatex = `${first}${lg}`
  return makeProblem(PRODUCT_ID, opts, {
    stem: `Differentiate $y = ${fLatex}$.`,
    tip: typeLn(b),
    parts: [partA, partB],
    hint: "Product rule: (first)′ · second + first · (second)′, with $(\\log_{a} b)' = \\frac{1}{b\\ln a}\\cdot b'$. For natural logs only, use $\\log_{a} b = \\frac{\\ln b}{\\ln a}$.",
    video: videoFor(opts.targetMisconception, { t: T.ex3, label: 'Example 3: x³ log₅ x' }),
    estSeconds: d === 1 ? 160 : d === 2 ? 180 : 200,
    category: 'APP',
    marks: 4,
    meta: {
      var: 'x',
      positive: true,
      f: pc.exp ? `${b}**x*log(${k}*x)/log(${b})` : `x**${n}*log(${k}*x)/log(${b})`,
      answer: symAnswer,
      natural: symNatural,
    },
  })
}

const PRODUCT_FALLBACK: Record<Difficulty, ProductCase> = {
  1: { exp: false, n: 4, b: 3, k: 1 },
  2: { exp: false, n: 2, b: 6, k: 3 },
  3: { exp: true, n: 0, b: 3, k: 2 },
}

/** Products on the board, the handouts and tests: x³ log₅ x, 5ˣ log₅ 6x, 5ˣ log₅ x, 4ˣ log₄ x, 2ˣ log₂ 3x. */
const isListedProduct = (pc: ProductCase): boolean =>
  (!pc.exp && pc.n === 3 && pc.b === 5 && pc.k === 1) ||
  (pc.exp && ((pc.b === 5 && (pc.k === 6 || pc.k === 1)) || (pc.b === 4 && pc.k === 1) || (pc.b === 2 && pc.k === 3)))

function generateProduct(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, [...PRODUCT_MISTAKES, ...NATURAL_MISTAKES])
  const fallback = target === 'no-ln' || target === 'numerator-slip' ? PRODUCT_FALLBACK[3] : target === 'x-not-cancelled' || target === 'forgot-inner' ? PRODUCT_FALLBACK[2] : PRODUCT_FALLBACK[d]
  return firstSound(() => productCase(rng, d, target), (pc) => buildProduct(pc, rng, opts), { ok: (pc) => !isListedProduct(pc), fallback })
}

const productNaturalLogs: Skill = {
  id: PRODUCT_ID,
  title: 'Product rule with logₐ, then natural logs only',
  description: 'Differentiate xⁿ · logₐ(kx) or aˣ · logₐ(kx), then use change of base to write it with ln only, as one fraction.',
  lessonId: LESSON_ID,
  misconceptionIds: [...PRODUCT_MISTAKES, ...NATURAL_MISTAKES],
  generate: generateProduct,
}

// ---------------------------------------------------------------------------
// Skill 4: a triple chain rule, log_b(e^(g)) and log_b((px + q)ⁿ) (Example 4; Day 4 d)
// ---------------------------------------------------------------------------

const TRIPLE_ID = 'mcv4u.log-b.triple-chain'
const TRIPLE_MISTAKES = ['forgot-ln-b', 'stopped-early', 'forgot-middle'] as const
type TripleMistake = (typeof TRIPLE_MISTAKES)[number]

interface TripleCase {
  b: number
  /** log_b(e^g) when 'exp'; log_b((g)ⁿ) when 'power' (g linear) */
  kind: 'exp' | 'power'
  g: Poly
  n: number
}

function tripleCase(rng: Rng, d: Difficulty): TripleCase {
  const b = rng.pick(BASES)
  if (d === 1) return { b, kind: 'exp', g: mono(rng.pick([1, 2, 3, 4]), rng.pick([2, 3, 4, 5])), n: 1 }
  if (d === 2) return { b, kind: 'exp', g: padd(mono(rng.pick([2, 3, 4, 5]), rng.pick([2, 3, 4, 6])), [rng.nonZeroInt(-9, 9)]), n: 1 }
  return { b, kind: 'power', g: [rng.pick([2, 3, 4, 5]), rng.int(1, 9)], n: rng.pick([2, 3, 4, 5]) }
}

/** "e^{3x^{4}}" or "(2x + 1)^{3}" — the middle function */
const middleOf = (tc: TripleCase): string => (tc.kind === 'exp' ? `e^{${P(tc.g)}}` : `\\left(${P(tc.g)}\\right)^{${tc.n}}`)

function tripleInfo(id: TripleMistake, tc: TripleCase): MisconceptionInfo {
  const label = LABELS[id]
  const mid = middleOf(tc)
  const gp = P(pderiv(tc.g))
  switch (id) {
    case 'forgot-ln-b':
      return { label, explanation: `The first fraction has the $\\ln ${tc.b}$ factor, because the base is $${tc.b}$: $\\frac{1}{${mid}\\ln ${tc.b}}$.` }
    case 'stopped-early':
      return { label, explanation: `There are three functions, so three fractions. The last one is the derivative of $${P(tc.g)}$: multiply by $${gp}$.` }
    case 'forgot-middle':
      return tc.kind === 'exp'
        ? { label, explanation: `Multiply by the middle fraction too: the derivative of $${mid}$ is always just $${mid}$. Then the $${mid}$'s cancel.` }
        : { label, explanation: `Multiply by the middle fraction too: the power rule on $${mid}$ with the inside as the variable gives $${tc.n}\\left(${P(tc.g)}\\right)^{${tc.n - 1}}$.` }
  }
}

function buildTriple(tc: TripleCase, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, g, n } = tc
  const gp = pderiv(g)
  const mid = middleOf(tc)
  const fLatex = tc.kind === 'exp' ? `\\log_{${b}} ${mid}` : `\\log_{${b}}${mid}`
  // in the stem's sentence, plain brackets so it can wrap after the + or − (as logInline)
  const stemLatex = tc.kind === 'exp' ? fLatex : `\\log_{${b}}(${P(g)})^{${n}}`
  const inner = P(g)
  let answer: ExpressionAnswer
  let wrongs: Wrong<TripleMistake>[]
  let second: string
  let line2: string
  let finalText: string
  let finalMath: string
  let symF: string
  let symAns: string
  if (tc.kind === 'exp') {
    answer = expressionAnswer(`\\frac{${P(gp)}}{\\ln ${b}}`, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: [0.3, 1.3] })
    wrongs = [
      { id: 'forgot-ln-b', latex: P(gp) },
      { id: 'stopped-early', latex: `\\frac{1}{\\ln ${b}}` },
      { id: 'forgot-middle', latex: `\\frac{${P(gp)}}{e^{${inner}}\\ln ${b}}` },
    ]
    second = `Second: the derivative of $${mid}$ is always just $${mid}$.`
    line2 = `= \\frac{1}{${mid}\\ln ${b}}\\cdot ${mid}\\cdot ${brP(gp)}`
    finalText = `The $${mid}$'s cancel out.`
    finalMath = `\\therefore \\frac{dy}{dx} = \\frac{${P(gp)}}{\\ln ${b}}`
    symF = `log(exp(${sym(g)}))/log(${b})`
    symAns = `(${sym(gp)})/log(${b})`
  } else {
    const p = leadOf(g)
    answer = expressionAnswer(`\\frac{${n * p}}{\\left(${inner}\\right)\\ln ${b}}`, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: positiveRange(g) })
    wrongs = [
      { id: 'forgot-ln-b', latex: `\\frac{${n * p}}{${inner}}` },
      { id: 'stopped-early', latex: `\\frac{${n}}{\\left(${inner}\\right)\\ln ${b}}` },
      { id: 'forgot-middle', latex: `\\frac{${p}}{\\left(${inner}\\right)^{${n}}\\ln ${b}}` },
    ]
    const lower = `\\left(${inner}\\right)${n - 1 === 1 ? '' : `^{${n - 1}}`}`
    second = `Second: the power rule on $${mid}$ with the inside as the variable, $${n}${lower}$.`
    line2 = `= \\frac{1}{${mid}\\ln ${b}}\\cdot ${n}${lower}\\cdot ${p}`
    finalText = `Multiply, and cancel $${lower}$ from the top and the bottom.`
    finalMath = `\\therefore \\frac{dy}{dx} = \\frac{${n * p}}{\\left(${inner}\\right)\\ln ${b}}`
    symF = `log((${sym(g)})**${n})/log(${b})`
    symAns = `${n * p}/((${sym(g)})*log(${b}))`
  }
  const part = exprPart<TripleMistake>('a', 'Find $\\frac{dy}{dx}$.', answer, wrongs, (id) => tripleInfo(id, tc), [
    {
      text: `There's a lot going on here, so use Leibniz notation. Three functions: the log; inside it, $${mid}$; inside that, $${inner}$.`,
      math: `\\frac{dy}{dx} = \\frac{d\\left(${fLatex}\\right)}{d\\left(${mid}\\right)}\\cdot\\frac{d\\left(${mid}\\right)}{d\\left(${inner}\\right)}\\cdot\\frac{d\\left(${inner}\\right)}{dx}`,
    },
    {
      text: `First: $\\frac{1}{${mid}\\ln ${b}}$; the $\\ln ${b}$ is there because the base is $${b}$. ${second} Third: the power rule on $${inner}$ gives $${P(gp)}$.`,
      math: line2,
    },
    { text: finalText, math: finalMath },
  ])
  return makeProblem(TRIPLE_ID, opts, {
    stem: `Differentiate $y = ${stemLatex}$.`,
    tip: typeLn(b),
    parts: [part],
    hint: 'Three fractions: the log (one over its inside times $\\ln$ of the base), then the middle function, then the power rule on the innermost one.',
    video: videoFor(opts.targetMisconception, { t: T.ex4, label: 'Example 4: log₇ of e to the x⁵' }),
    estSeconds: d === 1 ? 110 : d === 2 ? 130 : 155,
    category: 'KU',
    marks: 3,
    meta: { var: 'x', positive: true, f: symF, answer: symAns },
  })
}

const TRIPLE_FALLBACK: Record<Difficulty, TripleCase> = {
  1: { b: 3, kind: 'exp', g: [2, 0, 0, 0], n: 1 },
  2: { b: 6, kind: 'exp', g: [3, 0, 0, 0, -4], n: 1 },
  3: { b: 5, kind: 'power', g: [3, 2], n: 4 },
}

/** log₇(e^(x⁵)) (board), log₇(4x + 1)³ (Day 4 d), log₆(9x − 5)⁴ (another class test). */
const isListedTriple = (tc: TripleCase): boolean =>
  (tc.kind === 'exp' && tc.b === 7 && pequal(tc.g, mono(1, 5))) ||
  (tc.kind === 'power' && ((tc.b === 7 && pequal(tc.g, [4, 1]) && tc.n === 3) || (tc.b === 6 && pequal(tc.g, [9, -5]) && tc.n === 4)))

function generateTriple(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(() => tripleCase(rng, d), (tc) => buildTriple(tc, opts), { ok: (tc) => !isListedTriple(tc) && (tc.kind === 'exp' || contentOf(tc.g) === 1), fallback: TRIPLE_FALLBACK[d] })
}

const tripleChain: Skill = {
  id: TRIPLE_ID,
  title: 'A triple chain rule with logₐ',
  description: 'Differentiate logₐ(e^g) or logₐ((px + q)ⁿ) with three Leibniz fractions, then cancel.',
  lessonId: LESSON_ID,
  misconceptionIds: [...TRIPLE_MISTAKES],
  generate: generateTriple,
}

// ---------------------------------------------------------------------------
// Skill 5: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.log-b.error-analysis'
const EA_ERRORS = ['forgot-ln-b', 'ln-on-top', 'forgot-inner', 'constant-kept', 'product-of-derivatives', 'minus-sign'] as const
type EaError = (typeof EA_ERRORS)[number]
const CHAIN_ERRORS: readonly EaError[] = ['forgot-ln-b', 'ln-on-top', 'forgot-inner', 'constant-kept']
const PRODUCT_ERRORS: readonly EaError[] = ['product-of-derivatives', 'minus-sign', 'forgot-ln-b']

const EA_DEFAULTS: Record<Difficulty, readonly EaError[]> = {
  1: ['forgot-ln-b', 'ln-on-top', 'forgot-inner'],
  2: ['constant-kept', 'forgot-inner', 'ln-on-top'],
  3: ['product-of-derivatives', 'minus-sign', 'forgot-ln-b'],
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

function eaDiagnosis(id: EaError, base: number): { right: string; claim: string } {
  switch (id) {
    case 'forgot-ln-b':
      return { right: `The factor $\\ln ${base}$ is missing from the bottom: the base is $${base}$.`, claim: `There should be no $\\ln ${base}$: the derivative of a log is just one over the inside.` }
    case 'ln-on-top':
      return { right: `The $\\ln ${base}$ belongs on the bottom, next to the inside, not on top.`, claim: `The $\\ln ${base}$ should be multiplied on top.` }
    case 'forgot-inner':
      return { right: 'The chain rule step is missing: multiply by the derivative of the inside.', claim: 'The derivative of the inside should not be multiplied in.' }
    case 'constant-kept':
      return { right: 'The constant in the inside should go to $0$ in its derivative.', claim: 'A constant in the inside keeps its value when you differentiate.' }
    case 'product-of-derivatives':
      return { right: 'This is a product: use the derivative of the first times the second, plus the first times the derivative of the second.', claim: 'The derivative of a product is the two derivatives multiplied together.' }
    case 'minus-sign':
      return { right: 'The product rule adds the two products; there should be a plus, not a minus.', claim: 'The product rule subtracts the second product from the first.' }
  }
}

interface EaCase {
  kind: 'chain' | 'product'
  chain: ChainCase
  prod: ProductCase
  error: EaError
}

function eaLines(ec: EaCase): { lines: string[]; wrongLine: string; fixedLine: string; wrongLatex: string } {
  if (ec.kind === 'chain') {
    const { b, g } = ec.chain
    const gp = pderiv(g)
    const setup = setupLines(logOf(b, g), P(g)).right
    const shown: Record<string, string> = {
      'forgot-ln-b': `\\frac{1}{${brP(g)}}\\cdot\\left(${P(gp)}\\right)`,
      'ln-on-top': `\\frac{\\ln ${b}}{${brP(g)}}\\cdot\\left(${P(gp)}\\right)`,
      'forgot-inner': `\\frac{1}{${denOf(g, b)}}`,
      'constant-kept': `\\frac{1}{${denOf(g, b)}}\\cdot\\left(${P(padd(gp, [constOf(g)]))}\\right)`,
    }
    const w = shown[ec.error] as string
    return { lines: [setup, `= ${w}`], wrongLine: `= ${w}`, fixedLine: `= \\frac{1}{${denOf(g, b)}}\\cdot\\left(${P(gp)}\\right)`, wrongLatex: w }
  }
  const pc = ec.prod
  const lg = logKx(pc)
  const fp = P(mono(pc.n, pc.n - 1))
  const first = firstOf(pc)
  const kxd = pc.k === 1 ? `\\frac{1}{x\\ln ${pc.b}}` : `\\frac{1}{${pc.k}x\\ln ${pc.b}}\\cdot ${pc.k}`
  const shown: Record<string, string> = {
    'product-of-derivatives': `${fp}\\left(${kxd}\\right)`,
    'minus-sign': `${fp}\\cdot ${lg} - ${first}\\left(${kxd}\\right)`,
    'forgot-ln-b': `${fp}\\cdot ${lg} + ${first}\\left(${pc.k === 1 ? '\\frac{1}{x}' : `\\frac{1}{${pc.k}x}\\cdot ${pc.k}`}\\right)`,
  }
  const w = shown[ec.error] as string
  return { lines: [`y' = ${w}`], wrongLine: `y' = ${w}`, fixedLine: `y' = ${fp}\\cdot ${lg} + ${first}\\left(${kxd}\\right)`, wrongLatex: w }
}

function eaCase(rng: Rng, d: Difficulty, target: EaError | undefined): EaCase {
  const error = target ?? rng.pick(EA_DEFAULTS[d])
  const kind = error === 'product-of-derivatives' || error === 'minus-sign' || (d === 3 && error === 'forgot-ln-b') ? 'product' : 'chain'
  const chainD: Difficulty = d === 3 ? 2 : d
  const b = rng.pick(BASES)
  const prod: ProductCase = { exp: false, n: rng.pick([2, 3, 4]), b, k: rng.pick([1, 2, 3, 5]) }
  return { kind, chain: chainCase(rng, chainD, error === 'constant-kept'), prod, error }
}

function buildEa(ec: EaCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const sw = eaLines(ec)
  const errors = ec.kind === 'chain' ? CHAIN_ERRORS.filter((id) => id !== 'constant-kept' || constOf(ec.chain.g) !== 0) : PRODUCT_ERRORS
  const base = ec.kind === 'chain' ? ec.chain.b : ec.prod.b
  const claims = rng.shuffle(errors.filter((id) => id !== ec.error)).slice(0, 2)
  const diag = (id: EaError) => eaDiagnosis(id, base)
  const infoFor = (id: EaError): MisconceptionInfo =>
    ec.kind === 'chain' ? chainInfo(id as ChainMistake, ec.chain) : productInfo(id as ProductMistake, ec.prod)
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
          ec.kind === 'chain'
            ? 'Check each factor against the rule: one over the inside times $\\ln$ of the base, multiplied by the derivative of the inside (a constant in it goes to $0$). This line is wrong:'
            : 'Check the line against the product rule: the derivative of the first times the second, plus the first times the derivative of the second. This line is wrong:',
        math: sw.wrongLine,
      },
      { text: 'It should be:', math: sw.fixedLine },
      { text: `$\\therefore$ ${diag(ec.error).right}` },
    ],
  }
  const keep = new Set<string>(errors)
  let partB: ProblemPart
  let fLatex: string
  let meta: Record<string, string | number | boolean>
  if (ec.kind === 'chain') {
    const p = buildChain(ec.chain, rng, opts)
    const pb = p.parts[1] as ProblemPart
    partB = { ...pb, prompt: 'Find the correct $\\frac{dy}{dx}$.', misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = logInline(ec.chain.b, ec.chain.g)
    meta = { var: 'x', positive: true, f: String(p.meta?.f), answer: String(p.meta?.answer), error: ec.error, shown_wrong: sw.wrongLatex }
  } else {
    const p = buildProduct(ec.prod, rng, opts)
    const pa = p.parts[0] as ProblemPart
    partB = { ...pa, id: 'b', prompt: "Find the correct $y'$.", misconceptions: pa.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = `${firstOf(ec.prod)}${logKx(ec.prod)}`
    meta = { var: 'x', positive: true, f: String(p.meta?.f), answer: String(p.meta?.answer), error: ec.error, shown_wrong: sw.wrongLatex }
  }
  const work = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $y = ${fLatex}$. Here is their work:\n\n${work}`,
    tip: typeLn(base),
    parts: [partA, partB],
    hint: ec.kind === 'chain' ? 'Check the bottom (the inside times $\\ln$ of the base) and the derivative of the inside.' : "Check the product rule, and $(\\log_{a} b)' = \\frac{1}{b\\ln a}\\cdot b'$.",
    video: videoFor(ec.error, { t: T.ex2, label: 'Example 2: one over the inside times ln 3, times the inside’s derivative' }),
    estSeconds: d === 1 ? 140 : d === 2 ? 160 : 185,
    category: 'TH',
    marks: 3,
    meta,
  })
}

const EA_FALLBACK = (d: Difficulty, error: EaError): EaCase => ({
  kind: error === 'product-of-derivatives' || error === 'minus-sign' || (d === 3 && error === 'forgot-ln-b') ? 'product' : 'chain',
  chain: d === 1 ? CHAIN_FALLBACK[1] : CHAIN_FALLBACK[2],
  prod: { exp: false, n: 4, b: 3, k: 2 },
  error,
})

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, EA_ERRORS)
  let error: EaError = target ?? 'forgot-ln-b'
  return firstSound(
    () => {
      const ec = eaCase(rng, d, target)
      error = ec.error
      return ec
    },
    (ec) => buildEa(ec, rng, opts),
    {
      ok: (ec) =>
        ec.kind === 'chain'
          ? degOf(ec.chain.g) >= 2 && !isListedLog(ec.chain.b, ec.chain.g) && (ec.error !== 'constant-kept' || constOf(ec.chain.g) !== 0)
          : !isListedProduct(ec.prod),
      fallback: EA_FALLBACK(d, target ?? error),
    },
  )
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake: a missing or misplaced ln a, a missing chain-rule factor, a constant kept, or a product-rule slip.',
  lessonId: LESSON_ID,
  misconceptionIds: [...EA_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const logBSkills: Skill[] = [rule, chain, productNaturalLogs, tripleChain, errorAnalysis]

/** Skill ids, for the lesson file. */
export const LOG_B_SKILL_IDS = {
  rule: RULE_ID,
  chain: CHAIN_ID,
  productNaturalLogs: PRODUCT_ID,
  tripleChain: TRIPLE_ID,
  errorAnalysis: EA_ID,
} as const
