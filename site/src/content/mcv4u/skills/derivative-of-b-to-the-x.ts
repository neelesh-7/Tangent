/**
 * Skills for the lesson in ../lessons/derivative-of-b-to-the-x.ts ("Derivative of the Exponential
 * Function aˣ"). Every solution follows the teacher's method in the video (media/analysis/IMG_7726_230MB.json
 * and IMG_7726_323MB.json):
 *
 *   y = aˣ  →  y′ = aˣ · ln a    "the derivative is going to be a to the x, multiplied by a factor.
 *                                 This factor is ln a, or ln whatever number you have"
 *   a^(g(x)): Leibniz notation, "our chain rule":
 *       dy/dx = d(a^g)/d(g) · d(g)/dx = a^g · ln a · g′      (a constant in g "goes to 0"),
 *       then "keep the ln a in front" and write it with brackets: ln a (a^g)(g′)
 *   xⁿ · aˣ: "our product rule": the first function's derivative times the second function, plus the
 *       first function times the second function's derivative; then, "if we want", factor out xⁿ⁻¹·aˣ
 *   a^(ln g(x)): Leibniz with three fractions ("a triple chain rule"): keep a^(ln g) times ln a, then
 *       1/g ("that's what happened when we take the derivative of ln"), then g′ by the power rule,
 *       multiply them together and reduce.
 *
 * Worksheets (docs/curriculum/unit-3-logarithmic.md, Day 3, and the Unit 3 tests): bˣ and b^(linear)
 * one-liners ("Differentiate. Simplify final answers."), b^(polynomial) by the chain rule, b^(ln x) and
 * b^(ln x²), and a product with bˣ. Their own functions and his four board examples are never asked
 * (`isListed`). The test's "composition of functions" layout is not in this video, so every chain item
 * is solved in his Leibniz layout. ln-only items (3ˣ ln x), tangents, f′(a), implicit and second
 * derivatives wait for their videos.
 *
 * Answers are checked by numeric equivalence, so every equivalent form is accepted. Answer LaTeX always
 * ends a constant `\ln b` with `\cdot` (the parser reads `\ln 3\left(…\right)` as ln(3(…))), worked lines
 * put it in its own brackets, and every generated part must get the checker's verdict before it is used
 * (`soundPart` in engine/sound.ts, which reads the generated LaTeX without loading the checker).
 */
import { choiceShuffle, generateUntil, numParen, poly } from '../../../engine/fmt'
import { soundPart } from '../../../engine/sound'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u3.derivative-of-b-to-the-x'

/**
 * Final-video seconds for each step, from media/edl/derivative-of-a-to-the-x.render.json
 * (final = final_start + (t − in)), checked against the captions and frame grabs.
 */
