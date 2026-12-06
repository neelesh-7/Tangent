/**
 * Skills for ../lessons/related-rates-cartesian.ts: the two-cars video
 * (media/analysis/IMG_7716_1431MB.json). His example: car A leaves an intersection heading south
 * at 20 km/h; one hour later car B leaves heading east at 30 km/h; how fast is the distance
 * between them changing 2 h after A leaves? (a = 40 km, b = 30 km, c = 50 km, dc/dt = 34 km/h.)
 *
 * "The same systematic process" as the balloon, in his order:
 *   1. underline the givens and the unknown (the later start "one hour later" is a given too);
 *   2. the relationship is hidden, so draw it: the two paths make a right triangle; distances
 *      come from rate × time (a = 20 km/h × 2 h = 40 km, b = 30 km/h × 1 h = 30 km);
 *      a² + b² = c²  (1);
 *   3. differentiate every term with respect to t (Leibniz, chain rule):
 *      2a da/dt + 2b db/dt = 2c dc/dt  (2);
 *   4. what we know (a, b and both rates) and what we need (c and dc/dt): find c from (1)
 *      first, then plug everything into (2); units km · km/h = km²/h, divided by km gives km/h.
 * Distances and speeds are positive lengths, as on his board. Values go in only after
 * differentiating.
 *
 * Worksheets (docs/curriculum/unit-2-related-rates.md, Day 5, and the other tests): two objects
 * leaving one point at right angles, one with a later start or a head start, with speeds and
 * times of the same size and Pythagorean-triple distances; and the sliding ladder (constant
 * length, so d(L²)/dt = 0; the top's rate comes out negative because the height shrinks). Their
 * own numbers are never asked (`isWorksheetCars`, `isWorksheetLadder`), nor is his example.
 *
 * Owner rule: practice only covers what the video teaches. Practiced: both leave together
 * (difficulty 1, the case he mentions), a later start in whole hours (difficulty 2, his example's
 * shape) and a later start with a half hour in the time or the delay (difficulty 3: the same
 * rate × time, harder numbers). Not practiced (the video doesn't teach them): the sliding ladder
 * (a constant length and a negative rate; its generator is kept, and the lesson lists it in
 * heldBackSkills), a head start given as a distance (case 'head', kept for a later lesson),
 * objects moving toward each other or crossing the other's path (negative or signed rates),
 * shadows and other similar-triangle movers.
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
  exactRoot,
  exactValue,
  exactWithApprox,
  given,
  givensStep,
  mistakeChoices,
  MIN_ANSWER,
  spreadOut,
  splitRoot,
  type Exact,
  type Given,
} from './related-rates-common'

const LESSON_ID = 'mcv4u.u2.related-rates-cartesian'

/**
 * Final-video seconds, mapped from IMG_7716 source times through media/edl/related-rates-cartesian.json
 * and checked against frame grabs of the render.
 */
const T = {
  /** "it still follows the same systematic process" (src 20.72) */
  process: 17.7,
  /** "So let's go through it. In our first sentence..." (src 47.54) */
  givens: 44.5,
  /** "So we're going to underline one hour later" (src 115.0) */
  headStart: 112.0,
  /** "we have to find an equation that models their relationship" (src 168.8) */
  draw: 165.8,
  /** "if these guys were leaving at the same time" (src 256.68) */
  sameTime: 253.7,
  /** "But because they leave at different times" (src 272.48) */
  differentTimes: 269.5,
  /** "So what we can instead do is compare their distances" (src 286.37) */
  distances: 283.4,
  /** "Then we can figure out the relationship between the distance of A and B" (src 373.92) */
  pythagoras: 370.9,
  /** "And because this models our distance ... take the derivative" (src 405.45) */
  differentiate: 402.4,
  /** "Now, using chain and Leibniz, we can get 2a da/dt + 2b db/dt = 2c dc/dt" (src 448.26) */
  leibniz: 441.1,
  /** "So now we actually know A as 40" (src 472.38) */
  haveNeed: 465.2,
  /** "And from our Pythagorean theorem, we can find out c as well" (src 498.21) */
  findC: 491.0,
  /** "So now we can plug everything into here and solve for our dc/dt" (src 542.61) */
  plugIn: 529.1,
  /** "here we have kilometers squared per hour, and here we have one kilometer" (src 657.77) */
  units: 644.3,
  /** "Quick recap" (src 670.8) */
  recap: 657.3,
} as const

const video = (t: number, label: string) => ({ lessonId: LESSON_ID, t, label })

const fmtH = (h: number): string => (h === 1 ? '1 hour' : h === 0.5 ? 'half an hour' : `${given(h)} hours`)
/** "One hour", "Half an hour", "1.5 hours": how a later start opens its sentence */
const laterWords = (h: number): string => (h === 1 ? 'One hour' : h === 0.5 ? 'Half an hour' : `${given(h)} hours`)
const isSquare = (n: number): boolean => Number.isInteger(Math.sqrt(n))
/** √n as an Exact (2√21, 7) */
const rootOf = (n: number): Exact => exactRoot(n)
/** p / √n as an Exact */
function overRoot(p: Fraction, n: number): Exact {
  const [k, m] = splitRoot(n)
  return exact(p.div(k), 0, 1, m)
}
/** n·s² is a whole number for some power of two s (n = 37.5² = 1406.25 → s = 2). */
function scaleOf(n: number): number {
  let s = 1
  while (!Number.isInteger(Math.round(n * s * s * 1e6) / 1e6) && s < 64) s *= 2
  return s
}
/** √n exactly, also for a decimal such as 1406.25 (= 75/2 squared). */
function rootDec(n: number): Exact {
  const s = scaleOf(n)
  const [k, m] = splitRoot(Math.round(n * s * s))
  return exact(new Fraction(k, s), 0, m)
}

// ===========================================================================
// Two objects leaving one point at right angles
// ===========================================================================

interface Story {
  noun: [string, string]
  /** "Car A leaves an intersection heading south at 20 km/h." */
  first: (v: number, dir: string) => string
  /** "One hour later, car B leaves the same intersection heading east at 30 km/h." */
  second: (v: number, dir: string, delay: number) => string
  /** "Car A is 10 km north of the intersection, driving north at 40 km/h, when car B leaves the intersection heading east at 30 km/h." */
  head: (head: number, vA: number, dirA: string, vB: number, dirB: string) => string
  place: string
}

