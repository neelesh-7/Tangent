/**
 * Skills for ../lessons/related-rates-similar-triangles.ts: the conical-tank video
 * (media/analysis/IMG_7721_826MB.json and the four IMG_7721 pickup clips). His example: a conical
 * tank 9 m deep with a 3 m radius at the top fills at 4 m³/min; how fast is the depth changing
 * when the water is 6 m deep? (r = h/3, dV/dt = (1/9)πh² dh/dt, dh/dt = 1/π m/min.)
 *
 * The same systematic process, in his order:
 *   1. underline the givens and the unknown (6 m is "when", 9 m is the full tank);
 *   2. it is a cone: V = (1/3)πr²h  (1); two variables, r and h;
 *   3. draw it: r is to h as 3 is to 9, so r = h/3, and because the cone is straight (not
 *      jagged) the ratio holds at every depth;
 *   4. differentiate with respect to t — his two ways, which give the same line:
 *        way 1: product rule, dV/dt = (1/3)π(2rh dr/dt + r² dh/dt), with r = h/3 and
 *               dr/dt = (1/3) dh/dt;
 *        way 2: substitute the constant ratio r = h/3 FIRST, V = (1/27)πh³, then
 *               dV/dt = (1/9)πh² dh/dt;
 *   5. plug in dV/dt and h, and solve, with units.
 * The only thing ever put in before differentiating is the constant ratio r = h/3 (way 2);
 * the depth itself goes in afterwards. Difficulties 1–2 show way 2 (shorter); difficulty 3
 * shows way 1 and also asks for dr/dt.
 *
 * Worksheets (docs/curriculum/unit-2-related-rates.md, Day 6, and the other tests' cone items):
 * point-down tanks and cups given by depth and top radius or top diameter, sand piles whose
 * height is a fixed multiple of the radius ("height equals the base diameter"), filling rates in
 * m³/min or cm³/s, and answers like 9/(5π). Their own numbers are never asked
 * (`isWorksheetCone`), nor is his example. Not practiced (the video doesn't teach them): draining
 * tanks (negative rates), finding dV/dt from a given dh/dt, formal AA~ proofs, cylinders, prisms
 * and shadows.
 */
import { Fraction } from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, ExpressionAnswer, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'
import {
  ROUND_PROMPT,
  aboutText,
  conclusion,
  exact,
  exactAnswer,
  exactLatex,
  exactValue,
  exactWithApprox,
  givensStep,
  mistakeChoices,
  MIN_ANSWER,
  rateUnit,
  rateUnitLatex,
  spreadOut,
  type Exact,
  type Given,
  type Units,
} from './related-rates-common'

const LESSON_ID = 'mcv4u.u2.related-rates-similar-triangles'

/**
 * Final-video seconds, mapped from the IMG_7721 source times through
 * media/edl/related-rates-cones.json and checked against frame grabs of the render.
 */