const T = {
  /** "If you guys do not know the property for when y equals a to the x" (src 2.06) */
  rule: 9.3,
  /** "now the only difference is ... the derivative is going to be a to the x, multiplied by a factor" (src 29.44) */
  factor: 21.9,
  /** Example 1: "So here, if we have y equals 5 to the x" (src 40.08) */
  ex1: 32.5,
  /** Example 2: "let's do this with Leibniz notation" (src 53.35) */
  ex2: 45.8,
  /** "then if we do dy over dx, here it would be d of 3 to the 2x squared minus 7, all over d of 2x squared minus 7" (src 63.91) */
  leibniz: 56.3,
  /** "multiplied by d of 2x squared minus 7 over dx, our chain rule" (src 79.09) */
  chainRule: 71.5,
  /** "Here we will get 3 to the 2x squared minus 7 multiplied by ln of 3 multiplied by 4x" (src 93.98) */
  ex2Result: 86.4,
  /** "the negative 7 is a constant, so it goes to 0" (src 103.68) */
  constant: 96.1,
  /** "you could keep it like that, or you could write it just with brackets" (src 107.95) */
  brackets: 100.4,
  /** Example 3: "On to our third example" (src 0.24, IMG_7726_323MB) */
  ex3: 115.2,
  /** "our product rule tells us when we have two functions multiplied together" (src 7.14) */
  productRule: 122.1,
  /** "if we want to factor out x 2 to the power of x" (src 26.40) */
  factorOut: 141.3,
  /** Example 4: "let's do y equals 8 to the power of ln 2x to the power of 3" (src 48.02) */
  ex4: 162.9,
  /** "So dy over dx here will be d of 8 to the ln of 2x cubed all over d of ln of 2x cubed" (src 58.50) */
  ex4Leibniz: 173.4,
  /** "We have a triple chain rule" (src 97.12) */
  tripleChain: 212.0,
  /** "for our first one here ... keep this 8 to the ln 2x cubed multiplied by ln of 8" (src 100.25) */
  ex4First: 215.2,
  /** "for our second term we will have just 1 over 2x cubed because that's what happened when we take the derivative of ln" (src 109.97) */
  ex4Ln: 224.9,
  /** "and then for our third ... the power rule on x cubed which is 6x squared" (src 120.56) */
  ex4Power: 235.5,
  /** "multiplying all of these together we can do some reducing" (src 129.50) */
  ex4Reduce: 244.4,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

/**
 * The screen-only tip (Problem.tip, never printed) on how to type a constant log, naming every base the
 * parts use: "Type $\ln 3$ as $\ln(3)$ and $\ln 7$ as $\ln(7)$." In brackets the number can't run into
 * what the box puts after it (`\ln 77^{x}` is ln of 77ˣ).
 */
export function typeLn(...bases: number[]): string {
  const each = [...new Set(bases)].map((b) => `$\\ln ${b}$ as $\\ln(${b})$`)
  const list = each.length > 1 ? `${each.slice(0, -1).join(', ')} and ${each.at(-1) as string}` : (each[0] ?? '')
  return `Type ${list}.`
}

// ---------------------------------------------------------------------------
// Integer polynomials (coefficients high power -> low), shared with ./derivative-of-log-b.ts
// ---------------------------------------------------------------------------

export type Poly = number[]

export function norm(p: readonly number[]): Poly {
  let i = 0
  while (i < p.length - 1 && p[i] === 0) i++
  const out = p.slice(i).map((c) => c + 0)
  return out.length > 0 ? out : [0]
}

const pad = (p: Poly, n: number): number[] => [...new Array<number>(n - p.length).fill(0), ...p]

export function padd(p: Poly, q: Poly): Poly {
  const n = Math.max(p.length, q.length)
  const a = pad(p, n)
  const b = pad(q, n)
  return norm(a.map((c, i) => c + (b[i] as number)))
}

export const pscale = (p: Poly, k: number): Poly => norm(p.map((c) => c * k))

export function pderiv(p: Poly): Poly {
  const deg = p.length - 1
  if (deg < 1) return [0]
  return norm(p.slice(0, -1).map((c, i) => c * (deg - i)))
}

export const pequal = (p: Poly, q: Poly): boolean => {
  const n = Math.max(p.length, q.length)
  const a = pad(norm(p), n)
  const b = pad(norm(q), n)
  return a.every((c, i) => c === b[i])
}

export const termCount = (p: Poly): number => p.filter((c) => c !== 0).length
/** constant term */
export const constOf = (p: Poly): number => p[p.length - 1] as number
/** leading coefficient */
export const leadOf = (p: Poly): number => norm(p)[0] as number
export const degOf = (p: Poly): number => norm(p).length - 1
/** xⁿ with coefficient c, as a coefficient list */
export const mono = (c: number, n: number): Poly => [c, ...new Array<number>(n).fill(0)]
export const evalP = (p: Poly, x: number): number => p.reduce((acc, c) => acc * x + c, 0)

/** LaTeX of a polynomial: "2x^{2} - 7". */
export const P = (p: Poly): string => poly(p)
/** "(2x^{2} - 7)" for a sum or a leading minus, "4x" otherwise. */
export const brP = (p: Poly): string => (termCount(p) > 1 || leadOf(p) < 0 ? `\\left(${P(p)}\\right)` : P(p))

/** SymPy/JS syntax: [2, 0, -7] → "2*x**2 - 7" (never a bare "-x**2", which JS rejects). */
export function sym(p: Poly): string {
  const q = norm(p)
  const deg = q.length - 1
  const parts: string[] = []
  q.forEach((c, i) => {
    if (c === 0) return
    const k = deg - i
    const abs = Math.abs(c)
    const xs = k === 0 ? '' : k === 1 ? 'x' : `x**${k}`
    const m = k === 0 ? String(abs) : abs === 1 ? xs : `${abs}*${xs}`
    if (parts.length === 0) parts.push(c < 0 ? (k > 0 && abs === 1 ? `-1*${xs}` : `-${m}`) : m)
    else parts.push(c < 0 ? `- ${m}` : `+ ${m}`)
  })
  return parts.length > 0 ? parts.join(' ') : '0'
}

// ---------------------------------------------------------------------------
// Building and checking parts
// ---------------------------------------------------------------------------

export interface Wrong<Id extends string> {
  id: Id
  latex: string
}

/** An expression part whose misconceptions carry these wrong answers (same prefix and sample range). */
export function exprPart<Id extends string>(
  id: string,
  prompt: string,
  answer: ExpressionAnswer,
  wrongs: readonly Wrong<Id>[],
  info: (id: Id) => MisconceptionInfo,
  steps: SolutionStep[],
): ProblemPart {
  return {
    id,
    prompt,
    answer,
    misconceptions: wrongs.map((w) => misconception(w.id, info(w.id), { ...answer, latex: w.latex })),
    steps,
  }
}

/**
 * Build candidates until every part is sound: the checker accepts the right answer and matches every
 * wrong answer to its own misconception (what src/engine/skills.contract.test.ts checks), so an instance
 * where two mistakes give the same answer, or a mistake gives the right one, is skipped. The
 * hand-checked fallback is used after `attempts`.
 */
export function firstSound<C>(make: () => C, build: (c: C) => Problem, opts: { ok?: (c: C) => boolean; fallback: C; attempts?: number }): Problem {
  let found: Problem | null = null
  generateUntil(
    make,
    (c) => {
      if (opts.ok && !opts.ok(c)) return false
      const p = build(c)
      if (!p.parts.every(soundPart)) return false
      found = p
      return true
    },
    { attempts: opts.attempts ?? 60, fallback: () => opts.fallback },
  )
  return found ?? build(opts.fallback)
}

/** The target if it belongs to `ids`. */
export function targetOf<Id extends string>(opts: GenerateOptions, ids: readonly Id[]): Id | undefined {
  const t = opts.targetMisconception
  return t && (ids as readonly string[]).includes(t) ? (t as Id) : undefined
}

// ---------------------------------------------------------------------------
// Exponentials b^(g(x))
// ---------------------------------------------------------------------------

const X: Poly = [1, 0]

/** "7^{3x + 1}" */
const pw = (b: number, g: Poly): string => `${b}^{${P(g)}}`
/** "7**(3*x + 1)" */
const symPw = (b: number, g: Poly): string => `${b}**(${sym(g)})`

/** Bases used in practice: whole numbers 2–9 (10 is left out: log 10 = 1 would hide a mistake). */
export const BASES = [2, 3, 4, 5, 6, 7, 8, 9] as const

/**
 * Functions from the video's board and the class's Day 3 handout and Unit 3 tests (and the parallels in
 * our notes), never asked as they are: exponentials b^(g) as [b, g].
 */
const LISTED_EXP: readonly [number, Poly][] = [
  [5, X], // video Example 1
  [3, [2, 0, -7]], // video Example 2
  [6, X], // Day 3 a)
  [8, [2, -3]], // Day 3 b)
  [2, [1, 0, 0, 0]], // Day 3 c)
  [7, [5, 0, 7, 0]], // Day 3 #2
  [6, [3, -4]], // test Q2d
  [11, [3, -1]], // test Q3
  [5, [2, 1]], // parallel in our notes
  [9, [4, 3]], // parallel in our notes
]
/** b^g and c^h are the same function (2^(6x − 9) is 8^(2x − 3)) when g·ln b = h·ln c everywhere. */
const sameExp = (b: number, g: Poly, c: number, h: Poly): boolean =>
  [0.3, 0.7, 1.1, 1.6, 2.3].every((x) => Math.abs(evalP(g, x) * Math.log(b) - evalP(h, x) * Math.log(c)) < 1e-9)
export const isListedExp = (b: number, g: Poly): boolean => LISTED_EXP.some(([lb, lg]) => sameExp(b, g, lb, lg))

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

type MistakeId =
  | 'power-rule'
  | 'no-ln'
  | 'log-10'
  | 'forgot-inner'
  | 'constant-kept'
  | 'leibniz-dx-first'
  | 'leibniz-one-factor'
  | 'leibniz-upside-down'
  | 'product-of-derivatives'
  | 'minus-sign'
  | 'factor-dropped-x'
  | 'factor-too-much'
  | 'factor-lost-n'
  | 'no-ln-b'
  | 'stopped-early'
  | 'forgot-middle'

const LABELS: Record<MistakeId, string> = {
  'power-rule': 'Used the power rule on an exponential',
  'no-ln': 'Left out the $\\ln$ factor',
  'log-10': 'Wrote $\\log$ instead of $\\ln$',
  'forgot-inner': 'Forgot the derivative of the inside',
  'constant-kept': "A constant in the power didn't go to $0$",
  'leibniz-dx-first': 'First fraction over $dx$ instead of the inside',
  'leibniz-one-factor': 'Left out the second fraction of the chain rule',
  'leibniz-upside-down': 'First fraction upside down',
  'product-of-derivatives': 'Multiplied the two derivatives',
  'minus-sign': 'Used a minus in the product rule',
  'factor-dropped-x': 'Lost the $x$ when factoring',
  'factor-too-much': 'Factored out more than both terms share',
  'factor-lost-n': 'Wrong number left in the bracket',
  'no-ln-b': 'Left out the $\\ln$ of the base',
  'stopped-early': 'Stopped before the last fraction',
  'forgot-middle': 'Skipped the derivative of $\\ln$',
}

/** Where to send a student who made this mistake. */
const MISTAKE_VIDEO: Record<MistakeId, { t: number; label: string }> = {
  'power-rule': { t: T.factor, label: 'a^x is multiplied by a factor, ln a' },
  'no-ln': { t: T.factor, label: 'Multiplied by a factor: ln a' },
  'log-10': { t: T.rule, label: "y = a^x gives y' = a^x ln a" },
  'forgot-inner': { t: T.chainRule, label: 'Multiplied by d(inside)/dx: our chain rule' },
  'constant-kept': { t: T.constant, label: 'The −7 is a constant, so it goes to 0' },
  'leibniz-dx-first': { t: T.leibniz, label: 'd of the whole thing over d of the inside' },
  'leibniz-one-factor': { t: T.chainRule, label: 'Multiplied by d(inside)/dx: our chain rule' },
  'leibniz-upside-down': { t: T.leibniz, label: 'd of the whole thing over d of the inside' },
  'product-of-derivatives': { t: T.productRule, label: 'Our product rule' },
  'minus-sign': { t: T.productRule, label: 'Our product rule: a plus between the two products' },
  'factor-dropped-x': { t: T.factorOut, label: 'Factor out x times 2 to the x' },
  'factor-too-much': { t: T.factorOut, label: 'Factor out x times 2 to the x' },
  'factor-lost-n': { t: T.factorOut, label: 'Factor out x times 2 to the x' },
  'no-ln-b': { t: T.ex4First, label: 'Keep 8 to the ln 2x³, multiplied by ln 8' },
  'stopped-early': { t: T.ex4Power, label: 'The third fraction: the power rule on 2x³' },
  'forgot-middle': { t: T.ex4Ln, label: '1 over 2x³: the derivative of ln' },
}

function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

// ---------------------------------------------------------------------------
// Skill 1: the rule, bˣ and b^(kx + m) (Example 1; Day 3 a, b; test Q2d, Q3)
// ---------------------------------------------------------------------------

const RULE_ID = 'mcv4u.b-to-the-x.rule'
const RULE_MISTAKES = ['power-rule', 'no-ln', 'log-10', 'forgot-inner'] as const
type RuleMistake = (typeof RULE_MISTAKES)[number]

interface RuleCase {
  /** part (a): y = bˣ */
  b: number
  /** part (b): f(x) = c^(kx + m) */
  c: number
  g: Poly
}

function ruleCase(rng: Rng, d: Difficulty): RuleCase {
  const b = rng.pick([2, 3, 4, 7, 8, 9])
  const c = rng.pick(BASES.filter((v) => v !== b))
  if (d === 1) return { b, c, g: [rng.pick([2, 3]), rng.int(1, 5)] }
  if (d === 2) return { b, c, g: [rng.pick([2, 3, 4, 5]), rng.nonZeroInt(-7, 7)] }
  return { b, c, g: [rng.pick([-2, -3, -4, 4, 5, 6]), rng.nonZeroInt(-9, 9)] }
}

function ruleInfo(id: RuleMistake, part: 'a' | 'b', rc: RuleCase): MisconceptionInfo {
  const label = LABELS[id]
  const k = leadOf(rc.g)
  switch (id) {
    case 'power-rule':
      return part === 'a'
        ? {
            label,
            explanation: `The power rule is for $x^{n}$, where the variable is the base. In $${rc.b}^{x}$ the variable is the power, so the rule is $a^{x}$ multiplied by a factor, $\\ln a$: $y' = ${rc.b}^{x}\\ln ${rc.b}$.`,
          }
        : {
            label,
            explanation: `The variable is in the power, so this is not the power rule. Keep $${pw(rc.c, rc.g)}$, multiply by the factor $\\ln ${rc.c}$, then by the derivative of the inside, $${k}$.`,
          }
    case 'no-ln':
      return part === 'a'
        ? { label, explanation: `For $a^{x}$ the derivative is $a^{x}$ multiplied by a factor, $\\ln a$ ("ln whatever number you have"): $y' = ${rc.b}^{x}\\ln ${rc.b}$.` }
        : { label, explanation: `Multiply by the factor $\\ln ${rc.c}$ as well as the inside's derivative: $${pw(rc.c, rc.g)}\\cdot\\ln ${rc.c}\\cdot ${numParen(k)}$.` }
    case 'log-10':
      return { label, explanation: `The factor is $\\ln ${rc.b}$, the natural log (log base $e$). $\\log ${rc.b}$ means base 10, a different number.` }
    case 'forgot-inner':
      return {
        label,
        explanation: `The power is $${P(rc.g)}$, not just $x$, so use the chain rule: multiply by $\\frac{d(${P(rc.g)})}{dx} = ${k}$ too.`,
      }
  }
}

function buildRule(rc: RuleCase, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, c, g } = rc
  const k = leadOf(g)
  const m = constOf(g)
  const gm1 = padd(g, [-1])
  const aAns = expressionAnswer(`${b}^{x}\\ln ${b}`, { prefixLatex: "y' =" })
  const partA = exprPart<RuleMistake>(
    'a',
    `$y = ${b}^{x}$`,
    aAns,
    [
      { id: 'power-rule', latex: `x\\cdot ${b}^{x-1}` },
      { id: 'no-ln', latex: `${b}^{x}` },
      { id: 'log-10', latex: `${b}^{x}\\log ${b}` },
    ],
    (id) => ruleInfo(id, 'a', rc),
    [
      {
        text: `The rule for $y = a^{x}$: the derivative is $a^{x}$ multiplied by a factor, $\\ln a$ ("ln whatever number you have"). Here $a = ${b}$.`,
        math: `\\therefore y' = ${b}^{x}\\ln ${b}`,
      },
    ],
  )
  const bAns = expressionAnswer(`${k}\\ln ${c}\\cdot ${pw(c, g)}`, { prefixLatex: "f'(x) =", sampleRange: [-2, 2] })
  const inner = P(g)
  const partB = exprPart<RuleMistake>(
    'b',
    `$f(x) = ${pw(c, g)}$`,
    bAns,
    [
      { id: 'forgot-inner', latex: `${pw(c, g)}\\ln ${c}` },
      { id: 'no-ln', latex: `${k}\\cdot ${pw(c, g)}` },
      { id: 'power-rule', latex: `${k}\\left(${inner}\\right)\\cdot ${pw(c, gm1)}` },
    ],
    (id) => ruleInfo(id, 'b', rc),
    [
      {
        text: `The power is a function of $x$, so use Leibniz notation, our chain rule. The inside is the power, $${inner}$.`,
        math: `f'(x) = \\frac{d\\left(${pw(c, g)}\\right)}{d\\left(${inner}\\right)}\\cdot\\frac{d\\left(${inner}\\right)}{dx}`,
      },
      {
        text: `The first fraction is the rule for $a^{x}$ with the inside as the variable: keep $${pw(c, g)}$ and multiply by $\\ln ${c}$. The second is the derivative of the inside, $${k}$: the $${m}$ is a constant, so it goes to $0$.`,
        math: `= ${pw(c, g)}\\cdot\\ln ${c}\\cdot ${numParen(k)}`,
      },
      { text: `Write the numbers in front, and the power in brackets.`, math: `\\therefore f'(x) = \\left(${k}\\ln ${c}\\right)\\left(${pw(c, g)}\\right)` },
    ],
  )
  return makeProblem(RULE_ID, opts, {
    stem: 'Differentiate. Simplify final answers.',
    tip: typeLn(b, c),
    parts: [partA, partB],
    hint: 'For $a^{x}$, keep $a^{x}$ and multiply by $\\ln a$. If the power is a function of $x$, also multiply by the derivative of the power (chain rule).',
    video: videoFor(opts.targetMisconception, { t: T.rule, label: "The rule: y = a^x gives y' = a^x ln a" }),
    estSeconds: d === 1 ? 80 : d === 2 ? 95 : 110,
    category: 'KU',
    marks: 2,
    meta: {
      var: 'x',
      f: `${b}**x ; ${symPw(c, g)}`,
      f_a: `${b}**x`,
      answer_a: `${b}**x*log(${b})`,
      f_b: symPw(c, g),
      answer_b: `${k}*log(${c})*${symPw(c, g)}`,
    },
  })
}