const STORIES: readonly Story[] = [
  {
    noun: ['car A', 'car B'],
    first: (v, d) => `Car A leaves an intersection heading ${d} at ${v} km/h.`,
    second: (v, d, delay) => (delay === 0 ? `At the same time, car B leaves the intersection heading ${d} at ${v} km/h.` : `${laterWords(delay)} later, car B leaves the same intersection heading ${d} at ${v} km/h.`),
    head: (h, vA, dA, vB, dB) => `Car A is ${h} km ${dA} of an intersection, driving ${dA} at ${vA} km/h, when car B leaves the intersection heading ${dB} at ${vB} km/h.`,
    place: 'the intersection',
  },
  {
    noun: ['ship A', 'ship B'],
    first: (v, d) => `Ship A leaves a port sailing ${d} at ${v} km/h.`,
    second: (v, d, delay) => (delay === 0 ? `At the same time, ship B leaves the port sailing ${d} at ${v} km/h.` : `${laterWords(delay)} later, ship B leaves the same port sailing ${d} at ${v} km/h.`),
    head: (h, vA, dA, vB, dB) => `Ship A is ${h} km ${dA} of a port, sailing ${dA} at ${vA} km/h, when ship B leaves the port sailing ${dB} at ${vB} km/h.`,
    place: 'the port',
  },
  {
    noun: ['cyclist A', 'cyclist B'],
    first: (v, d) => `Cyclist A rides ${d} from a crossroads at ${v} km/h.`,
    second: (v, d, delay) => (delay === 0 ? `At the same time, cyclist B rides ${d} from the crossroads at ${v} km/h.` : `${laterWords(delay)} later, cyclist B rides ${d} from the same crossroads at ${v} km/h.`),
    head: (h, vA, dA, vB, dB) => `Cyclist A is ${h} km ${dA} of a crossroads, riding ${dA} at ${vA} km/h, when cyclist B rides ${dB} from the crossroads at ${vB} km/h.`,
    place: 'the crossroads',
  },
]

const DIRS: readonly [string, string][] = [
  ['south', 'east'],
  ['north', 'east'],
  ['south', 'west'],
  ['north', 'west'],
]

/** 'same': both leave together; 'later': B leaves later (his example); 'head': A starts away from the point. */
type CarsKind = 'same' | 'later' | 'head'

/**
 * Where a difficulty draws its cases from: 'later-whole' is a later start in whole hours (his
 * example's shape); 'later-half' has a half hour in the time or the delay. 'head' is never
 * practiced (the video doesn't teach a head start given as a distance).
 */
type CarsPool = 'same' | 'later-whole' | 'later-half' | 'head'
const kindOf = (p: CarsPool): CarsKind => (p === 'later-whole' || p === 'later-half' ? 'later' : p)

interface Cars {
  kind: CarsKind
  vA: number
  vB: number
  /** hours since A left (the instant) */
  T: number
  /** hours B left after A */
  delay: number
  /** km A was from the point when B left (kind 'head') */
  head: number
  a: number
  b: number
  c: number
  story: number
  dirs: number
}

const tB = (k: Cars): number => k.T - k.delay

/** dc/dt = (a·da/dt + b·db/dt)/c */
const carsAnswer = (k: Cars): Exact => exact(new Fraction(k.a * k.vA + k.b * k.vB, k.c))

type CarsMistake = 'added-rates' | 'pythagoras-on-rates' | 'same-time' | 'c-as-sum' | 'substituted-first' | 'cancelled-2-once' | 'no-root'

/** dc/dt (or c, for part a) each mistake gives on this case (null when it can't happen). */
function carsWrong(k: Cars): Record<CarsMistake, Exact | null> {
  const N = k.a * k.vA + k.b * k.vB
  const rates = k.vA * k.vA + k.vB * k.vB
  return {
    'added-rates': exact(k.vA + k.vB),
    // right only when both start together from the point
    'pythagoras-on-rates': k.kind === 'same' ? null : rootOf(rates),
    // Ignoring the later start is the same as both leaving together, so its rate equals
    // √(vA² + vB²) ('pythagoras-on-rates'). It is told apart in part (a), by its wrong c.
    'same-time': null,
    'c-as-sum': exact(new Fraction(N, k.a + k.b)),
    'substituted-first': exact(0),
    'cancelled-2-once': exact(new Fraction(2 * N, k.c)),
    'no-root': exact(new Fraction(N, k.c * k.c)),
  }
}

function carsWrongC(k: Cars): Partial<Record<CarsMistake, Exact>> {
  const out: Partial<Record<CarsMistake, Exact>> = { 'c-as-sum': exact(k.a + k.b), 'no-root': exact(k.c * k.c) }
  if (k.kind === 'later') out['same-time'] = rootDec(k.a * k.a + (k.vB * k.T) ** 2)
  return out
}

const CARS_MISTAKES: readonly CarsMistake[] = ['added-rates', 'pythagoras-on-rates', 'same-time', 'c-as-sum', 'substituted-first', 'cancelled-2-once', 'no-root']

const SPEEDS: readonly number[] = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80]
const TIMES: readonly number[] = [1, 1.5, 2, 2.5, 3, 4]
const DELAYS: readonly number[] = [0.5, 1, 1.5, 2]
const HEADS: readonly number[] = [5, 10, 15, 20, 25, 30, 40]

/** His example and the handout's two cars (Day 5 Ex 2), never asked. */
function isWorksheetCars(k: Cars): boolean {
  const pair = (x: number, y: number) => (k.vA === x && k.vB === y) || (k.vA === y && k.vB === x)
  if (k.kind === 'later' && pair(20, 30) && k.delay === 1 && k.T === 2) return true
  if (k.kind === 'later' && pair(40, 45) && k.delay === 1 && k.T === 3) return true
  return false
}

