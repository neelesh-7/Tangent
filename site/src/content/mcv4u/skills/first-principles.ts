/**
 * Skills for the lesson in ../lessons/first-principles.ts ("The Derivative from
 * First Principles" video). Every generator follows the method the teacher uses
 * on the board (media/analysis/IMG_7673_1_761MB.json and IMG_7673_1018MB.json):
 *
 *  1. find f(x+h) FIRST, on its own line: rewrite f, erase every x and put
 *     (x+h) in brackets in each spot; expand; check for like terms;
 *  2. plug f(x+h) and f(x) into f'(x) = lim_{h→0} (f(x+h) − f(x))/h, keeping
 *     "lim_{h→0}" on every line; negative f(x) = apply the negative to every term;
 *  3. cancel like terms; we still can't plug in h = 0 (0 in the denominator);
 *     there's an h in every term, so divide one h out of each term and write the
 *     result in brackets after the limit; 4. now send h to 0.
 *  Square roots: a root doesn't split, so multiply by the conjugate (same two
 *  terms, change the sign in the middle, same on top and bottom); the top becomes
 *  first² − second²; keep the bottom as h(…); cancel h; plug in h = 0;
 *  √A + √A = 2√A; reduce.
 *
 * Class conventions that don't clash with the video: a full solution opens with the
 * formula f'(x) = lim_{h→0} [f(x+h) − f(x)]/h (the class gives a mark for it, and it is
 * on his board before each example), and every part ends with a "∴ …" line.
 *
 * Worksheets (docs/curriculum/unit-1-derivatives.md): the polynomials look like the class's
 * Day 1 homework (leading coefficient ±1 allowed, y = 2x − x² order), the stem uses the unit
 * test's wording ("Determine the derivative of … from first principles"), and the handouts'
 * own functions are never asked (`isWorksheetPoly`). The test's rational question, 1/(x − 5),
 * waits for a video: this one only does polynomials and square roots.
 *
 * Misconceptions follow the research catalogue (FP-01…FP-09, SR-01…SR-08 in
 * reports/MCV4U curriculum misconceptions mastery.md); every wrong answer is
 * computed by actually making that mistake on the instance.
 * `meta` holds SymPy-syntax facts (variables x and h) for offline checking.
 *
 * Answers are checked by numeric equivalence, which can't tell an expanded form
 * from a bracketed one. So no free-response prompt demands a form: "expand fully"
 * is assessed as a choice (fxh part b), and the polynomial skill's later parts
 * need the expansion anyway. The video's own examples (3x² − 5x, √(2x − 1)) never
 * appear in practice or quizzes.
 */
import { choiceShuffle, Fraction, frac, generateUntil, intExcept, joinTerms, linearExpr, num, poly, signed, substitute } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type { Choice, Difficulty, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u1.first-principles'
const LIM = '\\lim_{h \\to 0}'
/**
 * The limit of a bracket inside a sentence: plain brackets, not \left( \right), so KaTeX may end a line
 * after a + or a − inside them. A \left…\right bracket is one box: "lim(−2x − h + 6)." ran 18 px out of
 * a worksheet solution's 160 px column at 320 px. Display lines keep \left( \right).
 */
const limOf = (inside: string): string => `${LIM}(${inside})`

export const FIRST_PRINCIPLES_IDS = {
  fxh: 'mcv4u.first-principles.fxh',
  poly: 'mcv4u.first-principles.poly-derivative',
  root: 'mcv4u.first-principles.root-derivative',
  slope: 'mcv4u.first-principles.slope-at-point',
  error: 'mcv4u.first-principles.error-analysis',
  notation: 'mcv4u.first-principles.notation',
} as const
const ID = FIRST_PRINCIPLES_IDS

// ---------------------------------------------------------------------------
// Moments in the FINAL video (seconds), from media/edl/first-principles.render.json
// (source time → final_start + (t − in) / speed) and checked against frame grabs.
// ---------------------------------------------------------------------------

interface Moment {
  t: number
  label: string
}

// Start times sit on the first word of the sentence (word timings in
// media/work/<clip>/transcript.json mapped through the render EDL).
const AT = {
  example1: { t: 66.8, label: 'Example 1: f(x) = 3x² − 5x' },
  /** "So we do this very simply by every single time we have an x-term..." */
  fxhRule: { t: 90.5, label: 'Finding f(x+h): replace every x with (x+h)' },
  fxhBrackets: { t: 133.5, label: 'Why (x+h) goes in brackets' },
  expand: { t: 142, label: 'Expanding f(x+h)' },
  /** "we can plug in our first principles derivative formula... f prime of x here equals the limit as h approaches 0" */
  plugIn: { t: 182, label: "Writing f'(x) = lim h→0 and plugging in" },
  /** "we have a negative f of x okay, negative f of x just means..." */
  negativeFx: { t: 212.5, label: 'Negative f(x): apply the negative to every term' },
  cantPlugZero: { t: 263.5, label: "Why we can't plug in h = 0 yet" },
  divideH: { t: 272.5, label: 'Dividing one h out of every term' },
  limitBrackets: { t: 300, label: 'Why there are brackets after the limit' },
  bracketAnalogy: { t: 327, label: '−5(x + h) versus −5x + h' },
  sendHToZero: { t: 347.5, label: 'Sending h to 0' },
  example2: { t: 363.1, label: 'Example 2: f(x) = √(2x − 1)' },
  rootFxh: { t: 373.3, label: 'Finding f(x+h) inside the root' },
  rootNoSplit: { t: 419, label: "Why a square root can't be split" },
  conjugate: { t: 504.5, label: 'Building the conjugate: change the sign in the middle' },
  /** "and then obviously so we can have this be the same as we're multiplying by one..." */
  sameTopBottom: { t: 527.5, label: 'The same on top and bottom, so we multiply by 1' },
  conjugateMultiply: { t: 544.5, label: 'First term squared minus second term squared' },
  rootNegative: { t: 634, label: 'Applying the negative to (2x − 1)' },
  whyLimitNow: { t: 696, label: 'Why we can apply the limit now' },
  twoRoots: { t: 751, label: 'Two of the same root' },
} satisfies Record<string, Moment>

const video = (m: Moment) => ({ lessonId: LESSON_ID, t: m.t, label: m.label })

// ---------------------------------------------------------------------------
// Class conventions that don't clash with the video: the formula is written first (the
// class gives a mark for it; his board has it up before every example), and every
// solution ends with a "∴" line.
// ---------------------------------------------------------------------------

const FORMULA_STEP: SolutionStep = {
  text: 'Start with our first principles formula. We will plug $f(x+h)$ and $f(x)$ into it.',
  math: `f'(x) = ${LIM} \\frac{f(x+h) - f(x)}{h}`,
}

/** The last line of a part, restated with its left side after "∴". */
function concluded(steps: SolutionStep[], lhs: string): SolutionStep[] {
  const last = steps[steps.length - 1]
  if (!last?.math) return steps
  const m = last.math.trim()
  return [...steps.slice(0, -1), { ...last, math: m.startsWith('=') ? `\\therefore ${lhs} ${m}` : `\\therefore ${m}` }]
}

// ---------------------------------------------------------------------------
// Polynomials in x, and expressions in x and h
// ---------------------------------------------------------------------------

/** c·x^n (integer coefficients). */
interface PTerm {
  c: number
  n: number
}
type Poly = PTerm[]

/** c·x^i·h^j */
interface Mono {
  c: number
  i: number
  j: number
}

type Fn = (x: number, h: number) => number
type Pt = readonly [number, number]

const BINOMIAL: readonly (readonly number[])[] = [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1]]

/** c(x+h)^n expanded in board order: c·x^n, …, c·h^n. */
const expandPower = (c: number, n: number): Mono[] => (BINOMIAL[n] ?? []).map((k, idx) => ({ c: c * k, i: n - idx, j: idx }))
const fMonos = (p: Poly): Mono[] => p.map((t) => ({ c: t.c, i: t.n, j: 0 }))
const negate = (ms: readonly Mono[]): Mono[] => ms.map((m) => ({ ...m, c: -m.c }))
const evalMonos = (ms: readonly Mono[], x: number, h: number): number => ms.reduce((s, m) => s + m.c * x ** m.i * h ** m.j, 0)
const evalPoly = (p: Poly, x: number): number => p.reduce((s, t) => s + t.c * x ** t.n, 0)

/** Combine like terms (first-occurrence order) and drop zeros. */
function collect(ms: readonly Mono[]): Mono[] {
  const out: Mono[] = []
  for (const m of ms) {
    const same = out.find((o) => o.i === m.i && o.j === m.j)
    if (same) same.c += m.c
    else out.push({ ...m })
  }
  return out.filter((m) => m.c !== 0)
}

const coefLatex = (c: number): string => (c === 1 ? '' : c === -1 ? '-' : String(c))

function varLatex(i: number, j: number): string {
  const x = i === 0 ? '' : i === 1 ? 'x' : `x^{${i}}`
  const h = j === 0 ? '' : j === 1 ? 'h' : `h^{${j}}`
  return x + h
}

/** "6xh", "3h^{2}", "-5", "x^{2}h" */
function monoLatex(m: Mono): string {
  if (m.c === 0) return '0'
  const v = varLatex(m.i, m.j)
  return v === '' ? String(m.c) : `${coefLatex(m.c)}${v}`
}
const monosLatex = (ms: readonly Mono[]): string => joinTerms(ms.map(monoLatex))
/** With an explicit + for positives, for prose: "+5x". */
const signedMono = (m: Mono): string => (m.c > 0 ? `+${monoLatex(m)}` : monoLatex(m))
const polyLatex = (p: Poly): string => poly(p.map((t) => ({ coef: t.c, pow: t.n })))

function monoSym(m: Mono): string {
  const factors: string[] = []
  if (m.i > 0) factors.push(m.i === 1 ? 'x' : `x**${m.i}`)
  if (m.j > 0) factors.push(m.j === 1 ? 'h' : `h**${m.j}`)
  if (factors.length === 0) return String(m.c)
  const body = factors.join('*')
  return m.c === 1 ? body : m.c === -1 ? `-${body}` : `${m.c}*${body}`
}
function monosSym(ms: readonly Mono[]): string {
  const kept = ms.filter((m) => m.c !== 0)
  if (kept.length === 0) return '0'
  return kept
    .map((m, k) => {
      const s = monoSym(m)
      if (k === 0) return s
      return s.startsWith('-') ? ` - ${s.slice(1)}` : ` + ${s}`
    })
    .join('')
}
const polySym = (p: Poly): string => monosSym(fMonos(p))

function andList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** "3(x + h)^{2}", "-5(x + h)", "7" */
function bracketTerm(t: PTerm): string {
  if (t.n === 0) return String(t.c)
  return `${coefLatex(t.c)}(x + h)${t.n > 1 ? `^{${t.n}}` : ''}`
}
const bracketLine = (p: Poly): string => joinTerms(p.map(bracketTerm))

/** The same term written without brackets: "3x + h^{2}", "-5x + h". */
function noBracketTerm(t: PTerm): string {
  if (t.n === 0) return String(t.c)
  return `${monoLatex({ c: t.c, i: 1, j: 0 })} + ${varLatex(0, t.n)}`
}

/** Middle line of the expansion: squares/cubes expanded inside their brackets, linear terms distributed. */
function expandLine(p: Poly): string {
  return joinTerms(
    p.flatMap((t) => {
      if (t.n === 0) return [String(t.c)]
      if (t.n === 1) return [monoLatex({ c: t.c, i: 1, j: 0 }), monoLatex({ c: t.c, i: 0, j: 1 })]
      const inner = monosLatex(expandPower(1, t.n))
      return [t.c === 1 ? inner : t.c === -1 ? `-(${inner})` : `${t.c}(${inner})`]
    }),
  )
}

/** Terms after letting h → 0, shown as on the board: "6x + 3(0) - 5". */
function zeroSubLatex(ms: readonly Mono[]): string {
  return joinTerms(
    ms.map((m) => {
      if (m.j === 0) return monoLatex(m)
      return `${coefLatex(m.c)}${varLatex(m.i, 0)}(0)${m.j > 1 ? `^{${m.j}}` : ''}`
    }),
  )
}

/** Every term divided by h, including ones with no h (shown as a fraction over h). */
function divideEachByH(ms: readonly Mono[]): string {
  return joinTerms(
    ms.map((m) => {
      if (m.j > 0) return monoLatex({ ...m, j: m.j - 1 })
      const abs = monoLatex({ ...m, c: Math.abs(m.c) })
      return `${m.c < 0 ? '-' : ''}\\frac{${abs}}{h}`
    }),
  )
}

const POWER_TEXT: Record<number, string> = {
  2: 'square the bracket ($(x+h)^{2} = x^{2} + 2xh + h^{2}$)',
  3: 'cube the bracket ($(x+h)^{3} = x^{3} + 3x^{2}h + 3xh^{2} + h^{3}$)',
}

// ---------------------------------------------------------------------------
// The polynomial method, line by line
// ---------------------------------------------------------------------------

interface PolyWork {
  p: Poly
  /** f(x+h) expanded, in board order */
  fxh: Mono[]
  /** numerator after cancelling the f(x) terms */
  num: Mono[]
  /** after dividing one h out of every term */
  dq: Mono[]
  /** f'(x) */
  deriv: Poly
}

function polyWork(p: Poly): PolyWork {
  const fxh = p.flatMap((t) => expandPower(t.c, t.n))
  const num = collect([...fxh, ...negate(fMonos(p))])
  return {
    p,
    fxh,
    num,
    dq: num.map((m) => ({ ...m, j: m.j - 1 })),
    deriv: p.filter((t) => t.n > 0).map((t) => ({ c: t.c * t.n, n: t.n - 1 })),
  }
}

/** Where a wrong f(x+h) leads if every later step is done correctly. */
interface Chain {
  fxh: Mono[]
  num: Mono[]
  dq: Mono[]
  deriv: Mono[]
}

function chainFrom(fxhWrong: readonly Mono[], p: Poly): Chain {
  const n = collect([...fxhWrong, ...negate(fMonos(p))])
  const dq = n.map((m) => ({ ...m, j: m.j - 1 }))
  return { fxh: [...fxhWrong], num: n, dq, deriv: collect(dq.filter((m) => m.j === 0)) }
}

