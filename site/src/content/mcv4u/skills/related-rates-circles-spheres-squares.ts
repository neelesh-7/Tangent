/**
 * Skills for ../lessons/related-rates-circles-spheres-squares.ts: the balloon video
 * (media/analysis/IMG_7713_1159MB.json). His example: a spherical balloon's radius grows at
 * 0.5 cm/s; find the rate of change of the surface area when SA = 100π cm² (20π cm²/s).
 *
 * Every solution follows his steps, in his order:
 *   1. underline the givens (black) and the unknown (blue);
 *   2. the shape tells us which equation to use: SA = 4πr²  (1)   (cm² hints that r is squared);
 *   3. differentiate with respect to t: 4π is a constant factor, and the chain rule in Leibniz
 *      form gives d(r²)/dr · dr/dt, so d(SA)/dt = 4π(2r) dr/dt = 8πr dr/dt  (2);
 *   4. what we have / what we need: r is the only variable left, so solve for r in (1) first,
 *      then plug r and dr/dt into (2); units cm · cm/s = cm²/s.
 * Values are only ever put in after differentiating.
 *
 * Worksheets (docs/curriculum/unit-2-related-rates.md, Day 3 and Day 4, and the other tests'
 * related-rates items): the same shapes and question types (circle area for ripples and oil
 * slicks, sphere volume for balloons, a square's area, given the radius or given the area or
 * volume so the radius comes first), numbers of the same size and units (cm/s, m/min), and the
 * wording "Determine the rate at which… at the instant when…". Their own numbers are rejected
 * (`isWorksheetCase`), and so is his example.
 *
 * Owner rule: practice only covers what the video teaches. The video does one example: a
 * sphere's surface area, finding d(SA)/dt from dr/dt. So the lesson practices the sphere's
 * surface area with the radius given (difficulty 1) or the surface area given, so r comes first
 * (difficulties 2 and 3, his example's shape), and "find the mistake" on that same example.
 * Held back (generators kept, listed in the lesson's heldBackSkills until a video teaches them):
 * circles and squares, spheres' and cubes' volume, and the other direction (given dQ/dt, find
 * dr/dt or ds/dt). Not practiced at all: shrinking quantities (negative rates), instants given by
 * elapsed time (r = rate × time), cylinders and prisms (the product rule with two changing
 * dimensions).
 */
