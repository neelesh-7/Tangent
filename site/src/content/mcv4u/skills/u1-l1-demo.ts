/**
 * MCV4U Unit 1, Lesson 1 — Derivatives of Polynomial Functions (demo skills).
 *
 * Template for skill authors:
 *  - all randomness comes from `rng` (never Math.random), so a seed always
 *    regenerates the same problem;
 *  - build exact values with Fraction/polyEvalExact, format with fmt helpers;
 *  - every misconception's wrong answer must differ from the correct answer
 *    and from the other misconceptions: reject instances where they collide
 *    (generateUntil + a hand-checked fallback);
 *  - steps follow the method used in the lesson video.
 * The skills contract test (src/engine/skills.contract.test.ts) checks all of this.
 */
import {
  allDistinct,
  choiceShuffle,
  combineLikeTerms,
  frac,
  Fraction,
  generateUntil,
  intExcept,
  joinTerms,
  linearExpr,
  naturalPoly,
  num,
  pickDistractors,
  poly,
  polyEval,
  polyEvalExact,
  point,
  sameFunction,
  sample,
  signed,
  substitute,
  term,
  termsDerivative,
  type Term,
} from '../../../engine/fmt'
import { difficultyOf, expressionAnswer, makeProblem, misconception, numericAnswer, type MisconceptionInfo } from '../../../engine/author'
import type { Difficulty, GenerateOptions, Misconception, Problem, ProblemPart, Rng, Skill, SolutionStep } from '../../../engine/types'

const LESSON_ID = 'mcv4u.u1.l1'
const VIDEO_POWER_RULE = { lessonId: LESSON_ID, t: 30, label: 'Example 1: differentiate a polynomial' }
const VIDEO_TANGENT = { lessonId: LESSON_ID, t: 60, label: 'Example 2: slope of a tangent' }

// ---------------------------------------------------------------------------
// Shared term helpers
// ---------------------------------------------------------------------------

const isConstant = (t: Term): boolean => Fraction.of(t.pow).isZero()
const hasRootsOrNegatives = (terms: readonly Term[]): boolean =>
  terms.some((t) => {
    const p = Fraction.of(t.pow)
    return !p.isInteger() || p.sign() < 0
  })

/** Mistake: multiplied by n but kept x^n. */
const keptExponent = (terms: readonly Term[]): Term[] =>
  terms.filter((t) => !isConstant(t)).map((t) => ({ coef: Fraction.of(t.coef).mul(t.pow), pow: t.pow }))

/** Mistake: lowered the power but forgot to multiply by n. */
const loweredOnly = (terms: readonly Term[]): Term[] =>
  terms.filter((t) => !isConstant(t)).map((t) => ({ coef: t.coef, pow: Fraction.of(t.pow).sub(1) }))

/** Mistake: differentiated correctly but kept the constant term. */
const keptConstant = (terms: readonly Term[]): Term[] => combineLikeTerms([...termsDerivative(terms), ...terms.filter(isConstant)])

/** Not a named misconception; a plausible distractor for multiple choice. */
const raisedPower = (terms: readonly Term[]): Term[] =>
  terms.filter((t) => !isConstant(t)).map((t) => ({ coef: Fraction.of(t.coef).mul(t.pow), pow: Fraction.of(t.pow).add(1) }))

/** "Bring down the exponent": 3x^4 → 4(3)x^{4 - 1}. */
function bringDown(terms: readonly Term[]): string {
  return joinTerms(
    terms
      .filter((t) => !isConstant(t))
      .map((t) => {
        const p = Fraction.of(t.pow).toLatex()
        return `${p}(${Fraction.of(t.coef).toLatex()})x^{${p} - 1}`
      }),
  )
}

const sameTerms = (range: readonly [number, number]) => (a: readonly Term[], b: readonly Term[]) =>
  sameFunction((x) => polyEval(a, x), (x) => polyEval(b, x), range)

const POSITIVE_RANGE: [number, number] = [0.5, 4]
const FULL_RANGE: [number, number] = [-3, 3]

// ---------------------------------------------------------------------------
// Skill 1: power rule
// ---------------------------------------------------------------------------

const POWER_RULE_ID = 'mcv4u.u1.l1.power-rule'

