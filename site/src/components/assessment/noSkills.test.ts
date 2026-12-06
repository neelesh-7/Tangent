/**
 * Skills, mastery levels and the mastery challenge were taken off the site (owner, Nov 28): the unit
 * test and exam start screens say what they cover in lessons, and the results keep the score, the
 * parts, the Ontario categories, the lessons to go over and the question-by-question review, with no
 * skills section and no level before → after. Rendered to static markup (no DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import ExamPage from '../../pages/ExamPage'
import UnitTestPage from '../../pages/UnitTestPage'
import { paths } from '../course/courseHelpers'
import resultsSrc from './AssessmentResults.tsx?raw'
import resultsPartsSrc from './resultsParts.tsx?raw'
import resultsHelpersSrc from './results.ts?raw'
import { timeNote } from './copy'

const SKILL_WORDS = /skill|mastery|challenge|proficient|familiar|mastered/i
const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const unit = course.units.find((u) => u.lessons.some((l) => l.status === 'ready'))!

function render(path: string): string {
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

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
/** Every aria-label, title and alt value: what a screen reader or a tooltip says. */
const attrWords = (html: string) => [...html.matchAll(/\s(?:aria-label|title|alt)="([^"]*)"/g)].map((m) => m[1])
/** The code without its comments: the strings and markup a student can see. */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('the unit test and exam start screens', () => {
  const timed = render(paths.unitTest(unit.id))
  const untimed = render(paths.unitTest(unit.id, true))
  const exam = render(paths.exam(course.id))

  it('say what they cover in lessons', () => {
    expect(textOf(timed)).toContain('At least one question on every lesson in this unit, timed like a real test.')
    expect(textOf(untimed)).toContain('The same kind of test with no clock and instant feedback after each question.')
    expect(textOf(untimed)).toContain('At least one question on every recorded lesson in the unit, in the order of a real test.')
    // said once, in the rules (never again in the lead)
    expect(textOf(untimed)).toContain('Only the timed test counts toward your best result.')
    expect(textOf(untimed).match(/best result/g)).toHaveLength(1)
    expect(textOf(exam)).toContain('Every recorded lesson, in one timed sitting like the final exam.')
  })

  it('never mention skills, mastery levels or the mastery challenge', () => {
    for (const [name, html] of [
      ['timed', timed],
      ['untimed', untimed],
      ['exam', exam],
    ] as const) {
      for (const words of [textOf(html), ...attrWords(html)]) expect(words, name).not.toMatch(SKILL_WORDS)
    }
  })

  it('explain a longer time in terms of lessons', () => {
    const note = timeNote(135, 90, 'exam', false, true) ?? ''
    expect(note.replace(/\s+/g, ' ')).toBe('This exam runs 2 h 15 min instead of the usual 1 h 30 min so that it covers every part of each lesson.')
    expect(note).not.toMatch(SKILL_WORDS)
  })
})

describe('the unit test and exam results', () => {
  it('have no skills section, no level before → after and no skill practice', () => {
    for (const src of [resultsSrc, resultsPartsSrc, resultsHelpersSrc]) {
      expect(code(src)).not.toMatch(SKILL_WORDS)
      expect(src).not.toContain('→')
    }
  })

  it('keep the score, the parts, the Ontario categories, the lessons to go over and the question-by-question review', () => {
    for (const title of ['By part', 'By category', 'Go over these', 'Question by question']) expect(resultsSrc).toContain(`title="${title}"`)
    expect(resultsSrc).toContain('<GoOverLessons lessons={missed}')
    expect(resultsSrc).toContain('Practice my mistakes')
  })
})