const plugged = (fxh: readonly Mono[], minusF: readonly Mono[]): string => monosLatex([...fxh, ...minusF])

/** The catalogued slips for a polynomial, each worked through to its consequences. */
interface PolyMistakes {
  /** FP-01: 3(x+h)^2 written 3x + h^2, -5(x+h) written -5x + h (on every term) */
  noBrackets: Mono[]
  /** FP-01 on the linear term only (the video's own example, -5(x+h) vs -5x + h); null without a linear term */
  noBracketsLinear: Chain | null
  /** FP-01 on the squared/cubed terms only (3x + h^2); null unless there is also a linear term */
  noBracketsPower: Mono[] | null
  /** FP-06: f(x+h) read as f(x) + h */
  fPlusH: Mono[]
  /** FP-03: (x+h)^n = x^n + h^n */
  binomial: Chain
  /** FP-02: c(x^2 + 2xh + h^2) = cx^2 + 2xh + h^2 */
  coefOne: Chain
  /** FP-04: -f(x) applied to the first term only → dq + 2(rest)/h */
  negDq: { latex: string; fn: Fn }
  /** h^2 / h treated as 1 (every h dropped when dividing) */
  hToOne: Mono[]
  /** FP-08: only the first term divided by h */
  partial: { dq: Mono[]; deriv: Mono[] }
}

/** c·x^n with the brackets left out: "c x + h^n" (a constant stays as it is). */
const noBracketMonos = (t: PTerm): Mono[] => (t.n === 0 ? [{ c: t.c, i: 0, j: 0 }] : [{ c: t.c, i: 1, j: 0 }, { c: 1, i: 0, j: t.n }])

function polyMistakes(w: PolyWork): PolyMistakes {
  const { p } = w
  const noBrackets = p.flatMap(noBracketMonos)
  const hasLinear = p.some((t) => t.n === 1)
  const hasPower = p.some((t) => t.n >= 2)
  const noBracketsLinear = hasLinear ? chainFrom(p.flatMap((t) => (t.n === 1 ? noBracketMonos(t) : expandPower(t.c, t.n))), p) : null
  const noBracketsPower = hasLinear && hasPower ? p.flatMap((t) => (t.n >= 2 ? noBracketMonos(t) : expandPower(t.c, t.n))) : null
  const fPlusH = [...fMonos(p), { c: 1, i: 0, j: 1 }]
  const binomial = chainFrom(
    p.flatMap((t) => (t.n >= 2 ? [{ c: t.c, i: t.n, j: 0 }, { c: t.c, i: 0, j: t.n }] : expandPower(t.c, t.n))),
    p,
  )
  const coefOne = chainFrom(
    p.flatMap((t) => (t.n >= 2 ? expandPower(1, t.n).map((m, k) => (k === 0 ? { ...m, c: t.c } : m)) : expandPower(t.c, t.n))),
    p,
  )
  const rest2 = p.slice(1).map((t) => ({ c: 2 * t.c, n: t.n }))
  const restNeg = (rest2[0]?.c ?? 0) < 0
  const restShown = restNeg ? rest2.map((t) => ({ c: -t.c, n: t.n })) : rest2
  const negDq = {
    latex: `${monosLatex(w.dq)} ${restNeg ? '-' : '+'} \\frac{${polyLatex(restShown)}}{h}`,
    fn: (x: number, h: number) => evalMonos(w.dq, x, h) + evalPoly(rest2, x) / h,
  }
  const hToOne = collect(w.num.map((m) => ({ ...m, j: 0 })))
  const first = w.num[0] as Mono
  const partialDq = [{ ...first, j: first.j - 1 }, ...w.num.slice(1)]
  return {
    noBrackets,
    noBracketsLinear,
    noBracketsPower,
    fPlusH,
    binomial,
    coefOne,
    negDq,
    hToOne,
    partial: { dq: partialDq, deriv: collect(partialDq.filter((m) => m.j === 0)) },
  }
}

/** His "rewrite, erase every x, put (x+h) in brackets" step. */
function bracketStep(p: Poly): SolutionStep {
  return {
    text: 'Find $f(x+h)$ on its own first. Rewrite $f(x)$, erase every $x$, and put $(x+h)$ in brackets in each spot. Anything applied to the $x$ (a factor, a square, a negative) is now applied to the whole $x+h$.',
    math: `f(x+h) = ${bracketLine(p)}`,
  }
}

/** Steps for f(x+h): the bracket step, expand, check like terms. */
function fxhSteps(w: PolyWork): SolutionStep[] {
  return [bracketStep(w.p), ...expandSteps(w)]
}

/** Expand f(x+h) (square/cube the bracket, then distribute), then check for like terms. */
function expandSteps(w: PolyWork): SolutionStep[] {
  const { p } = w
  const steps: SolutionStep[] = []
  const powers = [...new Set(p.filter((t) => t.n >= 2).map((t) => t.n))].sort((a, b) => b - a)
  const lin = p.find((t) => t.n === 1)
  const moves = [...powers.map((n) => POWER_TEXT[n] as string), ...(lin ? [`distribute the $${num(lin.c)}$ into $(x + h)$`] : [])]
  const bracketCoefs = p.filter((t) => t.n >= 2 && t.c !== 1).map((t) => `$${t.c}$`)
  if (powers.length > 0 && bracketCoefs.length > 0) {
    steps.push({ text: `Expand: ${andList(moves)}.`, math: `= ${expandLine(p)}` })
    const onlyMinus = p.every((t) => t.n < 2 || t.c === 1 || t.c === -1)
    steps.push({
      text: onlyMinus
        ? 'Now apply the negative to every term in the bracket.'
        : `Now expand the ${andList(bracketCoefs)} into ${bracketCoefs.length > 1 ? 'their brackets' : 'the bracket'}.`,
      math: `= ${monosLatex(w.fxh)}`,
    })
  } else {
    steps.push({ text: `Expand: ${andList(moves)}.`, math: `= ${monosLatex(w.fxh)}` })
  }
  steps.push({
    text: 'Check for like terms: there are none, because every term is a different combination of variables. So we are done with this step.',
    math: `f(x+h) = ${monosLatex(w.fxh)}`,
  })
  return steps
}

/** Steps from plugging in to the bracket after dividing out h. */
function quotientSteps(w: PolyWork): SolutionStep[] {
  const fm = fMonos(w.p)
  const negs = fm.map((m) => `$-(${monoLatex(m)}) = ${signedMono({ ...m, c: -m.c })}$`)
  const twoNegatives = fm.some((m) => m.c < 0) ? ' (two negatives make a positive)' : ''
  const cancels = fm.map((m) => `$${monoLatex(m)}$ with $${signedMono({ ...m, c: -m.c })}$`)
  const hPowers = [...new Set(w.num.filter((m) => m.j >= 2).map((m) => m.j))].sort((a, b) => a - b)
  const hText = hPowers.length > 0 ? ` (${andList(hPowers.map((j) => `$h^{${j}}$ becomes $${varLatex(0, j - 1)}$`))})` : ''
  return [
    {
      text: `Plug $f(x+h)$ and $f(x)$ into the formula, keeping $${LIM}$ in front. Negative $f(x)$ means we apply the negative to every term: ${andList(negs)}${twoNegatives}.`,
      math: `f'(x) = ${LIM} \\frac{${plugged(w.fxh, negate(fm))}}{h}`,
    },
    {
      text: `Now we have some like terms, and they cancel: ${andList(cancels)}.`,
      math: `= ${LIM} \\frac{${monosLatex(w.num)}}{h}`,
    },
    {
      text: `We still can't plug in $h = 0$: that would leave a $0$ in the denominator, which is undefined. But there's an $h$ in every term, so divide one $h$ out of each term${hText}. With more than one term left, write them in brackets after the limit.`,
      math: `= ${LIM} \\left(${monosLatex(w.dq)}\\right)`,
    },
  ]
}

function limitSteps(w: PolyWork): SolutionStep[] {
  return [
    {
      text: 'Now there is no $h$ in the denominator, so we can send $h$ to $0$. Every term with an $h$ in it becomes $0$.',
      math: `= ${zeroSubLatex(w.dq)}`,
    },
    { text: 'And that is our answer.', math: `f'(x) = ${polyLatex(w.deriv)}` },
  ]
}

// ---------------------------------------------------------------------------
// Instance generation (polynomials)
// ---------------------------------------------------------------------------

/**
 * The shapes the video works: a quadratic (3x² − 5x) and a root (√(2x − 1)). Difficulty 3
 * stays on those shapes with harder numbers (`quad3hard`): a cubic would need the (x + h)³
 * expansion, which the video never shows.
 *
 * The quadratics follow the class's Day 1 homework, done by first principles and redone with
 * the power rule on the Day 3 handout (x² − 4, t² + 3t − 1, 3x² − 2x + 1, y = 2x − x²): the
 * leading coefficient can be ±1, and a negative square can come last (bx − ax²).
 */
type PolyKind = 'quad2' | 'quadc' | 'quad3' | 'quad3hard'

/** Leading coefficient: ±1 with probability `pOne` (as in x² − 4 or 2x − x²), else lo..hi; negative with probability `pNeg`. */
const lead = (rng: Rng, lo: number, hi: number, pNeg: number, pOne = 0): number => (rng.bool(pOne) ? 1 : rng.int(lo, hi)) * (rng.bool(pNeg) ? -1 : 1)

/** The same polynomial in any term order (2x − x² is −x² + 2x). */
const polyKey = (p: Poly): string =>
  p
    .map((t) => `${t.c}x^${t.n}`)
    .sort()
    .join('+')

/** The video's own example 1, kept out of practice and quizzes (students have just watched it). */
const VIDEO_POLY = polyKey([
  { c: 3, n: 2 },
  { c: -5, n: 1 },
])
const isVideoExample = (p: Poly): boolean => polyKey(p) === VIDEO_POLY

/**
 * Functions on the class's handouts and tests, never asked as they are: the Day 1 homework
 * (x² − 4, t² + 3t − 1 with x, 3x² − 2x + 1, 2x − x²) and Day 3's x² and 5x².
 * (Test Q4, 1/(x − 5), is a rational function: the video doesn't do those.)
 */
const WORKSHEET_TERMS: readonly (readonly [number, number])[][] = [
  [
    [1, 2],
    [-4, 0],
  ],
  [
    [1, 2],
    [3, 1],
    [-1, 0],
  ],
  [
    [3, 2],
    [-2, 1],
    [1, 0],
  ],
  [
    [2, 1],
    [-1, 2],
  ],
  [[1, 2]],
  [[5, 2]],
]
const WORKSHEET_POLYS = new Set(WORKSHEET_TERMS.map((ts) => polyKey(ts.map(([c, n]) => ({ c, n })))))
export const isWorksheetPoly = (p: Poly): boolean => WORKSHEET_POLYS.has(polyKey(p))

/**
 * No duplicate-looking terms: every coefficient size differs (so no "the 2 and the 2"),
 * and for a quadratic the 2a in 2axh differs from b (so 6xh and 6x don't sit side by side).
 * Never the video's example or a handout's function.
 */
function looksDistinct(p: Poly): boolean {
  if (isVideoExample(p) || isWorksheetPoly(p)) return false
  const sizes = p.map((t) => Math.abs(t.c))
  if (new Set(sizes).size !== sizes.length) return false
  const sq = p.find((t) => t.n === 2)
  const lin = p.find((t) => t.n === 1)
  return !(sq && lin && Math.abs(lin.c) === Math.abs(2 * sq.c))
}

function genPoly(rng: Rng, kind: PolyKind): Poly {
  let p = rawPoly(rng, kind)
  for (let i = 0; i < 200 && !looksDistinct(p); i++) p = rawPoly(rng, kind)
  return isVideoExample(p) || isWorksheetPoly(p) ? POLY_FALLBACK[kind] : p
}

function rawPoly(rng: Rng, kind: PolyKind): Poly {
  switch (kind) {
    case 'quad2': {
      const sq = { c: lead(rng, 2, 6, 0.3, 0.3), n: 2 }
      const lin = { c: rng.int(2, 9) * rng.sign(), n: 1 }
      // like the homework's y = 2x − x²: a negative square can come last
      return sq.c < 0 && rng.bool(0.5) ? [lin, sq] : [sq, lin]
    }
    case 'quadc':
      return [
        { c: lead(rng, 2, 6, 0.2, 0.35), n: 2 },
        { c: rng.nonZeroInt(-9, 9), n: 0 },
      ]
    case 'quad3':
      return [
        { c: lead(rng, 2, 6, 0.35, 0.3), n: 2 },
        { c: rng.int(2, 9) * rng.sign(), n: 1 },
        { c: rng.nonZeroInt(-9, 9), n: 0 },
      ]
    case 'quad3hard':
      return [
        { c: lead(rng, 3, 9, 0.45), n: 2 },
        { c: rng.int(2, 13) * rng.sign(), n: 1 },
        { c: rng.int(2, 15) * rng.sign(), n: 0 },
      ]
  }
}

const POLY_FALLBACK: Record<PolyKind, Poly> = {
  quad2: [
    { c: 2, n: 2 },
    { c: 7, n: 1 },
  ],
  quadc: [
    { c: 2, n: 2 },
    { c: 5, n: 0 },
  ],
  quad3: [
    { c: 2, n: 2 },
    { c: 3, n: 1 },
    { c: -4, n: 0 },
  ],
  quad3hard: [
    { c: -4, n: 2 },
    { c: 7, n: 1 },
    { c: -11, n: 0 },
  ],
}

const POLY_POINTS: Pt[] = [
  [0.73, 0.31],
  [1.37, -0.42],
  [-0.61, 0.89],
  [2.13, 1.71],
  [-1.83, -0.77],
  [0.45, 2.29],
]

const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))

/** Every pair of functions differs somewhere on the points (and every value is finite). */
function allDifferent(fns: readonly Fn[], points: readonly Pt[]): boolean {
  const values = fns.map((f) => points.map(([x, h]) => f(x, h)))
  if (values.some((vs) => vs.some((v) => !Number.isFinite(v)))) return false
  return values.every((vs, i) => values.slice(0, i).every((other) => vs.some((v, k) => !close(v, other[k] as number))))
}

const monoFn =
  (ms: readonly Mono[]): Fn =>
  (x, h) =>
    evalMonos(ms, x, h)