const RULE_FALLBACK: Record<Difficulty, RuleCase> = {
  1: { b: 3, c: 7, g: [2, 3] },
  2: { b: 4, c: 2, g: [5, -3] },
  3: { b: 9, c: 7, g: [-3, 4] },
}

function generateRule(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => ruleCase(rng, d),
    (rc) => buildRule(rc, opts),
    { ok: (rc) => !isListedExp(rc.b, X) && !isListedExp(rc.c, rc.g), fallback: RULE_FALLBACK[d] },
  )
}

const rule: Skill = {
  id: RULE_ID,
  title: 'The derivative of aˣ',
  description: 'Differentiate aˣ (keep aˣ, multiply by ln a) and a to a linear power (the chain rule as well).',
  lessonId: LESSON_ID,
  misconceptionIds: [...RULE_MISTAKES],
  generate: generateRule,
}

// ---------------------------------------------------------------------------
// Skill 2: b^(polynomial) in Leibniz notation (Example 2; Day 3 #2 and c; test Q3's type)
// ---------------------------------------------------------------------------

const CHAIN_ID = 'mcv4u.b-to-the-x.chain'
export const CHAIN_SETUP_MISTAKES = ['leibniz-dx-first', 'leibniz-one-factor', 'leibniz-upside-down'] as const
const CHAIN_MISTAKES = ['forgot-inner', 'no-ln', 'constant-kept', 'power-rule'] as const
export type ChainSetupMistake = (typeof CHAIN_SETUP_MISTAKES)[number]
type ChainMistake = (typeof CHAIN_MISTAKES)[number]