/** Every integer-distance case on the grid, by pool (computed once). */
const CARS_POOL: Record<CarsPool, Cars[]> = (() => {
  const pool: Record<CarsPool, Cars[]> = { same: [], 'later-whole': [], 'later-half': [], head: [] }
  for (const vA of SPEEDS) {
    for (const vB of SPEEDS) {
      for (const T of TIMES) {
        const add = (kind: CarsKind, delay: number, head: number) => {
          const a = head + vA * T
          const b = vB * (T - delay)
          if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) return
          const cSq = a * a + b * b
          if (!isSquare(cSq)) return
          const k: Cars = { kind, vA, vB, T, delay, head, a, b, c: Math.sqrt(cSq), story: 0, dirs: 0 }
          if (k.c > 260 || isWorksheetCars(k)) return
          const id: CarsPool = kind !== 'later' ? kind : Number.isInteger(T) && Number.isInteger(delay) ? 'later-whole' : 'later-half'
          pool[id].push(k)
        }
        add('same', 0, 0)
        for (const delay of DELAYS) if (delay < T) add('later', delay, 0)
        for (const head of HEADS) add('head', 0, head)
      }
    }
  }
  return pool
})()

function goodCars(k: Cars): boolean {
  const ans = exactValue(carsAnswer(k))
  if (ans < MIN_ANSWER) return false
  const wrong = carsWrong(k)
  const vals = CARS_MISTAKES.flatMap((id) => (wrong[id] ? [exactValue(wrong[id] as Exact)] : []))
  if (!spreadOut([ans, ...vals])) return false
  return spreadOut([k.c, ...Object.values(carsWrongC(k)).map((e) => exactValue(e as Exact))])
}

function fitsCars(target: CarsMistake, kind: CarsKind): boolean {
  if (target === 'pythagoras-on-rates') return kind !== 'same'
  if (target === 'same-time') return kind === 'later'
  return true
}

/** Hand-checked: a = 15 × 2 = 30, b = 40 × 1 = 40, c = 50, dc/dt = (450 + 1600)/50 = 41 km/h. */
const CARS_FALLBACK: Cars = { kind: 'later', vA: 15, vB: 40, T: 2, delay: 1, head: 0, a: 30, b: 40, c: 50, story: 0, dirs: 0 }
/** Hand-checked: a = 10 × 1.5 = 15, b = 40 × 0.5 = 20, c = 25, dc/dt = (150 + 800)/25 = 38 km/h. */
const HALF_FALLBACK: Cars = { kind: 'later', vA: 10, vB: 40, T: 1.5, delay: 1, head: 0, a: 15, b: 20, c: 25, story: 0, dirs: 0 }

function carsCase(rng: Rng, pools: readonly CarsPool[], target: CarsMistake | undefined, every: readonly CarsPool[]): Cars {
  const fit = (list: readonly CarsPool[]) => (target ? list.filter((p) => fitsCars(target, kindOf(p))) : list)
  const pool = fit(pools).length > 0 ? fit(pools) : fit(every).length > 0 ? fit(every) : pools
  for (let i = 0; i < 80; i++) {
    const base = rng.pick(CARS_POOL[rng.pick(pool)])
    const k: Cars = { ...base, story: rng.int(0, STORIES.length - 1), dirs: rng.int(0, DIRS.length - 1) }
    if (goodCars(k) && (!target || carsWrong(k)[target] !== null || carsWrongC(k)[target] !== undefined)) return k
  }
  return { ...(pool.every((p) => p === 'later-half') ? HALF_FALLBACK : CARS_FALLBACK) }
}

function carsStem(k: Cars): string {
  const st = STORIES[k.story] as Story
  const [dA, dB] = DIRS[k.dirs] as [string, string]
  const [nA] = st.noun
  const setup = k.kind === 'head' ? st.head(k.head, k.vA, dA, k.vB, dB) : `${st.first(k.vA, dA)} ${st.second(k.vB, dB, k.delay)}`
  const when = k.kind === 'head' ? `${fmtH(k.T)} later` : `${fmtH(k.T)} after ${nA} leaves`
  return `${setup} How fast is the distance between them changing ${when}?`
}

function carsGivens(k: Cars): Given[] {
  const st = STORIES[k.story] as Story
  const [nA, nB] = st.noun
  const g: Given[] = [`\\frac{da}{dt} = ${k.vA}\\text{ km/h}`, `\\frac{db}{dt} = ${k.vB}\\text{ km/h}`]
  // the later or farther start in words: in a formula, "B leaves 0.5 h later" could not wrap on a phone
  if (k.kind === 'later') g.push({ words: `${nB} leaves ${fmtH(k.delay)} later` })
  if (k.kind === 'head') g.push({ words: `${nA} starts ${k.head} km from ${st.place}` })
  g.push(`t = ${given(k.T)}\\text{ h}`)
  return g
}

function carsHead(k: Cars): SolutionStep[] {
  const st = STORIES[k.story] as Story
  const [nA, nB] = st.noun
  const aLine =
    k.kind === 'head'
      ? `a = ${k.head}\\text{ km} + ${k.vA}\\text{ km/h} \\times ${given(k.T)}\\text{ h} = ${k.a}\\text{ km}`
      : `a = ${k.vA}\\text{ km/h} \\times ${given(k.T)}\\text{ h} = ${k.a}\\text{ km}`
  const bLine = `b = ${k.vB}\\text{ km/h} \\times ${given(tB(k))}\\text{ h} = ${k.b}\\text{ km}`
  // a and b on lines of their own (side by side they ran off a phone screen), each after the words about its time
  const aWords =
    k.kind === 'head' ? ` ${cap(nA)} also had its ${k.head} km head start.` : k.kind === 'same' ? ` They left together, so both have travelled for ${fmtH(k.T)}.` : ''
  // after A's head start, "The same for B" would read as if B had one too
  const bWords =
    k.kind === 'later'
      ? `${cap(nB)} left ${fmtH(k.delay)} later, so it has only travelled for ${fmtH(tB(k))}.`
      : k.kind === 'head'
        ? `${cap(nB)} had no head start.`
        : `The same for ${nB}.`
  return [
    givensStep(carsGivens(k), '\\frac{dc}{dt}', `Let $a$ be ${nA}'s distance from ${st.place}, $b$ be ${nB}'s, and $c$ the distance between them.`),
    {
      text: `The relationship is hidden, so draw it: the two paths meet at a right angle, and $c$ joins the two ${st.noun[0].split(' ')[0]}s. Turn each rate into a distance: rate × time.${aWords}`,
      math: aLine,
    },
    { text: bWords, math: bLine },
    { text: 'The distances form a right triangle, so use the Pythagorean theorem.', math: 'a^{2} + b^{2} = c^{2} \\quad (1)' },
    {
      text: 'Take the derivative of every term with respect to time (Leibniz notation, chain rule).',
      math: '\\frac{d(a^{2})}{dt} + \\frac{d(b^{2})}{dt} = \\frac{d(c^{2})}{dt} \\;\\Rightarrow\\; 2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt} \\quad (2)',
    },
  ]
}

