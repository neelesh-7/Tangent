/**
 * "Tests and exam" on the home page: one row per unit test, then the course exam ("Practice
 * Calculus Final Exam"), each linking through `paths`, with their facts. No mastery challenge.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState } from '../../lib/progress/types'
import { CALCULUS_EXAM_TITLE } from '../course/AssessmentCards'
import { paths, unitLabel } from '../course/courseHelpers'
import { keepTogether, testRows } from './testRows'
import { TestsAndExam } from './TestsAndExam'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const NOW = Date.UTC(2026, 10, 26, 15)
const fresh = () => createEmptyProgress('t', NOW)

function render(progress: ProgressState): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(TestsAndExam, { course, progress })))
}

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
})