const polyFn =
  (p: Poly): Fn =>
  (x) =>
    evalPoly(p, x)
const constFn =
  (c: number): Fn =>
  () =>
    c

// ---------------------------------------------------------------------------
// Misconception copy (polynomials), specific to the instance
// ---------------------------------------------------------------------------

type PolyMisconception =
  | 'fxh-no-brackets'
  | 'fxh-no-brackets-linear'
  | 'fxh-no-brackets-power'
  | 'binomial-square'
  | 'coef-one-term'
  | 'f-plus-h'
  | 'negative-not-distributed'
  | 'h-squared-to-one'
  | 'partial-division'
  | 'limit-not-taken'
  | 'h-zero-too-early'

/** Shared with the error-analysis skill so the same slip reads the same everywhere. */
const H_TO_ONE_LABEL = 'Cancelled every $h$ instead of dividing out one'

/**
 * `derivative`: the problem goes on to find f'(x) (so copy may say "the 6x in the answer");
 * the find-f(x+h) skill stops at f(x+h).
 */
function polyInfo(w: PolyWork, id: PolyMisconception, derivative = true): MisconceptionInfo {
  const { p } = w
  const sq = p.find((t) => t.n >= 2)
  const lin = p.find((t) => t.n === 1)
  const powerTerms = p.filter((t) => t.n >= 2)
  const top = Math.max(...p.map((t) => t.n))
  const linearExample = (l: PTerm) => `$${polyLatex([l])}$ becomes $${bracketTerm(l)} = ${monosLatex(expandPower(l.c, 1))}$, not $${noBracketTerm(l)}$`
  const powerExample = (t: PTerm) => `$${polyLatex([t])}$ becomes $${bracketTerm(t)}$, not $${noBracketTerm(t)}$`
  switch (id) {
    case 'fxh-no-brackets': {
      const examples: string[] = []
      if (sq) examples.push(powerExample(sq))
      if (lin) examples.push(linearExample(lin))
      return {
        label: 'Left out the brackets around $x + h$',
        explanation: `Erase every $x$ and put $(x+h)$ **in brackets**, so whatever was applied to the $x$ is applied to both terms: ${examples.join(', and ')}.`,
      }
    }
    case 'fxh-no-brackets-linear': {
      const l = lin as PTerm
      return {
        label: `Wrote $${bracketTerm(l)}$ as $${noBracketTerm(l)}$`,
        explanation: `Every $x$ gets $(x+h)$ **in brackets**, the $${polyLatex([l])}$ too: ${linearExample(l)}. Written as $${noBracketTerm(l)}$, it looks like the $${l.c}$ only multiplies the $x$.`,
      }
    }
    case 'fxh-no-brackets-power':
      return {
        label: `Left out the brackets on the $x^{${(powerTerms[0] as PTerm).n}}$ term`,
        explanation: `Put $(x+h)$ **in brackets** so the ${top >= 3 ? 'power' : 'square'} and the factor apply to both terms: ${andList(powerTerms.map(powerExample))}.`,
      }
    case 'binomial-square': {
      const n = top >= 3 ? 3 : 2
      const t = p.find((u) => u.n === n) as PTerm
      const why = derivative
        ? n === 3
          ? " The middle terms are what give the $x$'s in the answer."
          : ` That $${monoLatex({ c: 2 * t.c, i: 1, j: 1 })}$ is what gives the $${monoLatex({ c: 2 * t.c, i: 1, j: 0 })}$ in the answer.`
        : ''
      return {
        label: n === 3 ? 'Wrote $(x+h)^{3}$ as $x^{3} + h^{3}$' : 'Wrote $(x+h)^{2}$ as $x^{2} + h^{2}$',
        explanation:
          n === 3
            ? `$(x+h)^{3} = x^{3} + 3x^{2}h + 3xh^{2} + h^{3}$, not $x^{3} + h^{3}$. So $${bracketTerm(t)} = ${monosLatex(expandPower(t.c, 3))}$.${why}`
            : `$(x+h)^{2}$ means $(x+h)(x+h) = x^{2} + 2xh + h^{2}$. Don't drop the middle term: $${bracketTerm(t)} = ${monosLatex(expandPower(t.c, 2))}$.${why}`,
      }
    }
    case 'coef-one-term': {
      const t = (p.find((u) => u.n >= 2 && u.c !== 1) ?? sq) as PTerm
      const inner = monosLatex(expandPower(1, t.n))
      const wrong = monosLatex(expandPower(1, t.n).map((m, k) => (k === 0 ? { ...m, c: t.c } : m)))
      return t.c === -1
        ? {
            label: 'Applied the negative to only the first term of the bracket',
            explanation: `The negative goes on **every** term in the bracket: $-(${inner}) = ${monosLatex(expandPower(-1, t.n))}$, not $${wrong}$.`,
          }
        : {
            label: 'Multiplied the coefficient into only the first term of the bracket',
            explanation: `Expand the $${t.c}$ into **every** term in the bracket: $${t.c}(${inner}) = ${monosLatex(expandPower(t.c, t.n))}$, not $${wrong}$.`,
          }
    }
    case 'f-plus-h':
      return {
        label: 'Wrote $f(x+h)$ as $f(x) + h$',
        explanation: `$f(x+h)$ means the input is now $x + h$; it doesn't mean "add $h$". Erase every $x$ and put $(x+h)$ in brackets in each spot: $f(x+h) = ${bracketLine(p)}$.`,
      }
    case 'negative-not-distributed': {
      const negF = monosLatex(negate(fMonos(p)))
      return {
        label: 'Applied the negative to only the first term of $f(x)$',
        explanation: `Negative $f(x)$ means we apply the negative to **every** term: $-(${polyLatex(p)}) = ${negF}$. Then all the $f(x)$ terms cancel and every term left has an $h$, so nothing is left over $h$ on its own.`,
      }
    }
    case 'h-squared-to-one': {
      const big = w.num.filter((u) => u.j >= 2)
      const shown = big.map((m) => `$\\frac{${monoLatex(m)}}{h} = ${monoLatex({ ...m, j: m.j - 1 })}$, not $${monoLatex({ ...m, j: 0 })}$`)
      return {
        label: H_TO_ONE_LABEL,
        explanation: `Divide **one** $h$ out of each term: ${andList(shown)}. That leftover $h$ is what goes to $0$ at the end.`,
      }
    }
    case 'partial-division':
      return {
        label: 'Divided only the first term by $h$',
        explanation: `There's an $h$ in every term, so divide one $h$ out of **each** term: $\\frac{${monosLatex(w.num)}}{h} = ${monosLatex(w.dq)}$.`,
      }
    case 'limit-not-taken':
      return {
        label: "Didn't send $h$ to $0$",
        explanation: `One step left: once there's no $h$ in the denominator, send $h$ to $0$. Every term with an $h$ becomes $0$, so $f'(x) = ${polyLatex(w.deriv)}$.`,
      }
    case 'h-zero-too-early':
      return {
        label: 'Plugged in $h = 0$ too early',
        explanation: `Plugging $h = 0$ into $\\frac{${monosLatex(w.num)}}{h}$ gives $\\frac{${zeroSubLatex(w.num)}}{0} = \\frac{0}{0}$, which is undefined, not $0$. There's an $h$ in every term, so divide one $h$ out of each term first, $${limOf(monosLatex(w.dq))}$, and then send $h$ to $0$.`,
      }
  }
}

function polyVideo(target: string | undefined): Moment {
  switch (target) {
    case 'fxh-no-brackets':
    case 'fxh-no-brackets-power':
      return AT.fxhBrackets
    case 'fxh-no-brackets-linear':
      return AT.bracketAnalogy
    case 'binomial-square':
    case 'coef-one-term':
      return AT.expand
    case 'f-plus-h':
      return AT.fxhRule
    case 'negative-not-distributed':
      return AT.negativeFx
    case 'h-squared-to-one':
    case 'partial-division':
      return AT.divideH
    case 'limit-not-taken':
      return AT.sendHToZero
    case 'h-zero-too-early':
      return AT.cantPlugZero
    default:
      return AT.example1
  }
}

const XH_OPTS = { vars: ['x', 'h'] }

interface Wrong {
  id: string
  latex: string
  fn: Fn
}

function exprMisconceptions(wrongs: readonly Wrong[], info: (id: string) => MisconceptionInfo, opts: Parameters<typeof expressionAnswer>[1]): Misconception[] {
  return wrongs.map((wr) => misconception(wr.id, info(wr.id), expressionAnswer(wr.latex, opts)))
}

// ---------------------------------------------------------------------------
// Skill 1: find f(x+h) and expand
// ---------------------------------------------------------------------------

const FXH_MISCONCEPTIONS = ['fxh-no-brackets', 'fxh-no-brackets-linear', 'fxh-no-brackets-power', 'binomial-square', 'coef-one-term', 'f-plus-h'] as const

const monoWrong = (id: string, ms: readonly Mono[]): Wrong => ({ id, latex: monosLatex(ms), fn: monoFn(ms) })

/**
 * Wrong f(x+h)'s a student types. A one-term bracket slip is listed only when f has
 * both a linear and a power term (otherwise it is the same as the slip on every term).
 */
function fxhWrongs(w: PolyWork, m: PolyMistakes): Wrong[] {
  const hasPower = w.p.some((t) => t.n >= 2)
  const out: Wrong[] = [monoWrong('fxh-no-brackets', m.noBrackets)]
  if (m.noBracketsLinear && hasPower) out.push(monoWrong('fxh-no-brackets-linear', m.noBracketsLinear.fxh))
  if (m.noBracketsPower) out.push(monoWrong('fxh-no-brackets-power', m.noBracketsPower))
  if (hasPower) {
    out.push(monoWrong('binomial-square', m.binomial.fxh))
    if (w.p.some((t) => t.n >= 2 && t.c !== 1)) out.push(monoWrong('coef-one-term', m.coefOne.fxh))
    // for a linear f, "f(x) + h" is the same expression as the no-brackets slip
    out.push(monoWrong('f-plus-h', m.fPlusH))
  }
  return out
}

/** Wrong expansions offered in the "which is fully expanded" part: slips made while expanding, topped up to three. */
function expansionDistractors(wrongs: readonly Wrong[]): Wrong[] {
  const byId = (id: string) => wrongs.find((x) => x.id === id)
  const expanding = ['binomial-square', 'coef-one-term', 'fxh-no-brackets-linear'].map(byId).filter((x): x is Wrong => x !== undefined)
  const extra = ['fxh-no-brackets', 'f-plus-h'].map(byId).filter((x): x is Wrong => x !== undefined)
  return [...expanding, ...extra].slice(0, 3)
}

function fxhKind(rng: Rng, d: Difficulty, target: string | undefined): PolyKind {
  if (d === 1) {
    const needsLinear = target === 'fxh-no-brackets-linear' || target === 'fxh-no-brackets-power'
    return needsLinear ? 'quad2' : rng.pick(['quad2', 'quadc'] as const)
  }
  if (d === 2) return 'quad3'
  return 'quad3hard'
}

function generateFxh(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const kind = fxhKind(rng, d, opts.targetMisconception)
  const p = generateUntil(
    () => genPoly(rng, kind),
    (cand) => {
      const w = polyWork(cand)
      const wrongs = fxhWrongs(w, polyMistakes(w))
      if (opts.targetMisconception && !wrongs.some((x) => x.id === opts.targetMisconception)) return false
      return allDifferent([monoFn(w.fxh), ...wrongs.map((x) => x.fn)], POLY_POINTS)
    },
    { attempts: 200, fallback: () => POLY_FALLBACK[kind] },
  )
  const w = polyWork(p)
  const wrongs = fxhWrongs(w, polyMistakes(w))
  const info = (id: string) => polyInfo(w, id as PolyMisconception, false)
  const answerOpts = { ...XH_OPTS, prefixLatex: 'f(x+h) =' }
  const distractors = expansionDistractors(wrongs)
  const choices = choiceShuffle(rng, [
    { label: `$${monosLatex(w.fxh)}$`, correct: true },
    ...distractors.map((x) => ({ label: `$${x.latex}$`, misconceptionId: x.id })),
  ])

  return makeProblem(ID.fxh, opts, {
    stem: `Let $f(x) = ${polyLatex(p)}$.`,
    parts: [
      {
        id: 'a',
        prompt: 'Find $f(x+h)$. (You can leave it in brackets for now.)',
        answer: expressionAnswer(bracketLine(p), answerOpts),
        misconceptions: exprMisconceptions(wrongs, info, answerOpts),
        steps: concluded([bracketStep(p)], 'f(x+h)'),
      },
      {
        id: 'b',
        prompt: 'Now expand $f(x+h)$ fully and check for like terms. Which is correct?',
        answer: { kind: 'choice', choices },
        misconceptions: distractors.map((x) => misconception(x.id, info(x.id))),
        steps: concluded([{ text: 'Start from $f(x+h)$ with its brackets.', math: `f(x+h) = ${bracketLine(p)}` }, ...expandSteps(w)], 'f(x+h)'),
      },
    ],
    hint: 'Rewrite $f(x)$, erase every $x$, and put $(x+h)$ in brackets in each spot. Then expand.',
    video: video(opts.targetMisconception ? polyVideo(opts.targetMisconception) : AT.fxhRule),
    estSeconds: d === 1 ? 60 : d === 2 ? 75 : 90,
    category: 'KU',
    marks: d === 1 ? 2 : 3,
    meta: { f: polySym(p), answer: monosSym(w.fxh), var: 'x', vars: 'x,h' },
  })
}

const fxhSkill: Skill = {
  id: ID.fxh,
  title: 'Find f(x + h)',
  description: 'Replace every x with (x + h) in brackets, then expand f(x + h) fully.',
  lessonId: LESSON_ID,
  misconceptionIds: [...FXH_MISCONCEPTIONS],
  generate: generateFxh,
}

// ---------------------------------------------------------------------------
// Skill 2: full first-principles derivative of a polynomial (3 parts)
// ---------------------------------------------------------------------------

const POLY_MISCONCEPTIONS = [
  'fxh-no-brackets',
  'fxh-no-brackets-linear',
  'fxh-no-brackets-power',
  'binomial-square',
  'coef-one-term',
  'f-plus-h',
  'negative-not-distributed',
  'h-squared-to-one',
  'partial-division',
  'limit-not-taken',
  'h-zero-too-early',
] as const satisfies readonly PolyMisconception[]