const POWER_RULE_INFO: Record<'kept-exponent' | 'lowered-not-multiplied' | 'constant-not-zero', MisconceptionInfo> = {
  'kept-exponent': {
    label: 'Multiplied by the exponent but kept the same power',
    explanation:
      'The power rule has two moves: bring the exponent down **and** subtract 1 from it. $\\frac{d}{dx}x^{n} = nx^{n-1}$, so $x^{4}$ becomes $4x^{3}$, not $4x^{4}$.',
  },
  'lowered-not-multiplied': {
    label: 'Lowered the power but forgot to multiply by it',
    explanation:
      'After subtracting 1 from the exponent you still multiply by the original exponent: $\\frac{d}{dx}x^{4} = 4x^{3}$, not $x^{3}$.',
  },
  'constant-not-zero': {
    label: 'Kept the constant term',
    explanation: 'A constant never changes, so its rate of change is 0: $\\frac{d}{dx}(c) = 0$. Constant terms disappear when you differentiate.',
  },
}
type PowerRuleMisconception = keyof typeof POWER_RULE_INFO

function specialTerm(rng: Rng, kind: 'over' | 'sqrt' | 'cbrt'): Term {
  switch (kind) {
    case 'over':
      return { coef: rng.nonZeroInt(-8, 8), pow: -rng.int(1, 3) }
    case 'sqrt':
      // even coefficient keeps the derivative's coefficient an integer
      return { coef: 2 * rng.nonZeroInt(-4, 4), pow: frac(1, 2) }
    case 'cbrt':
      return { coef: 3 * rng.nonZeroInt(-3, 3), pow: frac(rng.pick([1, 2]), 3) }
  }
}

function powerRuleTerms(rng: Rng, difficulty: Difficulty, needConstant: boolean): Term[] {
  const leadSign = () => (rng.bool(0.2) ? -1 : 1)
  if (difficulty === 1) {
    const n = rng.int(2, 5)
    const lead: Term = { coef: rng.int(2, 9) * leadSign(), pow: n }
    const second: Term = needConstant || rng.bool(0.35) ? { coef: rng.nonZeroInt(-9, 9), pow: 0 } : { coef: rng.nonZeroInt(-9, 9), pow: rng.int(1, n - 1) }
    return [lead, second]
  }
  if (difficulty === 2) {
    const n = rng.int(3, 6)
    const middle = sample(
      rng,
      Array.from({ length: n - 1 }, (_, i) => i + 1),
      rng.int(1, 2),
    ).sort((a, b) => b - a)
    return [
      { coef: rng.int(1, 9) * leadSign(), pow: n },
      ...middle.map((pow) => ({ coef: rng.nonZeroInt(-9, 9), pow })),
      { coef: rng.nonZeroInt(-12, 12), pow: 0 },
    ]
  }
  const kinds = rng.pick([['over'], ['sqrt'], ['over', 'sqrt'], ['cbrt'], ['over', 'cbrt']] as const)
  const terms: Term[] = [{ coef: rng.int(1, 6) * leadSign(), pow: rng.int(2, 4) }, ...kinds.map((k) => specialTerm(rng, k))]
  if (needConstant || rng.bool(0.4)) terms.push({ coef: rng.nonZeroInt(-9, 9), pow: 0 })
  return terms
}

const POWER_RULE_FALLBACK: Record<Difficulty, Term[]> = {
  1: [
    { coef: 4, pow: 3 },
    { coef: -5, pow: 0 },
  ],
  2: [
    { coef: 2, pow: 4 },
    { coef: -3, pow: 2 },
    { coef: 5, pow: 1 },
    { coef: -7, pow: 0 },
  ],
  3: [
    { coef: 3, pow: 2 },
    { coef: -4, pow: -1 },
    { coef: 6, pow: frac(1, 2) },
    { coef: 2, pow: 0 },
  ],
}

/** The wrong answers each misconception produces for this function (only the ones that apply). */
function powerRuleMistakes(terms: readonly Term[]): { id: PowerRuleMisconception; terms: Term[] }[] {
  const list: { id: PowerRuleMisconception; terms: Term[] }[] = [
    { id: 'kept-exponent', terms: keptExponent(terms) },
    { id: 'lowered-not-multiplied', terms: loweredOnly(terms) },
  ]
  if (terms.some(isConstant)) list.push({ id: 'constant-not-zero', terms: keptConstant(terms) })
  return list
}

