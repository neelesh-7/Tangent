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
import { lessonIdOf, roomBeside } from './ringLesson'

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
  })
})

describe('the room a lesson card goes into', () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom })
  const list = box(398, 300, 1300, 540)

  it('runs from the longest title to the first minutes, over the list', () => {
    const titles = [box(398, 300, 700, 330), box(398, 348, 540, 378)]
    const metas = [box(1196, 300, 1240, 330), box(1203, 348, 1240, 378)]
    expect(roomBeside(list, titles, metas)).toEqual({ left: 700, top: 300, width: 496, height: 240 })
  })

  it('is none when the minutes wrap under a title, or nothing is measured', () => {
    expect(roomBeside(list, [box(16, 300, 340, 330)], [box(16, 334, 60, 350)])).toBeNull()
    expect(roomBeside(list, [], [box(1196, 300, 1240, 330)])).toBeNull()
    expect(roomBeside(list, [box(398, 300, 700, 330)], [])).toBeNull()
    expect(roomBeside(box(0, 0, 0, 0), [box(398, 300, 700, 330)], [box(1196, 300, 1240, 330)])).toBeNull()
  })

  it('is marked on every lesson title and its minutes', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UnitsOverview, { course })))
    const lessons = course.units.reduce((n, u) => n + u.lessons.length, 0)
    expect(html.match(/data-lesson-title=""/g)?.length).toBe(lessons)
    expect(html.match(/data-lesson-meta=""/g)?.length).toBe(lessons)
    expect(html).toContain('tg-unit-lessons')
  })
})
