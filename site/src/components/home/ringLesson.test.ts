/**
 * Moving the mouse off a lesson in the units list hands the 3D ring back to the lesson link that
 * still has keyboard focus (lessonIdOf reads its data-lesson-id), instead of sending every card back.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import { paths } from '../course/courseHelpers'
import { UnitsOverview } from '../course/UnitsOverview'
import { lessonIdOf } from './ringLesson'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course

describe('the lesson the ring falls back to', () => {
  const focused = { dataset: { lessonId: 'calc.derivatives.product-rule' } }
  const leaving = { dataset: { lessonId: 'calc.derivatives.power-rule' } }

  it('is the lesson link that keeps keyboard focus when the mouse leaves another', () => {
    expect(lessonIdOf(focused, leaving)).toBe('calc.derivatives.product-rule')
  })

  it('is none when the link being left is the one with focus, or focus is not on a lesson', () => {
    expect(lessonIdOf(leaving, leaving)).toBeNull()
    expect(lessonIdOf({ dataset: {} }, leaving)).toBeNull()
    expect(lessonIdOf({ dataset: { lessonId: '' } }, leaving)).toBeNull()
    expect(lessonIdOf({}, leaving)).toBeNull()
    expect(lessonIdOf(null, leaving)).toBeNull()
    expect(lessonIdOf(undefined)).toBeNull()
  })

  it('reads the id every lesson link in the units list carries', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UnitsOverview, { course })))
    for (const unit of course.units) {
      for (const lesson of unit.lessons) {
        if (lesson.status !== 'ready') continue
        const link = new RegExp(`<a [^>]*href="${paths.lesson(course, unit, lesson)}"[^>]*>`).exec(html)?.[0]
        expect(link, lesson.title).toContain(`data-lesson-id="${lesson.id}"`)
      }
    }
    // and every lesson row names its lesson, for the active row (useActiveLesson)
    expect([...html.matchAll(/data-lesson-row="([^"]+)"/g)].map((m) => m[1])).toEqual(course.units.flatMap((u) => u.lessons.map((l) => l.id)))
  })
})
