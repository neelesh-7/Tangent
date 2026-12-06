/**
 * Showing a unit test's or the exam's facts plans no test: the home page's Tests and exam rows and
 * exam card, the unit page's test row and the lesson page's unit test line (and Up next, which
 * reads the same facts as the rows) use the precomputed blueprints (content/assessmentFacts.ts).
 * Planning samples 6 to 96 generated questions per skill and difficulty, which held the main
 * thread for most of a second while those pages rendered; here every question generated is
 * counted, and none may be.
 *
 * The engine keeps the estimates it sampled for the rest of the page's life, so each check loads
 * the modules afresh: one check cannot pass on samples another one took.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { REGENERATE_FACTS } from '../../content/assessmentFactsPlan'
import { createEmptyProgress } from '../../lib/progress/state'

vi.mock('../../engine/generate', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../engine/generate')>()
  return { ...real, tryGenerateProblem: vi.fn(real.tryGenerateProblem) }
})

const NOW = Date.UTC(2026, 11, 6, 15)
const fresh = () => createEmptyProgress('t', NOW)
const markup = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
const WHY = `a page planned a test while rendering: are the precomputed facts stale? Regenerate them with: ${REGENERATE_FACTS}`

/** The modules a page renders with, loaded afresh (nothing sampled yet), and the count of questions generated. */
async function load() {
  vi.resetModules()
  const [content, generate, assessmentInfo, cards, rows, tests, unitRow, ui, lesson] = await Promise.all([
    import('../../content'),
    import('../../engine/generate'),
    import('../course/assessmentInfo'),
    import('../course/AssessmentCards'),
    import('./testRows'),
    import('./TestsAndExam'),
    import('../unit/UnitTestRow'),
    import('../ui/Rows'),
    import('../lesson/unitTest'),
  ])
  // the mocked module (and so the count) outlives resetModules: start each check from zero
  const generated = vi.mocked(generate.tryGenerateProblem)
  generated.mockClear()
  return { ...content, ...assessmentInfo, ...cards, ...rows, ...tests, ...unitRow, ...ui, lessonUnitTestInfo: lesson.unitTestInfo, generated }
}

describe('showing test and exam facts', () => {
  it('still plans a unit that is not the published one, and the count sees it', async () => {
    const m = await load()
    const unit = m.courses[0]?.units[0]
    if (!unit) throw new Error('no published unit')
    const shorter = { ...unit, id: 'blueprints.fixture', lessons: unit.lessons.slice(1) }
    expect(m.unitTestInfo(shorter).questions).toBeGreaterThan(0)
    expect(m.generated).toHaveBeenCalled()
  })

  it('generates no question for the home page’s Tests and exam rows and exam card', async () => {
    const m = await load()
    for (const course of m.courses) {
      const rows = m.testRows(course, fresh(), NOW)
      expect(rows.filter((r) => r.href).length).toBeGreaterThan(1)
      markup(createElement(m.TestsAndExam, { course, progress: fresh() }))
      markup(createElement(m.ExamCard, { course, progress: fresh() }))
      expect(m.examInfo(course).questions).toBeGreaterThan(0)
    }
    expect(m.generated, WHY).not.toHaveBeenCalled()
  })

  it('generates no question for the unit page’s test row', async () => {
    const m = await load()
    for (const unit of m.courses.flatMap((c) => c.units)) {
      const html = markup(createElement(m.RowList, { as: 'ul' }, createElement(m.UnitTestRow, { unit, progress: fresh() })))
      expect(html).toContain(`${m.unitTestInfo(unit).questions} questions`)
    }
    expect(m.generated, WHY).not.toHaveBeenCalled()
  })

  it('generates no question for the lesson page’s unit test line', async () => {
    const m = await load()
    for (const unit of m.courses.flatMap((c) => c.units)) {
      const line = m.lessonUnitTestInfo(unit)
      expect(line.available).toBe(true)
      expect(line.meta).toMatch(/^\d+\u00a0questions · \d+\u00a0min$/)
    }
    expect(m.generated, WHY).not.toHaveBeenCalled()
  })
})