function findCStep(k: Cars): SolutionStep {
  return {
    text: 'We know $a$, $b$ and both rates. The only things missing are $c$ and $\\frac{dc}{dt}$, so find $c$ from equation (1) first (a distance is positive).',
    math: `c = \\sqrt{a^{2} + b^{2}} = \\sqrt{${k.a}^{2} + ${k.b}^{2}} = \\sqrt{${k.a * k.a + k.b * k.b}} = ${k.c}\\text{ km}`,
  }
}

function carsPlugIn(k: Cars, ans: Exact): SolutionStep[] {
  const N = k.a * k.vA + k.b * k.vB
  return [
    {
      text: 'Plug everything into equation (2).',
      math: `2(${k.a})(${k.vA}) + 2(${k.b})(${k.vB}) = 2(${k.c})\\frac{dc}{dt} \\;\\Rightarrow\\; ${2 * k.a * k.vA} + ${2 * k.b * k.vB} = ${2 * k.c}\\frac{dc}{dt}`,
    },
    {
      text: 'Divide to get $\\frac{dc}{dt}$. Units: km × km/h on top gives km²/h; dividing by km leaves km/h.',
      math: `\\frac{dc}{dt} = \\frac{${2 * N}}{${2 * k.c}} = ${exactWithApprox(ans)}\\text{ km/h}`,
    },
    conclusion(`The distance between them is increasing at $${exactLatex(ans)}$ km/h${aboutText(ans, 'km/h')}.`),
  ]
}

const CARS_LABELS: Record<CarsMistake, string> = {
  'added-rates': 'Added the two speeds',
  'pythagoras-on-rates': 'Used Pythagoras on the speeds',
  'same-time': 'Ignored the later start',
  'c-as-sum': 'Added the distances instead of using Pythagoras',
  'substituted-first': 'Put the numbers in before differentiating',
  'cancelled-2-once': 'Cancelled the 2 on one side only',
  'no-root': 'Used c² instead of c',
}

function carsInfo(id: CarsMistake, k: Cars): MisconceptionInfo {
  const label = CARS_LABELS[id]
  const st = STORIES[k.story] as Story
  switch (id) {
    case 'added-rates':
      return { label, explanation: `The distance between them is the hypotenuse $c$, so its rate comes from $2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}$, not from adding $${k.vA} + ${k.vB}$.` }
    case 'pythagoras-on-rates':
      return {
        label,
        explanation: `$\\sqrt{${k.vA}^{2} + ${k.vB}^{2}}$ only works when both start together from ${st.place}. Here they don't, so use the distances: $a = ${k.a}$, $b = ${k.b}$, $c = ${k.c}$ in equation (2).`,
      }
    case 'same-time':
      return {
        label,
        explanation: `${cap(st.noun[1])} left ${fmtH(k.delay)} later, so at that instant it has travelled for ${fmtH(tB(k))}: $b = ${k.vB} \\times ${given(tB(k))} = ${k.b}$ km, not $${k.vB * k.T}$ km.`,
      }
    case 'c-as-sum':
      return { label, explanation: `The paths are at right angles, so $c$ is the hypotenuse: $c = \\sqrt{${k.a}^{2} + ${k.b}^{2}} = ${k.c}$, not $${k.a} + ${k.b}$.` }
    case 'substituted-first':
      return {
        label,
        explanation: `Putting $a = ${k.a}$ and $b = ${k.b}$ into $a^{2} + b^{2} = c^{2}$ first turns every term into a constant, and constants differentiate to $0$. Differentiate first, then plug in.`,
      }
    case 'cancelled-2-once':
      return { label, explanation: `Every term of $2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}$ has a 2. Keep them all (or cancel them all): $\\frac{dc}{dt} = \\frac{${2 * (k.a * k.vA + k.b * k.vB)}}{${2 * k.c}}$.` }
    case 'no-root':
      return { label, explanation: `$c^{2} = ${k.c * k.c}$, so $c = \\sqrt{${k.c * k.c}} = ${k.c}$ km. Use $c$, not $c^{2}$, in equation (2).` }
  }
}

const CARS_VIDEO: Record<CarsMistake, { t: number; label: string }> = {
  'added-rates': { t: T.leibniz, label: '2a da/dt + 2b db/dt = 2c dc/dt' },
  'pythagoras-on-rates': { t: T.sameTime, label: 'Why the speeds alone are not enough' },
  'same-time': { t: T.distances, label: 'Distances: rate × time' },
  'c-as-sum': { t: T.pythagoras, label: 'Pythagoras: a² + b² = c²' },
  'substituted-first': { t: T.differentiate, label: 'Differentiate first' },
  'cancelled-2-once': { t: T.plugIn, label: 'Plug in and solve for dc/dt' },
  'no-root': { t: T.findC, label: 'Find c from Pythagoras' },
}