const T = {
  /** "So from the beginning here, in our first sentence, we're told it's a conical tank" (826 src 23.26) */
  givens: 20.2,
  /** "So this whole thing is our question" (826 src 67.51) */
  question: 64.5,
  /** "getting an equation that models it ... V equals 1 over 3 pi R squared H" (826 src 82.07) */
  relationship: 79.0,
  /** "there's actually two ways of solving this question" (826 src 112.87) */
  twoWays: 109.8,
  /** "To continue on this formula we would take the derivative with respect to time" (826 src 145.25) */
  way1: 140.5,
  /** "we're using our product rule" (826 src 170.43) */
  productRule: 165.6,
  /** "So now we have our first equation ... and our second equation with the rates" (826 src 210.56) */
  haveNeed: 205.8,
  /** "okay so how can we find what our r and dr over dt is" (826 src 298.28) */
  drawIt: 293.5,
  /** "So you could say here that the radius equals one-third of H" (826 src 344.82) */
  ratio: 340.0,
  /** "So what we can do is in this equation, we can substitute r with 1 over 3h" (826 src 360.06) */
  substitute: 355.3,
  /** "the relationship between dr and dh is also going to be 1 over 3" (826 src 401.51) */
  drdt: 396.7,
  /** "Using this, we can plug the same thing into our equation down here" (107 src 0.25) */
  solve1: 431.5,
  /** "Now that we've done the first approach, the second scenario..." (234 src 0.55) */
  way2: 490.4,
  /** "the only difference is before we're taking the derivative, we're going to plug in..." (234 src 25.06) */
  substituteFirst: 514.9,
  /** "dV/dt equals 1 over 27 pi 3h squared times dh/dt" (234 src 62.50) */
  way2Derivative: 552.4,
  /** "with the jagged edges I was talking about for the cone" (153 src 18.62) */
  jagged: 625.3,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

const M_MIN: Units = { len: 'm', time: 'min' }
const CM_S: Units = { len: 'cm', time: 's' }

// ---------------------------------------------------------------------------
// One cone
// ---------------------------------------------------------------------------

/** 'ratio': the height is a fixed multiple of the radius; 'tank': depth and top size given; 'tank-rates': also find dr/dt (way 1). */
type ConeKind = 'ratio' | 'tank' | 'tank-rates'

interface Cone {
  kind: ConeKind
  /** r = k·h */
  k: Fraction
  /** full depth and top radius (tanks) */
  H: number
  R: number
  /** the top size is given as a diameter */
  diameter: boolean
  /** which sentence states the ratio (kind 'ratio') */
  words: number
  /** dV/dt */
  Q: number
  /** depth at the instant */
  h0: number
  u: Units
  story: number
}

const r0Of = (c: Cone): Fraction => c.k.mul(c.h0)
/** dh/dt = Q/(π r0²) */
const dhdt = (c: Cone): Exact => exact(new Fraction(c.Q).div(r0Of(c).pow(2)), -1)
/** dr/dt = k · dh/dt */
const drdt = (c: Cone): Exact => exact(new Fraction(c.Q).mul(c.k).div(r0Of(c).pow(2)), -1)

type ConeMistake =
  | 'substituted-first'
  | 'used-top-radius'
  | 'ratio-not-squared'
  | 'ratio-flipped'
  | 'treated-r-constant'
  | 'forgot-one-third'
  | 'used-diameter'
  | 'forgot-ratio-on-rate'

const isTank = (c: Cone): boolean => c.kind !== 'ratio'
/** a sand pile (point up), not water in a cup or tank */
const isPile = (c: Cone): boolean => c.kind === 'ratio' && c.story === 0

/** dh/dt each mistake gives (null when it can't happen here). */
function wrongDhdt(c: Cone): Record<ConeMistake, Exact | null> {
  const Q = new Fraction(c.Q)
  const h2 = c.h0 * c.h0
  const r0 = r0Of(c)
  return {
    'substituted-first': exact(0),
    'used-top-radius': isTank(c) ? exact(Q.mul(3).div(c.R * c.R), -1) : null,
    'ratio-not-squared': exact(Q.div(c.k.mul(h2)), -1),
    'ratio-flipped': exact(Q.mul(c.k.pow(2)).div(h2), -1),
    'treated-r-constant': exact(Q.mul(3).div(r0.pow(2)), -1),
    'forgot-one-third': exact(Q.div(r0.pow(2).mul(3)), -1),
    'used-diameter': isTank(c) && c.diameter ? exact(Q.div(r0.mul(2).pow(2)), -1) : null,
    'forgot-ratio-on-rate': null,
  }
}

/** part (a): r in terms of h */
function wrongRatio(c: Cone): Partial<Record<ConeMistake, ExpressionAnswer>> {
  const out: Partial<Record<ConeMistake, ExpressionAnswer>> = {
    'ratio-flipped': rAnswer(c.k.inv()),
    'substituted-first': expressionAnswer(exactLatex(exact(r0Of(c))), { vars: ['h'], prefixLatex: 'r =', sampleRange: [0.5, 4] }),
  }
  if (isTank(c) && c.diameter) out['used-diameter'] = rAnswer(c.k.mul(2))
  return out
}

/** part (c): dr/dt */
function wrongDrdt(c: Cone): Partial<Record<ConeMistake, Exact>> {
  if (c.kind !== 'tank-rates') return {}
  const d = dhdt(c)
  return { 'forgot-ratio-on-rate': d, 'ratio-flipped': { ...d, c: d.c.div(c.k) } }
}

const CONE_MISTAKES: readonly ConeMistake[] = [
  'substituted-first',
  'used-top-radius',
  'ratio-not-squared',
  'ratio-flipped',
  'treated-r-constant',
  'forgot-one-third',
  'used-diameter',
  'forgot-ratio-on-rate',
]

/** "\frac{1}{3}h", "2h" */
const kHLatex = (k: Fraction): string => (k.equals(1) ? 'h' : `${exactLatex(exact(k))}h`)
const rAnswer = (k: Fraction): ExpressionAnswer => expressionAnswer(kHLatex(k), { vars: ['h'], prefixLatex: 'r =', sampleRange: [0.5, 4] })

// ---------------------------------------------------------------------------
// Numbers, worksheets and his example
// ---------------------------------------------------------------------------

const RATIOS: readonly Fraction[] = [
  new Fraction(1, 2),
  new Fraction(1, 3),
  new Fraction(1, 4),
  new Fraction(2, 3),
  new Fraction(3, 4),
  new Fraction(2, 5),
  new Fraction(3, 5),
]
const DEPTHS_M: readonly number[] = [6, 8, 9, 10, 12, 15, 16, 18, 20, 24]
const DEPTHS_CM: readonly number[] = [8, 10, 12, 15, 16, 18, 20, 24, 30]
const RATES_M: readonly number[] = [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30]
const RATES_CM: readonly number[] = [5, 8, 10, 12, 15, 18, 20, 24, 30, 36, 40, 50, 60, 80, 90, 100, 120]

/** Sand piles and cups: how the height relates to the radius (k = r/h). */
interface RatioWords {
  k: Fraction
  /** "the pile's height is always equal to the diameter of its base" */
  pile: string
  cup: string
}
const RATIO_WORDS: readonly RatioWords[] = [
  { k: new Fraction(1, 2), pile: 'its height is always equal to the diameter of its base', cup: 'its height is twice the radius of its top' },
  { k: new Fraction(1, 3), pile: 'its height is always three times the radius of its base', cup: 'its height is three times the radius of its top' },
  { k: new Fraction(3, 2), pile: 'the radius of its base is always one and a half times its height', cup: 'the radius of its top is one and a half times its height' },
  { k: new Fraction(2), pile: 'the radius of its base is always twice its height', cup: 'the radius of its top is twice its height' },
]

function isWorksheetCone(c: Cone): boolean {
  const k = c.k.toNumber()
  if (isTank(c) && c.H === 9 && c.R === 3 && c.Q === 4 && c.h0 === 6) return true // his example
  if (isTank(c) && c.H === 3 && c.R === 4) return true // reservoir 3 m deep, 8 m across (Day 6 Ex 2)
  if (isTank(c) && c.H === 30 && c.R === 6) return true // cone on another test
  if (isTank(c) && c.H === 21 && c.R === 7) return true // draining cone on another test
  if (Math.abs(k - 0.5) < 1e-9 && ((c.Q === 180 && c.h0 === 20) || (c.Q === 2 && c.h0 === 8) || c.h0 === 14)) return true // cup (Day 6), sand piles (tests)
  return false
}

function makeCone(rng: Rng, kind: ConeKind): Cone {
  const story = rng.int(0, 1)
  // sand piles are in m³/min, cups in cm³/s; tanks either
  const cm = kind === 'ratio' ? story === 1 : rng.bool(0.35)
  const u = cm ? CM_S : M_MIN
  if (kind === 'ratio') {
    const words = rng.int(0, RATIO_WORDS.length - 1)
    const k = (RATIO_WORDS[words] as RatioWords).k
    const h0 = rng.pick(cm ? [4, 6, 8, 10, 12] : [2, 3, 4, 5, 6, 8])
    return { kind, k, H: 0, R: 0, diameter: false, words, Q: rng.pick(cm ? RATES_CM : RATES_M), h0, u, story }
  }
  const k = rng.pick(RATIOS)
  const H = rng.pick(cm ? DEPTHS_CM : DEPTHS_M)
  const R = k.mul(H)
  const h0 = rng.int(2, H - 1)
  return {
    kind,
    k,
    H,
    R: R.isInteger() ? R.num : 0,
    diameter: kind === 'tank-rates' ? true : rng.bool(0.4),
    words: 0,
    Q: rng.pick(cm ? RATES_CM : RATES_M),
    h0,
    u,
    story,
  }
}

function goodCone(c: Cone): boolean {
  if (isTank(c) && (c.R <= 0 || c.h0 >= c.H)) return false
  if (isWorksheetCone(c)) return false
  const r0 = r0Of(c)
  // the water's radius at that instant is a whole number (or a half), as in the handouts
  if (r0.den > 2) return false
  const ans = exactValue(dhdt(c))
  if (ans < MIN_ANSWER || ans > 30) return false
  const w = wrongDhdt(c)
  if (!spreadOut([ans, ...CONE_MISTAKES.flatMap((id) => (w[id] ? [exactValue(w[id] as Exact)] : []))])) return false
  if (c.kind === 'tank-rates') {
    const rr = exactValue(drdt(c))
    if (rr < MIN_ANSWER) return false
    if (!spreadOut([rr, ...Object.values(wrongDrdt(c)).map((e) => exactValue(e as Exact))])) return false
  }
  return true
}

function fitsCone(t: ConeMistake, kind: ConeKind): boolean {
  if (t === 'used-top-radius') return kind !== 'ratio'
  if (t === 'used-diameter') return kind !== 'ratio'
  if (t === 'forgot-ratio-on-rate') return kind === 'tank-rates'
  return true
}

const visible = (c: Cone, t: ConeMistake): boolean => wrongDhdt(c)[t] !== null || wrongRatio(c)[t] !== undefined || wrongDrdt(c)[t] !== undefined

/** Hand-checked: 12 m deep, 4 m across... r = h/3; at h = 6, r = 2; Q = 5 → dh/dt = 5/(4π). */
const CONE_FALLBACK: Cone = { kind: 'tank', k: new Fraction(1, 3), H: 12, R: 4, diameter: false, words: 0, Q: 5, h0: 6, u: M_MIN, story: 0 }

function coneCase(rng: Rng, kind: ConeKind, target: ConeMistake | undefined): Cone {
  const order: readonly ConeKind[] = ['tank-rates', 'tank', 'ratio']
  const k: ConeKind = target && !fitsCone(target, kind) ? (order.find((o) => fitsCone(target, o)) as ConeKind) : kind
  for (let i = 0; i < 300; i++) {
    const c = makeCone(rng, k)
    if (target === 'used-diameter') c.diameter = true
    if (goodCone(c) && (!target || visible(c, target))) return c
  }
  return { ...CONE_FALLBACK, kind: k, diameter: k === 'tank-rates' || target === 'used-diameter' }
}

// ---------------------------------------------------------------------------
// Words and steps
// ---------------------------------------------------------------------------

const volUnit = (c: Cone): string => rateUnit(c.u, 3)
const lenRate = (c: Cone): string => rateUnit(c.u)

function stemOf(c: Cone): string {
  const L = c.u.len
  const inflow = `$${c.Q}$ ${volUnit(c)}`
  if (c.kind === 'ratio') {
    const w = RATIO_WORDS[c.words] as RatioWords
    return c.story === 0
      ? `Sand is poured onto a pile at ${inflow}, and the pile is always a cone: ${w.pile}. How fast is the height of the pile increasing when the pile is ${c.h0} ${L} high?`
      : `Water is poured at ${inflow} into a conical cup that points down, and ${w.cup}. How fast is the water level rising when the water is ${c.h0} ${L} deep?`
  }
  const top = c.diameter ? `is ${2 * c.R} ${L} across the top` : `has a radius of ${c.R} ${L} at the top`
  const what = c.u === CM_S ? 'A conical funnel, point down,' : 'A conical water tank, point down,'
  const ask = c.kind === 'tank-rates' ? `When the water is ${c.h0} ${L} deep, how fast is the water level rising, and how fast is the radius of the water's surface growing?` : `How fast is the water level rising when the water is ${c.h0} ${L} deep?`
  return `${what} is ${c.H} ${L} deep and ${top}. Water flows in at ${inflow}. ${ask}`
}

function givensOf(c: Cone): Given[] {
  const g: Given[] = [`\\frac{dV}{dt} = ${c.Q}${rateUnitLatex(c.u, 3)}`, `h = ${c.h0}\\text{ ${c.u.len}}`]
  // the top across in words: in the formula, "top: 24 m across, H =" could not wrap on a phone
  if (isTank(c)) g.push(...(c.diameter ? [{ words: `the top is ${2 * c.R} ${c.u.len} across` }, `H = ${c.H}\\text{ ${c.u.len}}`] : [`\\text{top: } R = ${c.R}\\text{ ${c.u.len}}, H = ${c.H}\\text{ ${c.u.len}}`]))
  return g
}

const kL = (k: Fraction): string => exactLatex(exact(k))

function ratioStep(c: Cone): SolutionStep {
  if (c.kind === 'ratio') {
    const w = RATIO_WORDS[c.words] as RatioWords
    return {
      text: `Two variables, $r$ and $h$. The question tells us how they are related (${c.story === 0 ? w.pile : w.cup}), and that holds at every height, so write $r$ in terms of $h$.`,
      math: `r = ${kHLatex(c.k)}`,
    }
  }
  const across = c.diameter ? ` The top is ${2 * c.R} ${c.u.len} across, so its radius is ${c.R} ${c.u.len}.` : ''
  return {
    text: `Two variables, $r$ and $h$.${across} Draw it: when the tank is full, the radius is ${c.R} when the depth is ${c.H}. The cone is straight (not jagged), so the radius is the same fraction of the depth at every level.`,
    math: `\\frac{r}{h} = \\frac{${c.R}}{${c.H}} = ${kL(c.k)} \\;\\Rightarrow\\; r = ${kHLatex(c.k)}`,
  }
}

const relationshipStep: SolutionStep = {
  text: 'The relationship: it is a cone and we are dealing with its volume, so use the cone’s volume.',
  math: 'V = \\frac{1}{3}\\pi r^{2}h \\quad (1)',
}

/** (1/3)k² and k² as LaTeX coefficients of πh³ and πh² */
const third = (c: Cone): string => kL(c.k.pow(2).div(3))
const kSq = (c: Cone): string => kL(c.k.pow(2))
const piH = (coef: string, pow: number): string => `${coef === '1' ? '' : coef}\\pi h^{${pow}}`

/** Way 2 (substitute the ratio first). */
function way2Steps(c: Cone): SolutionStep[] {
  return [
    {
      text: `Substitute $r = ${kHLatex(c.k)}$ into equation (1) before differentiating. This is the second way in the video: we put in the constant ratio, not a value of $r$, so it is allowed.`,
      math: `V = \\frac{1}{3}\\pi\\left(${kHLatex(c.k)}\\right)^{2}h = ${piH(third(c), 3)}`,
    },
    {
      text: 'Now take the derivative with respect to time (chain rule in Leibniz notation). The first way in the video, the product rule with $\\frac{dr}{dt}$, ends on the same line.',
      math: `\\frac{dV}{dt} = ${third(c) === '1' ? '' : third(c)}\\pi\\left(3h^{2}\\right)\\frac{dh}{dt} = ${piH(kSq(c), 2)}\\frac{dh}{dt}`,
    },
  ]
}

/** Way 1 (product rule, then r = kh and dr/dt = k dh/dt). */
function way1Steps(c: Cone): SolutionStep[] {
  const k = kL(c.k)
  const twoK2 = kL(c.k.pow(2).mul(2))
  return [
    {
      text: 'The first way in the video: differentiate equation (1) with respect to time. Both $r$ and $h$ change, so use the product rule on $r^{2}h$ ($\\frac{1}{3}\\pi$ is a constant factor).',
      math: '\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(\\frac{d(r^{2})}{dt}\\cdot h + r^{2}\\frac{dh}{dt}\\right) = \\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^{2}\\frac{dh}{dt}\\right) \\quad (2)',
    },
    {
      text: `$r = ${kHLatex(c.k)}$ at every depth, so the rates have the same ratio: $\\frac{dr}{dt} = ${k}\\frac{dh}{dt}$.`,
      math: `\\frac{dr}{dt} = ${k}\\frac{dh}{dt}`,
    },
    {
      text: 'Substitute $r$ and $\\frac{dr}{dt}$ into equation (2), then collect the $h^{2}$ terms.',
      math: `\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(2\\left(${kHLatex(c.k)}\\right)h\\cdot ${k}\\frac{dh}{dt} + \\left(${kHLatex(c.k)}\\right)^{2}\\frac{dh}{dt}\\right) = \\frac{1}{3}\\pi\\left(${twoK2}h^{2} + ${kSq(c)}h^{2}\\right)\\frac{dh}{dt} = ${piH(kSq(c), 2)}\\frac{dh}{dt}`,
    },
  ]
}

function plugSteps(c: Cone): SolutionStep[] {
  const ans = dhdt(c)
  const r0sq = r0Of(c).pow(2)
  const coefAt = exactLatex(exact(r0sq, 1))
  const raw = `\\frac{${c.Q}}{${coefAt}}`
  return [
    {
      text: `Plug in $\\frac{dV}{dt} = ${c.Q}$ and $h = ${c.h0}$ (not ${isTank(c) ? `the full ${c.H}` : 'any other height'}), then solve for $\\frac{dh}{dt}$.`,
      math: `${c.Q} = ${kSq(c) === '1' ? '' : kSq(c)}\\pi(${c.h0})^{2}\\frac{dh}{dt} = ${coefAt}\\frac{dh}{dt} \\;\\Rightarrow\\; \\frac{dh}{dt} = ${raw === exactLatex(ans) ? '' : `${raw} = `}${exactWithApprox(ans)}`,
    },
    { text: `Units: ${volUnit(c)} divided by ${c.u.len}² gives ${lenRate(c)}.` },
    conclusion(`The ${c.kind === 'ratio' && c.story === 0 ? 'height of the pile is increasing' : 'water level is rising'} at $${exactLatex(ans)}$ ${lenRate(c)}${aboutText(ans, lenRate(c))}.`),
  ]
}

// ---------------------------------------------------------------------------
// Misconception copy
// ---------------------------------------------------------------------------

const LABELS: Record<ConeMistake, string> = {
  'substituted-first': 'Put the depth in before differentiating',
  'used-top-radius': 'Used the top radius as if it were constant',
  'ratio-not-squared': 'Squared only the h, not the whole ratio',
  'ratio-flipped': 'Flipped the ratio',
  'treated-r-constant': 'Treated r as a constant in the product rule',
  'forgot-one-third': 'Left out the 1/3 in the cone’s volume',
  'used-diameter': 'Used the diameter instead of the radius',
  'forgot-ratio-on-rate': 'Gave dh/dt for dr/dt',
}

function info(id: ConeMistake, c: Cone): MisconceptionInfo {
  const label = LABELS[id]
  const k = kL(c.k)
  switch (id) {
    case 'substituted-first':
      return { label, explanation: `The ${isPile(c) ? 'height and the radius change as the pile grows' : 'depth and the radius change as the water rises'}, so keep them as variables: $r = ${kHLatex(c.k)}$, then differentiate, and only then put in $h = ${c.h0}$.` }
    case 'used-top-radius':
      return { label, explanation: `${c.R} ${c.u.len} is the radius of the full tank. The water's radius changes with its depth: $r = ${kHLatex(c.k)}$, not a constant.` }
    case 'ratio-not-squared':
      return { label, explanation: `$\\left(${kHLatex(c.k)}\\right)^{2} = ${kSq(c)}h^{2}$: square the $${k}$ as well as the $h$.` }
    case 'ratio-flipped':
      return { label, explanation: `The radius is the smaller fraction here: $\\frac{r}{h} = ${isTank(c) ? `\\frac{${c.R}}{${c.H}}` : k}$, so $r = ${kHLatex(c.k)}$ (radius on top, height underneath).` }
    case 'treated-r-constant':
      return { label, explanation: `$r$ changes too, so the product rule has two terms: $\\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^{2}\\frac{dh}{dt}\\right)$, with $\\frac{dr}{dt} = ${k}\\frac{dh}{dt}$.` }
    case 'forgot-one-third':
      return { label, explanation: 'A cone holds a third of its cylinder: $V = \\frac{1}{3}\\pi r^{2}h$.' }
    case 'used-diameter':
      return { label, explanation: `The top is ${2 * c.R} ${c.u.len} across, so its radius is ${c.R} ${c.u.len}: $r = ${kHLatex(c.k)}$, not $${kHLatex(c.k.mul(2))}$.` }
    case 'forgot-ratio-on-rate':
      return { label, explanation: `$\\frac{dr}{dt} = ${k}\\frac{dh}{dt}$: multiply the depth's rate by $${k}$.` }
  }
}

const MISTAKE_VIDEO: Record<ConeMistake, { t: number; label: string }> = {
  'substituted-first': { t: T.substituteFirst, label: 'Substitute r = h/3, not a value' },
  'used-top-radius': { t: T.haveNeed, label: 'r changes as the water rises' },
  'ratio-not-squared': { t: T.way2, label: 'Way 2: substitute r = h/3 first' },
  'ratio-flipped': { t: T.ratio, label: 'The radius is one third of the height' },
  'treated-r-constant': { t: T.productRule, label: 'The product rule on r²h' },
  'forgot-one-third': { t: T.relationship, label: 'V = (1/3)πr²h' },
  'used-diameter': { t: T.ratio, label: 'r = h/3 from the tank' },
  'forgot-ratio-on-rate': { t: T.drdt, label: 'dr/dt = (1/3) dh/dt' },
}

// ---------------------------------------------------------------------------
// Skill 1: the conical tank
// ---------------------------------------------------------------------------

const TANK_ID = 'mcv4u.related-rates.conical-tank'
const KINDS: Record<Difficulty, ConeKind> = { 1: 'ratio', 2: 'tank', 3: 'tank-rates' }

function generateTank(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (CONE_MISTAKES as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as ConeMistake) : undefined
  const c = coneCase(rng, KINDS[d], target)
  const ans = dhdt(c)
  const unit = lenRate(c)
  const head: SolutionStep[] = [
    givensStep(givensOf(c), c.kind === 'tank-rates' ? '\\frac{dh}{dt},\\ \\frac{dr}{dt}' : '\\frac{dh}{dt}', `${c.h0} ${c.u.len} is the ${isPile(c) ? 'height' : 'depth'} at that instant${isTank(c) ? `; ${c.H} ${c.u.len} is the full tank` : ''}.`),
    relationshipStep,
  ]
  const wR = wrongRatio(c)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'Write the radius of the cone, $r$, in terms of its height, $h$.',
    answer: rAnswer(c.k),
    misconceptions: (Object.keys(wR) as ConeMistake[]).map((id) => misconception(id, info(id, c), wR[id] as ExpressionAnswer)),
    steps: [...head, ratioStep(c), conclusion(`At every depth, $r = ${kHLatex(c.k)}$.`, `r = ${kHLatex(c.k)}`)],
  }
  const w = wrongDhdt(c)
  const rateMisconceptions: Misconception[] = CONE_MISTAKES.flatMap((id) => (w[id] ? [misconception(id, info(id, c), exactAnswer(w[id] as Exact, unit))] : []))
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find $\\frac{dh}{dt}$ at that instant. ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, unit),
    misconceptions: rateMisconceptions,
    steps: [{ text: `From part (a), $r = ${kHLatex(c.k)}$.`, math: 'V = \\frac{1}{3}\\pi r^{2}h \\quad (1)' }, ...(c.kind === 'tank-rates' ? way1Steps(c) : way2Steps(c)), ...plugSteps(c)],
  }
  const parts = [partA, partB]
  if (c.kind === 'tank-rates') {
    const rr = drdt(c)
    const wD = wrongDrdt(c)
    parts.push({
      id: 'c',
      prompt: `How fast is the radius of the water's surface growing at that instant? ${ROUND_PROMPT}`,
      answer: exactAnswer(rr, unit),
      misconceptions: (Object.keys(wD) as ConeMistake[]).map((id) => misconception(id, info(id, c), exactAnswer(wD[id] as Exact, unit))),
      steps: [
        { text: `From the ratio, $\\frac{dr}{dt} = ${kL(c.k)}\\frac{dh}{dt}$, and from part (b), $\\frac{dh}{dt} = ${exactLatex(ans)}$.`, math: `\\frac{dr}{dt} = ${kL(c.k)}\\left(${exactLatex(ans)}\\right) = ${exactWithApprox(rr)}` },
        conclusion(`The radius of the water's surface is growing at $${exactLatex(rr)}$ ${unit}${aboutText(rr, unit)}.`),
      ],
    })
  }
  const v = target ? MISTAKE_VIDEO[target] : { t: T.givens, label: 'Givens, the cone, r in terms of h, differentiate, plug in' }
  return makeProblem(TANK_ID, opts, {
    stem: stemOf(c),
    parts,
    hint: 'Write $V = \\frac{1}{3}\\pi r^{2}h$, find $r$ in terms of $h$ from the cone’s shape, then differentiate and plug in.',
    video: video(v.t, v.label),
    estSeconds: d === 1 ? 160 : d === 2 ? 190 : 230,
    category: 'TH',
    marks: d === 3 ? 6 : 5,
    meta: { kind: c.kind, k: c.k.toString(), H: c.H, R: c.R, diameter: c.diameter, Q: c.Q, h0: c.h0, answer: exactValue(ans), answer_latex: exactLatex(ans), drdt: exactValue(drdt(c)) },
  })
}