interface PolyParts {
  a: Wrong[]
  b: Wrong[]
  c: Wrong[]
}

/** A squared term with a number in front other than 1 (where "multiplied only the first term" can happen). */
const hasCoefSquare = (p: Poly): boolean => p.some((t) => t.n >= 2 && t.c !== 1)

/** Wrong f'(x)'s: each slip carried through to the end (shared with the slope skill). */
function derivWrongs(w: PolyWork, m: PolyMistakes, withFPlusH = true): Wrong[] {
  return [
    monoWrong('binomial-square', m.binomial.deriv),
    ...(hasCoefSquare(w.p) ? [monoWrong('coef-one-term', m.coefOne.deriv)] : []),
    ...(m.noBracketsLinear ? [monoWrong('fxh-no-brackets-linear', m.noBracketsLinear.deriv)] : []),
    monoWrong('h-squared-to-one', m.hToOne),
    monoWrong('partial-division', m.partial.deriv),
    monoWrong('limit-not-taken', w.dq),
    { id: 'h-zero-too-early', latex: '0', fn: constFn(0) },
    ...(withFPlusH ? [{ id: 'f-plus-h', latex: '1', fn: constFn(1) }] : []),
  ]
}

function polyPartWrongs(w: PolyWork): PolyParts {
  const m = polyMistakes(w)
  return {
    a: fxhWrongs(w, m),
    b: [
      monoWrong('binomial-square', m.binomial.dq),
      ...(hasCoefSquare(w.p) ? [monoWrong('coef-one-term', m.coefOne.dq)] : []),
      ...(m.noBracketsLinear ? [monoWrong('fxh-no-brackets-linear', m.noBracketsLinear.dq)] : []),
      { id: 'negative-not-distributed', latex: m.negDq.latex, fn: m.negDq.fn },
      monoWrong('h-squared-to-one', m.hToOne),
      monoWrong('partial-division', m.partial.dq),
    ],
    c: derivWrongs(w, m),
  }
}

function polyPartsOk(w: PolyWork, target: string | undefined): boolean {
  const parts = polyPartWrongs(w)
  if (target && ![...parts.a, ...parts.b, ...parts.c].some((x) => x.id === target)) return false
  return (
    allDifferent([monoFn(w.fxh), ...parts.a.map((x) => x.fn)], POLY_POINTS) &&
    allDifferent([monoFn(w.dq), ...parts.b.map((x) => x.fn)], POLY_POINTS) &&
    allDifferent([polyFn(w.deriv), ...parts.c.map((x) => x.fn)], POLY_POINTS)
  )
}

const POLY_KIND: Record<Difficulty, PolyKind> = { 1: 'quad2', 2: 'quad3', 3: 'quad3hard' }

function generatePolyDerivative(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const kind = POLY_KIND[d]
  const p = generateUntil(
    () => genPoly(rng, kind),
    (cand) => polyPartsOk(polyWork(cand), opts.targetMisconception),
    { attempts: 200, fallback: () => POLY_FALLBACK[kind] },
  )
  const w = polyWork(p)
  const wrongs = polyPartWrongs(w)
  const info = (id: string) => polyInfo(w, id as PolyMisconception)
  const optsA = { ...XH_OPTS, prefixLatex: 'f(x+h) =' }
  // no prefix: a prefix must be an answer label ("f'(x) =") the checker can strip
  const optsB = { ...XH_OPTS }
  const optsC = { ...XH_OPTS, prefixLatex: "f'(x) =" }

  const parts: ProblemPart[] = [
    {
      id: 'a',
      prompt: 'Find $f(x+h)$. Expand it and check for like terms, because the expanded form is what you plug into the formula in part (b).',
      answer: expressionAnswer(monosLatex(w.fxh), optsA),
      misconceptions: exprMisconceptions(wrongs.a, info, optsA),
      steps: concluded([FORMULA_STEP, ...fxhSteps(w)], 'f(x+h)'),
    },
    {
      id: 'b',
      prompt: `Plug into $f'(x) = ${LIM} \\frac{f(x+h) - f(x)}{h}$, cancel like terms, and divide one $h$ out of every term. You'll have $${LIM}\\left(\\ \\ldots\\ \\right)$.`,
      // the box takes only the bracket's inside; paper takes the whole line, so this is a screen tip
      tip: 'Enter just what goes inside the brackets.',
      answer: expressionAnswer(monosLatex(w.dq), optsB),
      misconceptions: exprMisconceptions(wrongs.b, info, optsB),
      steps: concluded(quotientSteps(w), "f'(x)"),
    },
    {
      id: 'c',
      prompt: "Send $h$ to $0$ to find $f'(x)$.",
      answer: expressionAnswer(polyLatex(w.deriv), optsC),
      misconceptions: exprMisconceptions(wrongs.c, info, optsC),
      steps: concluded(limitSteps(w), "f'(x)"),
    },
  ]

  return makeProblem(ID.poly, opts, {
    stem: `Determine the derivative of $f(x) = ${polyLatex(p)}$ from first principles.`,
    parts,
    hint: 'Find $f(x+h)$ first. Then plug it and $f(x)$ into the formula, and remember: negative $f(x)$ means the negative goes on every term.',
    video: video(polyVideo(opts.targetMisconception)),
    estSeconds: d === 1 ? 180 : d === 2 ? 210 : 240,
    category: 'KU',
    marks: 4,
    meta: { f: polySym(p), fxh: monosSym(w.fxh), dq: monosSym(w.dq), answer: polySym(w.deriv), var: 'x' },
  })
}

const polyDerivativeSkill: Skill = {
  id: ID.poly,
  title: 'First principles: polynomials',
  description: 'Find the derivative of a polynomial from the limit definition, line by line.',
  lessonId: LESSON_ID,
  misconceptionIds: [...POLY_MISCONCEPTIONS],
  generate: generatePolyDerivative,
}

// ---------------------------------------------------------------------------
// Square roots: f(x) = c·√(ax + b), multiplied by the conjugate
// ---------------------------------------------------------------------------

interface RootCase {
  c: number
  a: number
  b: number
}

const rootInner = (r: RootCase): string => linearExpr(r.a, r.b)
const rootInnerH = (r: RootCase, hCoef = r.a): string => joinTerms([monoLatex({ c: r.a, i: 1, j: 0 }), monoLatex({ c: hCoef, i: 0, j: 1 }), num(r.b)])
const cRoot = (c: number, inside: string): string => `${c === 1 ? '' : c}\\sqrt{${inside}}`
const rootSym = (r: RootCase, withH = false): string =>
  `${r.c === 1 ? '' : `${r.c}*`}sqrt(${r.a}*x${withH ? ` + ${r.a}*h` : ''} ${r.b < 0 ? '-' : '+'} ${Math.abs(r.b)})`
const rootEval = (r: RootCase, x: number): number => Math.sqrt(r.a * x + r.b)

/** k/√(inside) as LaTeX, with the fraction's denominator in front of the root: \frac{3}{2\sqrt{3x + 1}}. */
function overRoot(k: Fraction, inside: string): string {
  const coef = k.abs()
  const body = `\\frac{${coef.num}}{${coef.den === 1 ? '' : coef.den}\\sqrt{${inside}}}`
  return k.sign() < 0 ? `-${body}` : body
}

/** The root case's answer: f'(x) = c·a / (2√(ax + b)). */
const rootDerivative = (r: RootCase): Fraction => frac(r.c * r.a, 2)

/** √(2x + 2h - 1) ≠ √(2x) + √(2h) - √(1) */
function splitRootLatex(r: RootCase, withH: boolean): string {
  const bPart = r.b < 0 ? `- \\sqrt{${-r.b}}` : `+ \\sqrt{${r.b}}`
  return `\\sqrt{${monoLatex({ c: r.a, i: 1, j: 0 })}}${withH ? ` + \\sqrt{${monoLatex({ c: r.a, i: 0, j: 1 })}}` : ''} ${bPart}`
}

/** x-range on which a·x + b >= 1 (h is sampled in the same positive range). */
function rootRange(r: RootCase): [number, number] {
  const lo = Math.max(0.25, Math.ceil(((1 - r.b) / r.a) * 4) / 4)
  return [lo, lo + 3]
}
const rangePoints = ([lo]: [number, number]): Pt[] =>
  [
    [0.37, 0.21],
    [1.13, 0.58],
    [2.41, 1.37],
    [0.82, 2.66],
    [1.94, 0.12],
    [2.77, 2.05],
  ].map(([x, h]) => [lo + (x as number), lo + (h as number)] as const)

function rootSteps(r: RootCase): { a: SolutionStep[]; b: SolutionStep[] } {
  const { c, a, b } = r
  const A = rootInnerH(r)
  const B = rootInner(r)
  const top = `${cRoot(c, A)} - ${cRoot(c, B)}`
  const conj = `${cRoot(c, A)} + ${cRoot(c, B)}`
  const den = `h\\left(${conj}\\right)`
  const c2 = c * c
  const numer = monoLatex({ c: c2 * a, i: 0, j: 1 })
  const bCancel =
    b < 0
      ? `$${b}$ and $+${-b}$ cancel (negative times negative is positive)`
      : `$+${b}$ and $-${b}$ cancel`
  const squared =
    c === 1
      ? {
          text: 'Squaring a square root removes the root. Keep the second part in brackets, because the negative applies to all of it.',
          math: `= ${LIM} \\frac{${A} - \\left(${B}\\right)}{${den}}`,
        }
      : {
          text: `Squaring removes the root and squares the $${c}$: $(${cRoot(c, 'u')})^{2} = ${c2}u$. Keep each part in brackets.`,
          math: `= ${LIM} \\frac{${c2}\\left(${A}\\right) - ${c2}\\left(${B}\\right)}{${den}}`,
        }
  const distributed =
    c === 1
      ? `${A} - ${monoLatex({ c: a, i: 1, j: 0 })}${signed(-b)}`
      : `${joinTerms([monoLatex({ c: c2 * a, i: 1, j: 0 }), monoLatex({ c: c2 * a, i: 0, j: 1 }), num(c2 * b)])} - ${monoLatex({ c: c2 * a, i: 1, j: 0 })}${signed(-c2 * b)}`
  const ansFrac = rootDerivative(r)
  const reduces = !(ansFrac.num === c2 * a && ansFrac.den === 2 * c)
  return {
    a: [
      {
        text: 'Just like with polynomials, find $f(x+h)$ first: erase the $x$, put $(x+h)$ in brackets, and expand once inside the root.',
        math: `f(x+h) = ${cRoot(c, `${a}(x + h)${signed(b)}`)} = ${cRoot(c, A)}`,
      },
      { text: 'Plug both into the first principles formula.', math: `f'(x) = ${LIM} \\frac{${top}}{h}` },
      {
        text: `The next step would be to collect like terms, but they're stuck under square roots, and a root doesn't split: $\\sqrt{${A}} \\neq ${splitRootLatex(r, true)}$. So we pull a tool from our toolbox and multiply by the conjugate: keep the same two terms but change the sign in the middle, and put the same thing on top and bottom, so we're multiplying by $1$.`,
        math: `= ${LIM} \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}`,
      },
      {
        text: "Multiply. The top becomes the first term squared minus the second term squared (the middle terms cancel, because one is negative and one is positive). In the denominator, keep $h$ times the conjugate; don't multiply it out.",
        math: `= ${LIM} \\frac{\\left(${cRoot(c, A)}\\right)^{2} - \\left(${cRoot(c, B)}\\right)^{2}}{${den}}`,
      },
      squared,
      {
        text: `Apply the negative and cancel: $${distributed}$. The $${monoLatex({ c: c2 * a, i: 1, j: 0 })}$ terms cancel, and ${c === 1 ? bCancel : `$${num(c2 * b)}$ and $${num(-c2 * b)}$ cancel`}. The numerator is $${numer}$.`,
        math: `= ${LIM} \\frac{${numer}}{${den}}`,
      },
    ],
    b: [
      { text: 'Cancel the $h$ on top with the $h$ in the denominator.', math: `= ${LIM} \\frac{${c2 * a}}{${conj}}` },
      {
        text: "Now we can apply the limit: the $h$ is only inside a root that's being added, so the denominator won't go to $0$. Plug in $h = 0$.",
        math: `= \\frac{${c2 * a}}{${cRoot(c, `${monoLatex({ c: a, i: 1, j: 0 })} + ${a}(0)${signed(b)}`)} + ${cRoot(c, B)}}`,
      },
      { text: "That leaves the same root twice. If you have two of the same thing, it's $2$ times it.", math: `= \\frac{${c2 * a}}{${2 * c}\\sqrt{${B}}}` },
      {
        text: reduces ? 'Reduce the fraction, and that is our answer.' : "This fraction doesn't reduce, so that is our answer.",
        math: `f'(x) = ${overRoot(ansFrac, B)}`,
      },
    ],
  }
}

type RootMisconception =
  | 'root-no-brackets'
  | 'split-root'
  | 'wrong-conjugate'
  | 'coef-not-squared'
  | 'negative-not-distributed'
  | 'added-squares'
  | 'top-only'
  | 'lost-the-two'
  | 'root-sum-under-one-root'
  | 'h-zero-too-early'