function carsParts(k: Cars): ProblemPart[] {
  const ans = carsAnswer(k)
  const wrong = carsWrong(k)
  const wrongC = carsWrongC(k)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'How far apart are they at that instant?',
    answer: exactAnswer(exact(k.c), 'km'),
    misconceptions: (Object.keys(wrongC) as CarsMistake[]).map((id) => misconception(id, carsInfo(id, k), exactAnswer(wrongC[id] as Exact, 'km'))),
    steps: [...carsHead(k), findCStep(k), conclusion(`They are ${k.c} km apart.`, `c = ${k.c}\\text{ km}`)],
  }
  const misconceptions: Misconception[] = CARS_MISTAKES.flatMap((id) => (wrong[id] ? [misconception(id, carsInfo(id, k), exactAnswer(wrong[id] as Exact, 'km/h'))] : []))
  const partB: ProblemPart = {
    id: 'b',
    prompt: `How fast is the distance between them changing at that instant? ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, 'km/h'),
    misconceptions,
    steps: [
      { text: `From part (a), $a = ${k.a}$, $b = ${k.b}$ and $c = ${k.c}$. Equation (2) holds the rates.`, math: '2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt} \\quad (2)' },
      ...carsPlugIn(k, ans),
    ],
  }
  return [partA, partB]
}

const carsMeta = (k: Cars): Record<string, string | number> => ({
  kind: k.kind,
  vA: k.vA,
  vB: k.vB,
  T: k.T,
  delay: k.delay,
  head: k.head,
  a: k.a,
  b: k.b,
  c: k.c,
  answer: exactValue(carsAnswer(k)),
  answer_latex: exactLatex(carsAnswer(k)),
})

const CARS_ID = 'mcv4u.related-rates.two-cars'
/** Only what the video teaches: together (he mentions it), then a later start (his example). */
const CARS_POOLS: Record<Difficulty, readonly CarsPool[]> = { 1: ['same'], 2: ['later-whole'], 3: ['later-half'] }
const PRACTICED_POOLS: readonly CarsPool[] = ['same', 'later-whole', 'later-half']

function generateCars(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (CARS_MISTAKES as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as CarsMistake) : undefined
  const k = carsCase(rng, CARS_POOLS[d], target, PRACTICED_POOLS)
  const v = target ? CARS_VIDEO[target] : { t: T.givens, label: 'Givens, draw it, Pythagoras, differentiate, plug in' }
  return makeProblem(CARS_ID, opts, {
    stem: carsStem(k),
    parts: carsParts(k),
    hint: 'Draw it: turn each rate into a distance (rate × time), use $a^{2} + b^{2} = c^{2}$, differentiate, find $c$, then plug in.',
    video: video(v.t, v.label),
    estSeconds: d === 1 ? 170 : d === 2 ? 200 : 220,
    category: 'TH',
    marks: d === 1 ? 4 : 5,
    meta: carsMeta(k),
  })
}

const twoCars: Skill = {
  id: CARS_ID,
  title: 'Two objects moving apart at right angles',
  description: 'Cars or ships leaving one point: distances from rate × time, a² + b² = c², differentiate, find c, plug in.',
  lessonId: LESSON_ID,
  misconceptionIds: [...CARS_MISTAKES],
  generate: generateCars,
}

// ===========================================================================
// The sliding ladder (Pythagoras with a constant hypotenuse). Held back: the two-cars video
// doesn't teach a constant length or a negative rate, so the lesson lists it in heldBackSkills
// (never practiced or tested until a video teaches it).
// ===========================================================================

interface Ladder {
  L: number
  x0: number
  /** y² at the instant */
  y2: number
  /** dx/dt, the base sliding away */
  v: number
  /** given the height of the top instead of the base's distance */
  byHeight: boolean
  unit: 'm/s' | 'm/min'
  story: number
}

type LadderMistake = 'dropped-negative' | 'swapped-x-y' | 'substituted-first' | 'used-length-for-y' | 'added-squares' | 'no-root'
const LADDER_MISTAKES: readonly LadderMistake[] = ['dropped-negative', 'swapped-x-y', 'substituted-first', 'used-length-for-y', 'added-squares', 'no-root']

const yOf = (l: Ladder): Exact => rootOf(l.y2)

/** dy/dt = −x·(dx/dt)/y */
function ladderAnswer(l: Ladder): Exact {
  const [k, m] = splitRoot(l.y2)
  return exact(new Fraction(-l.x0).mul(Fraction.of(l.v)).div(k), 0, 1, m)
}

function ladderWrong(l: Ladder): Record<LadderMistake, Exact> {
  const ans = ladderAnswer(l)
  const xv = Fraction.of(l.v).mul(l.x0)
  // what they'd get for y, then for dy/dt
  const ySum = l.L * l.L + l.x0 * l.x0
  return {
    'dropped-negative': { ...ans, c: ans.c.neg() },
    'swapped-x-y': exact(0), // replaced below (needs y as a number)
    'substituted-first': exact(0),
    'used-length-for-y': exact(xv.neg().div(l.L)),
    'added-squares': overRoot(xv.neg(), ySum),
    'no-root': exact(xv.neg().div(l.y2)),
  }
}

/** −y·(dx/dt)/x, kept exact: y = k√m. */
function swapped(l: Ladder): Exact {
  const [k, m] = splitRoot(l.y2)
  return exact(Fraction.of(l.v).mul(k).neg().div(l.x0), 0, m)
}

function ladderWrongAll(l: Ladder): Record<LadderMistake, Exact | null> {
  const w: Record<LadderMistake, Exact | null> = { ...ladderWrong(l), 'swapped-x-y': swapped(l) }
  // with the height given, part (a) finds x; the "no root" slip there is on x, not y
  if (l.byHeight) w['no-root'] = null
  return w
}

/** part (a): y (or x when the height is given) */
function ladderWrongA(l: Ladder): Partial<Record<LadderMistake, Exact>> {
  if (l.byHeight) return { 'added-squares': rootOf(l.L * l.L + l.y2), 'used-length-for-y': exact(l.L) }
  return { 'added-squares': rootOf(l.L * l.L + l.x0 * l.x0), 'no-root': exact(l.y2) }
}

const LADDER_STORIES: readonly ((l: Ladder, at: string) => string)[] = [
  (l, at) => `A ${l.L} m ladder leans against a vertical wall. The bottom of the ladder slides away from the wall at ${given(l.v)} ${l.unit}. ${at}`,
  (l, at) => `A ${l.L} m ladder rests against a wall, and its foot is pulled away from the wall at ${given(l.v)} ${l.unit}. ${at}`,
]

/** Ladder lengths and base distances (m) */
const LADDER_LENGTHS: readonly number[] = [5, 6, 8, 10, 12, 13, 15, 17, 20, 25]
const LADDER_RATES: readonly number[] = [0.25, 0.5, 1, 1.5, 2, 0.75]

function isWorksheetLadder(l: Ladder): boolean {
  // Day 5 Ex 1: a 5 m ladder, base 2 m from the wall, sliding at 0.5 m/min
  return l.L === 5 && l.x0 === 2 && Math.abs(l.v - 0.5) < 1e-9
}

function goodLadder(l: Ladder): boolean {
  if (l.x0 <= 0 || l.y2 <= 0 || isWorksheetLadder(l)) return false
  if (l.x0 * l.x0 + l.y2 !== l.L * l.L) return false
  const a = Math.abs(exactValue(ladderAnswer(l)))
  if (a < MIN_ANSWER || a > 50) return false
  const w = ladderWrongAll(l)
  const vals = LADDER_MISTAKES.flatMap((id) => (w[id] ? [exactValue(w[id] as Exact)] : []))
  if (!spreadOut([exactValue(ladderAnswer(l)), ...vals])) return false
  const first = l.byHeight ? l.x0 : exactValue(yOf(l))
  return spreadOut([first, ...Object.values(ladderWrongA(l)).map((e) => exactValue(e as Exact))])
}

type LadderKind = 'triple' | 'surd' | 'height'

function makeLadder(rng: Rng, kind: LadderKind): Ladder {
  const L = rng.pick(LADDER_LENGTHS)
  const x0 = rng.int(1, L - 1)
  const y2 = L * L - x0 * x0
  return { L, x0, y2, v: rng.pick(LADDER_RATES), byHeight: kind === 'height', unit: rng.bool(0.6) ? 'm/s' : 'm/min', story: rng.int(0, LADDER_STORIES.length - 1) }
}

function ladderCase(rng: Rng, kind: LadderKind, target: LadderMistake | undefined): Ladder {
  // "no root" on y needs the base's distance given
  const k: LadderKind = target === 'no-root' && kind === 'height' ? 'triple' : kind
  for (let i = 0; i < 200; i++) {
    const l = makeLadder(rng, k)
    const square = isSquare(l.y2)
    if (k === 'surd' ? square : !square) continue
    if (goodLadder(l) && (!target || ladderWrongAll(l)[target] !== null)) return l
  }
  return { L: 10, x0: 6, y2: 64, v: 1.5, byHeight: k === 'height', unit: 'm/s', story: 0 }
}

function ladderParts(l: Ladder): ProblemPart[] {
  const unit = l.unit
  const lenUnit = 'm'
  const ans = ladderAnswer(l)
  const y = yOf(l)
  const yL = exactLatex(y)
  const steps: SolutionStep[] = [
    givensStep(
      [`\\frac{dx}{dt} = ${given(l.v)}\\text{ ${unit}}`, l.byHeight ? `y = ${yL}\\text{ m}` : `x = ${l.x0}\\text{ m}`, `\\text{ladder } = ${l.L}\\text{ m}`],
      '\\frac{dy}{dt}',
      'Let $x$ be the distance from the wall to the bottom of the ladder and $y$ the height of the top.',
    ),
    {
      text: 'Draw it: the wall, the ground and the ladder make a right triangle, with the ladder as the hypotenuse. The ladder does not stretch, so its length is a constant.',
      math: `x^{2} + y^{2} = ${l.L}^{2} \\quad (1)`,
    },
    {
      text: `Take the derivative of every term with respect to time. $${l.L}^{2}$ is a constant, so its derivative is $0$.`,
      math: '2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0 \\quad (2)',
    },
  ]
  const solveFirst: SolutionStep = l.byHeight
    ? {
        text: 'We know $y$ and $\\frac{dx}{dt}$; we also need $x$ at that instant, so find it from equation (1) first (a distance is positive).',
        math: `x = \\sqrt{${l.L}^{2} - ${yL}^{2}} = \\sqrt{${l.x0 * l.x0}} = ${l.x0}\\text{ m}`,
      }
    : {
        text: 'We know $x$ and $\\frac{dx}{dt}$; we also need $y$ at that instant, so find it from equation (1) first (a height is positive).',
        math: `y = \\sqrt{${l.L}^{2} - ${l.x0}^{2}} = \\sqrt{${l.y2}} = ${yL}\\text{ m}`,
      }
  const xv = Fraction.of(l.v).mul(l.x0)
  const plug: SolutionStep[] = [
    {
      text: 'Plug everything into equation (2) and solve for $\\frac{dy}{dt}$.',
      math: `2(${l.x0})(${given(l.v)}) + 2(${yL})\\frac{dy}{dt} = 0 \\;\\Rightarrow\\; \\frac{dy}{dt} = -\\frac{${exactLatex(exact(xv))}}{${yL}} = ${exactWithApprox(ans)}`,
    },
    {
      text: `The answer is negative because the height of the top is getting smaller: the top slides down the wall. Units: m × ${unit} divided by m gives ${unit}.`,
    },
    conclusion(`The top of the ladder is sliding down at $${exactLatex({ ...ans, c: ans.c.neg() })}$ ${unit}${aboutText({ ...ans, c: ans.c.neg() }, unit)}, so $\\frac{dy}{dt} = ${exactLatex(ans)}$ ${unit}.`),
  ]
  const wA = ladderWrongA(l)
  const firstAnswer = l.byHeight ? exact(l.x0) : y
  const partA: ProblemPart = {
    id: 'a',
    prompt: l.byHeight ? 'How far is the bottom of the ladder from the wall at that instant?' : 'How high is the top of the ladder at that instant?',
    answer: exactAnswer(firstAnswer, lenUnit),
    misconceptions: (Object.keys(wA) as LadderMistake[]).map((id) => misconception(id, ladderInfo(id, l), exactAnswer(wA[id] as Exact, lenUnit))),
    steps: [...steps, solveFirst, conclusion(l.byHeight ? `The bottom is ${l.x0} m from the wall.` : `The top is $${yL}$ m high${aboutText(y, 'm')}.`)],
  }
  const w = ladderWrongAll(l)
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find $\\frac{dy}{dt}$, the rate of change of the height of the top, at that instant. ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, unit),
    misconceptions: LADDER_MISTAKES.flatMap((id) => (w[id] ? [misconception(id, ladderInfo(id, l), exactAnswer(w[id] as Exact, unit))] : [])),
    steps: [{ text: `From part (a), $x = ${l.x0}$ and $y = ${yL}$.`, math: '2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0 \\quad (2)' }, ...plug],
  }
  return [partA, partB]
}

const LADDER_LABELS: Record<LadderMistake, string> = {
  'dropped-negative': 'Lost the negative sign',
  'swapped-x-y': 'Mixed up x and y',
  'substituted-first': 'Put the numbers in before differentiating',
  'used-length-for-y': 'Used the ladder’s length as a leg',
  'added-squares': 'Added the squares instead of subtracting',
  'no-root': 'Forgot to take the square root',
}

function ladderInfo(id: LadderMistake, l: Ladder): MisconceptionInfo {
  const label = LADDER_LABELS[id]
  const yL = exactLatex(yOf(l))
  switch (id) {
    case 'dropped-negative':
      return { label, explanation: `From $2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0$, $\\frac{dy}{dt} = -\\frac{x}{y}\\frac{dx}{dt}$, which is negative: the top slides down, so the height is decreasing.` }
    case 'swapped-x-y':
      return { label, explanation: `$x$ is the base's distance from the wall (${l.x0} m) and $y$ is the height ($${yL}$ m). In $2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0$, the base's rate goes with $x$.` }
    case 'substituted-first':
      return { label, explanation: `Putting in $x = ${l.x0}$ before differentiating makes it a constant, so its rate disappears. Differentiate $x^{2} + y^{2} = ${l.L}^{2}$ first, then plug in.` }
    case 'used-length-for-y':
      return { label, explanation: `The ladder (${l.L} m) is the hypotenuse, not the height. Find the other side from $x^{2} + y^{2} = ${l.L}^{2}$ first.` }
    case 'added-squares':
      return { label, explanation: `The ladder is the hypotenuse, so the missing side is $\\sqrt{${l.L}^{2} - ${l.byHeight ? `y^{2}` : `${l.x0}^{2}`}}$: subtract, don't add.` }
    case 'no-root':
      return { label, explanation: `$y^{2} = ${l.y2}$, so $y = ${yL}$. Use $y$, not $y^{2}$.` }
  }
}

