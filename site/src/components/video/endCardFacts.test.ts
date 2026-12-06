/**
 * The end card never cuts a tile's detail off (owner: no cut-off facts at 320 px): "11 questions ·
 * ~20 min" is drawn as its facts, which wrap whole, with the dot only between two facts on a line; a
 * screen reader gets the detail as written. The practice tile's facts are the Up next bar's, with the
 * exact count. The heights that keep it clear of the seek bar are in playerLayout.test.ts. (Static
 * markup: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { buildPracticeSet } from '../../engine/session'
import { practiceMeta, practiceStepFor } from '../../lib/nextStep'
import { createEmptyProgress } from '../../lib/progress/state'
import lessonPageSrc from '../../pages/LessonPage.tsx?raw'
import { EndCard, type EndCardProps } from './EndCard'

const NBSP = ' '
const render = (props: Omit<EndCardProps, 'onReplay'>) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(EndCard, { ...props, onReplay: () => {} })))
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'")

describe('the end card’s tile details', () => {
  // what the lesson page passes (practiceMeta), and the unit test's facts with their no-break spaces (unitTest.ts)
  const practice = { to: '/practice/a', meta: '11 questions · ~20 min' }
  const unitTest = { to: '/test/u1', title: 'Unit 1 test', meta: `26${NBSP}questions · 45${NBSP}min` }
  const html = render({ practice, unitTest })

  it('are drawn as whole facts that wrap, never truncated', () => {
    const rows = html.split('<span aria-hidden="true" class="-ml-[0.8em] flex flex-wrap">').slice(1)
    expect(rows).toHaveLength(2)
    // each row's facts, up to the end of the row (its tile's text column ends there)
    const facts = rows.map((row) =>
      row
        .slice(0, row.indexOf('</span></span></span>') + '</span>'.length)
        .split('<span class="relative whitespace-nowrap pl-[0.8em]">')
        .slice(1)
        .map(text),
    )
    expect(facts).toEqual([
      ['11 questions', '·~20 min'],
      [`26${NBSP}questions`, `·45${NBSP}min`],
    ])
    // the dot sits in the padding before a fact (clipped at the start of a line), never before the first
    expect(html.match(/<span class="absolute inset-y-0 left-0 w-\[0\.8em\] text-center">·<\/span>/g)).toHaveLength(2)
    expect(html).not.toMatch(/\btruncate\b/)
    // clipped sideways only (the dot at a line's start), so no descender is ever cut
    expect(html).toContain('class="block overflow-x-clip text-[0.7rem] font-medium leading-tight')
  })

  it('read as written to a screen reader', () => {
    expect(html).toContain('<span class="sr-only">11 questions · ~20 min</span>')
    expect(html).toContain(`<span class="sr-only">26${NBSP}questions · 45${NBSP}min</span>`)
  })

  it('sit under a heading that is shown at every width, never left to screen readers', () => {
    const heading = /<p class="([^"]*)">Nice work\. Now practice it<\/p>/.exec(html)
    expect(heading).not.toBeNull()
    expect(heading![1]).not.toMatch(/sr-only/)
  })

  it('give a next lesson’s title two lines, not one cut-off line', () => {
    const next = render({ practice, next: { to: '/course/c/u/l', title: 'Derivatives of Exponential Functions, Base e' } })
    expect(next).toMatch(/<span class="line-clamp-2 \[overflow-wrap:anywhere\] text-\[0\.7rem\][^"]*">Derivatives of Exponential Functions, Base e<\/span>/)
  })
})

describe('the practice tile’s facts', () => {
  const ready = courses.flatMap((c) => c.units.flatMap((unit) => unit.lessons.filter((l) => l.status === 'ready' && l.practice).map((lesson) => ({ unit, lesson }))))

  it('are the practice set’s facts from practiceMeta, the same helper as a fresh Up next bar (one copy, so the two never drift)', () => {
    expect(lessonPageSrc).toContain('meta: practiceMeta(lesson)')
    expect(lessonPageSrc).not.toMatch(/~\$\{questionCount/)
  })

  // The other side of the pair: before a finished set, Up next uses practiceMeta too. This guards
  // against practiceStepFor building its own copy. After a finished set, Up next shows the best
  // score instead (retryMeta), while the end card keeps the set's facts.
  it('match a fresh Up next bar, which uses practiceMeta too', () => {
    for (const { unit, lesson } of ready) expect(practiceStepFor(createEmptyProgress('d', 0), unit, lesson)?.meta, lesson.id).toBe(practiceMeta(lesson))
  })

  it('give the exact count, the set’s real length, with no "~" before it (only the time is approximate)', () => {
    expect(ready.length).toBeGreaterThan(0)
    for (const { lesson } of ready) {
      expect(practiceMeta(lesson), lesson.id).toBe(`${buildPracticeSet(lesson).length} questions · ~${lesson.practice?.targetMinutes} min`)
    }
  })
})
