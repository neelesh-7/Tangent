/**
 * The practice page has no start screen (owner, Nov 27): "Start practice" on a lesson, the end card,
 * a unit page or a direct link opens straight onto question 1, under a compact header (the link back
 * to the lesson, then "Question 1 of 9"). No intro copy, facts or Start button is left over. An old
 * link with ?skill=… opens the same full set, with no skill wording (owner, Nov 28). Opening the page
 * records nothing: the set starts with the first checked answer (PracticeRunner's opensOnQuestion).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses, getSkill, lessonKey, skillKey } from '../content'
import { getProgress } from '../lib/progress/store'
import PracticePage from './PracticePage'
import runnerSrc from '../components/problem/PracticeRunner.tsx?raw'
import pageSrc from './PracticePage.tsx?raw'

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

  it('opens an old skill link on the lesson’s full set, as if the query weren’t there', () => {
    const title = getSkill(skillId)?.title ?? ''
    for (const query of [`?skill=${skillKey(skillId)}`, '?skill=no-such-skill']) {
      const markup = page(`/practice/${lessonKey(lesson.id)}${query}`)
      const words = text(markup)
      expect(words, query).toContain(`Question 1 of ${setSize}`)
      expect(markup, query).toContain(`<h1 class="sr-only">Practice: ${lesson.title}</h1>`)
      if (title && !lesson.title.includes(title)) expect(markup, query).not.toContain(`>${title}<`)
      expect(words, query).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered|level up/i)
    }
  })

  it('says nothing about skills or levels anywhere on the page', () => {
    const words = text(page(`/practice/${lessonKey(lesson.id)}`))
    expect(words).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered|level up/i)
    expect(pageSrc).not.toMatch(/buildSkillPractice|skillIdFromKey|useSearchParams/)
  })

  it('records nothing just for opening the page: the set starts with the first checked answer', () => {
    const before = getProgress().sessions.length
    page(`/practice/${lessonKey(lesson.id)}`)
    expect(getProgress().sessions.length).toBe(before)
    // the session begins in submitFirst (Check or "Show me how"); on mount only behind a Start button
    expect(runnerSrc).toMatch(/if \(!opensOnQuestion\) ensureSession\(\)/)
    expect(runnerSrc).toMatch(/const session = ensureSession\(\)/)
  })

  it('still says when a lesson can’t be found', () => {
    const words = text(page('/practice/no-such-lesson'))
    expect(words).toContain('We couldn’t find that lesson')
    expect(words).not.toContain('Question 1')
  })
})