const LADDER_VIDEO: Record<LadderMistake, { t: number; label: string }> = {
  'dropped-negative': { t: T.plugIn, label: 'Plug in and solve' },
  'swapped-x-y': { t: T.leibniz, label: '2a da/dt + 2b db/dt = 2c dc/dt' },
  'substituted-first': { t: T.differentiate, label: 'Differentiate first' },
  'used-length-for-y': { t: T.findC, label: 'Find the missing side from Pythagoras' },
  'added-squares': { t: T.findC, label: 'Find the missing side from Pythagoras' },
  'no-root': { t: T.findC, label: 'Find the missing side from Pythagoras' },
}

const LADDER_ID = 'mcv4u.related-rates.ladder'
const LADDER_KINDS: Record<Difficulty, LadderKind> = { 1: 'triple', 2: 'surd', 3: 'height' }

function generateLadder(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (LADDER_MISTAKES as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as LadderMistake) : undefined
  const l = ladderCase(rng, LADDER_KINDS[d], target)
  const at = l.byHeight ? `At the instant when the top of the ladder is $${exactLatex(yOf(l))}$ m above the ground:` : `At the instant when the bottom is ${l.x0} m from the wall:`
  const v = target ? LADDER_VIDEO[target] : { t: T.pythagoras, label: 'Pythagoras, differentiate, find the missing side, plug in' }
  return makeProblem(LADDER_ID, opts, {
    stem: (LADDER_STORIES[l.story] as (l: Ladder, at: string) => string)(l, at),
    parts: ladderParts(l),
    hint: 'Draw the right triangle, write $x^{2} + y^{2} = L^{2}$, differentiate (the length is a constant), find the missing side, then plug in.',
    video: video(v.t, v.label),
    estSeconds: d === 1 ? 150 : d === 2 ? 170 : 180,
    category: 'APP',
    marks: 4,
    meta: { L: l.L, x0: l.x0, y2: l.y2, v: l.v, by_height: l.byHeight, answer: exactValue(ladderAnswer(l)), answer_latex: exactLatex(ladderAnswer(l)) },
  })
}

