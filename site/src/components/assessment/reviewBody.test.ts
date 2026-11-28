/**
 * The results page after a unit test or the exam must not build every question's worked solution
 * at once (the exam's took a phone 10 s): the hand-in builds the score, the sections follow, and each
 * question's body waits until it comes near the screen (reviewBody.ts).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { checkProblem } from '../../engine/api'
import type { Problem } from '../../engine/types'
import { sampleProblems } from '../problem/__fixtures__/sampleProblems'
import { normaliseResponses } from '../problem/responses'
import { AssessmentResults } from './AssessmentResults'
import { assessmentLayout } from './layout'
import { reviewBodyEstimate } from './reviewBody'
import type { AssessmentRef, AssessmentResultsState } from './storage'

/** A problem with `parts` parts of `steps` solution steps each (built from the first fixture's part). */
const withShape = (parts: number, steps: number, figure = false): Pick<Problem, 'parts' | 'figure'> => {
  const part = (sampleProblems[0] as Problem).parts[0] as Problem['parts'][number]
  return {
    parts: Array.from({ length: parts }, (_, i) => ({ ...part, id: String(i), steps: Array.from({ length: steps }, () => ({ text: 'A step.' })) })),
    figure: figure ? { kind: 'graph', functions: [{ expr: 'x' }], xRange: [-5, 5], yRange: [-5, 5] } : undefined,
  }
}

describe('the stand-in for a question not built yet', () => {
  it('is taller for more parts, more steps and a figure', () => {
    const base = reviewBodyEstimate(withShape(1, 3))
    for (const more of [withShape(2, 3), withShape(1, 6), withShape(1, 3, true)]) {
      const e = reviewBodyEstimate(more)
      expect(e.narrow).toBeGreaterThan(base.narrow)
      expect(e.wide).toBeGreaterThan(base.wide)
    }
  })

  it('is a little shorter on a wide screen (lines hold more), and about a body’s height: 20 to 300 rem', () => {
    // up to the exam's longest: 3 parts, 12 steps in all (about 4,300 px on a phone)
    for (const p of [...sampleProblems, withShape(3, 4)]) {
      const e = reviewBodyEstimate(p)
      expect(e.wide).toBeLessThan(e.narrow)
      expect(e.wide).toBeGreaterThanOrEqual(20)
      expect(e.narrow).toBeLessThanOrEqual(300)
    }
  })
})

describe('handing in', () => {
  it('builds the score and its buttons first: no section, question or worked solution yet', () => {
    const entries = sampleProblems.map((problem) => ({ ref: { skillId: problem.skillId, seed: problem.seed, difficulty: problem.difficulty } as AssessmentRef, problem }))
    const state: AssessmentResultsState = {
      v: 1,
      phase: 'results',
      key: 'unit-test:fixture',
      sessionId: 'fixture-session',
      refs: entries.map((e) => e.ref as AssessmentRef),
      responses: entries.map(() => ({})),
      results: entries.map((e) => checkProblem(e.problem, normaliseResponses(e.problem, {}))),
      startedAt: 0,
      submittedAt: 600_000,
      timeLimitSec: 1800,
      timedOut: false,
    }
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(AssessmentResults, {
          state,
          entries,
          layout: assessmentLayout(entries.map((e) => ({ ref: e.ref, problem: e.problem }))),
          noun: 'test',
          eyebrow: 'Unit 1 test results',
          course: undefined,
          onRetake: () => {},
          back: { to: '/', label: 'Back to the unit' },
        }),
      ),
    )
    expect(html).toContain('Unit 1 test results')
    expect(html).toContain('Retake with new questions')
    expect(html).toContain(`Practice my mistakes (${entries.length})`)
    for (const later of ['By category', 'Go over these', 'Question by question', 'Question 1', 'How to solve it']) expect(html).not.toContain(later)
    expect(html).not.toContain('class="katex')
  })
})
