/**
 * The answer rule on the unit test and exam start screens (test-instructions, Dec 6). The timed start
 * screens said "Give exact answers." while the related rates questions in them said "Give the exact
 * value, or round to two decimal places." Now the rule is true for every question an attempt can
 * hold: exact answers where no question takes a rounded one, the printed worksheet's rule where every
 * question does (worksheetSet.ts), and "unless a question says you may round" where a test holds
 * both (Unit 2 and the exam: there "or round to two decimal places" would be false for a slope of
 * -4/3, which only takes the exact value). Rendered to static markup (no DOM).
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import { ROUND_PROMPT } from '../../content/mcv4u/skills/related-rates-common'
import type { Course, Lesson, Unit } from '../../content/types'
import { buildExam, buildUnitTest, createRng, generateWith, readyLessonsOf, type ProblemRef } from '../../engine/api'
import type { Problem } from '../../engine/types'
import ExamPage from '../../pages/ExamPage'
import UnitTestPage from '../../pages/UnitTestPage'
import { paths } from '../course/courseHelpers'
import { allowsRounding, ROUNDED_INSTRUCTIONS } from '../print/worksheetSet'
import { TEST_INSTRUCTIONS } from '../problem/ontario'
import { generateEntries } from '../problem/problemSet'
import { AssessmentIntro, MIXED_INSTRUCTIONS } from './AssessmentIntro'
import { timedRules } from './copy'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const units = course.units.filter((u) => readyLessonsOf(u).length > 0)
const ready = units.flatMap(readyLessonsOf)
const RELATED_RATES = ['related-rates-cartesian', 'related-rates-circles-spheres-squares', 'related-rates-similar-triangles']
const isRelatedRates = (l: Lesson) => RELATED_RATES.includes(l.slug)

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')

function renderPage(path: string): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/test/:unitId', element: createElement(UnitTestPage) }),
        createElement(Route, { path: '/exam/:courseId', element: createElement(ExamPage) }),
      ),
    ),
  )
}

const renderIntro = (element: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, element))

/** A timed start screen covering these lessons. */
const introFor = (lessons: readonly Lesson[]) =>
  renderIntro(
    createElement(AssessmentIntro, {
      eyebrow: 'Unit test',
      title: 'Test',
      questions: 10,
      marks: 30,
      minutes: 30,
      coverage: { heading: 'Covers', lessons: lessons.map((l) => ({ id: l.id, title: l.title })) },
      rules: timedRules('test'),
      startLabel: 'Start unit test',
      onStart: () => {},
    }),
  )

/** The one answer rule a start screen shows (exactly one of the three). */
function ruleOf(html: string): string {
  const shown = [TEST_INSTRUCTIONS, ROUNDED_INSTRUCTIONS, MIXED_INSTRUCTIONS].filter((rule) => textOf(html).includes(rule))
  expect(shown).toHaveLength(1)
  return shown[0]
}

/** Every stem and part prompt of a question, as the test shows them. */
const textsOf = (p: Problem) => [p.stem, ...p.parts.map((part) => part.prompt)]
/** The smallest tolerance of a number the question asks for (Infinity when it asks for none: a choice, an expression). */
const numberTolerance = (p: Problem) =>
  Math.min(
    ...p.parts.map((part) => {
      const a = part.answer
      return a.kind === 'numeric' || a.kind === 'tuple' || a.kind === 'set' ? (a.tolerance ?? 0) : Infinity
    }),
  )

/** True when the rule is true of every question in the attempt; else the first question it is false for. */
function ruleHolds(rule: string, problems: readonly Problem[]): true | string {
  for (const p of problems) {
    const rounds = allowsRounding(p)
    const mentions = textsOf(p).some((t) => /\bround|\bdecimal/i.test(t))
    // only the rounding sentence ever mentions rounding, so "exact" is what every other question wants
    if (mentions && !rounds) return `${p.skillId} mentions rounding without the rounding sentence`
    if (rule === TEST_INSTRUCTIONS && rounds) return `${p.skillId} says a rounded answer counts`
    if (rule === ROUNDED_INSTRUCTIONS && numberTolerance(p) < 0.005) return `${p.skillId} takes only the exact value`
    // a question that says a rounded answer counts takes one
    if (rounds && numberTolerance(p) < 0.005) return `${p.skillId} says a rounded answer counts but takes only the exact value`
  }
  return true
}