function powerRuleSteps(terms: readonly Term[], derivative: readonly Term[]): SolutionStep[] {
  const steps: SolutionStep[] = []
  const rewrite = hasRootsOrNegatives(terms)
  if (rewrite) steps.push({ text: 'Rewrite every term as a power of $x$ so the power rule applies.', math: `f(x) = ${poly(terms)}` })
  const constant = terms.find(isConstant)
  steps.push({
    text: `Apply the power rule to each term: bring down the exponent and multiply, then subtract 1 from the exponent.${
      constant ? ` The derivative of the constant $${num(constant.coef)}$ is $0$.` : ''
    }`,
    math: `f'(x) = ${bringDown(terms)}`,
  })
  steps.push({ text: 'Simplify.', math: `f'(x) = ${poly(derivative)}` })
  if (hasRootsOrNegatives(derivative)) {
    steps.push({ text: 'If you like, rewrite with positive exponents. Both forms are correct.', math: `f'(x) = ${naturalPoly(derivative)}` })
  }
  return steps
}

function generatePowerRule(rng: Rng, opts: GenerateOptions): Problem {
  const difficulty = difficultyOf(opts)
  const asChoice = difficulty === 1 && rng.bool(0.5)
  const needConstant = opts.targetMisconception === 'constant-not-zero'
  const range = difficulty === 3 ? POSITIVE_RANGE : FULL_RANGE
  const same = sameTerms(range)

  const terms = generateUntil(
    () => powerRuleTerms(rng, difficulty, needConstant),
    (candidate) => {
      const correct = termsDerivative(candidate)
      const wrong = powerRuleMistakes(candidate).map((m) => m.terms)
      return wrong.every((w, i) => !same(w, correct) && wrong.slice(0, i).every((other) => !same(other, w)))
    },
    { fallback: () => POWER_RULE_FALLBACK[difficulty] },
  )
  const derivative = termsDerivative(terms)
  const mistakes = powerRuleMistakes(terms)
  const steps = powerRuleSteps(terms, derivative)

  let part: ProblemPart
  if (asChoice) {
    // Misconception answers first (so a targeted one is always shown), then generic slips.
    type Candidate = { terms: Term[]; misconceptionId?: PowerRuleMisconception }
    const candidates: Candidate[] = [...mistakes.map((m) => ({ terms: m.terms, misconceptionId: m.id })), { terms: raisedPower(terms) }, { terms: [...terms] }]
    const picked = pickDistractors<Candidate>({ terms: derivative }, candidates, 3, (x, y) => same(x.terms, y.terms))
    const choices = choiceShuffle(rng, [
      { label: `$${poly(derivative)}$`, correct: true },
      ...picked.map((d) => ({ label: `$${poly(d.terms)}$`, misconceptionId: d.misconceptionId })),
    ])
    const used = new Set(picked.flatMap((d) => (d.misconceptionId ? [d.misconceptionId] : [])))
    part = {
      id: 'a',
      prompt: "Which of these is $f'(x)$?",
      answer: { kind: 'choice', choices },
      misconceptions: mistakes.filter((m) => used.has(m.id)).map((m) => misconception(m.id, POWER_RULE_INFO[m.id])),
      steps,
    }
  } else {
    const answerOpts = { prefixLatex: "f'(x) =", sampleRange: range }
    part = {
      id: 'a',
      prompt: "Find $f'(x)$.",
      answer: expressionAnswer(poly(derivative), answerOpts),
      misconceptions: mistakes.map((m) => misconception(m.id, POWER_RULE_INFO[m.id], expressionAnswer(poly(m.terms), answerOpts))),
      steps,
    }
  }

  return makeProblem(POWER_RULE_ID, opts, {
    stem: `Let $f(x) = ${naturalPoly(terms)}$.`,
    parts: [part],
    hint:
      difficulty === 3
        ? 'First rewrite roots and fractions as powers of $x$: $\\sqrt{x} = x^{\\frac{1}{2}}$ and $\\frac{1}{x^{2}} = x^{-2}$.'
        : 'Use $\\frac{d}{dx}x^{n} = nx^{n-1}$ on each term. The derivative of a constant is $0$.',
    video: VIDEO_POWER_RULE,
    estSeconds: asChoice ? 45 : difficulty === 1 ? 60 : difficulty === 2 ? 75 : 120,
  })
}

const powerRule: Skill = {
  id: POWER_RULE_ID,
  title: 'The power rule',
  description: 'Differentiate polynomials (and powers of x) term by term.',
  lessonId: LESSON_ID,
  misconceptionIds: Object.keys(POWER_RULE_INFO),
  generate: generatePowerRule,
}

