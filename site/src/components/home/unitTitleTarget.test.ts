/**
 * A unit's title link on the home and Units pages (UnitsOverview, units.css): a target 44 px tall or
 * more at any pointer and width (owner: 44 px targets with a mouse too), the layout unchanged. With a
 * mouse its text line is 29 to 49 px tall (text-medium, 375 to 1440 px wide), so an invisible ::before
 * centred on the inline link reaches 44 px; the touch rule's padding stays as it was.
 * (Stylesheet and markup only: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course } from '../../content/types'
import { UnitsOverview } from '../course/UnitsOverview'

// units.css is read from disk (vitest hands css over empty); src is type-checked with vite/client's
// types only, so fs loads untyped (as in stageMath.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const css = fs.readFileSync(new URL('./units.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** the declarations of a rule at the top level of the sheet (outside any @media) */
function topRule(selector: string): string | null {
  let depth = 0
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}') depth--
    else if (depth === 0 && css.startsWith(selector, i) && /^\s*\{/.test(css.slice(i + selector.length))) {
      const open = css.indexOf('{', i)
      return css.slice(open + 1, css.indexOf('}', open))
    }
  }
  return null
}

describe('a unit’s title link', () => {
  it('is relative at any pointer and stays inline with a mouse (its text, focus ring and layout as before)', () => {
    const rule = topRule('.tg-unit-title-link')
    expect(rule).not.toBeNull()
    expect(rule).toMatch(/position:\s*relative;/)
    expect(rule).not.toMatch(/display|padding|margin/)
  })

  it('takes clicks 44 px tall through an invisible ::before, each inset min(0, half the height less 22 px)', () => {
    const before = topRule('.tg-unit-title-link::before') ?? ''
    expect(before).toMatch(/content:\s*'';/)
    expect(before).toMatch(/position:\s*absolute;/)
    expect(before).toMatch(/inset-inline:\s*0;/)
    expect(before).toMatch(/inset-block:\s*min\(0px, calc\(50% - 1\.375rem\)\);/)
    // nothing on it paints
    expect(before).not.toMatch(/background|border|box-shadow|outline/)
    // a 36 px line (768 px wide) reaches 44; a 29 px one (375) too; 44 px or more adds nothing
    const inset = (h: number) => Math.min(0, h / 2 - 22)
    for (const h of [29, 36, 41]) expect(h - 2 * inset(h)).toBe(44)
    expect(inset(44)).toBe(0)
    expect(inset(49)).toBe(0)
  })

  it('keeps the touch rule: inline-block with 10 px padding cancelled by its margin', () => {
    const coarse = /@media \(pointer: coarse\)\s*\{\s*\.tg-unit-title-link\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(coarse).toMatch(/display:\s*inline-block;/)
    expect(coarse).toMatch(/padding-block:\s*0\.625rem;/)
    expect(coarse).toMatch(/margin-block:\s*-0\.625rem;/)
  })

  it('is on every unit title of the units list', () => {
    const course = getCourse(DEFAULT_COURSE_SLUG) as Course
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UnitsOverview, { course })))
    expect([...html.matchAll(/<a [^>]*class="tg-unit-title-link[ "]/g)]).toHaveLength(course.units.length)
  })
})
