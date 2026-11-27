/**
 * My progress says the same thing everywhere: the Days active calendar counts questions answered
 * the way the "Questions answered" column does (a question left blank isn't answered, but its day
 * is still active), and a lesson whose practice set was left part-way says so instead of "No
 * practice yet". Rendered to static markup (the tests run without a DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { dayKey } from '../../lib/progress/dates'
import { createEmptyProgress } from '../../lib/progress/state'
import type { Attempt, ProgressState } from '../../lib/progress/types'
import { ActivityCalendar, type DayActivity } from './ActivityCalendar'
import { ACTIVITY_LEVELS } from './activityLevels'
import { CourseMasteryCard } from './CourseMasteryCard'

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

describe('the Days active calendar', () => {
  const now = new Date(2026, 10, 26, 15).getTime()
  const yesterday = new Date(2026, 10, 25, 15).getTime()
  const activity = new Map<string, DayActivity>([
    [dayKey(now), { questions: 1, blank: 1, videos: 0 }],
    [dayKey(yesterday), { questions: 0, blank: 2, videos: 0 }],
  ])
  const html = renderToStaticMarkup(createElement(ActivityCalendar, { activity, now }))

  it('counts only questions answered, and a day of questions left blank as active', () => {
    expect(html).toContain('aria-label="Active on 2 days in the last 10 weeks, 1 question answered."')
  })

  it('says what each day was, and shades a day of questions left blank like any active day', () => {
    expect(html).toMatch(/title="[^"]*: 1 question answered, 1 question left blank"/)
    const blankDay = /<span title="[^"]*: 2 questions left blank" class="([^"]*)"/.exec(html)
    expect(blankDay?.[1]).toContain(ACTIVITY_LEVELS[1])
  })
})

describe('a lesson row in Course mastery', () => {
  const course = courses[0]
  const lesson = course.units.flatMap((u) => u.lessons).find((l) => l.status === 'ready' && l.practice && l.skills.length > 0)!

  const rowText = (state: ProgressState) => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CourseMasteryCard, { course, state })))
    const title = lesson.title.replace(/&/g, '&amp;')
    const start = html.indexOf(`>${title}</a>`)
    return textOf(html.slice(start, html.indexOf('</li>', start)))
  }

  const answer = (sessionId: string): Attempt => ({
    id: 'a1',
    ts: 2_000,
    sessionId,
    mode: 'practice',
    lessonId: lesson.id,
    skillId: lesson.skills[0],
    seed: 1,
    difficulty: 1,
    correct: false,
    timeSec: 20,
    parts: [{ partId: 'a', promptSnapshot: '', correct: false, response: null, responseLatex: 'x', correctLatex: '2x' }],
    stemSnapshot: '',
  })

  it('says "No practice yet" when nothing was answered', () => {
    const state = createEmptyProgress()
    state.sessions = [{ id: 's1', mode: 'practice', lessonId: lesson.id, startedAt: 1_000, finishedAt: null, total: 0, correct: 0, attemptIds: [] }]
    expect(rowText(state)).toContain('No practice yet')
  })

  it('says "Practice started" for a set left part-way, and the best score once one is finished', () => {
    const state = createEmptyProgress()
    state.attempts = [answer('s1')]
    state.sessions = [{ id: 's1', mode: 'practice', lessonId: lesson.id, startedAt: 1_000, finishedAt: null, total: 1, correct: 0, attemptIds: ['a1'] }]
    expect(rowText(state)).toContain('Practice started')
    expect(rowText(state)).not.toContain('No practice yet')

    state.sessions = [{ ...state.sessions[0], finishedAt: 3_000, total: 2, correct: 1 }]
    expect(rowText(state)).toContain('Practice best 50%')
  })
})