interface ChainCase {
  b: number
  g: Poly
}

/** Day 3's shapes: 2x² − 7 and x³ at difficulty 1, a full quadratic or 5x³ + 7x at 2, three terms with a cube at 3. */
function chainCase(rng: Rng, d: Difficulty, needConstant: boolean): ChainCase {
  const b = rng.pick(BASES)
  const r = needConstant ? rng.nonZeroInt(-9, 9) : rng.int(-9, 9)
  if (d === 1) {
    if (!needConstant && rng.bool(0.3)) return { b, g: mono(rng.pick([1, 2, 3]), rng.pick([3, 4])) }
    return { b, g: [rng.pick([2, 3, 4, 5]), 0, r === 0 ? rng.nonZeroInt(-9, 9) : r] }
  }
  if (d === 2) {
    if (!needConstant && rng.bool(0.35)) return { b, g: [rng.pick([1, 2, 3, 4, 5]), 0, rng.nonZeroInt(-7, 7), 0] }
    return { b, g: [rng.pick([1, 2, 3, 4]), rng.nonZeroInt(-6, 6), r] }
  }
  return { b, g: [rng.pick([1, 2, 3]), rng.pick([0, rng.nonZeroInt(-5, 5)]), rng.nonZeroInt(-6, 6), needConstant ? rng.nonZeroInt(-9, 9) : rng.int(-9, 9)] }
}

function chainInfo(id: ChainMistake, cc: ChainCase): MisconceptionInfo {
  const { b, g } = cc
  const gp = pderiv(g)
  const label = LABELS[id]
  switch (id) {
    case 'forgot-inner':
      return { label, explanation: `This is our chain rule: after $${pw(b, g)}\\cdot\\ln ${b}$, multiply by $\\frac{d(${P(g)})}{dx} = ${P(gp)}$.` }
    case 'no-ln':
      return { label, explanation: `The first fraction is $${pw(b, g)}$ multiplied by the factor $\\ln ${b}$. Keep the $\\ln ${b}$, then multiply by $${P(gp)}$.` }
    case 'constant-kept':
      return { label, explanation: `The $${constOf(g)}$ is a constant, so it goes to $0$: $\\frac{d(${P(g)})}{dx} = ${P(gp)}$.` }
    case 'power-rule':
      return { label, explanation: `The variable is in the power, so the power rule doesn't apply to $${b}$ to a power. Keep $${pw(b, g)}$ and multiply by $\\ln ${b}$, then by $${P(gp)}$.` }
  }
}

export function setupInfo(id: ChainSetupMistake, outer: string, inner: string): MisconceptionInfo {
  const label = LABELS[id]
  switch (id) {
    case 'leibniz-dx-first':
      return { label, explanation: `The first fraction is the whole function over $d$ of the inside: $\\frac{d\\left(${outer}\\right)}{d\\left(${inner}\\right)}$. Only the second fraction is over $dx$.` }
    case 'leibniz-one-factor':
      return { label, explanation: `Our chain rule has two fractions: the whole function over $d$ of the inside, multiplied by $\\frac{d\\left(${inner}\\right)}{dx}$.` }
    case 'leibniz-upside-down':
      return { label, explanation: `Put $d$ of the whole function on top and $d$ of the inside on the bottom: $\\frac{d\\left(${outer}\\right)}{d\\left(${inner}\\right)}$.` }
  }
}

/** The set-up lines a student might write (the first one is right). */
export function setupLines(outer: string, inner: string, lhs = '\\frac{dy}{dx}'): Record<'right' | ChainSetupMistake, string> {
  const dOuter = `d\\left(${outer}\\right)`
  const dInner = `d\\left(${inner}\\right)`
  return {
    right: `${lhs} = \\frac{${dOuter}}{${dInner}}\\cdot\\frac{${dInner}}{dx}`,
    'leibniz-dx-first': `${lhs} = \\frac{${dOuter}}{dx}\\cdot\\frac{${dInner}}{dx}`,
    'leibniz-one-factor': `${lhs} = \\frac{${dOuter}}{${dInner}}`,
    'leibniz-upside-down': `${lhs} = \\frac{${dInner}}{${dOuter}}\\cdot\\frac{${dInner}}{dx}`,
  }
}

function buildChain(cc: ChainCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, g } = cc
  const gp = pderiv(g)
  const r = constOf(g)
  const outer = pw(b, g)
  const inner = P(g)
  const lines = setupLines(outer, inner)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Which line sets up $\\frac{dy}{dx}$ in Leibniz notation?',
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [
        { label: `$${lines.right}$`, correct: true },
        ...CHAIN_SETUP_MISTAKES.map((id) => ({ label: `$${lines[id]}$`, misconceptionId: id })),
      ]),
    },
    misconceptions: CHAIN_SETUP_MISTAKES.map((id) => misconception(id, setupInfo(id, outer, inner))),
    steps: [
      {
        text: `The outside is $${b}$ to a power and the inside is the power, $${inner}$. Our chain rule: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$.`,
        math: `\\therefore ${lines.right}`,
      },
    ],
  }
  const wrongs: Wrong<ChainMistake>[] = [
    { id: 'forgot-inner', latex: `${outer}\\ln ${b}` },
    { id: 'no-ln', latex: `${brP(gp)}\\cdot ${outer}` },
    { id: 'power-rule', latex: `\\left(${inner}\\right)\\cdot ${pw(b, padd(g, [-1]))}\\cdot ${brP(gp)}` },
  ]
  if (r !== 0) wrongs.push({ id: 'constant-kept', latex: `${outer}\\cdot\\ln ${b}\\cdot\\left(${P(padd(gp, [r]))}\\right)` })
  const constantNote = r !== 0 ? ` the $${r}$ is a constant, so it goes to $0$.` : ''
  const partB = exprPart<ChainMistake>(
    'b',
    'Find $\\frac{dy}{dx}$.',
    expressionAnswer(`${outer}\\cdot\\ln ${b}\\cdot ${brP(gp)}`, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: [-1.5, 1.5] }),
    wrongs,
    (id) => chainInfo(id, cc),
    [
      { text: 'Our chain rule in Leibniz notation, from part (a).', math: lines.right },
      {
        text: `The first fraction: keep $${outer}$ and multiply by $\\ln ${b}$. The second: the power rule on the inside gives $${P(gp)}$;${constantNote || ' every term has an $x$, so nothing goes to $0$.'}`,
        math: `= ${outer}\\cdot\\ln ${b}\\cdot ${brP(gp)}`,
      },
      { text: `You could keep it like that, or write it with brackets: keep the $\\ln ${b}$ in front.`, math: `\\therefore \\frac{dy}{dx} = \\left(\\ln ${b}\\right)\\left(${outer}\\right)\\left(${P(gp)}\\right)` },
    ],
  )
  return makeProblem(CHAIN_ID, opts, {
    stem: `Differentiate $y = ${outer}$ using Leibniz notation.`,
    tip: typeLn(b),
    parts: [partA, partB],
    hint: `Leibniz: $\\frac{d(\\text{whole})}{d(\\text{inside})}\\cdot\\frac{d(\\text{inside})}{dx}$. The first fraction is $${b}$ to the power times $\\ln ${b}$; the second is the power rule on the power.`,
    video: videoFor(opts.targetMisconception, { t: T.ex2, label: "Example 2: Leibniz notation for 3^(2x² − 7)" }),
    estSeconds: d === 1 ? 120 : d === 2 ? 145 : 170,
    category: 'COM',
    marks: 3,
    meta: { var: 'x', f: symPw(b, g), answer: `${symPw(b, g)}*log(${b})*(${sym(gp)})`, part_b: `${symPw(b, g)}*log(${b})*(${sym(gp)})` },
  })
}