// ---------------------------------------------------------------------------
// Shared setup for tangent problems: f(x) and the point of tangency x = a
// ---------------------------------------------------------------------------

interface TangentSetup {
  terms: Term[]
  a: number
}

interface TangentValues {
  derivative: Term[]
  /** f(a) */
  fa: Fraction
  /** f'(a) */
  m: Fraction
  /** what a student who "kept the exponent" gets for f'(a) */
  kept: Fraction
}

function tangentSetup(rng: Rng, difficulty: Difficulty): TangentSetup {
  const nonzero = (terms: Term[]) => terms.filter((t) => !Fraction.of(t.coef).isZero())
  if (difficulty === 1) {
    // x = 1 is avoided: there "kept the exponent" gives the same number as f'(1)
    return {
      terms: nonzero([
        { coef: rng.nonZeroInt(-4, 5), pow: 2 },
        { coef: rng.int(-8, 8), pow: 1 },
        { coef: rng.int(-9, 9), pow: 0 },
      ]),
      a: intExcept(rng, -4, 4, [0, 1]),
    }
  }
  if (difficulty === 2) {
    return {
      terms: nonzero([
        { coef: rng.nonZeroInt(-3, 3), pow: 3 },
        { coef: rng.int(-6, 6), pow: 2 },
        { coef: rng.int(-9, 9), pow: 1 },
        { coef: rng.int(-9, 9), pow: 0 },
      ]),
      a: intExcept(rng, -3, 3, [0, 1]),
    }
  }
  if (rng.bool()) {
    return {
      terms: nonzero([
        { coef: rng.nonZeroInt(-4, 4), pow: 2 },
        { coef: rng.nonZeroInt(-12, 12), pow: -1 },
        { coef: rng.bool() ? rng.int(-9, 9) : 0, pow: 0 },
      ]),
      a: rng.pick([-3, -2, -1, 2, 3]),
    }
  }
  return {
    terms: nonzero([
      { coef: 2 * rng.nonZeroInt(-4, 4), pow: frac(1, 2) },
      { coef: rng.int(-5, 5), pow: 1 },
      { coef: rng.int(-9, 9), pow: 0 },
    ]),
    a: rng.pick([4, 9, 16]),
  }
}

const TANGENT_FALLBACK: Record<Difficulty, TangentSetup> = {
  1: {
    terms: [
      { coef: 2, pow: 2 },
      { coef: -3, pow: 1 },
      { coef: 1, pow: 0 },
    ],
    a: 2,
  },
  2: {
    terms: [
      { coef: 1, pow: 3 },
      { coef: -2, pow: 1 },
      { coef: 1, pow: 0 },
    ],
    a: 2,
  },
  3: {
    terms: [
      { coef: 3, pow: 2 },
      { coef: 2, pow: -1 },
    ],
    a: 2,
  },
}

function tangentValues({ terms, a }: TangentSetup): TangentValues {
  const derivative = termsDerivative(terms)
  return {
    derivative,
    fa: polyEvalExact(terms, a),
    m: polyEvalExact(derivative, a),
    kept: polyEvalExact(keptExponent(terms), a),
  }
}

/** Steps: (rewrite) → differentiate → substitute x = a → conclude. */
function slopeSteps({ terms, a }: TangentSetup, v: TangentValues): SolutionStep[] {
  const steps: SolutionStep[] = []
  if (hasRootsOrNegatives(terms)) steps.push({ text: 'Rewrite each term as a power of $x$.', math: `f(x) = ${poly(terms)}` })
  steps.push({ text: 'Differentiate using the power rule: bring down the exponent and multiply, then subtract 1 from the exponent.', math: `f'(x) = ${poly(v.derivative)}` })
  steps.push({
    text: `The slope of the tangent at $x = ${a}$ is $f'(${a})$, so substitute $x = ${a}$ into $f'(x)$.`,
    math: `f'(${a}) = ${substitute(v.derivative, a)} = ${num(v.m)}`,
  })
  steps.push({ text: `The slope of the tangent at $x = ${a}$ is $m = ${num(v.m)}$.` })
  return steps
}