function rootInfo(r: RootCase, id: RootMisconception): MisconceptionInfo {
  const A = rootInnerH(r)
  const B = rootInner(r)
  const { c, a, b } = r
  const c2 = c * c
  const twoRoots = `${cRoot(c, B)} + ${cRoot(c, B)} = ${2 * c}\\sqrt{${B}}`
  const conj = `${cRoot(c, A)} + ${cRoot(c, B)}`
  const top = `${cRoot(c, A)} - ${cRoot(c, B)}`
  switch (id) {
    case 'root-no-brackets':
      return {
        label: 'Left out the brackets inside the root',
        explanation: `Inside the root, erase the $x$ and put $(x+h)$ in brackets: $${cRoot(c, `${a}(x + h)${signed(b)}`)} = ${cRoot(c, A)}$, not $${cRoot(c, rootInnerH(r, 1))}$. The $${a}$ multiplies the $h$ too.`,
      }
    case 'split-root':
      return {
        label: 'Split the square root into separate roots',
        explanation: `A square root doesn't split over $+$ and $-$: $\\sqrt{${A}} \\neq ${splitRootLatex(r, true)}$, so the top doesn't simplify to $${cRoot(c, monoLatex({ c: a, i: 0, j: 1 }))}$. Keep each root whole and multiply by the conjugate, $\\frac{${conj}}{${conj}}$.`,
      }
    case 'wrong-conjugate':
      return {
        label: "Didn't change the sign in the middle of the conjugate",
        explanation: `The conjugate keeps the same two terms but **changes the sign in the middle**: multiply by $\\frac{${conj}}{${conj}}$. Then the top is the first term squared minus the second term squared and the roots are gone. With the same sign, $\\left(${top}\\right)^{2}$ still has roots in it.`,
      }
    case 'coef-not-squared':
      return {
        label: `Squared the root but not the $${c}$`,
        explanation: `Squaring $${cRoot(c, A)}$ squares the $${c}$ as well: $\\left(${cRoot(c, A)}\\right)^{2} = ${c2}\\left(${A}\\right)$, not $${c}\\left(${A}\\right)$. So the top is $${monoLatex({ c: c2 * a, i: 0, j: 1 })}$.`,
      }
    case 'negative-not-distributed':
      return {
        label: 'Applied the negative to only the first term',
        explanation: `Keep $f(x)$'s part in brackets and apply the negative to both terms: $-(${B}) = ${joinTerms([monoLatex({ c: -a, i: 1, j: 0 }), num(-b)])}$. Then the $${monoLatex({ c: a, i: 1, j: 0 })}$'s and the $${Math.abs(b)}$'s cancel and the top is just $${monoLatex({ c: c2 * a, i: 0, j: 1 })}$.`,
      }
    case 'added-squares':
      return {
        label: 'Added the squares instead of subtracting',
        explanation: `Multiplying by the conjugate leaves the first term squared **minus** the second term squared: $\\left(${top}\\right)\\left(${conj}\\right) = \\left(${cRoot(c, A)}\\right)^{2} - \\left(${cRoot(c, B)}\\right)^{2}$. The middle terms cancel because one is negative and one is positive.`,
      }
    case 'top-only':
      return {
        label: 'Multiplied only the top by the conjugate',
        explanation: `Whatever's in the numerator, we've got to put in the denominator too, so we're multiplying by $1$. The bottom becomes $h\\left(${conj}\\right)$, and only the $h$ cancels.`,
      }
    case 'lost-the-two':
      return {
        label: 'Lost the 2 when the two roots combined',
        explanation: `After plugging in $h = 0$ you have the same root twice, and two of the same thing is $2$ times it: $${twoRoots}$. Don't lose that factor of $2$ (and keep the bottom as $h(\\ldots)$ so only the $h$ cancels).`,
      }
    case 'root-sum-under-one-root':
      return {
        label: 'Combined the two roots under one root',
        explanation: `$${cRoot(c, B)} + ${cRoot(c, B)}$ is two of the same thing, so it's $${2 * c}\\sqrt{${B}}$, just like $u + u = 2u$. It is not $${cRoot(c, linearExpr(2 * a, 2 * b))}$.`,
      }
    case 'h-zero-too-early':
      return {
        label: 'Plugged in $h = 0$ too early',
        explanation: `You can only plug in $h = 0$ once the $h$ in the denominator has cancelled. Before that, the bottom $h\\left(${conj}\\right)$ becomes $0\\left(${cRoot(c, B)} + ${cRoot(c, B)}\\right) = 0$, and dividing by $0$ is undefined (a no-go).`,
      }
  }
}

const ROOT_MISCONCEPTIONS = [
  'root-no-brackets',
  'split-root',
  'wrong-conjugate',
  'coef-not-squared',
  'negative-not-distributed',
  'added-squares',
  'top-only',
  'lost-the-two',
  'root-sum-under-one-root',
  'h-zero-too-early',
] as const satisfies readonly RootMisconception[]

function rootPartWrongs(r: RootCase): { a: Wrong[]; b: Wrong[] } {
  const { c, a, b } = r
  const c2 = c * c
  const A = rootInnerH(r)
  const B = rootInner(r)
  const ans = rootDerivative(r)
  const sqA = (x: number, h: number) => Math.sqrt(a * (x + h) + b)
  const sameSign =
    c === 1
      ? `${A} + ${B} - 2\\sqrt{${A}}\\sqrt{${B}}`
      : `${c2}\\left(${A}\\right) + ${c2}\\left(${B}\\right) - ${2 * c2}\\sqrt{${A}}\\sqrt{${B}}`
  return {
    a: [
      { id: 'root-no-brackets', latex: monoLatex({ c: c2, i: 0, j: 1 }), fn: (_x, h) => c2 * h },
      { id: 'split-root', latex: cRoot(c, monoLatex({ c: a, i: 0, j: 1 })), fn: (_x, h) => c * Math.sqrt(a * h) },
      {
        id: 'wrong-conjugate',
        latex: sameSign,
        fn: (x, h) => c2 * (a * (x + h) + b) + c2 * (a * x + b) - 2 * c2 * sqA(x, h) * rootEval(r, x),
      },
      ...(c > 1 ? [{ id: 'coef-not-squared', latex: monoLatex({ c: c * a, i: 0, j: 1 }), fn: (_x: number, h: number) => c * a * h }] : []),
      { id: 'negative-not-distributed', latex: joinTerms([monoLatex({ c: c2 * a, i: 0, j: 1 }), num(2 * c2 * b)]), fn: (_x, h) => c2 * (a * h + 2 * b) },
      {
        id: 'added-squares',
        latex: joinTerms([monoLatex({ c: 2 * c2 * a, i: 1, j: 0 }), monoLatex({ c: c2 * a, i: 0, j: 1 }), num(2 * c2 * b)]),
        fn: (x, h) => c2 * (2 * a * x + a * h + 2 * b),
      },
    ],
    b: [
      { id: 'root-no-brackets', latex: overRoot(frac(c, 2), B), fn: (x) => c / (2 * rootEval(r, x)) },
      ...(c > 1 ? [{ id: 'coef-not-squared', latex: overRoot(frac(a, 2), B), fn: (x: number) => a / (2 * rootEval(r, x)) }] : []),
      { id: 'top-only', latex: String(c2 * a), fn: constFn(c2 * a) },
      { id: 'lost-the-two', latex: overRoot(ans.mul(2), B), fn: (x) => (2 * ans.toNumber()) / rootEval(r, x) },
      {
        id: 'root-sum-under-one-root',
        latex: `\\frac{${c * a}}{\\sqrt{${linearExpr(2 * a, 2 * b)}}}`,
        fn: (x) => (c * a) / Math.sqrt(2 * (a * x + b)),
      },
      { id: 'h-zero-too-early', latex: '0', fn: constFn(0) },
    ],
  }
}

/** The video's own example 2, √(2x − 1), kept out of practice and quizzes. */
const isVideoRoot = (c: number, a: number, b: number): boolean => c === 1 && a === 2 && b === -1

/** c√(ax + b) with a in [aMin, aMax], 0 < |b| <= bMax, a ≠ |b| (no duplicate-looking √(3x + 3)), never the video's √(2x − 1). */
function niceRoot(rng: Rng, c: number, aMax: number, bMax: number, aMin = 2): RootCase {
  const draw = (): RootCase => ({ c, a: rng.int(aMin, aMax), b: rng.nonZeroInt(-bMax, bMax) })
  let r = draw()
  for (let i = 0; i < 40 && (Math.abs(r.b) === r.a || isVideoRoot(r.c, r.a, r.b)); i++) r = draw()
  return isVideoRoot(r.c, r.a, r.b) ? { c, a: 3, b: -2 } : r
}

function genRoot(rng: Rng, d: Difficulty, target: string | undefined): RootCase {
  // The video's root has no number in front, so neither do these: a coefficient (2√(3x − 2))
  // would need (c√u)² = c²u, which it never shows. Only a review aimed at that slip (saved
  // before this rule) still gets one, with small numbers.
  if (target === 'coef-not-squared') return niceRoot(rng, 2, 4, 5)
  if (d === 1) return niceRoot(rng, 1, 5, 7)
  if (d === 2) return niceRoot(rng, 1, 9, 9, 3)
  return niceRoot(rng, 1, 12, 15, 4)
}

const ROOT_FALLBACK: Record<Difficulty, RootCase> = {
  1: { c: 1, a: 3, b: -2 },
  2: { c: 1, a: 5, b: 4 },
  3: { c: 1, a: 7, b: -5 },
}

function rootOk(r: RootCase, target: string | undefined): boolean {
  const w = rootPartWrongs(r)
  if (target && ![...w.a, ...w.b].some((x) => x.id === target)) return false
  const pts = rangePoints(rootRange(r))
  const ans = rootDerivative(r).toNumber()
  return (
    allDifferent([(_x, h) => r.c * r.c * r.a * h, ...w.a.map((x) => x.fn)], pts) &&
    allDifferent([(x) => ans / rootEval(r, x), ...w.b.map((x) => x.fn)], pts)
  )
}

function rootVideo(target: string | undefined): Moment {
  switch (target) {
    case 'root-no-brackets':
      return AT.rootFxh
    case 'split-root':
      return AT.rootNoSplit
    case 'wrong-conjugate':
      return AT.conjugate
    case 'negative-not-distributed':
      return AT.rootNegative
    case 'coef-not-squared':
    case 'added-squares':
      return AT.conjugateMultiply
    case 'top-only':
      return AT.sameTopBottom
    case 'lost-the-two':
    case 'root-sum-under-one-root':
      return AT.twoRoots
    case 'h-zero-too-early':
      return AT.whyLimitNow
    default:
      return AT.example2
  }
}

// ---------------------------------------------------------------------------
// Skill 3: first principles for a square root (2 parts)
// ---------------------------------------------------------------------------

function generateRootDerivative(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const r = generateUntil(
    () => genRoot(rng, d, target),
    (cand) => rootOk(cand, target),
    { attempts: 200, fallback: () => (target === 'coef-not-squared' ? ROOT_FALLBACK[3] : ROOT_FALLBACK[d]) },
  )
  const range = rootRange(r)
  const steps = rootSteps(r)
  const wrongs = rootPartWrongs(r)
  const info = (id: string) => rootInfo(r, id as RootMisconception)
  const optsA = { vars: ['x', 'h'], sampleRange: range }
  const optsB = { vars: ['x'], sampleRange: range, prefixLatex: "f'(x) =" }
  const B = rootInner(r)
  const fLatex = cRoot(r.c, B)

  return makeProblem(ID.root, opts, {
    stem: `Determine the derivative of $f(x) = ${fLatex}$ from first principles.`,
    parts: [
      {
        id: 'a',
        prompt:
          'Find $f(x+h)$, plug into the formula and multiply by the conjugate. Once the top is squared out and simplified (keep the bottom as $h(\\ldots)$), what is the **numerator**?',
        answer: expressionAnswer(monoLatex({ c: r.c * r.c * r.a, i: 0, j: 1 }), optsA),
        misconceptions: exprMisconceptions(wrongs.a, info, optsA),
        steps: concluded([FORMULA_STEP, ...steps.a], "f'(x)"),
      },
      {
        id: 'b',
        prompt: "Cancel the $h$, then send $h$ to $0$ to find $f'(x)$.",
        answer: expressionAnswer(overRoot(rootDerivative(r), B), optsB),
        misconceptions: exprMisconceptions(wrongs.b, info, optsB),
        steps: concluded(steps.b, "f'(x)"),
      },
    ],
    hint: "A square root can't be split. Multiply top and bottom by the conjugate: the same two terms with the sign in the middle changed.",
    video: video(rootVideo(opts.targetMisconception)),
    estSeconds: d === 1 ? 210 : d === 2 ? 240 : 255,
    category: 'KU',
    marks: 3,
    meta: {
      f: rootSym(r),
      fxh: rootSym(r, true),
      num: monoSym({ c: r.c * r.c * r.a, i: 0, j: 1 }),
      den: `h*(${rootSym(r, true)} + ${rootSym(r)})`,
      answer: `${r.c * r.a}/(2*sqrt(${r.a}*x ${r.b < 0 ? '-' : '+'} ${Math.abs(r.b)}))`,
      var: 'x',
    },
  })
}

const rootDerivativeSkill: Skill = {
  id: ID.root,
  title: 'First principles: square roots',
  description: 'Use the conjugate to find the derivative of a square-root function from the limit definition.',
  lessonId: LESSON_ID,
  misconceptionIds: [...ROOT_MISCONCEPTIONS],
  generate: generateRootDerivative,
}

// ---------------------------------------------------------------------------
// Skill 4: evaluate f'(a), with f'(x) found by first principles (Application)
//
// The video never talks about slopes or tangents: it finds f'(x) and stops.
// Tangent lines have their own lesson ("Equations of Tangents", not recorded
// yet), so — like the power- and quotient-rule versions — this skill only asks
// for f'(a). The id keeps its old name ("slope-at-point") because saved
// progress is keyed by it.
// ---------------------------------------------------------------------------

const SLOPE_POLY_ONLY = ['binomial-square', 'coef-one-term', 'fxh-no-brackets-linear', 'h-squared-to-one', 'partial-division', 'limit-not-taken'] as const
const SLOPE_ROOT_ONLY = ['root-no-brackets', 'top-only', 'lost-the-two'] as const
const SLOPE_MISCONCEPTIONS = ['used-f-of-a', ...SLOPE_POLY_ONLY, 'h-zero-too-early', ...SLOPE_ROOT_ONLY] as const
type SlopeId = (typeof SLOPE_MISCONCEPTIONS)[number]

type SlopeCase = { kind: 'poly'; p: Poly; x0: number } | { kind: 'root'; r: RootCase; x0: number; k: number }

interface SlopeWrong {
  id: SlopeId
  value: Fraction
}

const isSlopeId = (id: string): id is SlopeId => (SLOPE_MISCONCEPTIONS as readonly string[]).includes(id)

