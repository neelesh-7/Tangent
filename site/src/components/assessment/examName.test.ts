/**
 * The course exam's name (owner, Nov 28): "Calculus Final Exam" on its own page, in the browser tab
 * and in its results ("Exam results: Calculus Final Exam"); its home cards put "Practice" in front.
 * The way back still names the course, and each unit test keeps its own name. Rendered to static
 * markup (no DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import ExamPage from '../../pages/ExamPage'
import examSrc from '../../pages/ExamPage.tsx?raw'
import UnitTestPage from '../../pages/UnitTestPage'
import unitTestSrc from '../../pages/UnitTestPage.tsx?raw'
import { CALCULUS_EXAM_TITLE } from '../course/AssessmentCards'
import { paths } from '../course/courseHelpers'
import { formatTitle } from '../layout/useDocumentTitle'
import { EXAM_NAME } from './copy'
import timedSrc from './TimedAssessment.tsx?raw'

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

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, '’')
/** The h1's text and classes. */
const h1Of = (html: string) => {
  const m = /<h1[^>]*class="([^"]*)"[^>]*>([^<]*)<\/h1>/.exec(html)
  return m ? { cls: m[1].split(/\s+/), text: decode(m[2]) } : null
}
/** The code without its comments. */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('the course exam’s name', () => {
  it('is “Calculus Final Exam”, and its home cards add “Practice” in front', () => {
    expect(EXAM_NAME).toBe('Calculus Final Exam')
    expect(CALCULUS_EXAM_TITLE).toBe(`Practice ${EXAM_NAME}`)
  })

  it('titles the start screen in the large size, with the way back to the course as before', () => {
    const html = render(paths.exam(course.id))
    expect(h1Of(html)).toEqual({ cls: expect.arrayContaining(['text-large']), text: 'Calculus Final Exam' })
    expect(decode(html)).not.toContain(`${course.title} exam`)
    expect(decode(html)).toMatch(new RegExp(`<a [^>]*href="${paths.course(course)}"[^>]*>(?:(?!</a>).)*>${course.title}<`))
  })

  it('names the browser tab, the running exam and the results after it, and keeps “Back to” the course', () => {
    const src = code(examSrc)
    expect(src).toContain('useDocumentTitle(course ? EXAM_NAME')
    expect(formatTitle(EXAM_NAME)).toBe('Calculus Final Exam · Tangent')
    // the start screen's title and the title TimedAssessment gives the bar and the results' h1
    expect(src.match(/title=\{EXAM_NAME\}/g)).toHaveLength(2)
    expect(code(timedSrc)).toMatch(/\{label\} results: \{title\}/)
    expect(src).toContain('label: `Back to ${course.code || course.title}`')
    expect(src).not.toMatch(/\$\{course\.(title|code)[^}]*\} exam/)
  })

  it('leaves the unit tests their own names', () => {
    expect(code(unitTestSrc)).not.toContain('EXAM_NAME')
    const html = render(paths.unitTest(unit.id))
    expect(h1Of(html)?.text).toBe(decode(unit.title))
    expect(decode(html)).not.toContain(EXAM_NAME)
  })
})