import { Fraction } from '../../../engine/fmt'
import { difficultyOf, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'
import {
  ROUND_PROMPT,
  aboutText,
  conclusion,
  exact,
  exactAnswer,
  exactLatex,
  exactValue,
  exactWithApprox,
  given,
  givensStep,
  mistakeChoices,
  MIN_ANSWER,
  rateUnit,
  rateUnitLatex,
  sizeUnit,
  sizeUnitLatex,
  spreadOut,
  type Exact,
  type Units,
} from './related-rates-common'

const LESSON_ID = 'mcv4u.u2.related-rates-circles-spheres-squares'

/**
 * Final-video seconds, mapped from IMG_7713 source times through media/edl/related-rates-spheres.json
 * (final = final_start + (t − in)) and checked against frame grabs of the render.
 */
const T = {
  /** "your givens and your unknowns" (src 48.22) */
  givens: 56.0,
  /** "we're going to bring out our surface area for the sphere equation" (src 142.36) */
  relationship: 147.4,
  /** "you're going to have to memorize before going into the test" (src 155.72) */
  formulas: 160.8,
  /** "...because we know that our surface area is going to be centimeters squared" (src 163.84) */
  unitsHint: 168.9,
  /** "we also need our rate of change equation ... the derivative ... with respect to time" (src 193.74) */
  differentiate: 198.8,
  /** "We don't have to worry about ... deriving the 4 pi because it's a constant" (src 249.46) */
  constant: 237.5,
  /** "apply the chain rule here to get d of r squared over dr times dr over dt" (src 263.14) */
  chain: 251.3,
  /** "here we're able to differentiate r ... this is just our power rule" (src 300.38) */
  powerRule: 288.5,
  /** "okay so what do we have from all of these variables and what do we not have" (src 346.17) */
  haveNeed: 334.3,
  /** "So now we're going to ... solve R in first equation" (src 429.51) */
  solveR: 417.6,
  /** "r equals the square root of 25" (src 472.14) */
  rootR: 456.2,
  /** "Now because we have our r ... in our second equation, solve d of sa over d of t" (src 476.26) */
  plugIn: 460.3,
  /** "And we get the centimeter squared per second because..." (src 583.01) */
  units: 567.1,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

// ---------------------------------------------------------------------------
// Exact arithmetic
// ---------------------------------------------------------------------------

const times = (e: Exact, k: Fraction | number): Exact => ({ ...e, c: e.c.mul(k) })

function over(a: Exact, b: Exact): Exact | null {
  const pi = a.pi - b.pi
  if (pi < -1 || pi > 1 || b.c.isZero()) return null
  return { c: a.c.div(b.c), pi: pi as -1 | 0 | 1, rootNum: 1, rootDen: 1 }
}

const ZERO = exact(0)

// ---------------------------------------------------------------------------
// Shapes: Q = K·x^n
// ---------------------------------------------------------------------------

type ShapeId = 'sphere-sa' | 'sphere-v' | 'circle-a' | 'square-a' | 'cube-v'

/** The formula a student mixes the shape up with (circumference for area, volume for surface area…). */
interface WrongFormula {
  name: string
  formula: string
  /** what they would write after differentiating */
  derivative: string
  /** coefficient of dx/dt in that derivative, at x */
  coef: (x: number) => Exact
}

interface Shape {
  id: ShapeId
  /** SA, V, A */
  q: string
  /** \frac{d(SA)}{dt}, \frac{dV}{dt} */
  dq: string
  qName: string
  x: 'r' | 's'
  dx: string
  xName: string
  K: Exact
  n: 2 | 3
  /** "SA = 4\pi r^{2}" */
  formula: string
  /** the first derivative line he writes: d(SA)/dt = 4π d(r²)/dt */
  firstLine: string
  /** chain rule (Leibniz) and power rule, ending in the coefficient times dx/dt */
  chain: string
  /** "8\pi r" — what multiplies dx/dt */
  coefLatex: string
  /** words for "4π is a constant" (empty when K = 1) */
  constantWords: string
  /** what the units say about the power */
  unitsWords: string
  wrong: WrongFormula
}

const SHAPES: Record<ShapeId, Shape> = {
  'sphere-sa': {
    id: 'sphere-sa',
    q: 'SA',
    dq: '\\frac{d(SA)}{dt}',
    qName: 'surface area',
    x: 'r',
    dx: '\\frac{dr}{dt}',
    xName: 'radius',
    K: exact(4, 1),
    n: 2,
    formula: 'SA = 4\\pi r^{2}',
    firstLine: '\\frac{d(SA)}{dt} = 4\\pi\\frac{d(r^{2})}{dt}',
    chain: '\\frac{d(SA)}{dt} = 4\\pi\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt} = 4\\pi(2r)\\frac{dr}{dt} = 8\\pi r\\frac{dr}{dt}',
    coefLatex: '8\\pi r',
    constantWords: '$4\\pi$ is a constant, so it just stays in front as a factor.',
    unitsWords: 'A surface area is in square units, so $r$ is squared.',
    wrong: {
      name: 'the volume of a sphere',
      formula: 'V = \\frac{4}{3}\\pi r^{3}',
      derivative: '\\frac{dV}{dt} = 4\\pi r^{2}\\frac{dr}{dt}',
      coef: (x) => exact(4 * x * x, 1),
    },
  },
  'sphere-v': {
    id: 'sphere-v',
    q: 'V',
    dq: '\\frac{dV}{dt}',
    qName: 'volume',
    x: 'r',
    dx: '\\frac{dr}{dt}',
    xName: 'radius',
    K: exact(new Fraction(4, 3), 1),
    n: 3,
    formula: 'V = \\frac{4}{3}\\pi r^{3}',
    firstLine: '\\frac{dV}{dt} = \\frac{4}{3}\\pi\\frac{d(r^{3})}{dt}',
    chain: '\\frac{dV}{dt} = \\frac{4}{3}\\pi\\frac{d(r^{3})}{dr}\\cdot\\frac{dr}{dt} = \\frac{4}{3}\\pi(3r^{2})\\frac{dr}{dt} = 4\\pi r^{2}\\frac{dr}{dt}',
    coefLatex: '4\\pi r^{2}',
    constantWords: '$\\frac{4}{3}\\pi$ is a constant, so it just stays in front as a factor.',
    unitsWords: 'A volume is in cubic units, so $r$ is cubed.',
    wrong: {
      name: 'the surface area of a sphere',
      formula: 'SA = 4\\pi r^{2}',
      derivative: '\\frac{d(SA)}{dt} = 8\\pi r\\frac{dr}{dt}',
      coef: (x) => exact(8 * x, 1),
    },
  },
  'circle-a': {
    id: 'circle-a',
    q: 'A',
    dq: '\\frac{dA}{dt}',
    qName: 'area',
    x: 'r',
    dx: '\\frac{dr}{dt}',
    xName: 'radius',
    K: exact(1, 1),
    n: 2,
    formula: 'A = \\pi r^{2}',
    firstLine: '\\frac{dA}{dt} = \\pi\\frac{d(r^{2})}{dt}',
    chain: '\\frac{dA}{dt} = \\pi\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt} = \\pi(2r)\\frac{dr}{dt} = 2\\pi r\\frac{dr}{dt}',
    coefLatex: '2\\pi r',
    constantWords: '$\\pi$ is a constant, so it just stays in front as a factor.',
    unitsWords: 'An area is in square units, so $r$ is squared.',
    wrong: {
      name: 'the circumference of a circle',
      formula: 'C = 2\\pi r',
      derivative: '\\frac{dC}{dt} = 2\\pi\\frac{dr}{dt}',
      coef: () => exact(2, 1),
    },
  },
  'square-a': {
    id: 'square-a',
    q: 'A',
    dq: '\\frac{dA}{dt}',
    qName: 'area',
    x: 's',
    dx: '\\frac{ds}{dt}',
    xName: 'side length',
    K: exact(1),
    n: 2,
    formula: 'A = s^{2}',
    firstLine: '\\frac{dA}{dt} = \\frac{d(s^{2})}{dt}',
    chain: '\\frac{dA}{dt} = \\frac{d(s^{2})}{ds}\\cdot\\frac{ds}{dt} = 2s\\frac{ds}{dt}',
    coefLatex: '2s',
    constantWords: '',
    unitsWords: 'An area is in square units, so $s$ is squared.',
    wrong: {
      name: 'the perimeter of a square',
      formula: 'P = 4s',
      derivative: '\\frac{dP}{dt} = 4\\frac{ds}{dt}',
      coef: () => exact(4),
    },
  },
  'cube-v': {
    id: 'cube-v',
    q: 'V',
    dq: '\\frac{dV}{dt}',
    qName: 'volume',
    x: 's',
    dx: '\\frac{ds}{dt}',
    xName: 'edge length',
    K: exact(1),
    n: 3,
    formula: 'V = s^{3}',
    firstLine: '\\frac{dV}{dt} = \\frac{d(s^{3})}{dt}',
    chain: '\\frac{dV}{dt} = \\frac{d(s^{3})}{ds}\\cdot\\frac{ds}{dt} = 3s^{2}\\frac{ds}{dt}',
    coefLatex: '3s^{2}',
    constantWords: '',
    unitsWords: 'A volume is in cubic units, so $s$ is cubed.',
    wrong: {
      name: 'the surface area of a cube',
      formula: 'SA = 6s^{2}',
      derivative: '\\frac{d(SA)}{dt} = 12s\\frac{ds}{dt}',
      coef: (x) => exact(12 * x),
    },
  },
}

/** K·n·x^(n−1): what multiplies dx/dt at x. */
const coefAt = (s: Shape, x: number): Exact => times(s.K, s.n * x ** (s.n - 1))
/** Q = K·x^n */
const valueAt = (s: Shape, x: number): Exact => times(s.K, x ** s.n)

const isPiShape = (s: Shape): boolean => s.K.pi === 1

// ---------------------------------------------------------------------------
// One question: which rate is unknown, and how the instant is given
// ---------------------------------------------------------------------------

/**
 * 'Q-at-x': given dx/dt and x, find dQ/dt.          (Day 3 Ex 1a)
 * 'Q-at-Q': given dx/dt and Q, find x, then dQ/dt.  (his example; Day 3 Ex 1b)
 * 'x-at-x': given dQ/dt and x, find dx/dt.          (Day 3 Ex 2)
 * 'x-at-Q': given dQ/dt and Q, find x, then dx/dt.  (Day 4 Ex 1; the square on another test)
 */
type Kind = 'Q-at-x' | 'Q-at-Q' | 'x-at-x' | 'x-at-Q'

const findsQ = (k: Kind): boolean => k === 'Q-at-x' || k === 'Q-at-Q'
const givenQ = (k: Kind): boolean => k === 'Q-at-Q' || k === 'x-at-Q'

interface Case {
  shape: Shape
  kind: Kind
  x0: number
  /** dx/dt (when dQ/dt is the unknown) */
  v: number
  /** dQ/dt (when dx/dt is the unknown) */
  Q: Exact
  u: Units
  /** which story */
  story: number
}

/** The answer: dQ/dt or dx/dt. */
function answerOf(c: Case): Exact | null {
  const D = coefAt(c.shape, c.x0)
  return findsQ(c.kind) ? times(D, c.v) : over(c.Q, D)
}

type MistakeId =
  | 'forgot-chain-factor'
  | 'substituted-first'
  | 'forgot-to-bring-down'
  | 'dropped-constant-factor'
  | 'used-wrong-formula'
  | 'divided-wrong-way'
  | 'no-root'
  | 'forgot-the-4'

/** The rate each mistake gives on this case (null when it can't happen here). */
function wrongRates(c: Case): Record<MistakeId, Exact | null> {
  const s = c.shape
  const D = coefAt(s, c.x0)
  const withX = (x: number): Exact | null => (findsQ(c.kind) ? times(coefAt(s, x), c.v) : over(c.Q, coefAt(s, x)))
  const bring = times(s.K, c.x0 ** (s.n - 1))
  const noK = exact(s.n * c.x0 ** (s.n - 1))
  const wrongCoef = s.wrong.coef(c.x0)
  return {
    'forgot-chain-factor': findsQ(c.kind) ? D : null,
    'substituted-first': findsQ(c.kind) ? ZERO : null,
    'forgot-to-bring-down': findsQ(c.kind) ? times(bring, c.v) : over(c.Q, bring),
    'dropped-constant-factor': s.K.pi === 1 ? (findsQ(c.kind) ? times(noK, c.v) : over(c.Q, noK)) : null,
    'used-wrong-formula': findsQ(c.kind) ? times(wrongCoef, c.v) : over(c.Q, wrongCoef),
    'divided-wrong-way': findsQ(c.kind) ? null : over(D, c.Q),
    'no-root': givenQ(c.kind) ? withX(c.x0 ** s.n) : null,
    'forgot-the-4': givenQ(c.kind) && s.id === 'sphere-sa' ? withX(2 * c.x0) : null,
  }
}

/** The x each part-(a) mistake gives (null when it can't happen). */
function wrongX(c: Case): Partial<Record<MistakeId, number>> {
  if (!givenQ(c.kind)) return {}
  const out: Partial<Record<MistakeId, number>> = { 'no-root': c.x0 ** c.shape.n }
  if (c.shape.id === 'sphere-sa') out['forgot-the-4'] = 2 * c.x0
  return out
}

const RATE_MISTAKES: readonly MistakeId[] = [
  'forgot-chain-factor',
  'substituted-first',
  'forgot-to-bring-down',
  'dropped-constant-factor',
  'used-wrong-formula',
  'divided-wrong-way',
  'no-root',
  'forgot-the-4',
]

/** Which kinds and shapes can show a misconception (for targeted practice). */
function fits(target: MistakeId, shape: Shape, kind: Kind): boolean {
  switch (target) {
    case 'forgot-chain-factor':
    case 'substituted-first':
      return findsQ(kind)
    case 'divided-wrong-way':
      return !findsQ(kind)
    case 'no-root':
      return givenQ(kind)
    case 'forgot-the-4':
      return givenQ(kind) && shape.id === 'sphere-sa'
    case 'dropped-constant-factor':
      return isPiShape(shape)
    default:
      return true
  }
}

// ---------------------------------------------------------------------------
// Numbers, worksheets and his example
// ---------------------------------------------------------------------------

const X0: Record<ShapeId, readonly number[]> = {
  'sphere-sa': [2, 3, 4, 6, 7, 8, 9, 10, 12],
  'sphere-v': [2, 3, 4, 5, 6, 8, 9, 10],
  'circle-a': [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20],
  'square-a': [3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20],
  'cube-v': [2, 3, 4, 5, 6, 8, 10],
}
const RATES: readonly number[] = [0.5, 1, 1.5, 2, 2.5, 3, 4]
/** dx/dt when it is the unknown (then dQ/dt = coefficient × this) */
const UNKNOWN_RATES: readonly Fraction[] = [
  new Fraction(1, 2),
  new Fraction(1, 4),
  new Fraction(3, 4),
  new Fraction(1, 3),
  new Fraction(2, 3),
  new Fraction(1, 5),
  new Fraction(2, 5),
  new Fraction(3, 5),
  new Fraction(3, 2),
  new Fraction(1),
  new Fraction(2),
  new Fraction(3, 8),
  new Fraction(5, 8),
  new Fraction(5, 4),
]

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9

/** The class handouts' and tests' own instances (and his example), never asked as they are. */
function isWorksheetCase(c: Case): boolean {
  const s = c.shape.id
  const Qv = exactValue(c.Q)
  if (s === 'sphere-sa' && c.x0 === 5 && near(c.v, 0.5)) return true // his example: SA = 100π, 0.5 cm/s
  if (s === 'circle-a' && near(c.v, 3) && (c.x0 === 4 || c.x0 === 9 || c.x0 === 12)) return true // ripples: r = 4, A = 81π, 4 s (Day 3)
  if (s === 'circle-a' && near(c.v, 3) && c.x0 === 30) return true // oil spill after 10 min (test)
  if (s === 'sphere-v' && c.x0 === 12 && near(Math.abs(Qv), 8)) return true // deflating balloon (Day 3 Ex 2)
  if (s === 'sphere-v' && (c.x0 === 7 || c.x0 === 6) && near(Qv, 8 * Math.PI)) return true // filling balloon (Day 4)
  if (s === 'sphere-v' && c.x0 === 3 && near(Qv, 3 * Math.PI)) return true // balloon on two other tests
  if (s === 'square-a' && c.x0 === 10 && near(Qv, 16)) return true // square on another test
  return false
}

// ---------------------------------------------------------------------------
// Stories (paraphrased from the handouts' situations; all growing)
// ---------------------------------------------------------------------------

const CM_S: Units = { len: 'cm', time: 's' }
const M_MIN: Units = { len: 'm', time: 'min' }
const CM_MIN: Units = { len: 'cm', time: 'min' }

interface Story {
  units: Units
  /** the thing, for the stem: "a spherical balloon" */
  thing: string
  /** sentence for a known dx/dt: "A spherical balloon is being inflated so that its radius increases at 2 cm/s." */
  xRate: (v: string, unit: string) => string
  /** sentence for a known dQ/dt */
  qRate: (Q: string, unit: string) => string
}

const STORIES: Record<ShapeId, readonly Story[]> = {
  'sphere-sa': [
    {
      units: CM_S,
      thing: 'the balloon',
      xRate: (v, u) => `A spherical balloon is being inflated so that its radius increases at ${v} ${u}.`,
      qRate: (Q, u) => `A spherical balloon is being inflated so that its surface area increases at ${Q} ${u}.`,
    },
    {
      units: CM_S,
      thing: 'the bubble',
      xRate: (v, u) => `A spherical soap bubble is growing, and its radius increases at ${v} ${u}.`,
      qRate: (Q, u) => `A spherical soap bubble is growing, and its surface area increases at ${Q} ${u}.`,
    },
    {
      units: CM_MIN,
      thing: 'the snowball',
      xRate: (v, u) => `A spherical snowball rolls through fresh snow, and its radius grows at ${v} ${u}.`,
      qRate: (Q, u) => `A spherical snowball rolls through fresh snow, and its surface area grows at ${Q} ${u}.`,
    },
  ],
  'sphere-v': [
    {
      units: CM_S,
      thing: 'the balloon',
      xRate: (v, u) => `A spherical balloon is being inflated so that its radius increases at ${v} ${u}.`,
      qRate: (Q, u) => `Air is pumped into a spherical balloon at ${Q} ${u}.`,
    },
    {
      units: M_MIN,
      thing: 'the weather balloon',
      xRate: (v, u) => `A spherical weather balloon is filled with helium, and its radius increases at ${v} ${u}.`,
      qRate: (Q, u) => `A spherical weather balloon is filled with helium at ${Q} ${u}.`,
    },
  ],
  'circle-a': [
    {
      units: CM_S,
      thing: 'the ripple',
      xRate: (v, u) => `A stone dropped into a pond makes a circular ripple whose radius grows at ${v} ${u}.`,
      qRate: (Q, u) => `A stone dropped into a pond makes a circular ripple whose area grows at ${Q} ${u}.`,
    },
    {
      units: M_MIN,
      thing: 'the oil slick',
      xRate: (v, u) => `Oil leaking from a ship spreads in a circle, and the radius of the slick grows at ${v} ${u}.`,
      qRate: (Q, u) => `Oil leaking from a ship spreads in a circle, and the area of the slick grows at ${Q} ${u}.`,
    },
  ],
  'square-a': [
    {
      units: CM_S,
      thing: 'the square',
      xRate: (v, u) => `Each side of a square grows at ${v} ${u}.`,
      qRate: (Q, u) => `The area of a square grows at ${Q} ${u}.`,
    },
    {
      units: CM_MIN,
      thing: 'the square sheet',
      xRate: (v, u) => `A square sheet of metal is heated, and each side grows at ${v} ${u}.`,
      qRate: (Q, u) => `A square sheet of metal is heated, and its area grows at ${Q} ${u}.`,
    },
  ],
  'cube-v': [
    {
      units: CM_S,
      thing: 'the cube',
      xRate: (v, u) => `Each edge of a cube grows at ${v} ${u}.`,
      qRate: (Q, u) => `The volume of a cube grows at ${Q} ${u}.`,
    },
  ],
}

const storyOf = (c: Case): Story => STORIES[c.shape.id][c.story] as Story
const qPower = (s: Shape): 2 | 3 => (s.n === 2 ? 2 : 3)

// ---------------------------------------------------------------------------
// Generating a case
// ---------------------------------------------------------------------------

function makeCase(rng: Rng, shape: Shape, kind: Kind): Case {
  const story = rng.int(0, STORIES[shape.id].length - 1)
  const u = (STORIES[shape.id][story] as Story).units
  const x0 = rng.pick(X0[shape.id])
  const v = rng.pick(RATES)
  // the unknown dx/dt is a nice fraction; dQ/dt = coefficient × it, with or without π (1/π answers)
  const w = rng.pick(UNKNOWN_RATES)
  const D = coefAt(shape, x0)
  const keepPi = !isPiShape(shape) || rng.bool(0.65)
  const Q: Exact = keepPi ? times(D, w) : exact(D.c.mul(w))
  return { shape, kind, x0, v, Q, u, story }
}

function goodCase(c: Case): boolean {
  if (isWorksheetCase(c)) return false
  if (!findsQ(c.kind) && (!c.Q.c.isInteger() || c.Q.c.num > 1200)) return false
  const ans = answerOf(c)
  if (!ans) return false
  const a = exactValue(ans)
  if (a < MIN_ANSWER || a > 5000) return false
  const wrong = wrongRates(c)
  if (!spreadOut([a, ...RATE_MISTAKES.flatMap((id) => (wrong[id] ? [exactValue(wrong[id] as Exact)] : []))])) return false
  const wx = wrongX(c)
  return spreadOut([c.x0, ...Object.values(wx)])
}

const FALLBACK: Record<ShapeId, Record<Kind, Omit<Case, 'shape' | 'kind'>>> = {
  'sphere-sa': {
    'Q-at-x': { x0: 6, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'Q-at-Q': { x0: 4, v: 1.5, Q: exact(0), u: CM_S, story: 0 },
    'x-at-x': { x0: 3, v: 1, Q: exact(18, 1), u: CM_S, story: 0 },
    'x-at-Q': { x0: 4, v: 1, Q: exact(24, 1), u: CM_S, story: 0 },
  },
  'sphere-v': {
    'Q-at-x': { x0: 4, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'Q-at-Q': { x0: 3, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'x-at-x': { x0: 4, v: 1, Q: exact(32, 1), u: CM_S, story: 0 },
    'x-at-Q': { x0: 3, v: 1, Q: exact(18, 1), u: CM_S, story: 0 },
  },
  'circle-a': {
    'Q-at-x': { x0: 6, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'Q-at-Q': { x0: 7, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'x-at-x': { x0: 5, v: 1, Q: exact(6, 1), u: CM_S, story: 0 },
    'x-at-Q': { x0: 6, v: 1, Q: exact(9, 1), u: CM_S, story: 0 },
  },
  'square-a': {
    'Q-at-x': { x0: 8, v: 1.5, Q: exact(0), u: CM_S, story: 0 },
    'Q-at-Q': { x0: 9, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'x-at-x': { x0: 6, v: 1, Q: exact(9), u: CM_S, story: 0 },
    'x-at-Q': { x0: 8, v: 1, Q: exact(12), u: CM_S, story: 0 },
  },
  'cube-v': {
    'Q-at-x': { x0: 4, v: 0.5, Q: exact(0), u: CM_S, story: 0 },
    'Q-at-Q': { x0: 3, v: 2, Q: exact(0), u: CM_S, story: 0 },
    'x-at-x': { x0: 4, v: 1, Q: exact(12), u: CM_S, story: 0 },
    'x-at-Q': { x0: 5, v: 1, Q: exact(15), u: CM_S, story: 0 },
  },
}

type Option = { shape: ShapeId; kind: Kind }

/**
 * A case from this difficulty's options. A targeted misconception that none of them can show
 * (e.g. "forgot to take the root" when the radius is given) borrows the skill's other options.
 */
function caseFor(rng: Rng, options: readonly Option[], target: MistakeId | undefined, everyOption: readonly Option[] = options): Case {
  const fitting = (list: readonly Option[]) => (target ? list.filter((o) => fits(target, SHAPES[o.shape], o.kind)) : list)
  const here = fitting(options)
  const elsewhere = fitting(everyOption)
  const pool = here.length > 0 ? here : elsewhere.length > 0 ? elsewhere : options
  let pick = rng.pick(pool)
  return (
    generateUntilCase(
      () => {
        pick = rng.pick(pool)
        return makeCase(rng, SHAPES[pick.shape], pick.kind)
      },
      (c) => goodCase(c) && (!target || wrongRates(c)[target] !== null || wrongX(c)[target] !== undefined),
    ) ?? { shape: SHAPES[pick.shape], kind: pick.kind, ...FALLBACK[pick.shape][pick.kind] }
  )
}

function generateUntilCase(make: () => Case, accept: (c: Case) => boolean): Case | null {
  for (let i = 0; i < 150; i++) {
    const c = make()
    if (accept(c)) return c
  }
  return null
}

// ---------------------------------------------------------------------------
// Words and LaTeX for one case
// ---------------------------------------------------------------------------

const qUnit = (c: Case): string => sizeUnit(c.u, qPower(c.shape))
const qRateUnit = (c: Case): string => rateUnit(c.u, qPower(c.shape))
const xRateUnit = (c: Case): string => rateUnit(c.u)
const qUnitL = (c: Case): string => sizeUnitLatex(c.u, qPower(c.shape))
const qRateUnitL = (c: Case): string => rateUnitLatex(c.u, qPower(c.shape))
const xRateUnitL = (c: Case): string => rateUnitLatex(c.u)
const xUnitL = (c: Case): string => sizeUnitLatex(c.u)

/** "$64\pi$ cm²" */
const q0Text = (c: Case): string => `$${exactLatex(valueAt(c.shape, c.x0))}$ ${qUnit(c)}`

function stemOf(c: Case): string {
  const st = storyOf(c)
  const s = c.shape
  const setup = findsQ(c.kind) ? st.xRate(given(c.v), xRateUnit(c)) : st.qRate(`$${exactLatex(c.Q)}$`, qRateUnit(c))
  const at = givenQ(c.kind) ? `the ${s.qName} is ${q0Text(c)}` : `the ${s.xName} is ${c.x0} ${c.u.len}`
  const ask = findsQ(c.kind)
    ? `Determine the rate at which the ${s.qName} is increasing at the instant when ${at}.`
    : `How fast is the ${s.xName} increasing at the instant when ${at}?`
  return `${setup} ${ask}`
}

const unknownLatex = (c: Case): string => (findsQ(c.kind) ? c.shape.dq : c.shape.dx)

function givenLatex(c: Case): string[] {
  const s = c.shape
  const rate = findsQ(c.kind) ? `${s.dx} = ${given(c.v)}${xRateUnitL(c)}` : `${s.dq} = ${exactLatex(c.Q)}${qRateUnitL(c)}`
  const at = givenQ(c.kind) ? `${s.q} = ${exactLatex(valueAt(s, c.x0))}${qUnitL(c)}` : `${s.x} = ${c.x0}${xUnitL(c)}`
  return [rate, at]
}

const shapeWord = (s: Shape): string => (s.id.startsWith('sphere') ? 'a sphere' : s.id === 'circle-a' ? 'a circle' : s.id === 'square-a' ? 'a square' : 'a cube')

function relationshipStep(c: Case): SolutionStep {
  const s = c.shape
  return {
    text: `The relationship: it is ${shapeWord(s)} and we are dealing with its ${s.qName}, so we use that equation. ${s.unitsWords}`,
    math: `${s.formula} \\quad (1)`,
  }
}

function differentiateSteps(c: Case): SolutionStep[] {
  const s = c.shape
  return [
    {
      text: `Take the derivative with respect to time, $t$.${s.constantWords ? ` ${s.constantWords}` : ''}`,
      math: s.firstLine,
    },
    {
      text: `Use the chain rule in Leibniz notation, $\\frac{d(${s.x}^{${s.n}})}{d${s.x}}\\cdot${s.dx}$, then the power rule.`,
      math: `${s.chain} \\quad (2)`,
    },
  ]
}

/** The constant as he writes it in the formula (4\pi, \frac{4}{3}\pi, \pi, or nothing), with a trailing space before the variable. */
const kWritten = (s: Shape): string => (s.id === 'sphere-v' ? '\\frac{4}{3}\\pi ' : exactLatex(s.K) === '1' ? '' : `${exactLatex(s.K)} `)

/** "64\pi = 4\pi r^{2} ⇒ r^{2} = \frac{64\pi}{4\pi} = 16 ⇒ r = √16 = 4 cm" */
function solveXStep(c: Case): SolutionStep {
  const s = c.shape
  const Q0 = exactLatex(valueAt(s, c.x0))
  const p = c.x0 ** s.n
  const pow = `${s.x}^{${s.n}}`
  const k = kWritten(s)
  const root = s.n === 2 ? `\\sqrt{${p}}` : `\\sqrt[3]{${p}}`
  const isolate =
    s.id === 'sphere-v' ? `${pow} = \\frac{3}{4\\pi}\\left(${Q0}\\right) = ${p} \\;\\Rightarrow\\; ` : k === '' ? '' : `${pow} = \\frac{${Q0}}{${k}} = ${p} \\;\\Rightarrow\\; `
  return {
    text: `What we have: the ${s.qName} (not its rate) and one rate. The only variable left in both equations is $${s.x}$, so solve for $${s.x}$ in equation (1) first. A length is positive, so take the positive root.`,
    math: `${Q0} = ${k}${pow} \\;\\Rightarrow\\; ${isolate}${s.x} = ${root} = ${c.x0}${xUnitL(c)}`,
  }
}

/** The plug-in line and the answer. */
function plugInSteps(c: Case, ans: Exact): SolutionStep[] {
  const s = c.shape
  const coef = coefAt(s, c.x0)
  const coefSub = s.coefLatex.replace(new RegExp(`${s.x}(\\^\\{\\d\\})?$`), (_m, pow?: string) => `(${c.x0})${pow ?? ''}`)
  if (findsQ(c.kind)) {
    return [
      {
        text: `Now plug $${s.x} = ${c.x0}$ and $${s.dx} = ${given(c.v)}$ into equation (2).`,
        math: `${s.dq} = ${coefSub}(${given(c.v)}) = ${exactWithApprox(ans)}`,
      },
      {
        text: `Units: $${s.x}$ is in ${c.u.len} and $${s.dx}$ is in ${xRateUnit(c)}, so the answer is in ${qRateUnit(c)}.`,
      },
      conclusion(`The ${s.qName} is increasing at $${exactLatex(ans)}$ ${qRateUnit(c)}${aboutText(ans, qRateUnit(c))}.`),
    ]
  }
  return [
    {
      text: `Now plug $${s.x} = ${c.x0}$ and $${s.dq} = ${exactLatex(c.Q)}$ into equation (2), and solve for $${s.dx}$.`,
      math: `${exactLatex(c.Q)} = ${coefSub}${s.dx} = ${exactLatex(coef)}${s.dx} \\;\\Rightarrow\\; ${s.dx} = \\frac{${exactLatex(c.Q)}}{${exactLatex(coef)}} = ${exactWithApprox(ans)}`,
    },
    { text: `Units: the ${s.xName} changes in ${xRateUnit(c)}.` },
    conclusion(`The ${s.xName} is increasing at $${exactLatex(ans)}$ ${xRateUnit(c)}${aboutText(ans, xRateUnit(c))}.`),
  ]
}

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

const LABELS: Record<MistakeId | ShownMistake, string> = {
  'forgot-chain-factor': 'Left the rate out of the chain rule',
  'substituted-first': 'Put the value in before differentiating',
  'forgot-to-bring-down': 'Power rule: the power did not come down',
  'dropped-constant-factor': 'Dropped the constant in front',
  'used-wrong-formula': 'Used the wrong shape equation',
  'divided-wrong-way': 'Divided the wrong way',
  'no-root': 'Forgot to take the root',
  'forgot-the-4': 'Forgot to divide by the 4',
}

function info(id: MistakeId | ShownMistake, c: Case): MisconceptionInfo {
  const s = c.shape
  const label = LABELS[id]
  const p = c.x0 ** s.n
  switch (id) {
    case 'forgot-chain-factor':
      return {
        label,
        explanation: `The chain rule gives $\\frac{d(${s.x}^{${s.n}})}{d${s.x}}\\cdot${s.dx}$, so $${s.dx}$ stays in the answer: $${s.dq} = ${s.coefLatex}${s.dx}$. Multiply by $${s.dx} = ${given(c.v)}$ too.`,
      }
    case 'substituted-first':
      return {
        label,
        explanation: `If you put $${s.x} = ${c.x0}$ in first, $${s.q}$ becomes a constant and its derivative is $0$. The ${s.xName} is changing, so differentiate first (equation 2), then plug in.`,
      }
    case 'forgot-to-bring-down':
      return {
        label,
        explanation: `Power rule: the ${s.n} comes down in front, $\\frac{d(${s.x}^{${s.n}})}{d${s.x}} = ${s.n}${s.x}${s.n - 1 > 1 ? `^{${s.n - 1}}` : ''}$, so equation (2) is $${s.dq} = ${s.coefLatex}${s.dx}$.`,
      }
    case 'dropped-constant-factor':
      return {
        label,
        explanation: `$${exactLatex(s.K)}$ is a constant factor: it stays in front when you differentiate (a constant on its own goes to $0$, but a constant multiplying $${s.x}^{${s.n}}$ does not). Equation (2) is $${s.dq} = ${s.coefLatex}${s.dx}$.`,
      }
    case 'used-wrong-formula':
      return {
        label,
        explanation: `This question is about the ${s.qName} of ${shapeWord(s)}, so the equation is $${s.formula}$, not ${s.wrong.name} ($${s.wrong.formula}$).`,
      }
    case 'divided-wrong-way':
      return {
        label,
        explanation: `From $${exactLatex(c.Q)} = ${exactLatex(coefAt(s, c.x0))}${s.dx}$, divide both sides by $${exactLatex(coefAt(s, c.x0))}$: $${s.dx} = \\frac{${exactLatex(c.Q)}}{${exactLatex(coefAt(s, c.x0))}}$.`,
      }
    case 'no-root':
      return {
        label,
        explanation: `$${s.x}^{${s.n}} = ${p}$ gives $${s.x} = ${s.n === 2 ? `\\sqrt{${p}}` : `\\sqrt[3]{${p}}`} = ${c.x0}$. Use $${s.x} = ${c.x0}$, not $${p}$.`,
      }
    case 'forgot-the-4':
      return {
        label,
        explanation: `$${exactLatex(valueAt(s, c.x0))} = 4\\pi r^{2}$: divide by $4\\pi$, not just $\\pi$. So $r^{2} = ${p}$ and $r = ${c.x0}$.`,
      }
  }
}

const MISTAKE_VIDEO: Record<MistakeId | ShownMistake, { t: number; label: string }> = {
  'forgot-chain-factor': { t: T.chain, label: 'The chain rule: d(r²)/dr times dr/dt' },
  'substituted-first': { t: T.haveNeed, label: 'Differentiate first, then plug in' },
  'forgot-to-bring-down': { t: T.powerRule, label: 'The power rule on r²' },
  'dropped-constant-factor': { t: T.constant, label: '4π is a constant' },
  'used-wrong-formula': { t: T.relationship, label: 'Which shape’s equation we need' },
  'divided-wrong-way': { t: T.plugIn, label: 'Plug into equation 2' },
  'no-root': { t: T.rootR, label: 'Solve for r: r = √25' },
  'forgot-the-4': { t: T.solveR, label: 'Solve for r in equation 1' },
}

const FROM_THE_START = { t: T.givens, label: 'Givens, unknown, equation, differentiate, plug in' }

function videoFor(target: string | undefined, fallback: { t: number; label: string }) {
  const v = (target && MISTAKE_VIDEO[target as MistakeId]) || fallback
  return video(v.t, v.label)
}

// ---------------------------------------------------------------------------
// A full problem for one case (used by the three application skills)
// ---------------------------------------------------------------------------

function rateMisconceptions(c: Case, unit: string): Misconception[] {
  const wrong = wrongRates(c)
  return RATE_MISTAKES.flatMap((id) => {
    const w = wrong[id]
    return w ? [misconception(id, info(id, c), exactAnswer(w, unit))] : []
  })
}

function partsFor(c: Case): ProblemPart[] {
  const s = c.shape
  const ans = answerOf(c) as Exact
  const rateUnitText = findsQ(c.kind) ? qRateUnit(c) : xRateUnit(c)
  const head: SolutionStep[] = [
    givensStep(givenLatex(c), unknownLatex(c), `It is ${shapeWord(s)}, so we will need its equations.`),
    relationshipStep(c),
    ...differentiateSteps(c),
  ]
  const ratePrompt = `Find $${unknownLatex(c)}$ at that instant. ${ROUND_PROMPT}`
  if (!givenQ(c.kind)) {
    return [
      {
        id: 'a',
        prompt: ratePrompt,
        answer: exactAnswer(ans, rateUnitText),
        misconceptions: rateMisconceptions(c, rateUnitText),
        steps: [...head, ...plugInSteps(c, ans)],
      },
    ]
  }
  const wx = wrongX(c)
  const partA: ProblemPart = {
    id: 'a',
    prompt: `Find the ${s.xName} at that instant.`,
    answer: exactAnswer(exact(c.x0), c.u.len),
    misconceptions: (Object.keys(wx) as MistakeId[]).map((id) => misconception(id, info(id, c), exactAnswer(exact(wx[id] as number), c.u.len))),
    steps: [...head, solveXStep(c), conclusion(`The ${s.xName} is ${c.x0} ${c.u.len} at that instant.`, `${s.x} = ${c.x0}${xUnitL(c)}`)],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: ratePrompt,
    answer: exactAnswer(ans, rateUnitText),
    misconceptions: rateMisconceptions(c, rateUnitText),
    steps: [
      { text: `From part (a), $${s.x} = ${c.x0}$. Equation (2) is the one with the rates.`, math: `${s.dq} = ${s.coefLatex}${s.dx} \\quad (2)` },
      ...plugInSteps(c, ans),
    ],
  }
  return [partA, partB]
}

function metaFor(c: Case): Record<string, string | number> {
  const ans = answerOf(c) as Exact
  return {
    shape: c.shape.id,
    kind: c.kind,
    x0: c.x0,
    rate: findsQ(c.kind) ? c.v : exactValue(c.Q),
    value_at_instant: exactValue(valueAt(c.shape, c.x0)),
    answer: exactValue(ans),
    answer_latex: exactLatex(ans),
  }
}

const HINT = 'Underline the givens and the unknown, write the shape’s equation, differentiate with respect to $t$ (chain rule), then plug in.'

interface SkillSpec {
  id: string
  title: string
  description: string
  /** options by difficulty */
  options: Record<Difficulty, readonly { shape: ShapeId; kind: Kind }[]>
  misconceptionIds: readonly MistakeId[]
}

const est = (c: Case, d: Difficulty): number => (givenQ(c.kind) ? 150 : 95) + (d - 1) * 10
const marksOf = (d: Difficulty): number => (d === 1 ? 3 : 4)

function makeSkill(spec: SkillSpec): Skill {
  return {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    lessonId: LESSON_ID,
    misconceptionIds: [...spec.misconceptionIds],
    generate(rng: Rng, opts: GenerateOptions): Problem {
      const d = difficultyOf(opts)
      const target = opts.targetMisconception && (spec.misconceptionIds as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as MistakeId) : undefined
      const c = caseFor(rng, spec.options[d], target, [...spec.options[1], ...spec.options[2], ...spec.options[3]])
      return makeProblem(spec.id, opts, {
        stem: stemOf(c),
        parts: partsFor(c),
        hint: HINT,
        video: videoFor(target, FROM_THE_START),
        estSeconds: est(c, d),
        category: 'APP',
        marks: marksOf(d),
        meta: metaFor(c),
      })
    },
  }
}

// ---------------------------------------------------------------------------
// Skills 1–3: the three shape groups
// ---------------------------------------------------------------------------

const SPHERE_SA_ID = 'mcv4u.related-rates.sphere-surface-area'
const AREAS_ID = 'mcv4u.related-rates.circle-square-area'
const VOLUMES_ID = 'mcv4u.related-rates.sphere-cube-volume'

// Only what the video teaches: find d(SA)/dt from dr/dt. Finding dr/dt from d(SA)/dt (the other
// direction, and its "divided the wrong way" slip) is not in the video, so it is not asked here.
const sphereSurfaceArea = makeSkill({
  id: SPHERE_SA_ID,
  title: 'A growing sphere’s surface area',
  description: 'SA = 4πr²: differentiate with the chain rule, solve for r first when SA is given, then plug in.',
  options: {
    1: [{ shape: 'sphere-sa', kind: 'Q-at-x' }],
    // his example: SA given, find r, then d(SA)/dt
    2: [{ shape: 'sphere-sa', kind: 'Q-at-Q' }],
    3: [{ shape: 'sphere-sa', kind: 'Q-at-Q' }],
  },
  misconceptionIds: ['forgot-chain-factor', 'substituted-first', 'forgot-to-bring-down', 'dropped-constant-factor', 'used-wrong-formula', 'no-root', 'forgot-the-4'],
})

// Held back (the lesson's heldBackSkills): the balloon video doesn't teach these shapes or the
// other direction. Kept for the later related-rates lessons.
const circleSquareArea = makeSkill({
  id: AREAS_ID,
  title: 'Growing circles and squares',
  description: 'A = πr² (ripples, oil slicks) and A = s²: the same steps, with the circle’s or square’s area.',
  options: {
    1: [
      { shape: 'circle-a', kind: 'Q-at-x' },
      { shape: 'square-a', kind: 'Q-at-x' },
    ],
    2: [
      { shape: 'circle-a', kind: 'Q-at-Q' },
      { shape: 'circle-a', kind: 'x-at-x' },
    ],
    3: [
      { shape: 'square-a', kind: 'x-at-Q' },
      { shape: 'circle-a', kind: 'x-at-Q' },
    ],
  },
  misconceptionIds: ['forgot-chain-factor', 'substituted-first', 'forgot-to-bring-down', 'dropped-constant-factor', 'used-wrong-formula', 'divided-wrong-way', 'no-root'],
})

const sphereCubeVolume = makeSkill({
  id: VOLUMES_ID,
  title: 'Filling spheres and growing cubes',
  description: 'V = (4/3)πr³ (balloons) and V = s³: find the rate of the volume or of the radius.',
  options: {
    1: [{ shape: 'sphere-v', kind: 'Q-at-x' }],
    2: [
      { shape: 'sphere-v', kind: 'x-at-x' },
      { shape: 'cube-v', kind: 'Q-at-x' },
    ],
    3: [
      { shape: 'sphere-v', kind: 'x-at-Q' },
      { shape: 'cube-v', kind: 'x-at-Q' },
    ],
  },
  misconceptionIds: ['forgot-chain-factor', 'substituted-first', 'forgot-to-bring-down', 'dropped-constant-factor', 'used-wrong-formula', 'divided-wrong-way', 'no-root'],
})

// ---------------------------------------------------------------------------
// Skill 4: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const MISTAKE_ID = 'mcv4u.related-rates.balloon-mistake'

type ShownMistake = 'substituted-first' | 'forgot-chain-factor' | 'no-root' | 'used-wrong-formula' | 'dropped-constant-factor'
const SHOWN: readonly ShownMistake[] = ['substituted-first', 'forgot-chain-factor', 'no-root', 'used-wrong-formula', 'dropped-constant-factor']
const SHOWN_BY_DIFFICULTY: Record<Difficulty, readonly ShownMistake[]> = {
  1: ['substituted-first', 'forgot-chain-factor', 'used-wrong-formula'],
  2: ['substituted-first', 'forgot-chain-factor', 'no-root', 'dropped-constant-factor'],
  3: ['no-root', 'used-wrong-formula', 'dropped-constant-factor', 'substituted-first'],
}
/** Only the shape the video teaches: the sphere's surface area (circles and volumes are held back). */
const MISTAKE_SHAPES: Record<Difficulty, readonly ShapeId[]> = {
  1: ['sphere-sa'],
  2: ['sphere-sa'],
  3: ['sphere-sa'],
}

/** The student's lines, with the error built in. */
function studentLines(c: Case, e: ShownMistake): string[] {
  const s = c.shape
  const Q0 = valueAt(s, c.x0)
  const p = c.x0 ** s.n
  const wrong = wrongRates(c)[e] as Exact
  const head = [`${s.formula}`]
  const solve = `${exactLatex(Q0)} = ${kWritten(s)}${s.x}^{${s.n}} \\;\\Rightarrow\\; ${s.x}^{${s.n}} = ${p}`
  const r = `${s.x} = ${c.x0}`
  switch (e) {
    case 'substituted-first':
      return [...head, solve, r, `${s.q} = ${kWritten(s)}(${c.x0})^{${s.n}} = ${exactLatex(Q0)}`, `${s.dq} = 0`]
    case 'forgot-chain-factor':
      return [...head, `${s.dq} = ${s.coefLatex}`, solve, r, `${s.dq} = ${exactLatex(wrong)}`]
    case 'no-root':
      return [...head, `${s.dq} = ${s.coefLatex}${s.dx}`, solve, `${s.dq} = ${exactLatex(wrong)}`]
    case 'used-wrong-formula':
      return [s.wrong.formula, s.wrong.derivative, solve, r, `= ${exactLatex(wrong)}`]
    case 'dropped-constant-factor': {
      const bare = `${s.n}${s.x}${s.n - 1 > 1 ? `^{${s.n - 1}}` : ''}`
      return [...head, `${s.dq} = ${bare}${s.dx}`, solve, r, `${s.dq} = ${exactLatex(wrong)}`]
    }
  }
}

function diagnosis(c: Case, e: ShownMistake): string {
  const s = c.shape
  switch (e) {
    case 'substituted-first':
      return `They put $${s.x} = ${c.x0}$ in before differentiating. The ${s.xName} is changing, so differentiate first, then plug in.`
    case 'forgot-chain-factor':
      return `The chain rule is missing its rate: it should be $${s.dq} = ${s.coefLatex}${s.dx}$.`
    case 'no-root':
      return `They used $${s.x} = ${c.x0 ** s.n}$; they forgot the root, so $${s.x} = ${c.x0}$.`
    case 'used-wrong-formula':
      return `They used ${s.wrong.name}; the question is about the ${s.qName}, $${s.formula}$.`
    case 'dropped-constant-factor':
      return `They dropped the constant $${exactLatex(s.K)}$; it stays in front when you differentiate.`
  }
}

function falseClaim(c: Case, e: ShownMistake): string {
  const s = c.shape
  switch (e) {
    case 'substituted-first':
      return `They should have put $${s.x} = ${c.x0}$ into equation (1) before differentiating.`
    case 'forgot-chain-factor':
      return `The derivative should be just $${s.coefLatex}$, with no rate after it.`
    case 'no-root':
      return `$${s.x}$ should be $${c.x0 ** s.n}$, the number from solving equation (1).`
    case 'used-wrong-formula':
      return `They should have used ${s.wrong.name}, $${s.wrong.formula}$.`
    case 'dropped-constant-factor':
      return `The constant $${exactLatex(s.K)}$ goes to $0$ when you differentiate.`
  }
}

function generateMistake(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (SHOWN as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as ShownMistake) : undefined
  const shown: ShownMistake = target ?? rng.pick(SHOWN_BY_DIFFICULTY[d])
  const shapes = shown === 'dropped-constant-factor' ? MISTAKE_SHAPES[d].filter((id) => isPiShape(SHAPES[id])) : MISTAKE_SHAPES[d]
  const c = caseFor(
    rng,
    shapes.map((shape) => ({ shape, kind: 'Q-at-Q' as const })),
    shown,
  )
  const ans = answerOf(c) as Exact
  const others = SHOWN.filter((id) => id !== shown && (id !== 'dropped-constant-factor' || isPiShape(c.shape)))
  const claims = rng.shuffle(others).slice(0, 2)
  const s = c.shape
  const lines = studentLines(c, shown)
  const work = lines.map((l) => `$$${l}$$`).join('\n\n')
  const wrong = wrongRates(c)
  const unit = qRateUnit(c)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices: mistakeChoices(rng, diagnosis(c, shown), shown, claims.map((id) => ({ id, label: falseClaim(c, id) }))) },
    misconceptions: [shown, ...claims].map((id) => misconception(id, info(id, c))),
    steps: [
      {
        text: 'Check the work against the steps in the video: the right equation for the shape, differentiate with respect to $t$ (chain rule, constants stay in front), solve for the variable in equation (1), and only then plug in.',
      },
      { text: `$\\therefore$ ${diagnosis(c, shown)}` },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the correct $${s.dq}$ at that instant. ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, unit),
    misconceptions: SHOWN.flatMap((id) => (wrong[id] ? [misconception(id, info(id, c), exactAnswer(wrong[id] as Exact, unit))] : [])),
    steps: [relationshipStep(c), ...differentiateSteps(c), solveXStep(c), ...plugInSteps(c, ans)],
  }
  return makeProblem(MISTAKE_ID, opts, {
    stem: `${stemOf(c)}\n\nHere is a student's work:\n\n${work}`,
    parts: [partA, partB],
    hint: 'Compare each line with the order in the video: equation, differentiate (chain rule), solve for the variable, plug in.',
    video: videoFor(shown, FROM_THE_START),
    estSeconds: d === 1 ? 120 : d === 2 ? 140 : 160,
    category: 'TH',
    marks: d === 1 ? 3 : 4,
    meta: { ...metaFor(c), error: shown, shown_answer: exactValue(wrong[shown] as Exact) },
  })
}

const balloonMistake: Skill = {
  id: MISTAKE_ID,
  title: 'Find the mistake',
  description: 'Spot the error in a related-rates solution (plugged in too early, lost the chain-rule rate, forgot the root, wrong equation) and fix it.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN],
  generate: generateMistake,
}

// ---------------------------------------------------------------------------

export const relatedRatesSpheresSkills: Skill[] = [sphereSurfaceArea, circleSquareArea, sphereCubeVolume, balloonMistake]

/** Skill ids, for the lesson file. */
export const RELATED_RATES_SPHERES_SKILL_IDS = {
  sphereSurfaceArea: SPHERE_SA_ID,
  circleSquareArea: AREAS_ID,
  sphereCubeVolume: VOLUMES_ID,
  mistake: MISTAKE_ID,
} as const