/** Part (a): wrong f'(x)'s; part (b): the value each of them gives at x0 (plus f(a) for f'(a)). */
function slopeWork(s: SlopeCase): { fprime: Fn; derivWrongs: Wrong[]; m: Fraction; fa: Fraction; wrongs: SlopeWrong[] } {
  if (s.kind === 'poly') {
    const w = polyWork(s.p)
    const dw = derivWrongs(w, polyMistakes(w), false).filter((x) => isSlopeId(x.id))
    const fa = new Fraction(evalPoly(s.p, s.x0))
    const carried: SlopeWrong[] = dw
      .filter((x) => x.id !== 'limit-not-taken')
      .map((x) => ({ id: x.id as SlopeId, value: new Fraction(Math.round(x.fn(s.x0, 0))) }))
    return {
      fprime: polyFn(w.deriv),
      derivWrongs: dw,
      m: new Fraction(evalPoly(w.deriv, s.x0)),
      fa,
      wrongs: [{ id: 'used-f-of-a', value: fa }, ...carried],
    }
  }
  const { a } = s.r
  const fa = new Fraction(s.k)
  const ans = rootDerivative(s.r).toNumber()
  return {
    fprime: (x) => ans / rootEval(s.r, x),
    derivWrongs: rootPartWrongs(s.r).b.filter((x) => isSlopeId(x.id)),
    m: frac(a, 2 * s.k),
    fa,
    wrongs: [
      { id: 'used-f-of-a', value: fa },
      { id: 'root-no-brackets', value: frac(1, 2 * s.k) },
      { id: 'top-only', value: new Fraction(a) },
      { id: 'lost-the-two', value: frac(a, s.k) },
      { id: 'h-zero-too-early', value: new Fraction(0) },
    ],
  }
}

const slopePoints = (s: SlopeCase): Pt[] => (s.kind === 'poly' ? POLY_POINTS : rangePoints(rootRange(s.r)))

function slopeOk(s: SlopeCase, target: string | undefined): boolean {
  if (s.kind === 'root' && (s.r.b === 0 || Math.abs(s.r.b) > 15 || Math.abs(s.r.b) === s.r.a || isVideoRoot(1, s.r.a, s.r.b))) return false
  const v = slopeWork(s)
  if (target && ![...v.derivWrongs, ...v.wrongs].some((x) => x.id === target)) return false
  if (!allDifferent([v.fprime, ...v.derivWrongs.map((x) => x.fn)], slopePoints(s))) return false
  const all = [v.m, ...v.wrongs.map((w) => w.value)]
  return all.every((x, i) => all.slice(0, i).every((y) => !x.equals(y)))
}

function genSlopeCase(rng: Rng, d: Difficulty, useRoot: boolean): SlopeCase {
  if (useRoot) {
    const a = rng.int(2, 6)
    const k = rng.int(2, 6)
    const x0 = rng.int(1, 8)
    const b = k * k - a * x0
    return { kind: 'root', r: { c: 1, a, b }, x0, k }
  }
  if (d === 3) return { kind: 'poly', p: genPoly(rng, 'quad3hard'), x0: intExcept(rng, -4, 4, [0]) }
  return { kind: 'poly', p: genPoly(rng, 'quad3'), x0: d === 1 ? rng.int(1, 3) : intExcept(rng, -3, 3, [0]) }
}

const SLOPE_FALLBACK: Record<Difficulty, SlopeCase> = {
  1: {
    kind: 'poly',
    p: [
      { c: 2, n: 2 },
      { c: 3, n: 1 },
      { c: -4, n: 0 },
    ],
    x0: 2,
  },
  2: {
    kind: 'poly',
    p: [
      { c: 2, n: 2 },
      { c: 3, n: 1 },
      { c: -4, n: 0 },
    ],
    x0: -2,
  },
  3: {
    kind: 'poly',
    p: [
      { c: -4, n: 2 },
      { c: 7, n: 1 },
      { c: -11, n: 0 },
    ],
    x0: 3,
  },
}
const SLOPE_ROOT_FALLBACK: SlopeCase = { kind: 'root', r: { c: 1, a: 3, b: 1 }, x0: 5, k: 4 }

function slopeInfo(s: SlopeCase, id: SlopeId, fa: Fraction): MisconceptionInfo {
  if (id === 'used-f-of-a') {
    return {
      label: `Gave $f(${s.x0})$ instead of $f'(${s.x0})$`,
      explanation: `$f(${s.x0}) = ${num(fa)}$ is the original function at $x = ${s.x0}$. The question asks for the derivative there: find $f'(x)$ by first principles, then plug $x = ${s.x0}$ into $f'(x)$.`,
    }
  }
  if (s.kind === 'poly') return polyInfo(polyWork(s.p), id as PolyMisconception)
  return rootInfo(s.r, id as RootMisconception)
}

/** Part (a): f'(x) by first principles, exactly as in the derivative skills. */
function slopeDerivSteps(s: SlopeCase): SolutionStep[] {
  if (s.kind === 'poly') {
    const w = polyWork(s.p)
    return [...fxhSteps(w), ...quotientSteps(w), ...limitSteps(w)]
  }
  const steps = rootSteps(s.r)
  return [...steps.a, ...steps.b]
}

/** Part (b): plug x = a into f'(x). */
function slopeEvalSteps(s: SlopeCase, m: Fraction): SolutionStep[] {
  let evaluation: string
  if (s.kind === 'poly') {
    const derivTerms = polyWork(s.p).deriv.map((t) => ({ coef: t.c, pow: t.n }))
    evaluation = `f'(${s.x0}) = ${substitute(derivTerms, s.x0)} = ${num(m)}`
  } else {
    const { a, b } = s.r
    const ans = rootDerivative(s.r)
    const atK = `\\frac{${ans.num}}{${ans.den === 1 ? s.k : `${ans.den}(${s.k})`}}`
    evaluation = `f'(${s.x0}) = ${[overRoot(ans, `${a}(${s.x0})${signed(b)}`), atK, ...(atK === num(m) ? [] : [num(m)])].join(' = ')}`
  }
  return [
    { text: `Now plug $x = ${s.x0}$ into $f'(x)$.`, math: evaluation },
    { text: 'That’s our answer.', math: `\\therefore f'(${s.x0}) = ${num(m)}` },
  ]
}

function generateSlope(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const forcedRoot = (SLOPE_ROOT_ONLY as readonly string[]).includes(target ?? '')
  const forcedPoly = (SLOPE_POLY_ONLY as readonly string[]).includes(target ?? '')
  const useRoot = forcedRoot || (!forcedPoly && d === 3 && rng.bool(0.5))
  const s = generateUntil(
    () => genSlopeCase(rng, d, useRoot),
    (cand) => slopeOk(cand, target),
    { attempts: 200, fallback: () => (useRoot ? SLOPE_ROOT_FALLBACK : SLOPE_FALLBACK[d]) },
  )
  const v = slopeWork(s)
  const fLatex = s.kind === 'poly' ? polyLatex(s.p) : cRoot(1, rootInner(s.r))
  const moment = target && target !== 'used-f-of-a' ? (s.kind === 'poly' ? polyVideo(target) : rootVideo(target)) : s.kind === 'poly' ? AT.example1 : AT.example2
  const info = (id: string) => slopeInfo(s, id as SlopeId, v.fa)
  const optsA = s.kind === 'poly' ? { ...XH_OPTS, prefixLatex: "f'(x) =" } : { vars: ['x'], sampleRange: rootRange(s.r), prefixLatex: "f'(x) =" }
  const derivLatex = s.kind === 'poly' ? polyLatex(polyWork(s.p).deriv) : overRoot(rootDerivative(s.r), rootInner(s.r))

  return makeProblem(ID.slope, opts, {
    stem: `Let $f(x) = ${fLatex}$.`,
    parts: [
      {
        id: 'a',
        prompt: "Use first principles to find $f'(x)$.",
        answer: expressionAnswer(derivLatex, optsA),
        misconceptions: exprMisconceptions(v.derivWrongs, info, optsA),
        steps: concluded([FORMULA_STEP, ...slopeDerivSteps(s)], "f'(x)"),
      },
      {
        id: 'b',
        prompt: `Find $f'(${s.x0})$.`,
        answer: numericAnswer(v.m),
        misconceptions: v.wrongs.map((wr) => misconception(wr.id, info(wr.id), numericAnswer(wr.value))),
        steps: slopeEvalSteps(s, v.m),
      },
    ],
    hint: "Find $f'(x)$ by first principles first, then plug in the $x$-value.",
    video: video(moment),
    estSeconds: s.kind === 'root' ? 250 : d === 1 ? 200 : d === 2 ? 220 : 235,
    category: 'APP',
    marks: 5,
    meta: {
      f: s.kind === 'poly' ? polySym(s.p) : rootSym(s.r),
      x0: s.x0,
      fa: v.fa.toString(),
      fprime: s.kind === 'poly' ? polySym(polyWork(s.p).deriv) : `${s.r.a}/(2*${rootSym(s.r)})`,
      answer: v.m.toString(),
      var: 'x',
    },
  })
}

const slopeSkill: Skill = {
  id: ID.slope,
  title: 'Evaluate f′(a) by first principles',
  description: 'Use the limit definition to find f′(x), then plug in x = a to find f′(a).',
  lessonId: LESSON_ID,
  misconceptionIds: [...SLOPE_MISCONCEPTIONS],
  generate: generateSlope,
}

// ---------------------------------------------------------------------------
// Skill 5: error analysis (Thinking) — find the first wrong line, then finish it
// ---------------------------------------------------------------------------

const ERROR_POLY = ['fxh-no-brackets', 'binomial-square', 'negative-not-distributed', 'h-zero-too-early', 'h-squared-to-one'] as const
const ERROR_ROOT = ['root-no-brackets', 'split-root', 'top-only', 'negative-not-distributed'] as const
const ERROR_MISCONCEPTIONS = [...ERROR_POLY, 'root-no-brackets', 'split-root', 'top-only'] as const

interface ShownWork {
  lines: string[]
  /** 0-based index of the first wrong line */
  errorLine: number
  /** what that line should have been */
  correctLine: string
  /** the student's final answer, when their (one-error) work reaches one */
  finalWrong?: { latex: string; fn: Fn; sym: string }
  /** SymPy forms of the wrong and the correct line when they are expressions */
  wrongSym?: string
  correctSym?: string
  info: MisconceptionInfo
  moment: Moment
  /** time for an average student: finding the line, then redoing the work from that line on */
  seconds: number
}

const lineRef = (k: number): string => `**Line ${k + 1}**`

function polyErrorWork(p: Poly, error: (typeof ERROR_POLY)[number]): ShownWork {
  const w = polyWork(p)
  const mk = polyMistakes(w)
  const negF = negate(fMonos(p))
  const correct = {
    l1: `f(x+h) = ${bracketLine(p)}`,
    l2: `= ${monosLatex(w.fxh)}`,
    l3: `f'(x) = ${LIM} \\frac{${plugged(w.fxh, negF)}}{h}`,
    l4: `= ${LIM} \\frac{${monosLatex(w.num)}}{h}`,
    l5: `= ${LIM} \\left(${monosLatex(w.dq)}\\right)`,
    l6: `= ${polyLatex(w.deriv)}`,
  }
  const chainLines = (ch: Chain) => [
    `f'(x) = ${LIM} \\frac{${plugged(ch.fxh, negF)}}{h}`,
    `= ${LIM} \\frac{${monosLatex(ch.num)}}{h}`,
    `= ${LIM} \\left(${monosLatex(ch.dq)}\\right)`,
    `= ${monosLatex(ch.deriv)}`,
  ]
  switch (error) {
    case 'fxh-no-brackets': {
      const li = p.findIndex((t) => t.n === 1)
      const lin = p[li] as PTerm
      const shownBracket = joinTerms(p.map((t, k) => (k === li ? noBracketTerm(t) : bracketTerm(t))))
      const fxhW = p.flatMap((t, k) => (k === li ? [{ c: t.c, i: 1, j: 0 }, { c: 1, i: 0, j: 1 }] : expandPower(t.c, t.n)))
      const ch = chainFrom(fxhW, p)
      return {
        lines: [`f(x+h) = ${shownBracket}`, `= ${monosLatex(fxhW)}`, ...chainLines(ch)],
        errorLine: 0,
        correctLine: correct.l1,
        finalWrong: { latex: monosLatex(ch.deriv), fn: monoFn(ch.deriv), sym: monosSym(ch.deriv) },
        wrongSym: monosSym(fxhW),
        correctSym: monosSym(w.fxh),
        info: {
          label: 'Left out the brackets around $x + h$',
          explanation: `The first error is on ${lineRef(0)}: $${polyLatex([lin])}$ should become $${bracketTerm(lin)}$, in brackets, so the $${lin.c}$ multiplies both terms: $${bracketTerm(lin)} = ${monosLatex(expandPower(lin.c, 1))}$. Writing $${noBracketTerm(lin)}$ looks like the $${lin.c}$ only multiplies the $x$.`,
        },
        moment: AT.bracketAnalogy,
        seconds: 210,
      }
    }
    case 'binomial-square': {
      const ch = mk.binomial
      const t = p.find((u) => u.n === 2) as PTerm
      return {
        lines: [correct.l1, `= ${monosLatex(ch.fxh)}`, ...chainLines(ch)],
        errorLine: 1,
        correctLine: correct.l2,
        finalWrong: { latex: monosLatex(ch.deriv), fn: monoFn(ch.deriv), sym: monosSym(ch.deriv) },
        wrongSym: monosSym(ch.fxh),
        correctSym: monosSym(w.fxh),
        info: {
          label: 'Wrote $(x+h)^{2}$ as $x^{2} + h^{2}$',
          explanation: `The first error is on ${lineRef(1)}: $(x+h)^{2} = x^{2} + 2xh + h^{2}$, so $${bracketTerm(t)} = ${monosLatex(expandPower(t.c, 2))}$. The middle term $${monoLatex({ c: 2 * t.c, i: 1, j: 1 })}$ is missing.`,
        },
        moment: AT.expand,
        seconds: 210,
      }
    }
    case 'negative-not-distributed': {
      const wrongMinus = [{ ...(fMonos(p)[0] as Mono), c: -(p[0] as PTerm).c }, ...fMonos(p).slice(1)]
      const numW = collect([...w.fxh, ...wrongMinus])
      return {
        lines: [
          correct.l1,
          correct.l2,
          `f'(x) = ${LIM} \\frac{${plugged(w.fxh, wrongMinus)}}{h}`,
          `= ${LIM} \\frac{${monosLatex(numW)}}{h}`,
          `= ${LIM} \\left(${divideEachByH(numW)}\\right)`,
          `f'(x) \\text{ does not exist}`,
        ],
        errorLine: 2,
        correctLine: correct.l3,
        wrongSym: `(${monosSym([...w.fxh, ...wrongMinus])})/h`,
        correctSym: `(${monosSym([...w.fxh, ...negF])})/h`,
        info: {
          label: 'Applied the negative to only the first term of $f(x)$',
          explanation: `The first error is on ${lineRef(2)}: negative $f(x)$ means we apply the negative to **every** term, so $-(${polyLatex(p)}) = ${monosLatex(negF)}$, not $${monosLatex(wrongMinus)}$. Then every $f(x)$ term cancels and every term left has an $h$.`,
        },
        moment: AT.negativeFx,
        seconds: 175,
      }
    }
    case 'h-zero-too-early':
      return {
        lines: [correct.l1, correct.l2, correct.l3, correct.l4, `= \\frac{${zeroSubLatex(w.num)}}{0} = \\frac{0}{0}`, `f'(x) \\text{ is undefined}`],
        errorLine: 4,
        correctLine: correct.l5,
        correctSym: monosSym(w.dq),
        info: {
          label: 'Plugged in $h = 0$ too early',
          explanation: `The first error is on ${lineRef(4)}: you can't plug in $h = 0$ while $h$ is still in the denominator, because that gives $0$ on the bottom (undefined). There's an $h$ in every term, so first divide one $h$ out of each term: $${limOf(monosLatex(w.dq))}$. Then send $h$ to $0$.`,
        },
        moment: AT.cantPlugZero,
        seconds: 130,
      }
    case 'h-squared-to-one': {
      const raw = w.num.map((m) => ({ ...m, j: 0 }))
      const m2 = w.num.find((u) => u.j >= 2) as Mono
      return {
        lines: [correct.l1, correct.l2, correct.l3, correct.l4, `= ${LIM} \\left(${monosLatex(raw)}\\right)`, `= ${monosLatex(collect(raw))}`],
        errorLine: 4,
        correctLine: correct.l5,
        finalWrong: { latex: monosLatex(mk.hToOne), fn: monoFn(mk.hToOne), sym: monosSym(mk.hToOne) },
        wrongSym: monosSym(raw),
        correctSym: monosSym(w.dq),
        info: {
          label: H_TO_ONE_LABEL,
          explanation: `The first error is on ${lineRef(4)}: divide **one** $h$ out of each term, so $\\frac{${monoLatex(m2)}}{h} = ${monoLatex({ ...m2, j: m2.j - 1 })}$, not $${monoLatex({ ...m2, j: 0 })}$. The line should be $${limOf(monosLatex(w.dq))}$.`,
        },
        moment: AT.divideH,
        seconds: 130,
      }
    }
  }
}

