/**
 * Categorised fixture skills + a fixture lesson for the Ontario-style quiz
 * (sections K/U → Application → Thinking → Communication, bracketed marks).
 * Used by tests and the dev harness (__dev__/ontario.html) until the real
 * lesson skills carry categories. Not part of the app.
 */
import { expressionAnswer, makeProblem, misconception, numericAnswer } from '../../../engine/author'
import { choiceShuffle, num, signed, term } from '../../../engine/fmt'
import type { GenerateOptions, Rng, Skill } from '../../../engine/types'
import type { Course, Lesson, SetItem, Unit } from '../../../content/types'
import { skills as registry } from '../../../content/index'
import type { LessonLocation } from '../../../content/index'

export const FIXTURE_LESSON_ID = 'fixture.ontario'
const id = (s: string) => `${FIXTURE_LESSON_ID}.${s}`

export const KU_POWER = id('ku-power')
export const KU_MC = id('ku-mc')
export const APP_TANGENT = id('app-tangent')
export const TH_FIND_AB = id('th-find-ab')
export const COM_NOTATION = id('com-notation')

/** K/U [2]: differentiate a·xⁿ. */
const kuPower: Skill = {
  id: KU_POWER,
  title: 'Power rule (fixture)',
  description: 'Differentiate a single power of x.',
  lessonId: FIXTURE_LESSON_ID,
  misconceptionIds: ['kept-exponent'],
  generate(rng: Rng, opts: GenerateOptions) {
    const a = rng.nonZeroInt(2, 9)
    const n = rng.int(2, 6)
    const answer = `${a * n}x^{${n - 1}}`
    return makeProblem(KU_POWER, opts, {
      category: 'KU',
      marks: 2,
      stem: `Differentiate $f(x) = ${term(a, 'x', n)}$.`,
      parts: [
        {
          id: 'a',
          prompt: '',
          answer: expressionAnswer(answer, { prefixLatex: "f'(x) =" }),
          misconceptions: [
            misconception(
              'kept-exponent',
              { label: 'Multiplied by the exponent but kept the same power', explanation: 'Bring the exponent down **and** subtract 1 from it.' },
              expressionAnswer(`${a * n}x^{${n}}`),
            ),
          ],
          steps: [
            { text: 'Bring the exponent down in front and subtract one from it.', math: `f'(x) = ${n}(${a})x^{${n} - 1}` },
            { text: 'Simplify.', math: `f'(x) = ${answer}` },
          ],
        },
      ],
      estSeconds: 60,
    })
  },
}

/** K/U [1]: multiple choice, d/dx (k x^-2). */
const kuMc: Skill = {
  id: KU_MC,
  title: 'Negative exponents (fixture)',
  description: 'Choose the derivative of a negative power.',
  lessonId: FIXTURE_LESSON_ID,
  misconceptionIds: ['wrong-direction'],
  generate(rng: Rng, opts: GenerateOptions) {
    const k = rng.int(2, 9)
    const choices = choiceShuffle(rng, [
      { label: `$${-2 * k}x^{-3}$`, correct: true },
      { label: `$${-2 * k}x^{-1}$`, misconceptionId: 'wrong-direction' },
      { label: `$${-2 * k}x^{-2}$` },
      { label: `$${k}x^{-3}$` },
    ])
    return makeProblem(KU_MC, opts, {
      category: 'KU',
      marks: 1,
      stem: `Which is $\\frac{d}{dx}\\left(${k}x^{-2}\\right)$?`,
      parts: [
        {
          id: 'a',
          prompt: '',
          answer: { kind: 'choice', choices },
          misconceptions: [
            misconception('wrong-direction', {
              label: 'Subtracted 1 in the wrong direction',
              explanation: 'Subtracting 1 from $-2$ gives $-3$, not $-1$.',
            }),
          ],
          steps: [{ text: 'Bring down the $-2$ and subtract one from the exponent.', math: `${k}(-2)x^{-2-1} = ${-2 * k}x^{-3}` }],
        },
      ],
      estSeconds: 40,
    })
  },
}