const ladder: Skill = {
  id: LADDER_ID,
  title: 'The sliding ladder',
  description: 'x² + y² = L² with a constant length: differentiate, find the missing side, and see why dy/dt is negative.',
  lessonId: LESSON_ID,
  misconceptionIds: [...LADDER_MISTAKES],
  generate: generateLadder,
}

// ===========================================================================
// Find the mistake (two objects)
// ===========================================================================

const CARS_MISTAKE_ID = 'mcv4u.related-rates.cars-mistake'
type ShownCars = 'same-time' | 'substituted-first' | 'c-as-sum' | 'added-rates' | 'pythagoras-on-rates'
const SHOWN_CARS: readonly ShownCars[] = ['same-time', 'substituted-first', 'c-as-sum', 'added-rates', 'pythagoras-on-rates']
const SHOWN_CARS_BY_D: Record<Difficulty, readonly ShownCars[]> = {
  1: ['substituted-first', 'c-as-sum', 'added-rates'],
  2: ['same-time', 'substituted-first', 'c-as-sum', 'pythagoras-on-rates'],
  3: ['same-time', 'pythagoras-on-rates', 'c-as-sum'],
}

/** The rate the shown error ends on (ignoring the later start gives √(vA² + vB²)). */
const shownRate = (k: Cars, e: ShownCars): Exact => (e === 'same-time' ? rootOf(k.vA * k.vA + k.vB * k.vB) : (carsWrong(k)[e] as Exact))

/** The student's lines, one display each (a and b side by side ran off a phone screen). */
function carsWork(k: Cars, e: ShownCars): string[] {
  const a = `a = ${k.a}\\text{ km}`
  const b = `b = ${k.b}\\text{ km}`
  const wrong = shownRate(k, e)
  switch (e) {
    case 'same-time': {
      const bS = k.vB * k.T
      const cS = rootDec(k.a * k.a + bS * bS)
      return [
        `a = ${k.vA}(${given(k.T)}) = ${k.a}\\text{ km}`,
        `b = ${k.vB}(${given(k.T)}) = ${given(bS)}\\text{ km}`,
        `c = \\sqrt{${k.a}^{2} + ${given(bS)}^{2}} \\approx ${exactValue(cS).toFixed(2)}\\text{ km}`,
        '2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}',
        `\\frac{dc}{dt} \\approx ${exactValue(wrong).toFixed(2)}\\text{ km/h}`,
      ]
    }
    case 'substituted-first':
      return [a, b, `${k.a}^{2} + ${k.b}^{2} = c^{2} \\;\\Rightarrow\\; c^{2} = ${k.c * k.c}`, `\\frac{d(${k.c * k.c})}{dt} = 0 = 2c\\frac{dc}{dt}`, '\\frac{dc}{dt} = 0']
    case 'c-as-sum':
      return [a, b, `c = a + b = ${k.a + k.b}\\text{ km}`, '2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}', `\\frac{dc}{dt} = ${exactWithApprox(wrong)}\\text{ km/h}`]
    case 'added-rates':
      return [a, b, `c = \\sqrt{${k.a}^{2} + ${k.b}^{2}} = ${k.c}\\text{ km}`, `\\frac{dc}{dt} = \\frac{da}{dt} + \\frac{db}{dt} = ${k.vA} + ${k.vB} = ${k.vA + k.vB}\\text{ km/h}`]
    case 'pythagoras-on-rates':
      return [a, b, `\\left(\\frac{dc}{dt}\\right)^{2} = \\left(\\frac{da}{dt}\\right)^{2} + \\left(\\frac{db}{dt}\\right)^{2} = ${k.vA}^{2} + ${k.vB}^{2}`, `\\frac{dc}{dt} = ${exactWithApprox(wrong)}\\text{ km/h}`]
  }
}