const problemsOf = (refs: ProblemRef[]) => generateEntries(refs).entries.map((e) => e.problem)

describe('the timed start screens give one answer rule, true for every question', () => {
  const rrUnit = units.find((u) => readyLessonsOf(u).some(isRelatedRates)) as Unit
  const plainUnits = units.filter((u) => !readyLessonsOf(u).some(isRelatedRates))

  it('Unit 2 and the exam hold related rates and exact-only questions: exact unless a question says you may round', () => {
    expect(rrUnit).toBeDefined()
    // they said "Give exact answers." above questions that said they could be rounded
    expect(ruleOf(renderPage(paths.unitTest(rrUnit.id)))).toBe(MIXED_INSTRUCTIONS)
    expect(ruleOf(renderPage(paths.exam(course.id)))).toBe(MIXED_INSTRUCTIONS)
  })

  it('a test with no related rates still asks for exact answers', () => {
    expect(plainUnits.length).toBeGreaterThan(0)
    for (const unit of plainUnits) expect(ruleOf(renderPage(paths.unitTest(unit.id))), `Unit ${unit.number}`).toBe(TEST_INSTRUCTIONS)
  })

  it('a test of related rates alone gives the printed related rates worksheet’s rule', () => {
    const lessons = ready.filter(isRelatedRates)
    expect(lessons).toHaveLength(3)
    expect(ruleOf(introFor(lessons))).toBe(ROUNDED_INSTRUCTIONS)
    expect(ruleOf(introFor(lessons.slice(0, 1)))).toBe(ROUNDED_INSTRUCTIONS)
    // one other lesson beside them makes it a test of both kinds
    expect(ruleOf(introFor([...lessons, ready.find((l) => !isRelatedRates(l)) as Lesson]))).toBe(MIXED_INSTRUCTIONS)
  })

  it('with no lesson it knows, the screen keeps the exact-answers rule', () => {
    expect(ruleOf(introFor([]))).toBe(TEST_INSTRUCTIONS)
    expect(ruleOf(introFor([{ id: 'nope', title: 'Nope' } as Lesson]))).toBe(TEST_INSTRUCTIONS)
  })

  it('what each screen says is true of every question of real attempts, and only that rule is', () => {
    const scopes = [
      ...units.map((unit) => ({ name: `Unit ${unit.number}`, path: paths.unitTest(unit.id), build: (seed: number) => buildUnitTest(unit, { rng: createRng(seed) }) })),
      { name: 'exam', path: paths.exam(course.id), build: (seed: number) => buildExam(course, { rng: createRng(seed) }) as ProblemRef[] },
    ]
    for (const scope of scopes) {
      const rule = ruleOf(renderPage(scope.path))
      for (const seed of [1, 2024, 777777]) {
        const problems = problemsOf(scope.build(seed))
        const id = `${scope.name} seed ${seed}`
        expect(problems.length, id).toBeGreaterThan(0)
        expect(ruleHolds(rule, problems), id).toBe(true)
        if (rule !== MIXED_INSTRUCTIONS) continue
        // the plainer rules would each be false for some question of this attempt
        expect(ruleHolds(TEST_INSTRUCTIONS, problems), id).not.toBe(true)
        expect(ruleHolds(ROUNDED_INSTRUCTIONS, problems), id).not.toBe(true)
        expect(problems.some((p) => textsOf(p).some((t) => t.includes(ROUND_PROMPT))), id).toBe(true)
      }
    }
  })

  it('reads a skill from one question, which holds: a skill’s questions all say a rounded answer counts or none do', () => {
    // the start screen reads one question per skill (AssessmentIntro.tsx, skillRounds)
    const skillIds = [...new Set(ready.flatMap((l) => l.skills))]
    expect(skillIds.length).toBeGreaterThan(20)
    let rounding = 0
    for (const skillId of skillIds) {
      const seen = new Set<boolean>()
      for (const difficulty of [1, 2, 3] as const) for (const seed of [1, 2, 3, 4242, 99991]) seen.add(allowsRounding(generateWith(skillId, seed, { difficulty })))
      expect([...seen], skillId).toHaveLength(1)
      if (seen.has(true)) rounding++
    }
    // the related rates skills
    expect(rounding).toBeGreaterThanOrEqual(6)
  })
})
