/**
 * The review start screen for each kind of set (owner, Nov 28: no explanatory paragraph, worded as
 * questions): a set built from mistakes lists the exact mistakes it aims at (the label with its
 * math, and its lesson), then the lessons and Start review; a set of questions due for review and
 * the fallback set (nothing wrong, nothing due) are titled for what they are, never as mistakes.
 * Rendered to static markup from a seeded progress store (no DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, describe, expect, it } from 'vitest'
import { courses, getSkill } from '../content'
import { numberedLessonTitle } from '../components/progress/names'
import { replaceProgress, resetProgress } from '../lib/progress/store'
import { createEmptyProgress } from '../lib/progress/state'
import type { Attempt, SessionRecord } from '../lib/progress/types'
import { reviewSetKind, reviewTitles } from '../components/progress/reviewTitles'
import ReviewPage from './ReviewPage'

const DAY = 86_400_000
const now = Date.now()
const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.status === 'ready' && l.practice && l.skills.some((s) => (getSkill(s)?.misconceptionIds.length ?? 0) > 0))!
const skillId = lesson.skills.find((s) => (getSkill(s)?.misconceptionIds.length ?? 0) > 0)!
const misconceptionId = getSkill(skillId)!.misconceptionIds[0]

const attempt = (id: string, sessionId: string, correct: boolean, ts: number): Attempt => ({
  id,
  ts,
  sessionId,
  mode: 'practice',
  lessonId: lesson.id,
  skillId,
  seed: 1,
  difficulty: 1,
  correct,
  timeSec: 30,
  parts: [{ partId: 'a', promptSnapshot: '', correct, response: null, responseLatex: 'x', correctLatex: '2x', ...(correct ? {} : { misconceptionId }) }],
  stemSnapshot: '',
})
const session = (id: string, attempts: Attempt[], finishedAt: number): SessionRecord => ({
  id,
  mode: 'practice',
  lessonId: lesson.id,
  startedAt: finishedAt - 60_000,
  finishedAt,
  total: attempts.length,
  correct: attempts.filter((a) => a.correct).length,
  attemptIds: attempts.map((a) => a.id),
})

/** The review page for this progress: its markup and its text. */
function reviewWith(attempts: Attempt[], sessions: SessionRecord[]) {
  const state = createEmptyProgress('review-test', now)
  state.attempts = attempts
  state.sessions = sessions
  replaceProgress(state)
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/review'] }, createElement(ReviewPage)))
  const text = html
    .replace(/<annotation[^>]*>.*?<\/annotation>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
  return { html, text, h1: /<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1].replace(/<[^>]+>/g, '') ?? null }
}

afterAll(() => resetProgress())

describe('the review titles', () => {
  it('name the set for what it is: mistakes first, then questions due, else another look at practice', () => {
    expect(reviewSetKind({ mistake: 3, due: 4, weak: 0 })).toBe('mistakes')
    expect(reviewSetKind({ mistake: 0, due: 4, weak: 0 })).toBe('due')
    expect(reviewSetKind({ mistake: 0, due: 0, weak: 6 })).toBe('practice')
    expect(reviewTitles('mistakes')).toEqual({ heading: 'Practice your mistakes', tab: 'Review your mistakes' })
    expect(reviewTitles('due')).toEqual({ heading: 'Time for a quick review', tab: 'Review due' })
    expect(reviewTitles('practice')).toEqual({ heading: 'Another look at your practice', tab: 'Review' })
    expect(reviewTitles('practice', 'The Power Rule')).toEqual({ heading: 'Another look at The Power Rule', tab: 'Review: The Power Rule' })
    for (const kind of ['due', 'practice'] as const) expect(JSON.stringify(reviewTitles(kind, 'X'))).not.toMatch(/mistake/i)
  })
})

describe('a set built from mistakes', () => {
  const wrong = [attempt('w1', 's1', false, now - 2 * 60_000), attempt('w2', 's1', false, now - 60_000)]
  const page = reviewWith(wrong, [session('s1', wrong, now - 30_000)])

  it('is titled as mistakes, with the group’s question count and no explanatory paragraph', () => {
    expect(page.h1).toBe('Practice your mistakes')
    expect(page.text).toMatch(/From your mistakes · \d+ questions?/)
    // a no-break space before the " · ", so a wrapped heading never starts a line with the dot
    expect(page.html).toMatch(/From your mistakes <span class="text-muted">· \d+ questions?<\/span>/)
    expect(page.text).not.toMatch(/was built from|aim at the exact|comes off your list|so they stick/)
  })

  it('lists the exact mistakes it aims at, each with its math rendered and its lesson, then the lessons and Start review', () => {
    const list = /<ul role="list" aria-label="The mistakes it aims at"[^>]*>(.*?)<\/ul>/.exec(page.html)?.[1] ?? ''
    const rows = list.match(/<li /g) ?? []
    expect(rows.length).toBeGreaterThan(0)
    expect(list.replace(/&amp;/g, '&')).toContain(numberedLessonTitle(lesson.id))
    // the label's $…$ is typeset, never shown raw
    expect(list).not.toMatch(/\$[^<]*\$/)
    // then the lesson chips and the Start button, in that order
    const rowsAt = page.html.indexOf('aria-label="The mistakes it aims at"')
    const chipsAt = page.html.indexOf('aria-label="From these lessons"')
    expect(rowsAt).toBeGreaterThan(0)
    expect(chipsAt).toBeGreaterThan(rowsAt)
    expect(page.html.indexOf('Start review')).toBeGreaterThan(chipsAt)
  })
})

describe('a set of questions due for review', () => {
  // two right answers in a finished set five days ago: on the review schedule, due since four days
  const right = [attempt('r1', 's2', true, now - 5 * DAY - 120_000), attempt('r2', 's2', true, now - 5 * DAY - 60_000)]
  const page = reviewWith(right, [session('s2', right, now - 5 * DAY)])

  it('is titled as a quick review, with no mistakes in it', () => {
    expect(page.h1).toBe('Time for a quick review')
    expect(page.text).toMatch(/Due for review · \d+ questions?/)
    expect(page.text).not.toMatch(/mistake/i)
  })
})

describe('the fallback set (nothing wrong, nothing due)', () => {
  // one right answer today: answered, not yet on the review schedule
  const right = [attempt('r3', 's3', true, now - 60_000)]
  const page = reviewWith(right, [session('s3', right, now - 30_000)])

  it('is titled as another look at the learner’s practice, never as mistakes', () => {
    expect(page.h1).toBe('Another look at your practice')
    expect(page.text).toMatch(/From your practice · \d+ questions?/)
    expect(page.text).not.toMatch(/mistake/i)
    expect(page.text).toContain('Start review')
  })
})