function carsDiagnosis(k: Cars, e: ShownCars): string {
  const st = STORIES[k.story] as Story
  switch (e) {
    case 'same-time':
      return `${cap(st.noun[1])} left ${fmtH(k.delay)} later, so $b = ${k.vB} \\times ${given(tB(k))} = ${k.b}$ km, not $${k.vB * k.T}$ km.`
    case 'substituted-first':
      return 'They put the distances in before differentiating, so everything became a constant. Differentiate $a^{2} + b^{2} = c^{2}$ first, then plug in.'
    case 'c-as-sum':
      return `The paths meet at a right angle, so $c = \\sqrt{a^{2} + b^{2}} = ${k.c}$ km, not $a + b$.`
    case 'added-rates':
      return 'The rates don’t simply add: differentiate $a^{2} + b^{2} = c^{2}$ to get $2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}$, then plug in.'
    case 'pythagoras-on-rates':
      return 'Pythagoras on the speeds only works when both leave the same point at the same time; here you need the distances and $2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}$.'
  }
}

function carsClaim(k: Cars, e: ShownCars): string {
  switch (e) {
    case 'same-time':
      return `Both have been travelling for ${fmtH(k.T)}, so $b = ${k.vB * k.T}$ km.`
    case 'substituted-first':
      return 'You should put the distances into $a^{2} + b^{2} = c^{2}$ before differentiating.'
    case 'c-as-sum':
      return 'The distance between them is $a + b$.'
    case 'added-rates':
      return 'The distance between them changes at the two speeds added together.'
    case 'pythagoras-on-rates':
      return 'You can always find $\\frac{dc}{dt}$ from $\\sqrt{(\\frac{da}{dt})^{2} + (\\frac{db}{dt})^{2}}$.'
  }
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

function generateCarsMistake(rng: Rng, opts: GenerateOptions): Problem {
  const d = difficultyOf(opts)
  const target = opts.targetMisconception && (SHOWN_CARS as readonly string[]).includes(opts.targetMisconception) ? (opts.targetMisconception as ShownCars) : undefined
  const shown: ShownCars = target ?? rng.pick(SHOWN_CARS_BY_D[d])
  // these two errors need a later start
  const needsLater = shown === 'same-time' || shown === 'pythagoras-on-rates'
  const pools: readonly CarsPool[] = needsLater ? (d === 3 ? ['later-half'] : ['later-whole']) : CARS_POOLS[d]
  const k = carsCase(rng, pools, shown, PRACTICED_POOLS)
  const ans = carsAnswer(k)
  const others = SHOWN_CARS.filter((id) => id !== shown && carsWrong(k)[id] !== null)
  const claims = rng.shuffle(others).slice(0, 2)
  const work = carsWork(k, shown).map((l) => `$$${l}$$`).join('\n\n')
  const wrong = carsWrong(k)
  const partA: ProblemPart = {
    id: 'a',
    prompt: 'What mistake did the student make?',
    answer: { kind: 'choice', choices: mistakeChoices(rng, carsDiagnosis(k, shown), shown, claims.map((id) => ({ id, label: carsClaim(k, id) }))) },
    misconceptions: [shown, ...claims].map((id) => misconception(id, carsInfo(id, k))),
    steps: [
      { text: 'Check the work against the steps in the video: distances from rate × time (watch the later start), $a^{2} + b^{2} = c^{2}$, differentiate, find $c$, then plug in.' },
      { text: `$\\therefore$ ${carsDiagnosis(k, shown)}` },
    ],
  }
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the correct rate at which the distance between them is changing. ${ROUND_PROMPT}`,
    answer: exactAnswer(ans, 'km/h'),
    misconceptions: SHOWN_CARS.flatMap((id) => (wrong[id] ? [misconception(id, carsInfo(id, k), exactAnswer(wrong[id] as Exact, 'km/h'))] : [])),
    steps: [...carsHead(k), findCStep(k), ...carsPlugIn(k, ans)],
  }
  return makeProblem(CARS_MISTAKE_ID, opts, {
    stem: `${carsStem(k)}\n\nHere is a student's work:\n\n${work}`,
    parts: [partA, partB],
    hint: 'Compare each line with the order in the video: distances (rate × time), Pythagoras, differentiate, find $c$, plug in.',
    video: video(CARS_VIDEO[shown].t, CARS_VIDEO[shown].label),
    estSeconds: d === 1 ? 130 : d === 2 ? 150 : 170,
    category: 'TH',
    marks: 4,
    meta: { ...carsMeta(k), error: shown, shown_answer: exactValue(shownRate(k, shown)) },
  })
}

const carsMistake: Skill = {
  id: CARS_MISTAKE_ID,
  title: 'Find the mistake',
  description: 'Spot the error in a two-objects solution (ignored the later start, plugged in too early, added the distances or the speeds) and fix it.',
  lessonId: LESSON_ID,
  misconceptionIds: [...SHOWN_CARS],
  generate: generateCarsMistake,
}

// ---------------------------------------------------------------------------

export const relatedRatesCartesianSkills: Skill[] = [twoCars, ladder, carsMistake]

/** Skill ids, for the lesson file. */
export const RELATED_RATES_CARTESIAN_SKILL_IDS = {
  twoCars: CARS_ID,
  ladder: LADDER_ID,
  mistake: CARS_MISTAKE_ID,
} as const
