/**
 * The whole home page for a new visitor, rendered to static markup (no DOM, no motion): every
 * section is there with its text in its final state, the headline is unchanged, and nothing a
 * student sees breaks the wording rules.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG, FEATURES } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import HomePage from '../../pages/HomePage'
import { paths } from '../course/courseHelpers'
import containerSrc from '../layout/Container.tsx?raw'

// home.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in siteHeader.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const homeCss = fs.readFileSync(new URL('./home.css', import.meta.url), 'utf8')

const course = getCourse(DEFAULT_COURSE_SLUG) as Course
const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HomePage)))
const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('the home page', () => {
  it('keeps the headline, with the marker on its second part', () => {
    expect(html).toMatch(/<h1 [^>]*>Learn calculus properly: <span class="marker">understand it, then apply it\.<\/span><\/h1>/)
    expect(html.match(/<h1/g)).toHaveLength(1)
  })

  it('keeps the description and sends a new visitor to the first unit', () => {
    expect(text).toContain('Free, with no sign-up. Short video lessons, practice that shows you why an answer is wrong, then timed unit tests and a practice exam, all in the order your school teaches them.')
    expect(html).toMatch(new RegExp(`<a [^>]*href="${paths.unit(course, course.units[0])}"[^>]*>Start learning`))
    // nothing to continue yet: no Up next card, no Keep going
    expect(html).not.toContain('Up next for you')
    expect(html).not.toContain('Keep going')
  })

  it('has every section, in order', () => {
    const titles = ['Units', 'Tests and exam', 'How Tangent works']
    const at = titles.map((t) => html.indexOf(`>${t}</h2>`))
    for (const [i, t] of titles.entries()) expect(at[i], t).toBeGreaterThan(0)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(html.indexOf('Want your progress on your phone too?') > at[2]).toBe(FEATURES.accounts)
  })

  it('keeps the tangent-line graph with its caption and hints', () => {
    expect(text).toContain('The derivative is the slope of the tangent line.')
    expect(text).toContain('Move your mouse over the graph.')
    expect(text).toContain('Drag across the graph.')
  })

  it('lines every section up with the header’s grid, also on screens wider than its 110rem column', () => {
    const sections = [...html.matchAll(/<section [^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '))
    expect(sections.length).toBeGreaterThanOrEqual(4)
    for (const cls of sections) {
      expect(cls).toContain('tg-home-pad')
      expect(cls).not.toContain('px-pad')
    }
    // the same column as Container size="wide" (the header and the footer)
    expect(homeCss).toMatch(/\.tg-home-pad\s*\{\s*padding-inline:\s*max\(var\(--pad\),\s*calc\(\(100% - 110rem\) \/ 2\)\);/)
    expect(containerSrc).toContain("wide: 'max-w-[calc(110rem+2*var(--pad))]'")
  })

  it('names Vectors as the one thing coming soon', () => {
    expect(html.match(/Coming soon: /g)).toHaveLength(1)
    expect(html).toContain('Coming soon: Vectors')
  })

  it('follows the wording rules: no em dashes, course codes or emojis', () => {
    expect(text).not.toMatch(/—/)
    expect(text).not.toMatch(/MCV4U|MHF4U|MCR3U/i)
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
  })
})