const SLOPE_INFO = {
  'used-f-of-a': {
    label: "Gave $f(a)$ instead of $f'(a)$",
    explanation:
      "$f(a)$ is the *height* of the graph at $x = a$, not its slope. Differentiate first, then substitute $x = a$ into $f'(x)$.",
  },
  'derivative-error-kept-exponent': {
    label: 'Power rule slip: kept the original exponent',
    explanation: 'When you bring the exponent down you must also subtract 1 from it: $\\frac{d}{dx}x^{n} = nx^{n-1}$. Fix the derivative, then substitute.',
  },
} satisfies Record<string, MisconceptionInfo>

// ---------------------------------------------------------------------------
// Skill 2: slope of the tangent at x = a
// ---------------------------------------------------------------------------

const TANGENT_SLOPE_ID = 'mcv4u.u1.l1.tangent-slope'

function generateTangentSlope(rng: Rng, opts: GenerateOptions): Problem {
  const difficulty = difficultyOf(opts)
  // Every misconception is kept visible: f(a), the "kept exponent" value and f'(a) all differ.
  const setup = generateUntil(
    () => tangentSetup(rng, difficulty),
    (s) => {
      const v = tangentValues(s)
      return allDistinct([v.m.toNumber(), v.fa.toNumber(), v.kept.toNumber()])
    },
    { fallback: () => TANGENT_FALLBACK[difficulty] },
  )
  const v = tangentValues(setup)
  const { a } = setup

  return makeProblem(TANGENT_SLOPE_ID, opts, {
    stem: `Let $f(x) = ${naturalPoly(setup.terms)}$.`,
    parts: [
      {
        id: 'a',
        prompt: `Find the slope of the tangent to the graph of $f$ at $x = ${a}$.`,
        answer: numericAnswer(v.m),
        misconceptions: [
          misconception('used-f-of-a', SLOPE_INFO['used-f-of-a'], numericAnswer(v.fa)),
          misconception('derivative-error-kept-exponent', SLOPE_INFO['derivative-error-kept-exponent'], numericAnswer(v.kept)),
        ],
        steps: slopeSteps(setup, v),
      },
    ],
    hint: "Differentiate first, then substitute $x = a$ into $f'(x)$.",
    video: VIDEO_TANGENT,
    estSeconds: difficulty === 1 ? 75 : difficulty === 2 ? 90 : 120,
  })
}

const tangentSlope: Skill = {
  id: TANGENT_SLOPE_ID,
  title: 'Slope of a tangent',
  description: 'Use the derivative to find the slope of the tangent at a point.',
  lessonId: LESSON_ID,
  misconceptionIds: Object.keys(SLOPE_INFO),
  generate: generateTangentSlope,
}

// ---------------------------------------------------------------------------
// Skill 3: equation of the tangent line
// ---------------------------------------------------------------------------

const TANGENT_LINE_ID = 'mcv4u.u1.l1.tangent-line'

/** A line y = mx + b as its (slope, intercept). */
interface Line {
  m: Fraction
  b: Fraction
}

function tangentLines({ a }: TangentSetup, v: TangentValues) {
  return {
    correct: { m: v.m, b: v.fa.sub(v.m.mul(a)) },
    // y = f(a)(x - a) + f(a)
    'used-f-of-a-as-slope': { m: v.fa, b: v.fa.sub(v.fa.mul(a)) },
    // y = m(x - a)
    'forgot-y-coordinate': { m: v.m, b: v.m.mul(-a) },
    // y - f(a) = m(x + a)
    'sign-error-point-slope': { m: v.m, b: v.m.mul(a).add(v.fa) },
  } satisfies Record<string, Line>
}

const linesDistinct = (lines: readonly Line[]): boolean =>
  lines.every((l, i) => lines.slice(0, i).every((o) => !(o.m.equals(l.m) && o.b.equals(l.b))))

function lineInfo({ a }: TangentSetup, v: TangentValues): Record<'used-f-of-a-as-slope' | 'forgot-y-coordinate' | 'sign-error-point-slope', MisconceptionInfo> {
  const P = point(a, v.fa)
  return {
    'used-f-of-a-as-slope': {
      label: 'Used $f(a)$ as the slope',
      explanation: `The slope of the tangent is $f'(${a}) = ${num(v.m)}$. $f(${a}) = ${num(v.fa)}$ is only the $y$-coordinate of the point of tangency.`,
    },
    'forgot-y-coordinate': {
      label: 'Forgot the $y$-coordinate of the point',
      explanation: `Point-slope form is $y - y_1 = m(x - x_1)$ and needs both coordinates of $${P}$. You used $y = m(x${signed(-a)})$, which drops $y_1 = ${num(v.fa)}$.`,
    },
    'sign-error-point-slope': {
      label: 'Sign error in point-slope form',
      explanation: `In $y - y_1 = m(x - x_1)$ you subtract the coordinates. For $${P}$ that is $y${signed(v.fa.neg())} = m(x${signed(-a)})$, not $m(x${signed(a)})$.`,
    },
  }
}