function rootErrorWork(r: RootCase, error: (typeof ERROR_ROOT)[number]): ShownWork {
  const { a, b } = r
  const A = rootInnerH(r)
  const B = rootInner(r)
  const conj = `\\sqrt{${A}} + \\sqrt{${B}}`
  const top = `\\sqrt{${A}} - \\sqrt{${B}}`
  const den = `h\\left(${conj}\\right)`
  const l1 = `f(x+h) = \\sqrt{${a}(x + h)${signed(b)}} = \\sqrt{${A}}`
  const l2 = `f'(x) = ${LIM} \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}`
  const l3 = `= ${LIM} \\frac{\\left(\\sqrt{${A}}\\right)^{2} - \\left(\\sqrt{${B}}\\right)^{2}}{${den}}`
  const l4 = `= ${LIM} \\frac{${A} - \\left(${B}\\right)}{${den}}`
  switch (error) {
    case 'root-no-brackets': {
      const Aw = rootInnerH(r, 1)
      const conjW = `\\sqrt{${Aw}} + \\sqrt{${B}}`
      const denW = `h\\left(${conjW}\\right)`
      return {
        lines: [
          `f(x+h) = \\sqrt{${Aw}}`,
          `f'(x) = ${LIM} \\frac{\\sqrt{${Aw}} - \\sqrt{${B}}}{h} \\times \\frac{${conjW}}{${conjW}}`,
          `= ${LIM} \\frac{${Aw} - \\left(${B}\\right)}{${denW}}`,
          `= ${LIM} \\frac{h}{${denW}}`,
          `= ${LIM} \\frac{1}{${conjW}}`,
          `= \\frac{1}{2\\sqrt{${B}}}`,
        ],
        errorLine: 0,
        correctLine: `f(x+h) = \\sqrt{${a}(x + h)${signed(b)}} = \\sqrt{${A}}`,
        finalWrong: { latex: overRoot(frac(1, 2), B), fn: (x) => 1 / (2 * rootEval(r, x)), sym: `1/(2*${rootSym(r)})` },
        wrongSym: `sqrt(${a}*x + h ${b < 0 ? '-' : '+'} ${Math.abs(b)})`,
        correctSym: rootSym(r, true),
        info: {
          label: 'Left out the brackets inside the root',
          explanation: `The first error is on ${lineRef(0)}: erase the $x$ and put $(x+h)$ in brackets, so $f(x+h) = \\sqrt{${a}(x + h)${signed(b)}} = \\sqrt{${A}}$. The $${a}$ multiplies the $h$ too.`,
        },
        moment: AT.rootFxh,
        seconds: 270,
      }
    }
    case 'split-root':
      return {
        lines: [
          l1,
          `f'(x) = ${LIM} \\frac{${top}}{h}`,
          `= ${LIM} \\frac{${splitRootLatex(r, true)} - \\left(${splitRootLatex(r, false)}\\right)}{h}`,
          `= ${LIM} \\frac{\\sqrt{${a}h}}{h}`,
          `= ${LIM} \\frac{\\sqrt{${a}}}{\\sqrt{h}}`,
          `f'(x) \\text{ does not exist}`,
        ],
        errorLine: 2,
        correctLine: `${LIM} \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}`,
        wrongSym: `sqrt(${a}*h)/h`,
        correctSym: `(${rootSym(r, true)} - ${rootSym(r)})/h`,
        info: {
          label: 'Split the square root into separate roots',
          explanation: `The first error is on ${lineRef(2)}: a square root doesn't split over $+$ and $-$, so $\\sqrt{${A}} \\neq ${splitRootLatex(r, true)}$. Keep the roots whole and multiply by the conjugate, $\\frac{${conj}}{${conj}}$.`,
        },
        moment: AT.rootNoSplit,
        seconds: 240,
      }
    case 'top-only':
      return {
        lines: [
          l1,
          `f'(x) = ${LIM} \\frac{${top}}{h} \\times \\left(${conj}\\right)`,
          `= ${LIM} \\frac{\\left(\\sqrt{${A}}\\right)^{2} - \\left(\\sqrt{${B}}\\right)^{2}}{h}`,
          `= ${LIM} \\frac{${A} - \\left(${B}\\right)}{h}`,
          `= ${LIM} \\frac{${monoLatex({ c: a, i: 0, j: 1 })}}{h}`,
          `= ${a}`,
        ],
        errorLine: 1,
        correctLine: l2,
        finalWrong: { latex: String(a), fn: constFn(a), sym: String(a) },
        wrongSym: `(${rootSym(r, true)} - ${rootSym(r)})/h*(${rootSym(r, true)} + ${rootSym(r)})`,
        correctSym: `(${rootSym(r, true)} - ${rootSym(r)})/h`,
        info: {
          label: 'Multiplied only the top by the conjugate',
          explanation: `The first error is on ${lineRef(1)}: whatever's in the numerator, we've got to put in the denominator too, so multiply by $\\frac{${conj}}{${conj}}$, which equals $1$. Multiplying by $${conj}$ on its own changes the value. With the conjugate on the bottom too, only the $h$ cancels and $f'(x) = ${overRoot(rootDerivative(r), B)}$.`,
        },
        moment: AT.sameTopBottom,
        seconds: 240,
      }
    case 'negative-not-distributed': {
      const wrongTop = `${A} - ${monoLatex({ c: a, i: 1, j: 0 })}${signed(b)}`
      return {
        lines: [
          l1,
          l2,
          l3,
          `= ${LIM} \\frac{${wrongTop}}{${den}}`,
          `= ${LIM} \\frac{${joinTerms([monoLatex({ c: a, i: 0, j: 1 }), num(2 * b)])}}{${den}}`,
          `\\text{The } h \\text{ won't cancel, so } f'(x) \\text{ does not exist.}`,
        ],
        errorLine: 3,
        correctLine: l4,
        wrongSym: `${a}*h ${b < 0 ? '-' : '+'} ${Math.abs(2 * b)}`,
        correctSym: `${a}*h`,
        info: {
          label: 'Applied the negative to only the first term',
          explanation: `The first error is on ${lineRef(3)}: keep $(${B})$ in brackets and apply the negative to both terms: $-(${B}) = ${joinTerms([monoLatex({ c: -a, i: 1, j: 0 }), num(-b)])}$. Then everything cancels except $${monoLatex({ c: a, i: 0, j: 1 })}$, and that $h$ cancels with the $h$ on the bottom.`,
        },
        moment: AT.rootNegative,
        seconds: 195,
      }
    }
  }
}

type ErrorCase = { kind: 'poly'; p: Poly; error: (typeof ERROR_POLY)[number] } | { kind: 'root'; r: RootCase; error: (typeof ERROR_ROOT)[number] }

function pickErrorCase(rng: Rng, d: Difficulty, target: string | undefined): ErrorCase {
  const rootCase = (): RootCase => niceRoot(rng, 1, d === 1 ? 5 : 6, 7)
  const isRootOnly = target === 'root-no-brackets' || target === 'split-root' || target === 'top-only'
  const isPolyOnly = target === 'fxh-no-brackets' || target === 'binomial-square' || target === 'h-zero-too-early' || target === 'h-squared-to-one'
  let useRoot: boolean
  if (isRootOnly) useRoot = true
  else if (isPolyOnly) useRoot = false
  else if (target === 'negative-not-distributed') useRoot = d === 3
  else useRoot = rng.bool(d === 3 ? 0.8 : d === 2 ? 0.4 : 0.25)
  if (useRoot) {
    const error = target ? (target as (typeof ERROR_ROOT)[number]) : rng.pick(ERROR_ROOT)
    return { kind: 'root', r: rootCase(), error }
  }
  const error = target ? (target as (typeof ERROR_POLY)[number]) : rng.pick(ERROR_POLY)
  return { kind: 'poly', p: genPoly(rng, 'quad3'), error }
}

function errorWork(ec: ErrorCase): ShownWork {
  return ec.kind === 'poly' ? polyErrorWork(ec.p, ec.error) : rootErrorWork(ec.r, ec.error)
}

function errorCaseOk(ec: ErrorCase): boolean {
  const work = errorWork(ec)
  if (!work.finalWrong) return true
  if (ec.kind === 'poly') {
    const w = polyWork(ec.p)
    return allDifferent([polyFn(w.deriv), work.finalWrong.fn], POLY_POINTS)
  }
  const ans = rootDerivative(ec.r).toNumber()
  return allDifferent([(x) => ans / rootEval(ec.r, x), work.finalWrong.fn], rangePoints(rootRange(ec.r)))
}

function generateErrorAnalysis(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception
  const ec = generateUntil(
    () => pickErrorCase(rng, d, target),
    errorCaseOk,
    {
      attempts: 200,
      fallback: (): ErrorCase => {
        const isRoot = target === 'root-no-brackets' || target === 'split-root' || target === 'top-only' || (target === undefined && d === 3)
        if (isRoot) return { kind: 'root', r: { c: 1, a: 3, b: -2 }, error: (target as (typeof ERROR_ROOT)[number] | undefined) ?? 'top-only' }
        return { kind: 'poly', p: POLY_FALLBACK.quad3, error: (target as (typeof ERROR_POLY)[number] | undefined) ?? 'negative-not-distributed' }
      },
    },
  )
  const work = errorWork(ec)
  const planted = misconception(ec.error, work.info)
  const fLatex = ec.kind === 'poly' ? polyLatex(ec.p) : cRoot(1, rootInner(ec.r))

  const choices: Choice[] = [
    ...work.lines.map((_, k) => {
      const ch: Choice = { id: String.fromCharCode(97 + k), label: `Line ${k + 1}`, correct: k === work.errorLine }
      if (k !== work.errorLine) ch.misconceptionId = ec.error
      return ch
    }),
    { id: String.fromCharCode(97 + work.lines.length), label: 'There is no error', correct: false, misconceptionId: ec.error },
  ]

  const fullSteps: SolutionStep[] =
    ec.kind === 'poly'
      ? (() => {
          const w = polyWork(ec.p)
          return [...fxhSteps(w), ...quotientSteps(w), ...limitSteps(w)]
        })()
      : (() => {
          const s = rootSteps(ec.r)
          return [...s.a, ...s.b]
        })()

  const answerLatex = ec.kind === 'poly' ? polyLatex(polyWork(ec.p).deriv) : overRoot(rootDerivative(ec.r), rootInner(ec.r))
  const answerOpts = ec.kind === 'poly' ? { prefixLatex: "f'(x) =" } : { prefixLatex: "f'(x) =", sampleRange: rootRange(ec.r) }
  const partB: ProblemPart = {
    id: 'b',
    prompt: "Correct the work and find $f'(x)$.",
    answer: expressionAnswer(answerLatex, answerOpts),
    misconceptions: work.finalWrong ? [misconception(ec.error, work.info, expressionAnswer(work.finalWrong.latex, answerOpts))] : [],
    steps: concluded([FORMULA_STEP, ...fullSteps], "f'(x)"),
  }

  const workMd = work.lines.map((l, k) => `$$\\text{Line ${k + 1}:}\\quad ${l}$$`).join('\n\n')
  const meta: Record<string, string | number | boolean> = {
    f: ec.kind === 'poly' ? polySym(ec.p) : rootSym(ec.r),
    error: ec.error,
    errorLine: work.errorLine + 1,
    answer: ec.kind === 'poly' ? polySym(polyWork(ec.p).deriv) : `${ec.r.a}/(2*${rootSym(ec.r)})`,
    var: 'x',
  }
  if (work.wrongSym) meta.wrongLine = work.wrongSym
  if (work.correctSym) meta.correctLine = work.correctSym
  if (work.finalWrong) meta.wrongAnswer = work.finalWrong.sym

  return makeProblem(ID.error, opts, {
    stem: `A student used first principles to find $f'(x)$ for $f(x) = ${fLatex}$. Here is their work.\n\n${workMd}`,
    parts: [
      {
        id: 'a',
        prompt: 'Which line has the **first** error?',
        answer: { kind: 'choice', choices },
        misconceptions: [planted],
        steps: [
          { text: `Check each line against the one before it. ${work.info.explanation}` },
          { text: 'That line should read:', math: work.correctLine },
          { text: `$\\therefore$ The first error is on ${lineRef(work.errorLine)}.` },
        ],
      },
      partB,
    ],
    hint: 'Check each line against the one before it. Start with $f(x+h)$: is every $x$ replaced by $(x+h)$ in brackets?',
    video: video(work.moment),
    estSeconds: work.seconds + (ec.kind === 'poly' && d > 1 ? 15 : 0),
    category: 'TH',
    marks: 4,
    meta,
  })
}

