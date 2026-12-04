/**
 * My progress says the same thing everywhere, and never speaks of skills (owner, Nov 28: "remove
 * skills and anything to do with skills"): the Days active calendar counts questions answered the
 * way the "Questions answered" column does (a question left blank isn't answered, but its day is
 * still active), a lesson whose practice set was left part-way says so instead of "No practice
 * yet", and nothing on the page names a skill, a mastery level or the removed mastery challenge.
 * Rendered to static markup (the tests run without a DOM).
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { dayKey } from '../../lib/progress/dates'
import { assessmentHistory, dailyActivity, practiceHistory } from '../../lib/progress/selectors'
import { createEmptyProgress } from '../../lib/progress/state'
import type { Attempt, ProgressState, SessionRecord } from '../../lib/progress/types'
import { ReviewDuePill } from '../home/ReviewDuePill'
import { ActivityCalendar, type DayActivity } from './ActivityCalendar'
import { ActivityLog } from './ActivityLog'
import { ACTIVITY_LEVELS } from './activityLevels'
import { CourseLessons } from './CourseLessons'
import { MistakeCard } from './MistakeCard'
import { GENERIC_MISTAKE_COPY } from './mistakeDetails'
import { MistakesLog } from './MistakesLog'
import { ReviewDueCard } from './ReviewDue'
import { PracticeHistory, TestsHistory } from './SessionHistory'

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
const render = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))

describe('the Days active calendar', () => {
  const now = new Date(2026, 10, 26, 15).getTime()
  const yesterday = new Date(2026, 10, 25, 15).getTime()
  const firstDay = new Date(2026, 1, 10, 9).getTime()
  const activity = new Map<string, DayActivity>([
    [dayKey(now), { questions: 1, blank: 1, videos: 0 }],
    [dayKey(yesterday), { questions: 0, blank: 2, videos: 0 }],
  ])
  const html = renderToStaticMarkup(createElement(ActivityCalendar, { activity, now, firstDay }))

  it('heads the grid like GitHub, counting only questions answered, and a day of questions left blank as active', () => {
    expect(textOf(html)).toContain('1 question answered in the last year')
    expect(html).toContain('aria-label="Days active in the last year: active on 2 days, 1 question answered."')
    expect(html).toContain('role="img"')
  })

  it('says what each day was, and shades a day of questions left blank like any active day', () => {
    expect(html).toMatch(/title="Thu, Nov 26, 2026: 1 question answered, 1 question left blank"/)
    const blankDay = /<span title="[^"]*: 2 questions left blank" class="([^"]*)"/.exec(html)
    expect(blankDay?.[1]).toContain(ACTIVITY_LEVELS[1])
  })

  it('draws 53 week columns with month names on top and Mon, Wed and Fri on the left', () => {
    expect(html).toContain('repeat(53, minmax(var(--cal-cell), 1fr))')
    for (const label of ['Mon', 'Wed', 'Fri', 'Jan', 'Jun', 'Nov']) expect(textOf(html)).toContain(label)
    expect(textOf(html)).toMatch(/Less More/)
  })

  it('draws the days before the first visit faint and silent, and says when that was', () => {
    // 10 Feb 2026 is the first visit: the days from late Nov 2025 to 9 Feb 2026 have no tooltip
    expect(html).not.toMatch(/title="[^"]*Feb 9, 2026/)
    expect(html).toMatch(/title="Tue, Feb 10, 2026: no activity"/)
    expect(html).toContain('opacity-40')
    expect(textOf(html)).toContain('Before your first visit (Feb 10, 2026)')
  })

  it('offers the last 12 months and each year from the first visit, the chosen one pressed', () => {
    const buttons = [...html.matchAll(/<button type="button" aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g)].map((m) => [m[1], textOf(m[2])])
    expect(buttons).toEqual([
      ['true', 'Last 12 months'],
      ['false', '2026'],
    ])
    for (const [, classes] of html.matchAll(/<button type="button" aria-pressed="[^"]*" class="([^"]*)"/g)) expect(classes).toContain('min-h-11')
  })

  it('shows a calendar year from 1 January to 31 December, and nothing after today', () => {
    const year = renderToStaticMarkup(createElement(ActivityCalendar, { activity, now, firstDay: new Date(2025, 4, 3).getTime(), initialView: { kind: 'year', year: 2026 } }))
    expect(textOf(year)).toContain('1 question answered in 2026')
    expect(year).toMatch(/<button type="button" aria-pressed="true"[^>]*>.*?2026<\/button>/)
    expect(year).toMatch(/title="Thu, Jan 1, 2026: no activity"/)
    expect(year).not.toMatch(/title="[^"]*Nov 27, 2026/)
    expect(year).not.toMatch(/title="[^"]*Dec 31, 2025/)
    expect(textOf(year)).not.toContain('Before your first visit')
    const years = [...year.matchAll(/aria-pressed="(?:true|false)"[^>]*>(?:<svg.*?<\/svg>)?([^<]*)<\/button>/g)].map((m) => m[1])
    expect(years).toEqual(['Last 12 months', '2026', '2025'])
  })
})

describe('a lesson row in Lessons', () => {
  const course = courses[0]
  const lesson = course.units.flatMap((u) => u.lessons).find((l) => l.status === 'ready' && l.practice && l.skills.length > 0)!

  const rowText = (state: ProgressState) => {
    const html = render(createElement(CourseLessons, { course, state }))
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

  it('counts videos watched and practice sets done for the course and each unit', () => {
    const html = textOf(render(createElement(CourseLessons, { course, state: createEmptyProgress() })))
    const lessons = course.units.flatMap((u) => u.lessons)
    expect(html).toContain(`0 of ${lessons.filter((l) => l.video).length} videos watched`)
    expect(html).toContain(`0 of ${lessons.filter((l) => l.practice).length} practice sets done`)
  })
})

describe('My progress without skills', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.practice && l.skills.length > 0)!
  const skillId = lesson.skills[0]
  const unit = courses[0].units[0]
  const now = Date.now()
  const at = (minutesAgo: number) => now - minutesAgo * 60_000

  const attempt = (id: string, sessionId: string, mode: Attempt['mode'], correct: boolean, ts: number): Attempt => ({
    id,
    ts,
    sessionId,
    mode,
    lessonId: lesson.id,
    skillId,
    seed: 1,
    difficulty: 1,
    correct,
    timeSec: 30,
    parts: [
      {
        partId: 'a',
        promptSnapshot: 'Differentiate.',
        correct,
        response: { kind: 'expression', latex: correct ? '2x' : 'x' },
        responseLatex: correct ? '2x' : 'x',
        correctLatex: '2x',
      },
    ],
    stemSnapshot: 'Let $f(x) = x^2$.',
  })
  const session = (id: string, mode: SessionRecord['mode'], start: number, over: Partial<SessionRecord> = {}): SessionRecord => ({
    id,
    mode,
    lessonId: lesson.id,
    startedAt: start,
    finishedAt: start + 120_000,
    total: 1,
    correct: 1,
    attemptIds: [],
    ...over,
  })

  const state = createEmptyProgress()
  state.attempts = [
    attempt('a1', 'practice', 'practice', false, at(300)),
    attempt('a2', 'skill', 'practice', true, at(250)),
    attempt('a3', 'challenge', 'challenge', true, at(200)),
    attempt('a4', 'test', 'unit-test', false, at(100)),
  ]
  state.sessions = [
    session('practice', 'practice', at(302), { attemptIds: ['a1'], correct: 0 }),
    // saved by the removed per-topic practice and mastery challenge
    session('skill', 'practice', at(252), { attemptIds: ['a2'], scope: { kind: 'skill', id: skillId } }),
    session('challenge', 'challenge', at(202), { lessonId: null, attemptIds: ['a3'], scope: { kind: 'course', id: courses[0].id } }),
    session('test', 'unit-test', at(102), {
      lessonId: null,
      attemptIds: ['a4'],
      correct: 0,
      variant: 'timed',
      scope: { kind: 'unit', id: unit.id },
      marks: { earned: 3, possible: 5, byCategory: { KU: { earned: 3, possible: 5 } } },
    }),
  ]
  state.skills = {
    [skillId]: {
      skillId,
      level: 'proficient',
      correct: 2,
      total: 4,
      streak: 0,
      lastSeen: at(100),
      misconceptions: {},
      openMisconceptions: [],
      reviewStage: 1,
      nextReviewAt: at(10),
    },
  }

  const pages = [
    render(createElement(CourseLessons, { course: courses[0], state })),
    render(createElement(TestsHistory, { sessions: assessmentHistory(state) })),
    render(createElement(PracticeHistory, { sessions: practiceHistory(state), practiceSec: new Map() })),
    render(createElement(ActivityCalendar, { activity: dailyActivity(state), firstDay: at(400) })),
    render(createElement(ActivityLog, { state })),
    render(createElement(MistakesLog, { state })),
    render(createElement(ReviewDueCard, { state })),
    // the home page's reminder says the same
    render(createElement(ReviewDuePill, { state })),
  ]
  /** what a learner sees or hears: the text, and every aria-label and title */
  const said = pages.map((html) => [textOf(html), ...[...html.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map((m) => m[1])].join(' | ')).join(' || ')

  it('never names a skill, a mastery level or the mastery challenge', () => {
    expect(said).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
    for (const html of pages) expect(html).not.toContain('?skill=')
  })

  it('says a review is due in questions, with the lessons they come from', () => {
    const card = textOf(pages[6])
    expect(card).toContain('Review due: 2 questions')
    expect(card).toContain(lesson.title)
    expect(textOf(pages[7])).toContain('Review due: 2 questions')
  })

  it('keeps the test with its marks and Ontario level, and the practice under its lesson', () => {
    expect(textOf(pages[1])).toMatch(/Unit test .*3\/5/)
    const practice = textOf(pages[2])
    expect(practice.split(lesson.title).length - 1).toBe(2)
    expect(practice).not.toContain('Mixed practice')
  })
})