const CHAIN_FALLBACK: Record<Difficulty, ChainCase> = {
  1: { b: 4, g: [3, 0, -5] },
  2: { b: 6, g: [2, -3, 4] },
  3: { b: 2, g: [1, 0, -4, 3] },
}

function generateChain(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, CHAIN_MISTAKES)
  const needConstant = target === 'constant-kept'
  return firstSound(
    () => chainCase(rng, d, needConstant),
    (cc) => buildChain(cc, rng, opts),
    {
      // the inside needs an x² or higher term (a linear power is Skill 1), and |g'| stays small
      ok: (cc) => degOf(cc.g) >= 2 && !isListedExp(cc.b, cc.g) && Math.max(...cc.g.map(Math.abs)) <= 9 && (!needConstant || constOf(cc.g) !== 0),
      fallback: CHAIN_FALLBACK[d],
    },
  )
}

const chain: Skill = {
  id: CHAIN_ID,
  title: 'a to a power: Leibniz notation',
  description: 'Set up d(whole)/d(inside) · d(inside)/dx, then keep a to the power, multiply by ln a and by the derivative of the power.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CHAIN_SETUP_MISTAKES, ...CHAIN_MISTAKES],
  generate: generateChain,
}

// ---------------------------------------------------------------------------
// Skill 3: product rule, c·xⁿ·b^(kx) (Example 3; Day 3 f's type; the tests' "factored form")
// ---------------------------------------------------------------------------

const PRODUCT_ID = 'mcv4u.b-to-the-x.product'
const PRODUCT_MISTAKES = ['product-of-derivatives', 'no-ln', 'minus-sign', 'power-rule', 'forgot-inner'] as const
const FACTOR_MISTAKES = ['factor-dropped-x', 'factor-too-much', 'factor-lost-n'] as const
type ProductMistake = (typeof PRODUCT_MISTAKES)[number]
type FactorMistake = (typeof FACTOR_MISTAKES)[number]

interface ProductCase {
  /** number in front */
  c: number
  n: number
  b: number
  /** b^(kx); k = 1 is bˣ */
  k: number
}

function productCase(rng: Rng, d: Difficulty, target: ProductMistake | undefined): ProductCase {
  const b = rng.pick(BASES)
  if (d === 1 && target !== 'forgot-inner') return { c: 1, n: rng.pick([2, 3]), b, k: 1 }
  if (d === 2 && target !== 'forgot-inner') return rng.bool(0.5) ? { c: rng.pick([2, 3, 4, 5]), n: rng.pick([2, 3]), b, k: 1 } : { c: 1, n: rng.pick([4, 5]), b, k: 1 }
  return { c: rng.pick([1, 1, 2, 3]), n: rng.pick([2, 3, 4]), b, k: rng.pick([2, 3]) }
}

/** "x^{3}", "3x^{3}", "x" — the first function as written. */
const firstFn = (pc: ProductCase): string => P(mono(pc.c, pc.n))
const expFn = (pc: ProductCase): string => (pc.k === 1 ? `${pc.b}^{x}` : `${pc.b}^{${pc.k}x}`)

function productInfo(id: ProductMistake, pc: ProductCase): MisconceptionInfo {
  const label = LABELS[id]
  const e = expFn(pc)
  const first = firstFn(pc)
  const fp = P(mono(pc.c * pc.n, pc.n - 1))
  switch (id) {
    case 'product-of-derivatives':
      return { label, explanation: `The derivative of a product is not the two derivatives multiplied. Product rule: $${fp}\\cdot ${e}$ (first's derivative times the second) plus $${first}$ times the second's derivative.` }
    case 'no-ln':
      return { label, explanation: `The second function's derivative is $${e}$ multiplied by $\\ln ${pc.b}$${pc.k === 1 ? '' : ` and by ${pc.k}`}: keep the $\\ln ${pc.b}$ in the second product.` }
    case 'minus-sign':
      return { label, explanation: `Our product rule adds the two products: first's derivative times second, plus first times second's derivative. (A minus belongs to the quotient rule.)` }
    case 'power-rule':
      return { label, explanation: `Only $${first}$ uses the power rule. $${e}$ has the variable in the power: its derivative is $${e}\\ln ${pc.b}$${pc.k === 1 ? '' : ` times ${pc.k}`}.` }
    case 'forgot-inner':
      return { label, explanation: `The power is $${pc.k}x$, so the chain rule multiplies $${e}\\ln ${pc.b}$ by $${pc.k}$, the derivative of $${pc.k}x$.` }
  }
}

function factorInfo(id: FactorMistake, pc: ProductCase): MisconceptionInfo {
  const label = LABELS[id]
  const out = P(mono(pc.c, pc.n - 1))
  switch (id) {
    case 'factor-dropped-x':
      return { label, explanation: `Taking $${out}\\cdot ${expFn(pc)}$ out of the second term leaves $${pc.k === 1 ? '' : pc.k}x\\ln ${pc.b}$: one $x$ is left over from $x^{${pc.n}}$.` }
    case 'factor-too-much':
      return { label, explanation: `The first term only has $x^{${pc.n - 1}}$, so you can take out $x^{${pc.n - 1}}$, not $x^{${pc.n}}$.` }
    case 'factor-lost-n':
      return { label, explanation: `Taking $${out}\\cdot ${expFn(pc)}$ out of the first term, $${P(mono(pc.c * pc.n, pc.n - 1))}\\cdot ${expFn(pc)}$, leaves $${pc.n}$.` }
  }
}

