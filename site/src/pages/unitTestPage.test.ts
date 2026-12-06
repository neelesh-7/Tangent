/**
 * The unit test's start screen words the best result as every other "Best:" line does (levelLabel in
 * components/course/assessmentInfo.ts): a result below 50% is "Below Level 1", never a bare "R"
 * (simulations, Dec 5: "Best: R (20%)" here, "Best: Below Level 1 (20%)" on the home page and the
 * unit page). Rendered to static markup from a seeded progress store (no DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterAll, describe, expect, it } from 'vitest'
import { courses } from '../content'
import { levelLabel, shortDate, unitTestBest } from '../components/course/assessmentInfo'
import { paths } from '../components/course/courseHelpers'
import { readyLessonsOf } from '../engine/assessments'
import { createEmptyProgress } from '../lib/progress/state'
import { getProgress, replaceProgress, resetProgress } from '../lib/progress/store'
import type { SessionRecord } from '../lib/progress/types'
import UnitTestPage from './UnitTestPage'
import pageSrc from './UnitTestPage.tsx?raw'

const unit = courses.flatMap((c) => c.units).find((u) => readyLessonsOf(u).length > 0)
if (!unit) throw new Error('no unit with a test')

const finishedAt = Date.parse('2026-12-04T15:00:00Z')
const timed = (id: string, earned: number, extra: Partial<SessionRecord> = {}): SessionRecord => ({
  id,
  mode: 'unit-test',
  lessonId: null,
  startedAt: finishedAt - 20 * 60_000,
  finishedAt,
  total: 10,
  correct: Math.round(earned / 2),
  attemptIds: [],
  marks: { earned, possible: 20, byCategory: {} },
  scope: { kind: 'unit', id: unit.id },
  variant: 'timed',
  ...extra,
})

function startScreen(sessions: SessionRecord[]): string {
  const state = createEmptyProgress('unit-test-best', finishedAt)
  state.sessions = sessions
  replaceProgress(state)
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [paths.unitTest(unit!.id)] }, createElement(Routes, null, createElement(Route, { path: '/test/:unitId', element: createElement(UnitTestPage) }))),
  )
  return html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
}

afterAll(() => resetProgress())

describe('the unit test start screen’s best result', () => {
  it('reads “Below Level 1 (20%)” for a best under 50%, as on the home page and the unit page', () => {
    const text = startScreen([timed('t1', 4)])
    const best = unitTestBest(getProgress(), unit)
    expect(best?.pct).toBe(20)
    expect(text).toContain(`Best: Below Level 1 (20%) · ${shortDate(finishedAt)}. Retakes use new questions.`)
    expect(text).toContain(`Best: ${levelLabel(best!)}`)
    expect(text).not.toMatch(/Best: R\b/)
  })

  it('reads “Level 3 (75%)” at or above 50%, and ignores the untimed practice version', () => {
    const text = startScreen([timed('t1', 15), timed('t2', 19, { variant: 'untimed' })])
    expect(text).toContain('Best: Level 3 (75%)')
  })

  it('builds no level wording of its own', () => {
    expect(pageSrc).toContain('levelLabel(best)')
    expect(pageSrc).not.toMatch(/ontarioLevel\(/)
  })
})