const conicalTank: Skill = {
  id: TANK_ID,
  title: 'Filling a cone',
  description: 'V = (1/3)πr²h with r = kh from the cone’s shape: substitute the ratio (or use the product rule), differentiate, plug in.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CONE_MISTAKES],
  generate: generateTank,
}

// ---------------------------------------------------------------------------
// Skill 2: find the mistake (Thinking)
// ---------------------------------------------------------------------------

const MISTAKE_ID = 'mcv4u.related-rates.cone-mistake'
type ShownCone = 'substituted-first' | 'used-top-radius' | 'ratio-not-squared' | 'treated-r-constant' | 'forgot-one-third'
const SHOWN: readonly ShownCone[] = ['substituted-first', 'used-top-radius', 'ratio-not-squared', 'treated-r-constant', 'forgot-one-third']
const SHOWN_BY_D: Record<Difficulty, readonly ShownCone[]> = {
  1: ['substituted-first', 'used-top-radius', 'forgot-one-third'],
  2: ['used-top-radius', 'ratio-not-squared', 'treated-r-constant', 'substituted-first'],
  3: ['ratio-not-squared', 'treated-r-constant', 'used-top-radius'],
}

function coneWork(c: Cone, e: ShownCone): string[] {
  const r0 = exactLatex(exact(r0Of(c)))
  const wrong = wrongDhdt(c)[e] as Exact
  const ratio = `r = ${kHLatex(c.k)}`
  switch (e) {
    case 'substituted-first':
      return ['V = \\frac{1}{3}\\pi r^{2}h', `${ratio} = ${r0}\\text{ at } h = ${c.h0}`, `V = \\frac{1}{3}\\pi(${r0})^{2}(${c.h0}) = ${exactLatex(exact(r0Of(c).pow(2).mul(c.h0).div(3), 1))}`, '\\frac{dV}{dt} = 0', '\\frac{dh}{dt} = 0']
    case 'used-top-radius':
      return [`V = \\frac{1}{3}\\pi(${c.R})^{2}h = ${piH(kL(new Fraction(c.R * c.R, 3)), 1).replace('h^{1}', 'h')}`, `\\frac{dV}{dt} = ${kL(new Fraction(c.R * c.R, 3))}\\pi\\frac{dh}{dt}`, `\\frac{dh}{dt} = ${exactWithApprox(wrong)}`]
    case 'ratio-not-squared':
      return [ratio, `V = \\frac{1}{3}\\pi\\left(${kL(c.k)}h^{2}\\right)h = ${piH(kL(c.k.div(3)), 3)}`, `\\frac{dV}{dt} = ${piH(kL(c.k), 2)}\\frac{dh}{dt}`, `\\frac{dh}{dt} = ${exactWithApprox(wrong)}`]
    case 'treated-r-constant':
      return [ratio, `\\frac{dV}{dt} = \\frac{1}{3}\\pi r^{2}\\frac{dh}{dt}`, `${c.Q} = \\frac{1}{3}\\pi(${r0})^{2}\\frac{dh}{dt}`, `\\frac{dh}{dt} = ${exactWithApprox(wrong)}`]
    case 'forgot-one-third':
      return ['V = \\pi r^{2}h', `${ratio} \\;\\Rightarrow\\; V = ${piH(kSq(c), 3)}`, `\\frac{dV}{dt} = ${piH(kL(c.k.pow(2).mul(3)), 2)}\\frac{dh}{dt}`, `\\frac{dh}{dt} = ${exactWithApprox(wrong)}`]
  }
}