function buildProduct(pc: ProductCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { c, n, b, k } = pc
  const e = expFn(pc)
  const first = firstFn(pc)
  const fpP = mono(c * n, n - 1)
  const fp = P(fpP)
  const ek = k === 1 ? `${e}\\ln ${b}` : `${e}\\ln ${b}\\cdot ${k}`
  const kx = k === 1 ? 'x' : `${k}x`
  /** the second product, tidied: c·k·xⁿ */
  const second = P(mono(c * k, n))
  const answerLatex = `${fp}\\cdot ${e}+${second}\\cdot ${e}\\ln ${b}`
  const spec = expressionAnswer(answerLatex, { prefixLatex: "y' =", sampleRange: [0.3, 2.5] })
  const wrongs: Wrong<ProductMistake>[] = [
    { id: 'product-of-derivatives', latex: `${P(mono(c * n * k, n - 1))}\\cdot ${e}\\ln ${b}` },
    { id: 'no-ln', latex: `${fp}\\cdot ${e}+${second}\\cdot ${e}` },
    { id: 'minus-sign', latex: `${fp}\\cdot ${e}-${second}\\cdot ${e}\\ln ${b}` },
    { id: 'power-rule', latex: `${fp}\\cdot ${e}+${first}\\cdot ${kx}\\cdot ${b}^{${kx}-1}` },
  ]
  if (k !== 1) wrongs.push({ id: 'forgot-inner', latex: `${fp}\\cdot ${e}+${first}\\cdot ${e}\\ln ${b}` })
  const out = P(mono(c, n - 1))
  const right = `${out}\\cdot ${e}\\left(${n}+${kx}\\ln ${b}\\right)`
  const factorChoices: Record<FactorMistake, string> = {
    'factor-dropped-x': `${out}\\cdot ${e}\\left(${n}+${k === 1 ? '' : k}\\ln ${b}\\right)`,
    'factor-too-much': `${P(mono(c, n))}\\cdot ${e}\\left(${n}+${kx}\\ln ${b}\\right)`,
    'factor-lost-n': `${out}\\cdot ${e}\\left(1+${kx}\\ln ${b}\\right)`,
  }
  const productLine = `y' = ${fp}\\cdot ${e} + ${first}\\cdot ${ek}`
  const ruleStep: SolutionStep = {
    text: `Two functions multiplied together, so use our product rule: the first function's derivative times the second function, plus the first function times the second function's derivative. First: $${first}$, its derivative $${fp}$ (power rule). Second: $${e}$, its derivative $${ek}$${k === 1 ? '' : ` (multiplied by ${k}, the derivative of the power)`}.`,
    math: k === 1 ? `\\therefore ${productLine}` : productLine,
  }
  const partA = exprPart<ProductMistake>(
    'a',
    "Find $y'$.",
    spec,
    wrongs,
    (id) => productInfo(id, pc),
    k === 1 ? [ruleStep] : [ruleStep, { text: 'Multiply out the numbers in the second product.', math: `\\therefore y' = ${fp}\\cdot ${e} + ${second}\\cdot ${e}\\ln ${b}` }],
  )
  const partB: ProblemPart = {
    id: 'b',
    prompt: `If we want, we can factor out $${out}\\cdot ${e}$. Which is $y'$ factored?`,
    answer: {
      kind: 'choice',
      choices: choiceShuffle(rng, [{ label: `$${right}$`, correct: true }, ...FACTOR_MISTAKES.map((id) => ({ label: `$${factorChoices[id]}$`, misconceptionId: id }))]),
    },
    misconceptions: FACTOR_MISTAKES.map((id) => misconception(id, factorInfo(id, pc))),
    steps: [
      {
        text: `Both terms have $${out}$ and $${e}$. Take $${out}\\cdot ${e}$ out: the first term leaves $${n}$ and the second leaves $${kx}\\ln ${b}$.`,
        math: `\\therefore y' = ${right}`,
      },
    ],
  }
  return makeProblem(PRODUCT_ID, opts, {
    stem: `Differentiate $y = ${first}\\cdot ${e}$.`,
    tip: typeLn(b),
    parts: [partA, partB],
    hint: "Product rule: (first)′ · second + first · (second)′. The derivative of $a^{x}$ is $a^{x}\\ln a$.",
    video: videoFor(opts.targetMisconception, { t: T.ex3, label: 'Example 3: x² · 2ˣ with the product rule' }),
    estSeconds: d === 1 ? 150 : d === 2 ? 170 : 195,
    category: 'APP',
    marks: 4,
    meta: {
      var: 'x',
      f: `${c}*x**${n}*${b}**(${k}*x)`,
      answer: `${c * n}*x**${n - 1}*${b}**(${k}*x) + ${c * k}*x**${n}*${b}**(${k}*x)*log(${b})`,
      factored: `${c}*x**${n - 1}*${b}**(${k}*x)*(${n} + ${k}*x*log(${b}))`,
    },
  })
}

const PRODUCT_FALLBACK: Record<Difficulty, ProductCase> = {
  1: { c: 1, n: 3, b: 4, k: 1 },
  2: { c: 3, n: 2, b: 5, k: 1 },
  3: { c: 1, n: 3, b: 2, k: 3 },
}

function generateProduct(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = targetOf(opts, PRODUCT_MISTAKES)
  return firstSound(
    () => productCase(rng, d, target),
    (pc) => buildProduct(pc, rng, opts),
    // never his x² · 2ˣ
    { ok: (pc) => !(pc.c === 1 && pc.n === 2 && pc.b === 2 && pc.k === 1), fallback: target === 'forgot-inner' ? PRODUCT_FALLBACK[3] : PRODUCT_FALLBACK[d] },
  )
}

const product: Skill = {
  id: PRODUCT_ID,
  title: 'Product rule with aˣ',
  description: 'Differentiate xⁿ · aˣ with the product rule, then factor out xⁿ⁻¹ · aˣ.',
  lessonId: LESSON_ID,
  misconceptionIds: [...PRODUCT_MISTAKES, ...FACTOR_MISTAKES],
  generate: generateProduct,
}

// ---------------------------------------------------------------------------
// Skill 4: b^(ln g(x)), a triple chain rule (Example 4; Day 3 d, e)
// ---------------------------------------------------------------------------

const TRIPLE_ID = 'mcv4u.b-to-the-x.triple-chain'
const TRIPLE_MISTAKES = ['no-ln-b', 'stopped-early', 'forgot-middle'] as const
type TripleMistake = (typeof TRIPLE_MISTAKES)[number]

interface TripleCase {
  b: number
  /** the inside of the ln */
  g: Poly
}

/** Functions inside the ln on the board and the handouts: 8^(ln 2x³), 7^(ln x), 7^(ln x²), 4^(ln x). */
const LISTED_LN: readonly [number, Poly][] = [
  [8, [2, 0, 0, 0]],
  [7, X],
  [7, [1, 0, 0]],
  [4, X],
]

function tripleCase(rng: Rng, d: Difficulty): TripleCase {
  const b = rng.pick(BASES)
  if (d === 1) return rng.bool(0.5) ? { b, g: mono(1, rng.pick([2, 3, 4, 5])) } : { b, g: mono(rng.int(2, 9), 1) }
  if (d === 2) return { b, g: mono(rng.int(2, 6), rng.pick([2, 3, 4])) }
  return { b, g: padd(mono(rng.int(1, 5), rng.pick([2, 3])), [rng.int(1, 9)]) }
}

/** "\ln 2x^{3}" for one term (as on the board), "\ln\left(x^{2} + 1\right)" for a sum. */
const lnOf = (g: Poly): string => (termCount(g) > 1 ? `\\ln\\left(${P(g)}\\right)` : `\\ln ${P(g)}`)

function tripleInfo(id: TripleMistake, tc: TripleCase): MisconceptionInfo {
  const { b, g } = tc
  const label = LABELS[id]
  switch (id) {
    case 'no-ln-b':
      return { label, explanation: `The first fraction is the rule for $a^{x}$: keep $${b}^{${lnOf(g)}}$ and multiply by $\\ln ${b}$.` }
    case 'stopped-early':
      return { label, explanation: `There are three fractions. After $\\frac{1}{${P(g)}}$ for the $\\ln$, multiply by the derivative of $${P(g)}$: $${P(pderiv(g))}$.` }
    case 'forgot-middle':
      return { label, explanation: `The middle fraction is $\\frac{d(${lnOf(g)})}{d(${P(g)})} = \\frac{1}{${P(g)}}$ (the derivative of $\\ln$). Multiply by it before the power rule.` }
  }
}