const errorAnalysisSkill: Skill = {
  id: ID.error,
  title: 'Find the error in first-principles work',
  description: "Spot the first wrong line in a student's first-principles solution, then fix it.",
  lessonId: LESSON_ID,
  misconceptionIds: [...ERROR_MISCONCEPTIONS],
  generate: generateErrorAnalysis,
}

// ---------------------------------------------------------------------------
// Skill 6: notation and reasoning (Communication)
// ---------------------------------------------------------------------------

/** Polynomial case: the plug-in line and the line after dividing out h. */
const NOTATION_POLY_ONLY = ['limit-brackets', 'wrong-limit-variable', 'missing-prime'] as const
/** Square-root case: the conjugate line and why h = 0 can be plugged in at the end. */
const NOTATION_ROOT_ONLY = ['wrong-conjugate', 'top-only', 'why-numerator', 'why-roots-gone', 'h-zero-too-early'] as const
const NOTATION_MISCONCEPTIONS = [...NOTATION_POLY_ONLY, 'dropped-limit', ...NOTATION_ROOT_ONLY] as const
type NotationId = (typeof NOTATION_MISCONCEPTIONS)[number]

function notationPolyInfo(id: NotationId, inside: string): MisconceptionInfo {
  switch (id) {
    case 'limit-brackets':
      return {
        label: 'Left out the brackets after the limit',
        explanation: `Once there's more than one term, put them in brackets after the limit: $${limOf(inside)}$. Without brackets it looks like the limit only applies to the first term, the same way $-5x + h$ looks like the $-5$ only multiplies the $x$.`,
      }
    case 'wrong-limit-variable':
      return {
        label: 'Wrote $x \\to 0$ instead of $h \\to 0$',
        explanation: `It's $h$ that goes to $0$, not $x$: write $${LIM}$. The $x$ stays as it is, because we want $f'(x)$ for every $x$.`,
      }
    case 'missing-prime':
      return {
        label: "Wrote $f(x)$ instead of $f'(x)$",
        explanation: "The formula gives the derivative, so the left side is $f'(x)$ (f prime of x), not $f(x)$.",
      }
    default:
      return droppedLimitInfo
  }
}

const droppedLimitInfo: MisconceptionInfo = {
  label: 'Dropped $\\lim_{h \\to 0}$ too early',
  explanation: `Keep writing $${LIM}$ on every line until you actually send $h$ to $0$. Without it the line claims $f'(x)$ equals an expression that still has $h$ in it, which isn't true.`,
}

function notationRootInfo(id: NotationId, r: RootCase): MisconceptionInfo {
  const A = rootInnerH(r)
  const B = rootInner(r)
  const conj = `\\sqrt{${A}} + \\sqrt{${B}}`
  const top = `\\sqrt{${A}} - \\sqrt{${B}}`
  switch (id) {
    case 'wrong-conjugate':
      return {
        label: "Didn't change the sign in the middle",
        explanation: `The conjugate keeps the same two terms but **changes the sign in the middle**: $${conj}$. Multiplying by $\\frac{${top}}{${top}}$ is still multiplying by $1$, but the top won't become first squared minus second squared, so the roots never go away.`,
      }
    case 'top-only':
      return {
        label: 'Multiplied only the top by the conjugate',
        explanation: `Whatever's in the numerator, we've got to put in the denominator, so it's $\\frac{${conj}}{${conj}}$, which equals $1$. Multiplying by $${conj}$ on its own changes the value.`,
      }
    case 'why-numerator':
      return {
        label: 'Looked at the top instead of the bottom',
        explanation: `What stops us is a $0$ in the **denominator**. Before, the bottom was $h\\left(${conj}\\right)$, which goes to $0$. Now the $h$ is only inside a root that's being added, so the bottom goes to $2\\sqrt{${B}}$, not $0$.`,
      }
    case 'why-roots-gone':
      return {
        label: 'Thought the square roots were gone',
        explanation: `The roots are still in the bottom: $\\frac{${r.a}}{${conj}}$. The conjugate cleared them from the top so the $h$ could cancel. We can plug in now because the bottom goes to $2\\sqrt{${B}}$, not $0$.`,
      }
    case 'h-zero-too-early':
      return {
        label: 'Thought we could plug in $h = 0$ at the start',
        explanation: `At the start, plugging in $h = 0$ gives $\\frac{0}{0}$: the bottom is $h$, so it's $0$, and dividing by $0$ is undefined. We can only plug it in once the $h$ in the denominator has cancelled.`,
      }
    default:
      return droppedLimitInfo
  }
}

function notationVideo(target: string | undefined, rootCase: boolean): Moment {
  switch (target) {
    case 'limit-brackets':
      return AT.limitBrackets
    case 'wrong-conjugate':
      return AT.conjugate
    case 'top-only':
      return AT.sameTopBottom
    case 'why-numerator':
    case 'why-roots-gone':
    case 'h-zero-too-early':
      return AT.whyLimitNow
    default:
      return rootCase ? AT.conjugate : AT.plugIn
  }
}

function notationPolyParts(rng: Rng, d: Difficulty): { fLatex: string; parts: ProblemPart[]; meta: Record<string, string | number | boolean> } {
  const p = genPoly(rng, d === 1 ? rng.pick(['quadc', 'quad3'] as const) : 'quad3')
  const w = polyWork(p)
  const setupTop = plugged(w.fxh, negate(fMonos(p)))
  const inside = monosLatex(w.dq)
  const laterLatex = `${LIM} \\left(${inside}\\right)`
  const info = (id: NotationId) => notationPolyInfo(id, inside)
  const setupChoices = choiceShuffle(rng, [
    { label: `$f'(x) = ${LIM} \\frac{${setupTop}}{h}$`, correct: true },
    { label: `$f'(x) = \\frac{${setupTop}}{h}$`, misconceptionId: 'dropped-limit' },
    { label: `$f'(x) = \\lim_{x \\to 0} \\frac{${setupTop}}{h}$`, misconceptionId: 'wrong-limit-variable' },
    { label: `$f(x) = ${LIM} \\frac{${setupTop}}{h}$`, misconceptionId: 'missing-prime' },
  ])
  const laterChoices = choiceShuffle(rng, [
    { label: `$= ${laterLatex}$`, correct: true },
    { label: `$= ${LIM} ${inside}$`, misconceptionId: 'limit-brackets' },
    { label: `$= ${inside}$`, misconceptionId: 'dropped-limit' },
    { label: `$= \\lim_{x \\to 0} \\left(${inside}\\right)$`, misconceptionId: 'wrong-limit-variable' },
  ])
  return {
    fLatex: polyLatex(p),
    meta: { f: polySym(p), answer: polySym(w.deriv), after: monosSym(w.dq), var: 'x' },
    parts: [
      {
        id: 'a',
        prompt: 'Which is the correct way to write the line after plugging $f(x+h)$ and $f(x)$ into the formula?',
        answer: { kind: 'choice', choices: setupChoices },
        misconceptions: (['dropped-limit', 'wrong-limit-variable', 'missing-prime'] as const).map((id) => misconception(id, info(id))),
        steps: concluded([
          {
            text: "Write $f'(x)$ on the left (we're finding the derivative), keep $\\lim_{h \\to 0}$ in front (it's $h$ that goes to $0$), and put the whole numerator over $h$.",
            math: `f'(x) = ${LIM} \\frac{${setupTop}}{h}`,
          },
        ], "f'(x)"),
      },
      {
        id: 'b',
        prompt: 'Which is the correct way to write the line after dividing one $h$ out of every term?',
        answer: { kind: 'choice', choices: laterChoices },
        misconceptions: (['limit-brackets', 'dropped-limit', 'wrong-limit-variable'] as const).map((id) => misconception(id, info(id))),
        steps: concluded([
          {
            text: "There's more than one term now, so they go in brackets after the limit; without brackets it looks like the limit only applies to the first term. Keep $\\lim_{h \\to 0}$ until you actually send $h$ to $0$.",
            math: `= ${laterLatex}`,
          },
        ], "f'(x)"),
      },
    ],
  }
}

function notationRootParts(rng: Rng): { fLatex: string; parts: ProblemPart[]; meta: Record<string, string | number | boolean> } {
  const r = niceRoot(rng, 1, 6, 7)
  const A = rootInnerH(r)
  const B = rootInner(r)
  const top = `\\sqrt{${A}} - \\sqrt{${B}}`
  const conj = `\\sqrt{${A}} + \\sqrt{${B}}`
  const info = (id: NotationId) => notationRootInfo(id, r)
  const conjugateChoices = choiceShuffle(rng, [
    { label: `$f'(x) = ${LIM} \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}$`, correct: true },
    { label: `$f'(x) = ${LIM} \\frac{${top}}{h} \\times \\frac{${top}}{${top}}$`, misconceptionId: 'wrong-conjugate' },
    { label: `$f'(x) = ${LIM} \\frac{${top}}{h} \\times \\left(${conj}\\right)$`, misconceptionId: 'top-only' },
    { label: `$f'(x) = \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}$`, misconceptionId: 'dropped-limit' },
  ])
  const whyChoices = choiceShuffle(rng, [
    {
      label: `The $h$ multiplying the whole bottom has cancelled. The $h$ left is inside a root being added, so the bottom goes to $2\\sqrt{${B}}$, not $0$.`,
      correct: true,
    },
    { label: `The top, $${r.a}$, has no $h$ in it any more, so plugging in $h = 0$ can't change the top and nothing is undefined.`, misconceptionId: 'why-numerator' },
    { label: 'Multiplying by the conjugate got rid of all the square roots, so there is nothing left that could be undefined.', misconceptionId: 'why-roots-gone' },
    { label: 'We could have plugged in $h = 0$ at any step. Waiting until the end just keeps the work shorter and neater.', misconceptionId: 'h-zero-too-early' },
  ])
  return {
    fLatex: cRoot(1, B),
    meta: { f: rootSym(r), answer: `${r.a}/(2*${rootSym(r)})`, after: `${r.a}/(${rootSym(r, true)} + ${rootSym(r)})`, var: 'x' },
    parts: [
      {
        id: 'a',
        prompt: 'Which is the correct way to write the line where we multiply by the conjugate?',
        answer: { kind: 'choice', choices: conjugateChoices },
        misconceptions: (['wrong-conjugate', 'top-only', 'dropped-limit'] as const).map((id) => misconception(id, info(id))),
        steps: concluded([
          {
            text: "The conjugate keeps the same two terms but changes the sign in the middle. Put it on top and bottom, so we're multiplying by $1$, and keep $\\lim_{h \\to 0}$ in front.",
            math: `f'(x) = ${LIM} \\frac{${top}}{h} \\times \\frac{${conj}}{${conj}}`,
          },
        ], "f'(x)"),
      },
      {
        id: 'b',
        // the bottom in its own formula, not the whole limit: a fraction is one box, and
        // "lim 3/(√(3x + 3h + 2) + √(3x + 2))" ran 31 px past a worksheet prompt's column at 320 px
        prompt: `After multiplying out and cancelling the $h$, the student's limit has $${r.a}$ on top and $${conj}$ on the bottom. Why can we plug in $h = 0$ now, when we couldn't before?`,
        answer: { kind: 'choice', choices: whyChoices },
        misconceptions: (['why-numerator', 'why-roots-gone', 'h-zero-too-early'] as const).map((id) => misconception(id, info(id))),
        steps: concluded([
          {
            text: `Before, the bottom was $h(${conj})$: plugging in $h = 0$ makes it $0$, and dividing by $0$ is undefined. Now that $h$ has cancelled, and the $h$ left is inside a root that's being added, so the bottom won't go to $0$.`,
            math: `= \\frac{${r.a}}{\\sqrt{${B}} + \\sqrt{${B}}} = \\frac{${r.a}}{2\\sqrt{${B}}}`,
          },
        ], "f'(x)"),
      },
    ],
  }
}

function generateNotation(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception ?? ''
  const rootCase = (NOTATION_ROOT_ONLY as readonly string[]).includes(target) || (d === 3 && !(NOTATION_POLY_ONLY as readonly string[]).includes(target))
  const built = rootCase ? notationRootParts(rng) : notationPolyParts(rng, d)

  return makeProblem(ID.notation, opts, {
    stem: `A student is using first principles to find $f'(x)$ for $f(x) = ${built.fLatex}$.`,
    parts: built.parts,
    hint: rootCase
      ? 'The conjugate: same two terms, sign in the middle changed, the same on top and bottom. And we can only plug in $h = 0$ when the bottom won\'t become $0$.'
      : "Look for three things: $f'(x)$ on the left, $\\lim_{h \\to 0}$ on every line, and brackets when the limit applies to more than one term.",
    video: video(notationVideo(opts.targetMisconception, rootCase)),
    estSeconds: rootCase ? 90 : 60,
    category: 'COM',
    marks: 2,
    meta: built.meta,
  })
}

const notationSkill: Skill = {
  id: ID.notation,
  title: 'Writing and explaining first principles',
  description: "Write f′(x), lim h→0, the brackets and the conjugate correctly, and explain when h = 0 can be plugged in.",
  lessonId: LESSON_ID,
  misconceptionIds: [...NOTATION_MISCONCEPTIONS],
  generate: generateNotation,
}

export const firstPrinciplesSkills: Skill[] = [fxhSkill, polyDerivativeSkill, rootDerivativeSkill, slopeSkill, errorAnalysisSkill, notationSkill]