/** Application [3]: tangent to y = x² + b at x = a — slope (a) and y-intercept (b). */
const appTangent: Skill = {
  id: APP_TANGENT,
  title: 'Equation of a tangent (fixture)',
  description: 'Slope and equation of a tangent line.',
  lessonId: FIXTURE_LESSON_ID,
  misconceptionIds: ['used-f-not-fprime'],
  generate(rng: Rng, opts: GenerateOptions) {
    const a = rng.nonZeroInt(-4, 4)
    const b = rng.int(-6, 6)
    const m = 2 * a
    const y0 = a * a + b
    const c = y0 - m * a
    return makeProblem(APP_TANGENT, opts, {
      category: 'APP',
      marks: 3,
      stem: `Find the equation of the tangent to $y = x^2 ${b === 0 ? '' : signed(b)}$ at $x = ${num(a)}$, in the form $y = mx + b$.`,
      parts: [
        {
          id: 'm',
          prompt: 'Slope $m$ of the tangent:',
          answer: numericAnswer(m),
          misconceptions: [
            misconception(
              'used-f-not-fprime',
              { label: "Substituted into $y$ instead of $y'$", explanation: "The slope is $y'(a)$: differentiate first, then substitute." },
              numericAnswer(y0 === m ? y0 + 1000 : y0),
            ),
          ],
          steps: [
            { text: 'Differentiate.', math: "y' = 2x" },
            { text: `Substitute $x = ${num(a)}$.`, math: `m = 2(${num(a)}) = ${num(m)}` },
          ],
        },
        {
          id: 'b',
          prompt: 'The $y$-intercept $b$ of the tangent:',
          answer: numericAnswer(c),
          misconceptions: [],
          steps: [
            { text: 'Find the point of tangency.', math: `y = (${num(a)})^2 ${b === 0 ? '' : signed(b)} = ${num(y0)}` },
            { text: 'Substitute the point and slope into $y = mx + b$.', math: `${num(y0)} = ${num(m)}(${num(a)}) + b \\Rightarrow b = ${num(c)}` },
          ],
        },
      ],
      estSeconds: 150,
    })
  },
}

/** Thinking [3]: f(x) = ax² + bx with given tangent slopes at x = 1 and x = −2; find a and b. */
const thFindAb: Skill = {
  id: TH_FIND_AB,
  title: 'Unknown coefficients (fixture)',
  description: 'Use tangent slopes to find unknown coefficients.',
  lessonId: FIXTURE_LESSON_ID,
  misconceptionIds: [],
  generate(rng: Rng, opts: GenerateOptions) {
    const a = rng.nonZeroInt(-3, 3)
    const b = rng.int(-5, 5)
    const s1 = 2 * a + b
    const s2 = -4 * a + b
    return makeProblem(TH_FIND_AB, opts, {
      category: 'TH',
      marks: 3,
      stem: `The function $f(x) = ax^2 + bx$ has a tangent slope of $${num(s1)}$ at $x = 1$ and $${num(s2)}$ at $x = -2$.`,
      parts: [
        {
          id: 'a',
          prompt: 'Find $a$.',
          answer: numericAnswer(a),
          misconceptions: [],
          steps: [
            { text: 'Differentiate.', math: "f'(x) = 2ax + b" },
            { text: 'Use both slopes.', math: `2a + b = ${num(s1)},\\quad -4a + b = ${num(s2)}` },
            { text: 'Subtract the equations.', math: `6a = ${num(s1 - s2)} \\Rightarrow a = ${num(a)}` },
          ],
        },
        {
          id: 'b',
          prompt: 'Find $b$.',
          answer: numericAnswer(b),
          misconceptions: [],
          steps: [{ text: 'Substitute $a$ back.', math: `b = ${num(s1)} - 2(${num(a)}) = ${num(b)}` }],
        },
      ],
      estSeconds: 180,
    })
  },
}

