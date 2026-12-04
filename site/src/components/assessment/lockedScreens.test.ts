/**
 * /test/<unit> and /exam/<course> while they have no questions (LockedScreens.tsx). A lesson
 * published from the admin dashboard has a video and no practice, so a unit whose recorded lessons
 * are all like that has no test yet: its page says the test opens once a lesson has practice
 * questions, never that nothing is recorded. Rendered to static markup (no DOM).
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import examSrc from '../../pages/ExamPage.tsx?raw'
import unitTestSrc from '../../pages/UnitTestPage.tsx?raw'
import { paths } from '../course/courseHelpers'
import { ExamLocked, UnitTestLocked } from './LockedScreens'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const base = course.units[0]

/** Shaped like a lesson published from the admin dashboard (media/pipeline/make_lesson.py). */
const published: Lesson = {
  id: 'test.locked.lesson',
  slug: 'locked-lesson',
  title: 'A Published Lesson',
  summary: 'From the admin dashboard.',
  status: 'ready',
  skills: [],
  video: { src: '/v.mp4', durationSec: 600, chapters: [] },
}
const planned: Lesson = { ...published, status: 'coming-soon', video: undefined }

const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
const textOf = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
const hrefs = (markup: string) => [...markup.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1])

describe('a unit test with no questions yet', () => {
  const unit: Unit = { ...base, id: 'test.locked', lessons: [published] }
  const markup = html(createElement(UnitTestLocked, { course, unit }))
  const text = textOf(markup)

  it('says it opens once a lesson in the unit has practice questions, not that nothing is recorded', () => {
    expect(markup).toMatch(/<h1 [^>]*>This unit test isn’t open yet<\/h1>/)
    expect(text).toContain(`The unit test opens once a lesson in Unit ${unit.number}: ${unit.title} has practice questions.`)
    expect(text).not.toMatch(/recorded|has a video yet/i)
  })

  it('leads back to the unit and the course', () => {
    expect(hrefs(markup)).toEqual([paths.unit(course, unit), paths.course(course)])
    expect(text).toContain(`Go to Unit ${unit.number}`)
  })

  it('keeps the old words for a unit with nothing recorded yet', () => {
    const empty = textOf(html(createElement(UnitTestLocked, { course, unit: { ...unit, lessons: [planned] } })))
    expect(empty).toContain('Unit test unlocks when lessons are recorded')
    expect(empty).toContain(`None of the lessons in Unit ${unit.number}: ${unit.title} has a video yet.`)
    expect(empty).not.toContain('practice questions')
  })
})

describe('an exam with no questions yet', () => {
  it('says it opens once a lesson has practice questions when the course has recorded lessons', () => {
    const recorded: Course = { ...course, id: 'test.locked-course', units: [{ ...base, id: 'test.locked', lessons: [published] }] }
    const markup = html(createElement(ExamLocked, { course: recorded }))
    expect(markup).toMatch(/<h1 [^>]*>The exam isn’t open yet<\/h1>/)
    expect(textOf(markup)).toContain(`The exam opens once a lesson in ${course.title} has practice questions.`)
    expect(textOf(markup)).not.toMatch(/recorded|has a video yet/i)
  })

  it('keeps the old words when nothing is recorded yet', () => {
    const none: Course = { ...course, id: 'test.locked-course', units: [{ ...base, id: 'test.locked', lessons: [planned] }] }
    const text = textOf(html(createElement(ExamLocked, { course: none })))
    expect(text).toContain('The exam unlocks when lessons are recorded')
    expect(text).not.toContain('practice questions')
  })
})

describe('the unit test and exam pages', () => {
  it('show these screens whenever the engine has no lesson to ask about', () => {
    expect(unitTestSrc).toMatch(/readyLessonsOf\(found\.unit\)\.length === 0 \? \(\s*(?:\/\/[^\n]*\n\s*)?<UnitTestLocked course=\{found\.course\} unit=\{found\.unit\} \/>/)
    expect(examSrc).toMatch(/courseReadyLessons\(course\)\.length === 0 \? \(\s*(?:\/\/[^\n]*\n\s*)?<ExamLocked course=\{course\} \/>/)
  })
})