function diagnosis(c: Cone, e: ShownCone): string {
  switch (e) {
    case 'substituted-first':
      return `They put in $h = ${c.h0}$ before differentiating, so $V$ became a constant. Keep $r = ${kHLatex(c.k)}$ and $h$ as variables, differentiate, then plug in.`
    case 'used-top-radius':
      return `They used the full tank's radius, ${c.R}, as a constant. The water's radius changes: $r = ${kHLatex(c.k)}$.`
    case 'ratio-not-squared':
      return `$\\left(${kHLatex(c.k)}\\right)^{2}$ is $${kSq(c)}h^{2}$; they squared only the $h$.`
    case 'treated-r-constant':
      return 'They treated $r$ as a constant. $r$ changes too, so the product rule needs the $2rh\\frac{dr}{dt}$ term (or substitute $r$ in terms of $h$ first).'
    case 'forgot-one-third':
      return 'The cone’s volume is $\\frac{1}{3}\\pi r^{2}h$; they left out the $\\frac{1}{3}$.'
  }
}

function claim(c: Cone, e: ShownCone): string {
  switch (e) {
    case 'substituted-first':
      return `You should put $h = ${c.h0}$ into the volume before differentiating.`
    case 'used-top-radius':
      return `The radius is always ${c.R} ${c.u.len}, the radius at the top.`
    case 'ratio-not-squared':
      return `$\\left(${kHLatex(c.k)}\\right)^{2}$ is $${kL(c.k)}h^{2}$.`
    case 'treated-r-constant':
      return 'In the product rule, $\\frac{dr}{dt}$ is $0$ because $r$ is fixed by the tank.'
    case 'forgot-one-third':
      return 'A cone’s volume is $\\pi r^{2}h$, the same as a cylinder.'
  }
}