describe('the exam’s name and no lines of description on My progress (owner, Nov 28)', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.practice && l.skills.length > 0)!
  const now = Date.now()
  const state = createEmptyProgress()
  state.attempts = [
    {
      id: 'e1',
      ts: now - 60_000,
      sessionId: 'exam',
      mode: 'exam',
      lessonId: lesson.id,
      skillId: lesson.skills[0],
      seed: 1,
      difficulty: 1,
      correct: false,
      timeSec: 40,
      parts: [{ partId: 'a', promptSnapshot: 'Differentiate.', correct: false, response: { kind: 'expression', latex: 'x' }, responseLatex: 'x', correctLatex: '2x' }],
      stemSnapshot: 'Let $f(x) = x^2$.',
    },
  ]
  state.sessions = [
    {
      id: 'exam',
      mode: 'exam',
      lessonId: null,
      startedAt: now - 120_000,
      finishedAt: now - 30_000,
      total: 1,
      correct: 0,
      attemptIds: ['e1'],
      variant: 'timed',
      scope: { kind: 'course', id: courses[0].id },
    },
  ]
  const said = (html: string) => textOf(html).replace(/&#x27;/g, '’')

  it('names the exam “Calculus Final Exam” in the tests list, the activity log and the mistakes log, never “Course exam”', () => {
    const tests = said(render(createElement(TestsHistory, { sessions: assessmentHistory(state) })))
    expect(tests).toContain('Final exam Calculus Final Exam')
    expect(tests).not.toContain(courses[0].title)
    const log = said(render(createElement(ActivityLog, { state })))
    expect(log).toContain('Calculus Final Exam')
    const mistakesLog = said(render(createElement(MistakesLog, { state })))
    expect(mistakesLog).toContain('Calculus Final Exam ·')
    for (const text of [tests, log, mistakesLog]) expect(text).not.toMatch(/course exam/i)
  })

  it('says only “No tests yet.” before the first test', () => {
    expect(said(render(createElement(TestsHistory, { sessions: [] })))).toBe('No tests yet.')
  })

  it('says only “No mistakes logged yet.” before the first mistake', () => {
    expect(said(render(createElement(MistakesLog, { state: createEmptyProgress() })))).toBe('No mistakes logged yet.')
  })

  it('puts no grade line under the Lessons title: the course’s title comes first, in the wide column', () => {
    const html = render(createElement(CourseLessons, { course: courses[0], state: createEmptyProgress() }))
    expect(said(html)).not.toContain(courses[0].level)
    expect(said(html).startsWith(courses[0].title)).toBe(true)
    expect(html).toMatch(/<div class="[^"]*\bmd:col-start-2\b[^"]*"><div class="min-w-0"><h3 /)
  })

  it('gives the due review its count, its lessons and the button, and no line of description', () => {
    const due = createEmptyProgress()
    due.skills = {
      [lesson.skills[0]]: {
        skillId: lesson.skills[0],
        level: 'familiar',
        correct: 1,
        total: 1,
        streak: 1,
        lastSeen: now - 3 * 86_400_000,
        misconceptions: {},
        openMisconceptions: [],
        reviewStage: 1,
        nextReviewAt: now - 86_400_000,
      },
    }
    const html = render(createElement(ReviewDueCard, { state: due }))
    expect(said(html)).toMatch(/^Review due: \d+ questions? .+ Start review$/)
    // the title is the row's only paragraph: the chips are a list, the button a link
    expect(html.match(/<p\b/g)).toHaveLength(1)
    expect(said(html)).not.toMatch(/spaced|so they stick|got right before/i)
  })
})