function buildTriple(tc: TripleCase, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const { b, g } = tc
  const gp = pderiv(g)
  const top = `${b}^{${lnOf(g)}}`
  const single = termCount(g) === 1
  const n = degOf(g)
  // one term k·xⁿ: g'/g = n/x; otherwise leave g'/g as it is
  const answerLatex = single ? `\\frac{${n === 1 ? '' : n}\\ln ${b}\\cdot ${top}}{x}` : `\\frac{${brP(gp)}\\ln ${b}\\cdot ${top}}{${P(g)}}`
  const spec = expressionAnswer(answerLatex, { prefixLatex: '\\frac{dy}{dx} =', sampleRange: [0.4, 2.5] })
  const wrongs: Wrong<TripleMistake>[] = [
    { id: 'no-ln-b', latex: `\\frac{${brP(gp)}\\cdot ${top}}{${P(g)}}` },
    { id: 'stopped-early', latex: `\\frac{\\ln ${b}\\cdot ${top}}{${P(g)}}` },
    { id: 'forgot-middle', latex: `${top}\\cdot\\ln ${b}\\cdot ${brP(gp)}` },
  ]
  const k = leadOf(g)
  const reduceText = single
    ? n === 1
      ? `Multiply them together and reduce: the $${k}$'s cancel.`
      : `Multiply them together and reduce: ${k === 1 ? '' : `the $${k}$'s cancel, and `}$x^{${n - 1}}$ over $x^{${n}}$ leaves one $x$ on the bottom.`
    : 'Multiply them together. Nothing cancels this time.'
  // the ln b in front in its own brackets: typed back, "\ln 4\left(…\right)" would be read as ln(4(…))
  const finalMath = single
    ? `\\therefore \\frac{dy}{dx} = \\frac{\\left(${n === 1 ? '' : n}\\ln ${b}\\right)\\left(${top}\\right)}{x}`
    : `\\therefore \\frac{dy}{dx} = \\frac{${brP(gp)}\\left(\\ln ${b}\\right)\\left(${top}\\right)}{${P(g)}}`
  const part = exprPart<TripleMistake>(
    'a',
    'Find $\\frac{dy}{dx}$.',
    spec,
    wrongs,
    (id) => tripleInfo(id, tc),
    [
      {
        text: `There are a lot of powers, so use Leibniz notation to break it down. The outside is $${b}$ to a power; inside it is $${lnOf(g)}$, and inside that is $${P(g)}$: a triple chain rule.`,
        math: `\\frac{dy}{dx} = \\frac{d\\left(${top}\\right)}{d\\left(${lnOf(g)}\\right)}\\cdot\\frac{d\\left(${lnOf(g)}\\right)}{d\\left(${P(g)}\\right)}\\cdot\\frac{d\\left(${P(g)}\\right)}{dx}`,
      },
      {
        text: `First: keep $${top}$, multiplied by $\\ln ${b}$. Second: $\\frac{1}{${P(g)}}$, because that's what happens when we take the derivative of $\\ln$. Third: the power rule on $${P(g)}$ gives $${P(gp)}$.`,
        math: `= \\left(${top}\\cdot\\ln ${b}\\right)\\left(\\frac{1}{${P(g)}}\\right)\\left(${P(gp)}\\right)`,
      },
      { text: reduceText, math: finalMath },
    ],
  )
  const symTop = `${b}**log(${sym(g)})`
  return makeProblem(TRIPLE_ID, opts, {
    stem: `Differentiate $y = ${top}$.`,
    tip: typeLn(b),
    parts: [part],
    hint: 'Three fractions: $a$ to a power (times $\\ln a$), then the $\\ln$ (one over its inside), then the power rule on the inside.',
    video: videoFor(opts.targetMisconception, { t: T.ex4, label: 'Example 4: 8 to the ln 2x³, a triple chain rule' }),
    estSeconds: d === 1 ? 120 : d === 2 ? 140 : 165,
    category: 'KU',
    marks: 3,
    meta: { var: 'x', positive: true, f: symTop, answer: `${symTop}*log(${b})*(${sym(gp)})/(${sym(g)})` },
  })
}

const TRIPLE_FALLBACK: Record<Difficulty, TripleCase> = {
  1: { b: 5, g: [1, 0, 0, 0] },
  2: { b: 3, g: [4, 0, 0] },
  3: { b: 6, g: [2, 0, 5] },
}

function generateTriple(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  return firstSound(
    () => tripleCase(rng, d),
    (tc) => buildTriple(tc, opts),
    // b^(ln g) = e^(ln b · ln g), so 2^(ln x²) is the handout's 4^(ln x): compare ln b · ln g
    {
      ok: (tc) =>
        !LISTED_LN.some(([b, g]) => [0.6, 1.1, 1.7, 2.4].every((x) => Math.abs(Math.log(tc.b) * Math.log(evalP(tc.g, x)) - Math.log(b) * Math.log(evalP(g, x))) < 1e-9)),
      fallback: TRIPLE_FALLBACK[d],
    },
  )
}

const tripleChain: Skill = {
  id: TRIPLE_ID,
  title: 'a to the ln: a triple chain rule',
  description: 'Differentiate a^(ln g(x)) with three Leibniz fractions, then reduce.',
  lessonId: LESSON_ID,
  misconceptionIds: [...TRIPLE_MISTAKES],
  generate: generateTriple,
}

// ---------------------------------------------------------------------------
// Skill 5: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const EA_ID = 'mcv4u.b-to-the-x.error-analysis'
const EA_ERRORS = ['no-ln', 'forgot-inner', 'constant-kept', 'power-rule', 'product-of-derivatives', 'minus-sign'] as const
type EaError = (typeof EA_ERRORS)[number]
const CHAIN_ERRORS: readonly EaError[] = ['no-ln', 'forgot-inner', 'constant-kept', 'power-rule']
const PRODUCT_ERRORS: readonly EaError[] = ['product-of-derivatives', 'minus-sign', 'no-ln', 'power-rule']

const EA_DEFAULTS: Record<Difficulty, readonly EaError[]> = {
  1: ['no-ln', 'forgot-inner', 'power-rule'],
  2: ['constant-kept', 'forgot-inner', 'no-ln'],
  3: ['product-of-derivatives', 'minus-sign', 'no-ln'],
}

const NO_MISTAKE = 'There is no mistake. The work is correct.'