function lineSteps({ a, terms }: TangentSetup, v: TangentValues, correct: Line): SolutionStep[] {
  const P = point(a, v.fa)
  return [
    { text: `Find the point of tangency by substituting $x = ${a}$ into $f(x)$.`, math: `f(${a}) = ${substitute(terms, a)} = ${num(v.fa)}` },
    {
      text: `Use point-slope form $y - y_1 = m(x - x_1)$ with $m = ${num(v.m)}$ and the point $${P}$.`,
      math: `y${signed(v.fa.neg())} = ${term(v.m, `x${signed(-a)}`)}`,
    },
    { text: 'Expand the bracket and solve for $y$.', math: `y = ${joinTerms([term(v.m, 'x'), num(v.m.mul(-a)), num(v.fa)])}` },
    { text: 'Simplify.', math: `y = ${linearExpr(correct.m, correct.b)}` },
  ]
}

const TANGENT_LINE_MISCONCEPTIONS = ['used-f-of-a-as-slope', 'derivative-error-kept-exponent', 'forgot-y-coordinate', 'sign-error-point-slope'] as const

function generateTangentLine(rng: Rng, opts: GenerateOptions): Problem {
  const difficulty = difficultyOf(opts)
  // Constraints that keep every misconception visible: m ≠ 0, f(a) ≠ 0, f(a) ≠ m, distinct wrong lines.
  const setup = generateUntil(
    () => tangentSetup(rng, difficulty),
    (s) => {
      const v = tangentValues(s)
      if (v.m.isZero() || v.fa.isZero()) return false
      if (!allDistinct([v.m.toNumber(), v.fa.toNumber(), v.kept.toNumber()])) return false
      return linesDistinct(Object.values(tangentLines(s, v)))
    },
    { fallback: () => TANGENT_FALLBACK[difficulty] },
  )
  const v = tangentValues(setup)
  const { a, terms } = setup
  const lines = tangentLines(setup, v)
  const info = lineInfo(setup, v)
  const lineAnswer = (l: Line) => expressionAnswer(linearExpr(l.m, l.b), { prefixLatex: 'y =' })

  const partA: ProblemPart = {
    id: 'a',
    prompt: `Find the slope of the tangent at $x = ${a}$.`,
    answer: numericAnswer(v.m),
    misconceptions: [
      misconception('used-f-of-a-as-slope', info['used-f-of-a-as-slope'], numericAnswer(v.fa)),
      misconception('derivative-error-kept-exponent', SLOPE_INFO['derivative-error-kept-exponent'], numericAnswer(v.kept)),
    ],
    steps: slopeSteps(setup, v),
  }
  const lineMisconceptions: Misconception[] = (['used-f-of-a-as-slope', 'forgot-y-coordinate', 'sign-error-point-slope'] as const).map((id) =>
    misconception(id, info[id], lineAnswer(lines[id])),
  )
  const partB: ProblemPart = {
    id: 'b',
    prompt: `Find the equation of the tangent line at $x = ${a}$. Write it in the form $y = mx + b$.`,
    answer: lineAnswer(lines.correct),
    misconceptions: lineMisconceptions,
    steps: lineSteps(setup, v, lines.correct),
  }

  return makeProblem(TANGENT_LINE_ID, opts, {
    stem: `Let $f(x) = ${naturalPoly(terms)}$.`,
    parts: [partA, partB],
    hint: "A line needs a point and a slope: the point is $(a, f(a))$ and the slope is $f'(a)$.",
    video: VIDEO_TANGENT,
    estSeconds: difficulty === 1 ? 120 : difficulty === 2 ? 135 : 150,
  })
}

const tangentLine: Skill = {
  id: TANGENT_LINE_ID,
  title: 'Equation of a tangent line',
  description: 'Find the slope and the equation of the tangent line at a point.',
  lessonId: LESSON_ID,
  misconceptionIds: [...TANGENT_LINE_MISCONCEPTIONS],
  generate: generateTangentLine,
}

export const u1l1Skills: Skill[] = [powerRule, tangentSlope, tangentLine]
