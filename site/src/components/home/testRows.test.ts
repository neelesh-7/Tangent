/**
 * "Tests and exam" on the home page: one row per unit test, then the course exam ("Practice
 * Calculus Final Exam"), each linking through `paths`, with their facts. No mastery challenge. A
 * test or the exam with no questions yet says why, in the words of its locked page.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState } from '../../lib/progress/types'
import { CALCULUS_EXAM_TITLE, ExamCard } from '../course/AssessmentCards'
import { paths, unitLabel } from '../course/courseHelpers'
import { unitTestLockReason } from '../lesson/unitTest'
import { examLockReason, keepTogether, testRows } from './testRows'
import { keepTogether as leafKeepTogether } from './keepTogether'
import keepTogetherSrc from './keepTogether.ts?raw'
import { TestsAndExam } from './TestsAndExam'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const NOW = Date.UTC(2026, 10, 26, 15)
const fresh = () => createEmptyProgress('t', NOW)

const markup = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
function render(progress: ProgressState, of: Course = course): string {
  return markup(createElement(TestsAndExam, { course: of, progress }))
}
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')

describe('Tests and exam rows', () => {
  it('lists every unit test, then the course exam as “Practice Calculus Final Exam”', () => {
    const rows = testRows(course, fresh(), NOW)
    expect(CALCULUS_EXAM_TITLE).toBe('Practice Calculus Final Exam')
    expect(rows.map((r) => r.title)).toEqual([...course.units.map((u) => `${unitLabel(u)} test`), 'Practice Calculus Final Exam'])
  })

  it('links each unit test and the exam through paths, and says how long each takes', () => {
    const rows = testRows(course, fresh(), NOW)
    course.units.forEach((unit, i) => {
      expect(rows[i].href).toBe(paths.unitTest(unit.id))
      expect(rows[i].label).toMatch(/^\d+( h( \d+ min)?| min)$/)
      expect(rows[i].facts[0]).toBe(unit.title)
      expect(rows[i].facts[1]).toMatch(/^\d+ questions( · \d+ marks)? · timed$/)
    })
    const exam = rows[course.units.length]
    expect(exam.href).toBe(paths.exam(course.id))
    expect(exam.facts[0]).toMatch(/^Covers the \d+ recorded lessons?$/)
    for (const r of rows) if (r.href) expect(r.href.toLowerCase()).not.toContain('mcv4u')
  })

  it('has no mastery challenge and no skill wording, whatever the progress', () => {
    const s = fresh()
    s.skills.x = { skillId: 'x', level: 'proficient', correct: 4, total: 4, streak: 4, lastSeen: NOW - 86_400_000, misconceptions: {}, openMisconceptions: [] }
    for (const progress of [fresh(), s]) {
      const rows = testRows(course, progress, NOW)
      expect(rows.some((r) => r.key === 'challenge')).toBe(false)
      const words = rows.map((r) => [r.title, ...r.facts, r.status ?? ''].join(' ')).join(' ')
      expect(words).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
      const html = render(progress)
      expect(html).not.toContain('/challenge/')
      expect(html.replace(/<[^>]+>/g, ' ')).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
    }
  })

  it('shows the best unit test result this browser has', () => {
    const s = fresh()
    const unit = course.units[0]
    s.sessions.push({
      id: 'ut',
      mode: 'unit-test',
      lessonId: null,
      startedAt: NOW - 3_600_000,
      finishedAt: NOW - 1_800_000,
      total: 10,
      correct: 7,
      attemptIds: [],
      marks: { earned: 37, possible: 50, byCategory: {} },
      scope: { kind: 'unit', id: unit.id },
      variant: 'timed',
    })
    expect(testRows(course, s, NOW)[0].status).toBe('Best: Level 3 (74%) · Nov 26')
    expect(testRows(course, fresh(), NOW)[0].status).toBeNull()
  })

  it('renders one link per open row, each stretched over its row', () => {
    const html = render(fresh())
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)]
    expect(links.map((m) => m[1])).toEqual([...course.units.map((u) => paths.unitTest(u.id)), paths.exam(course.id)])
    for (const m of links) expect(m[0]).toContain('after:inset-0')
    expect(html).toContain('>Tests and exam</h2>')
  })

  it('never breaks a number from its unit in the narrow label column', () => {
    expect(keepTogether('1 h 30 min')).toBe('1 h 30 min')
    expect(keepTogether('about 14 min')).toBe('about 14 min')
  })

  it('formats times with one copy, in a file with no imports, so the start screens’ copy can use it without loading these rows', () => {
    expect(keepTogether).toBe(leafKeepTogether)
    expect(keepTogetherSrc).not.toMatch(/^\s*import\b/m)
  })
})

describe('a test or the exam with no questions yet', () => {
  /** Shaped like a lesson published from the admin dashboard (media/pipeline/make_lesson.py): a video and no practice. */
  const published: Lesson = {
    id: 'test.rows.published',
    slug: 'published-lesson',
    title: 'A Published Lesson',
    summary: 'From the admin dashboard.',
    status: 'ready',
    skills: [],
    video: { src: '/v.mp4', durationSec: 600, chapters: [] },
  }
  const planned: Lesson = { ...published, id: 'test.rows.planned', slug: 'planned-lesson', status: 'coming-soon', video: undefined }
  // ids of their own: course/assessmentInfo.ts caches each unit's and course's blueprint by id
  const onlyPublished: Unit = { ...course.units[0], id: 'test.rows.published-unit', lessons: [published] }
  const nothingRecorded: Unit = { ...course.units[1], id: 'test.rows.planned-unit', lessons: [planned] }
  const publishedCourse: Course = { ...course, id: 'test.rows.published-course', units: [onlyPublished, nothingRecorded] }
  const emptyCourse: Course = { ...course, id: 'test.rows.planned-course', units: [nothingRecorded] }
  const NEEDS_PRACTICE = 'The unit test opens once a lesson in this unit has practice questions.'
  const EXAM_NEEDS_PRACTICE = `The exam opens once a lesson in ${course.title} has practice questions.`
  const NOT_RECORDED = 'Unlocks when lessons are recorded.'

  it('says a unit test opens once a lesson has practice questions when its only recorded lesson has none', () => {
    const [unitRow, plannedRow, exam] = testRows(publishedCourse, fresh(), NOW)
    expect(unitRow).toMatchObject({ key: onlyPublished.id, label: '', href: null, facts: [onlyPublished.title], status: NEEDS_PRACTICE })
    expect(unitRow.status).toBe(unitTestLockReason(onlyPublished))
    expect(unitRow.status).not.toMatch(/recorded/i)
    // the unit beside it has nothing recorded: the old words
    expect(plannedRow).toMatchObject({ href: null, status: NOT_RECORDED })
    expect(plannedRow.status).toBe(unitTestLockReason(nothingRecorded))
    // the exam: the words of its locked page (ExamLocked in assessment/LockedScreens.tsx)
    expect(exam).toMatchObject({ key: 'exam', title: CALCULUS_EXAM_TITLE, href: null, facts: [], status: EXAM_NEEDS_PRACTICE })
  })

  it('shows those reasons on the locked rows, with no links', () => {
    const html = render(fresh(), publishedCourse)
    expect(html).not.toMatch(/<a [^>]*href=/)
    const text = textOf(html)
    expect(text).toContain(NEEDS_PRACTICE)
    expect(text).toContain(NOT_RECORDED)
    expect(text).toContain(EXAM_NEEDS_PRACTICE)
  })

  it('keeps the old words when nothing in the course is recorded', () => {
    expect(testRows(emptyCourse, fresh(), NOW).map((r) => r.status)).toEqual([NOT_RECORDED, NOT_RECORDED])
    expect(examLockReason(emptyCourse)).toBe(NOT_RECORDED)
    expect(examLockReason(publishedCourse)).toBe(EXAM_NEEDS_PRACTICE)
  })

  it('gives the exam card on the home page the same reason', () => {
    const card = (of: Course) => textOf(markup(createElement(ExamCard, { course: of, progress: fresh() })))
    expect(card(publishedCourse)).toContain(EXAM_NEEDS_PRACTICE)
    expect(card(publishedCourse)).not.toContain(NOT_RECORDED)
    expect(card(emptyCourse)).toContain(NOT_RECORDED)
    expect(card(emptyCourse)).not.toContain('practice questions')
  })
})