/** Communication [1]: which line of a first-principles solution is written correctly. */
const comNotation: Skill = {
  id: COM_NOTATION,
  title: 'Limit notation (fixture)',
  description: 'Keep the limit on every line until it is taken.',
  lessonId: FIXTURE_LESSON_ID,
  misconceptionIds: ['dropped-limit'],
  generate(rng: Rng, opts: GenerateOptions) {
    const k = rng.int(2, 7)
    const choices = choiceShuffle(rng, [
      { label: `$f'(x) = \\lim\\limits_{h \\to 0} \\dfrac{${k}(x+h)^2 - ${k}x^2}{h}$`, correct: true },
      { label: `$f'(x) = \\dfrac{${k}(x+h)^2 - ${k}x^2}{h}$`, misconceptionId: 'dropped-limit' },
      { label: `$f'(x) = \\lim\\limits_{h \\to 0} ${k}(x+h)^2 - ${k}x^2$` },
      { label: `$\\lim\\limits_{h \\to 0} \\dfrac{${k}(x+h)^2 - ${k}x^2}{h} = ${k}(x+h)^2$` },
    ])
    return makeProblem(COM_NOTATION, opts, {
      category: 'COM',
      marks: 1,
      stem: `A student starts a first-principles derivation for $f(x) = ${k}x^2$. Which first line is written correctly?`,
      parts: [
        {
          id: 'a',
          prompt: '',
          answer: { kind: 'choice', choices },
          misconceptions: [
            misconception('dropped-limit', {
              label: 'Dropped the limit',
              explanation: 'Keep $\\lim_{h \\to 0}$ on every line until you actually substitute $h = 0$.',
            }),
          ],
          steps: [{ text: 'Write the definition with the limit, the whole difference quotient over $h$.' }],
        },
      ],
      estSeconds: 45,
    })
  },
}

export const ontarioFixtureSkills: Skill[] = [kuPower, kuMc, appTangent, thFindAb, comNotation]

/** Test items listed out of section order on purpose (buildSectionedTest must sort them). */
export const ontarioFixtureTestItems: SetItem[] = [
  { skillId: COM_NOTATION, count: 2 },
  { skillId: TH_FIND_AB, count: 1 },
  { skillId: APP_TANGENT, count: 1 },
  { skillId: KU_POWER, count: 2 },
  { skillId: KU_MC, count: 2 },
]

export const ontarioFixtureLesson: Lesson = {
  id: FIXTURE_LESSON_ID,
  slug: 'ontario-fixture',
  title: 'Derivative Rules (Ontario test fixture)',
  summary: 'Fixture lesson with categorised, marked problems.',
  status: 'ready',
  skills: ontarioFixtureSkills.map((s) => s.id),
  practice: {
    targetMinutes: 8,
    items: [
      { skillId: COM_NOTATION, count: 1 },
      { skillId: KU_POWER, count: 2 },
      { skillId: KU_MC, count: 1 },
      { skillId: APP_TANGENT, count: 1 },
      { skillId: TH_FIND_AB, count: 1 },
    ],
  },
}

const fixtureUnit: Unit = { id: 'fixture.unit', slug: 'fixture-unit', number: 2, title: 'Derivatives (fixture)', summary: '', lessons: [ontarioFixtureLesson], test: { targetMinutes: 10 } }
const fixtureCourse: Course = {
  id: 'fixture-course',
  slug: 'fixture-course',
  code: 'MCV4U',
  title: 'Calculus and Vectors (fixture)',
  level: 'Grade 12',
  category: 'high-school',
  summary: '',
  status: 'ready',
  accent: 'indigo',
  units: [fixtureUnit],
  exam: { targetMinutes: 15 },
}

/** The fixture unit and course (not in the course outline; used by the dev harness and tests). */
export { fixtureUnit as ontarioFixtureUnit, fixtureCourse as ontarioFixtureCourse }

/** A LessonLocation for the fixture lesson (it is not in the course outline). */
export const ontarioFixtureLocation: LessonLocation = { course: fixtureCourse, unit: fixtureUnit, lesson: ontarioFixtureLesson, index: 0 }

/** Adds the fixture skills to the content registry (tests / dev harness only). */
export function registerOntarioFixtures(): void {
  for (const skill of ontarioFixtureSkills) registry[skill.id] = skill
}