describe('a past answer we couldn’t read, in the mistakes log', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.practice && l.skills.length > 0)!
  const attempt: Attempt = {
    id: 'u1',
    ts: Date.now() - 60_000,
    sessionId: 's1',
    mode: 'practice',
    lessonId: lesson.id,
    skillId: lesson.skills[0],
    seed: 1,
    difficulty: 1,
    correct: false,
    timeSec: 20,
    parts: [{ partId: 'a', promptSnapshot: '', correct: false, response: { kind: 'expression', latex: 'x+' }, responseLatex: 'x+', correctLatex: '2x', generic: 'unparseable' }],
    stemSnapshot: '',
  }

  it('says what was likely wrong with it, and asks for no second try: practice shows the full solution at once', () => {
    const text = textOf(render(createElement(MistakeCard, { attempt, defaultOpen: true })))
    expect(text).toContain('We couldn’t read that answer')
    expect(text).toContain('It may have had a missing bracket or a stray symbol.')
    // the same rule as practice's own lines (problem/practiceFeedback.test.ts)
    for (const [mistake, copy] of Object.entries(GENERIC_MISTAKE_COPY)) {
      expect(`${copy.title} ${copy.body}`, mistake).not.toMatch(/\b(try|typ\w*|check) (it )?again\b/i)
    }
  })
})