/** A true diagnosis of each error (the correct choice) and a false "fix" (a wrong choice). */
function eaDiagnosis(id: EaError, base: number): { right: string; claim: string } {
  switch (id) {
    case 'no-ln':
      return { right: `The derivative of $${base}$ to a power is missing the factor $\\ln ${base}$.`, claim: `The factor $\\ln ${base}$ should not be there: the derivative of $${base}^{x}$ is just $${base}^{x}$.` }
    case 'forgot-inner':
      return { right: 'The chain rule step is missing: multiply by the derivative of the power.', claim: 'The derivative of the power should not be multiplied in.' }
    case 'constant-kept':
      return { right: 'The constant in the power should go to $0$ in the derivative of the power.', claim: 'A constant in the power keeps its value when you differentiate.' }
    case 'power-rule':
      return { right: `The power rule doesn't apply to $${base}$ to a power: keep the power and multiply by $\\ln ${base}$.`, claim: `Bring the power down in front and subtract 1 from it, like $x^{n}$.` }
    case 'product-of-derivatives':
      return { right: 'This is a product: use first′ × second + first × second′, not the two derivatives multiplied.', claim: 'The derivative of a product is the two derivatives multiplied together.' }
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

/** The student's lines (with the error), the wrong line, the line it should be, and the wrong answer. */
function eaLines(ec: EaCase): { lines: string[]; wrongLine: string; fixedLine: string; wrongLatex: string } {
  if (ec.kind === 'chain') {
    const { b, g } = ec.chain
    const gp = pderiv(g)
    const outer = pw(b, g)
    const setup = setupLines(outer, P(g)).right
    const r = constOf(g)
    const shown: Record<string, string> = {
      'no-ln': `${outer}\\cdot ${brP(gp)}`,
      'forgot-inner': `${outer}\\cdot\\ln ${b}`,
      'constant-kept': `${outer}\\cdot\\ln ${b}\\cdot\\left(${P(padd(gp, [r]))}\\right)`,
      'power-rule': `\\left(${P(g)}\\right)\\cdot ${pw(b, padd(g, [-1]))}\\cdot ${brP(gp)}`,
    }
    const w = shown[ec.error] as string
    return { lines: [setup, `= ${w}`], wrongLine: `= ${w}`, fixedLine: `= ${outer}\\cdot\\ln ${b}\\cdot ${brP(gp)}`, wrongLatex: w }
  }
  const pc = ec.prod
  const e = expFn(pc)
  const first = firstFn(pc)
  const fp = P(mono(pc.c * pc.n, pc.n - 1))
  const second = `${e}\\ln ${pc.b}`
  const shown: Record<string, string> = {
    'product-of-derivatives': `${fp}\\cdot ${second}`,
    'minus-sign': `${fp}\\cdot ${e} - ${first}\\cdot ${second}`,
    'no-ln': `${fp}\\cdot ${e} + ${first}\\cdot ${e}`,
    'power-rule': `${fp}\\cdot ${e} + ${first}\\cdot x\\cdot ${pc.b}^{x-1}`,
  }
  const w = shown[ec.error] as string
  return { lines: [`y' = ${w}`], wrongLine: `y' = ${w}`, fixedLine: `y' = ${fp}\\cdot ${e} + ${first}\\cdot ${second}`, wrongLatex: w }
}

function eaCase(rng: Rng, d: Difficulty, target: EaError | undefined): EaCase {
  const error = target ?? rng.pick(EA_DEFAULTS[d])
  const productError = error === 'product-of-derivatives' || error === 'minus-sign' || (d === 3 && (error === 'no-ln' || error === 'power-rule'))
  const kind = productError ? 'product' : 'chain'
  const chainD: Difficulty = d === 3 ? 2 : d
  const prod: ProductCase = { c: rng.pick([1, 1, 2, 3]), n: rng.pick([2, 3, 4]), b: rng.pick(BASES), k: 1 }
  return { kind, chain: chainCase(rng, chainD, error === 'constant-kept'), prod, error }
}

function buildEa(ec: EaCase, rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const sw = eaLines(ec)
  const errors = ec.kind === 'chain' ? CHAIN_ERRORS.filter((id) => id !== 'constant-kept' || constOf(ec.chain.g) !== 0) : PRODUCT_ERRORS
  const base = ec.kind === 'chain' ? ec.chain.b : ec.prod.b
  const others = errors.filter((id) => id !== ec.error)
  const claims = rng.shuffle(others).slice(0, 2)
  const diag = (id: EaError) => eaDiagnosis(id, base)
  const choices = choiceShuffle(rng, [
    { label: diag(ec.error).right, correct: true },
    { label: NO_MISTAKE, misconceptionId: ec.error },
    ...claims.map((id) => ({ label: diag(id).claim, misconceptionId: id })),
  ])
  const infoFor = (id: EaError): MisconceptionInfo =>
    ec.kind === 'chain' ? chainInfo(id as ChainMistake, ec.chain) : productInfo(id as ProductMistake, ec.prod)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices },
    misconceptions: [ec.error, ...claims].map((id) => misconception(id, infoFor(id))),
    steps: [
      {
        text:
          ec.kind === 'chain'
            ? 'Check each factor against the method: keep the base to the power, multiply by its $\\ln$, then by the derivative of the power (a constant in it goes to $0$). This line is wrong:'
            : "Check the line against our product rule: the first function's derivative times the second, plus the first times the second's derivative. This line is wrong:",
        math: sw.wrongLine,
      },
      { text: 'It should be:', math: sw.fixedLine },
      { text: `$\\therefore$ ${diag(ec.error).right}` },
    ],
  }
  // part (b): the correct derivative; every error we can compute is recognised
  let partB: ProblemPart
  let fLatex: string
  let symF: string
  let symAns: string
  if (ec.kind === 'chain') {
    const p = buildChain(ec.chain, rng, opts)
    const pb = p.parts[1] as ProblemPart
    const keep = new Set<string>(errors)
    partB = { ...pb, prompt: 'Find the correct $\\frac{dy}{dx}$.', misconceptions: pb.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = pw(ec.chain.b, ec.chain.g)
    symF = symPw(ec.chain.b, ec.chain.g)
    symAns = String(p.meta?.answer)
  } else {
    const p = buildProduct(ec.prod, rng, opts)
    const pa = p.parts[0] as ProblemPart
    const keep = new Set<string>(errors)
    partB = { ...pa, id: 'b', prompt: "Find the correct $y'$.", misconceptions: pa.misconceptions.filter((m) => keep.has(m.id)) }
    fLatex = `${firstFn(ec.prod)}\\cdot ${expFn(ec.prod)}`
    symF = String(p.meta?.f)
    symAns = String(p.meta?.answer)
  }
  const work = sw.lines.map((l) => `$$${l}$$`).join('\n\n')
  return makeProblem(EA_ID, opts, {
    stem: `A student was asked to differentiate $y = ${fLatex}$. Here is their work:\n\n${work}`,
    tip: typeLn(base),
    parts: [partA, partB],
    hint: ec.kind === 'chain' ? 'Check each factor: $a$ to the power, $\\ln a$, and the derivative of the power.' : "Check the product rule: first′ · second + first · second′, and $(a^{x})' = a^{x}\\ln a$.",
    video: videoFor(ec.error, { t: T.ex2Result, label: 'Example 2: the three factors' }),
    estSeconds: d === 1 ? 140 : d === 2 ? 160 : 185,
    category: 'TH',
    marks: 3,
    meta: { var: 'x', f: symF, error: ec.error, shown_wrong: sw.wrongLatex, answer: symAns },
  })
}

const EA_FALLBACK = (d: Difficulty, error: EaError): EaCase => ({
  kind: error === 'product-of-derivatives' || error === 'minus-sign' || (d === 3 && (error === 'no-ln' || error === 'power-rule')) ? 'product' : 'chain',
  chain: d === 1 ? CHAIN_FALLBACK[1] : CHAIN_FALLBACK[2],
  prod: { c: 1, n: 3, b: 4, k: 1 },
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
        if (ec.kind === 'chain') return degOf(ec.chain.g) >= 2 && !isListedExp(ec.chain.b, ec.chain.g) && (ec.error !== 'constant-kept' || constOf(ec.chain.g) !== 0)
        return !(ec.prod.c === 1 && ec.prod.n === 2 && ec.prod.b === 2)
      },
      fallback: EA_FALLBACK(d, target ?? error),
    },
  )
}

const errorAnalysis: Skill = {
  id: EA_ID,
  title: 'Find the mistake',
  description: 'Spot and fix a mistake: a missing ln a, a missing chain-rule factor, a constant kept, the power rule on aˣ, or a product-rule slip.',
  lessonId: LESSON_ID,
  misconceptionIds: [...EA_ERRORS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------

export const bToTheXSkills: Skill[] = [rule, chain, product, tripleChain, errorAnalysis]

/** Skill ids, for the lesson file. */
export const B_TO_THE_X_SKILL_IDS = {
  rule: RULE_ID,
  chain: CHAIN_ID,
  product: PRODUCT_ID,
  tripleChain: TRIPLE_ID,
  errorAnalysis: EA_ID,
} as const