function generateMistake(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (SHOWN as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as ShownCone) : undefined
  const shown: ShownCone = target ?? rng.pick(SHOWN_BY_D[d])
  const c = coneCase(rng, 'tank', shown)
  const ans = dhdt(c)
  const unit = lenRate(c)
  const claims = rng.shuffle(SHOWN.filter((id) => id !== shown)).slice(0, 2)
  const work = coneWork(c, shown).map((l) => `$$${l}$$`).join('\n\n')
  const w = wrongDhdt(c)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices: mistakeChoices(rng, diagnosis(c, shown), shown, claims.map((id) => ({ id, label: claim(c, id) }))) },
    misconceptions: [shown, ...claims].map((id) => misconception(id, info(id, c))),
    steps: [
      { text: 'Check the work against the steps in the video: the cone’s volume, $r$ in terms of $h$ from the tank, differentiate (product rule, or substitute the ratio first), and only then plug in the depth.' },
      { text: `$\\therefore$ ${diagnosis(c, shown)}` },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the correct $\\frac{dh}{dt}$. ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, unit),
    misconceptions: SHOWN.flatMap((id) => (w[id] ? [misconception(id, info(id, c), exactAnswer(w[id] as Exact, unit))] : [])),
    steps: [relationshipStep, ratioStep(c), ...way2Steps(c), ...plugSteps(c)],
  }
  return makeProblem(MISTAKE_ID, opts, {
    stem: `${stemOf(c)}\n\nHere is a student's work:\n\n${work}`,
    parts: [partA, partB],
    hint: 'Compare with the order in the video: $V = \\frac{1}{3}\\pi r^{2}h$, $r$ in terms of $h$, differentiate, then plug in the depth.',
    video: video(MISTAKE_VIDEO[shown].t, MISTAKE_VIDEO[shown].label),
    estSeconds: d === 1 ? 130 : d === 2 ? 150 : 170,
    category: 'TH',
    marks: 4,
    meta: { kind: c.kind, k: c.k.toString(), H: c.H, R: c.R, Q: c.Q, h0: c.h0, answer: exactValue(ans), error: shown, shown_answer: exactValue(w[shown] as Exact) },
  })
}

const coneMistake: Skill = {
  id: MISTAKE_ID,
  title: 'Find the mistake',
  description: 'Spot the error in a cone solution (plugged the depth in first, kept the top radius, squared only h, dropped dr/dt or the 1/3) and fix it.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN],
  generate: generateMistake,
}

// ---------------------------------------------------------------------------

export const relatedRatesConesSkills: Skill[] = [conicalTank, coneMistake]

/** Skill ids, for the lesson file. */
export const RELATED_RATES_CONES_SKILL_IDS = {
  conicalTank: TANK_ID,
  mistake: MISTAKE_ID,
} as const
