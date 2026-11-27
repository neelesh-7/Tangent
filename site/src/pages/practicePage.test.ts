/**
 * The practice page has no start screen (owner, Nov 27): "Start practice" on a lesson, the end card,
 * a unit page, a direct link or a skill link opens straight onto question 1, under a compact header
 * (the link back to the lesson, then "Question 1 of 9"). No intro copy, facts, skill list or Start
 * button is left over.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses, getSkill, lessonKey, skillKey } from '../content'
import PracticePage from './PracticePage'

const lesson = courses
  .flatMap((c) => c.units.flatMap((u) => u.lessons))
  .find((l) => l.status === 'ready' && (l.practice?.items.length ?? 0) > 0 && l.skills.some((id) => getSkill(id)))
if (!lesson) throw new Error('no ready lesson with practice')
const skillId = lesson.skills.find((id) => getSkill(id)) as string

const page = (url: string) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path: '/practice/:lessonId', element: createElement(PracticePage) }))),
  )
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('the practice page', () => {
  const setSize = lesson.practice?.items.reduce((n, item) => n + item.count, 0) ?? 0

  it('opens on question 1 of the lesson’s set, with no start screen', () => {
    const markup = page(`/practice/${lessonKey(lesson.id)}`)
    const words = text(markup)
    expect(words).toContain(`Question 1 of ${setSize}`)
    expect(markup).toMatch(/<h2[^>]*>Question 1<\/h2>/)
    // the compact header: the way back to the lesson, and the page's h1 for screen readers
    expect(markup).toContain(`<h1 class="sr-only">Practice: ${lesson.title}</h1>`)
    expect(words).toContain(lesson.title)
    expect(markup.match(/<h1\b/g)).toHaveLength(1)
    // nothing of the old intro
    for (const gone of ['Start practice', 'at a glance', 'Questions start easy', 'Skills in this set', 'Printable worksheet', 'Instant feedback']) {
      expect(words, gone).not.toContain(gone)
    }
    // the answer controls are there at once
    expect(words).toContain('Check')
    expect(words).toContain('Show me how')
  })

  it('opens a skill link on question 1 of 4, naming the skill', () => {
    const title = getSkill(skillId)?.title ?? ''
    const markup = page(`/practice/${lessonKey(lesson.id)}?skill=${skillKey(skillId)}`)
    const words = text(markup)
    expect(words).toContain('Question 1 of 4')
    expect(markup).toMatch(new RegExp(`<h1 class="[^"]*">${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h1>`))
    expect(words).toContain('Get 3 right to level up, 4 for Proficient.')
    expect(words).not.toContain('Start practice')
  })

  it('opens the full set, with a note, for a skill that isn’t in the lesson', () => {
    const words = text(page(`/practice/${lessonKey(lesson.id)}?skill=no-such-skill`))
    expect(words).toContain('That skill isn’t part of this lesson, so here’s the lesson’s full practice set.')
    expect(words).toContain(`Question 1 of ${setSize}`)
  })

  it('still says when a lesson can’t be found', () => {
    const words = text(page('/practice/no-such-lesson'))
    expect(words).toContain('We couldn’t find that lesson')
    expect(words).not.toContain('Question 1')
  })
})
