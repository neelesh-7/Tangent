/**
 * "Tests and exam" on the home page: one row per unit test, then the course exam and the mastery
 * challenge, each linking through `paths` (the challenge only once unlocked), with their facts.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import { emptySkill } from '../../lib/progress/mastery'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState } from '../../lib/progress/types'
import { readySkillIdsOf } from '../course/assessmentInfo'
import { paths, unitLabel } from '../course/courseHelpers'
import { keepTogether, testRows } from './testRows'
import { TestsAndExam } from './TestsAndExam'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const NOW = Date.UTC(2026, 10, 26, 15)
const fresh = () => createEmptyProgress('t', NOW)

/** Progress with 3 skills Familiar and 1 Proficient: the mastery challenge unlocks. */
function unlocked(): ProgressState {
  const s = fresh()
  readySkillIdsOf(course)
    .slice(0, 4)
    .forEach((id, i) => {
      s.skills[id] = { ...emptySkill(id), level: i === 0 ? 'proficient' : 'familiar', lastSeen: NOW - 86_400_000 }
    })
  return s
}

function render(progress: ProgressState): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(TestsAndExam, { course, progress })))
}

describe('Tests and exam rows', () => {
  it('lists every unit test, then the course exam and the mastery challenge', () => {
    const rows = testRows(course, fresh(), NOW)
    expect(rows.map((r) => r.title)).toEqual([...course.units.map((u) => `${unitLabel(u)} test`), 'Course exam', 'Mastery challenge'])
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

  it('keeps a locked challenge unlinked and says how it unlocks', () => {
    const challenge = testRows(course, fresh(), NOW).at(-1)
    expect(challenge?.href).toBeNull()
    expect(challenge?.status).toBe('Locked: unlocks when 3 skills are Familiar and 1 is Proficient')
    const html = render(fresh())
    expect(html).not.toContain(paths.challenge(course.id))
    expect(html).toContain('Mastery challenge')
  })

  it('links the challenge once it is unlocked', () => {
    const challenge = testRows(course, unlocked(), NOW).at(-1)
    expect(challenge?.href).toBe(paths.challenge(course.id))
    expect(challenge?.status).toBe('Unlocked')
    expect(render(unlocked())).toContain(`href="${paths.challenge(course.id)}"`)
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
