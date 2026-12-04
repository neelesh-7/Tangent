/**
 * The redesigned footer keeps every link and line the old one had (the owner's rule: a redesign
 * moves things, it never drops them), on imdday's four-column grid with Tangent across the last
 * two, "↖" before each link and its own white colour scope. The owner had two things taken off
 * (Nov 27): the Credits column and the disclaimer's "Independent project." opening. Rendered to
 * static markup inside a MemoryRouter (the tests run without a DOM).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ABOUT_LINE, CONTACT, DEFAULT_COURSE_SLUG, DISCLAIMER, FEATURES, REGION_LINE, SITE_NAME } from '../../config'
import { getCourse } from '../../content'
import { paths } from '../course/courseHelpers'
import { SiteFooter } from './SiteFooter'

// vitest hands .css imports over empty (vite.config.ts), so the stylesheet is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in stage/stageContrast.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const css = fs.readFileSync(new URL('./chrome.css', import.meta.url), 'utf8')
const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/units'] }, createElement(SiteFooter)))

/** Visible text: tags out, React's text separators out, entities decoded, spaces collapsed. */
function text(markup: string): string {
  return markup
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Every <a> as { href, text, label } (label: its aria-label, if any). */
const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
  href: /href="([^"]*)"/.exec(m[1])?.[1] ?? '',
  label: /aria-label="([^"]*)"/.exec(m[1])?.[1],
  text: text(m[2]).replace(/^↖ /, ''),
}))
const pageText = text(html)

/** The links the footer had before the redesign (Nov 26), in its order. */
function expectedLinks(): { href: string; text: string }[] {
  const course = getCourse(DEFAULT_COURSE_SLUG)!
  return [
    ...course.units.map((unit) => ({ href: paths.unit(course, unit), text: `Unit ${unit.number}: ${unit.title}` })),
    { href: '/review', text: 'Review my mistakes' },
    { href: '/progress', text: 'My progress' },
    ...(FEATURES.accounts ? [{ href: '/account', text: 'Save progress across devices' }] : []),
    { href: '/settings', text: 'Settings' },
    { href: '/privacy', text: 'Privacy' },
    ...(CONTACT.email ? [{ href: `mailto:${CONTACT.email}`, text: CONTACT.label }] : []),
  ]
}

describe('site footer', () => {
  it('keeps every link it had, with the same address and words', () => {
    const course = getCourse(DEFAULT_COURSE_SLUG)
    expect(course?.units.length).toBeGreaterThan(0)
    const found = links.map(({ href, text: t }) => ({ href, text: t }))
    for (const link of expectedLinks()) expect(found, `${link.text} → ${link.href}`).toContainEqual(link)
  })

  it('keeps the logo link home, named for screen readers', () => {
    expect(links).toContainEqual(expect.objectContaining({ href: '/', label: `${SITE_NAME} home` }))
  })

  it('keeps "Report a mistake" on a build with a server', () => {
    if (FEATURES.reports) expect(html).toMatch(/<button[^>]*>[\s\S]*?Report a mistake[\s\S]*?<\/button>/)
    else expect(pageText).not.toContain('Report a mistake')
  })

  it('keeps every line of text', () => {
    const year = new Date().getFullYear()
    const course = getCourse(DEFAULT_COURSE_SLUG)!
    const lines = [
      ABOUT_LINE,
      REGION_LINE,
      'No sign-up needed. Your progress is saved in this browser automatically.',
      `© ${year} ${SITE_NAME} · Free for every student.`,
      'Not affiliated with the Ontario Ministry of Education or any school board.',
      // the old "Coming soon" column (heading, then each title) is one line now
      ...(course.comingSoon ?? []).map((c) => `Coming soon: ${c.title}`),
    ]
    for (const line of lines) expect(pageText, line).toContain(line)
    expect((course.comingSoon ?? []).map((c) => c.title)).toContain('Vectors')
  })

  it('has Learn, You and Tangent, with the nav landmarks named as before', () => {
    const headings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]))
    expect(headings).toEqual(['Learn', 'You', SITE_NAME])
    expect(html).toContain('<nav aria-label="Learn"')
    expect(html).toContain('<nav aria-label="Account and contact"')
  })

  it('has no Credits column and no "Independent project." line', () => {
    expect(pageText).not.toContain('Credits')
    for (const name of ['Typefaces', 'Inter Tight', 'JetBrains Mono', 'KaTeX', 'MathLive', 'three.js', 'GSAP']) expect(pageText).not.toContain(name)
    expect(pageText).not.toContain('Independent project')
    expect(html).not.toMatch(/<dl\b/)
    // the disclaimer in config still opens with it; the footer shows the rest of it, word for word
    expect(DISCLAIMER).toContain('Not affiliated with the Ontario Ministry of Education or any school board.')
  })

  it('stretches Tangent across the space: two columns wide from 480 px, its text in two lined up with the grid from 768, one wide one from 1280', () => {
    const grid = /<div class="(grid [^"]*)">\s*<nav aria-label="Learn"/.exec(html)?.[1] ?? ''
    expect(grid).toContain('min-[480px]:grid-cols-2')
    expect(grid).toContain('xl:grid-cols-4')
    const section = new RegExp(`<section ([^>]*)><h2[^>]*>${SITE_NAME}</h2>\\s*<div class="([^"]*)"`).exec(html)
    expect(section?.[1]).toMatch(/class="[^"]*\bmin-\[480px\]:col-span-2\b/)
    // the same gap as the footer's grid, so the inner columns sit on its columns
    const gap = /md:gap-x-\[[^\]]+\]/.exec(grid)?.[0]
    expect(gap).toBeTruthy()
    expect(section?.[2]).toContain('md:grid-cols-2')
    expect(section?.[2]).toContain('xl:grid-cols-1')
    expect(section?.[2]).toContain(gap!)
    // the about line: capped while it has the whole row, then as wide as its column
    const about = /<p class="([^"]*)">([^<]*)<\/p>/g
    const aboutClass = [...html.matchAll(about)].find((m) => text(m[2]) === ABOUT_LINE)?.[1]
    expect(aboutClass).toMatch(/^max-w-\[40rem\] md:max-w-none /)
  })

  it('puts a hidden "↖" before each link in the columns', () => {
    const items = [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1])
    expect(items.length).toBe(expectedLinks().length + (FEATURES.reports ? 1 : 0))
    for (const item of items) expect(item).toMatch(/^<span aria-hidden="true"[^>]*>↖<\/span><(a|button)\b/)
  })

  it('stays off the printout, out of the ring and in its own white colour scope', () => {
    expect(html).toMatch(/^<footer [^>]*data-print-hide="true"/)
    expect(html).toMatch(/^<footer [^>]*data-stage-ignore="true"/)
    expect(html).toMatch(/^<footer [^>]*class="tg-footer[ "]/)
    const scope = /\.tg-footer \{([\s\S]*?)\}/.exec(css)?.[1] ?? ''
    expect(scope).toContain('background: #ffffff;')
    expect(scope).toContain('--color-muted: #5c5c5c;')
    // the focus ring (brand-500) and the white brand must not stay white on the white footer
    expect(scope).toMatch(/--color-brand-500: #[0-9a-f]{6};/)
    expect(scope).not.toMatch(/--color-brand-500: #fff/)
  })

  it('reads on white: every scoped text and focus colour passes', () => {
    const scope = /\.tg-footer \{([\s\S]*?)\}/.exec(css)?.[1] ?? ''
    const token = (name: string) => new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(scope)?.[1] ?? ''
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const white = '#ffffff'
    for (const name of ['ink', 'muted', 'faint', 'brand-ink']) expect(ratio(token(name), white), name).toBeGreaterThanOrEqual(4.5)
    for (const name of ['brand-500', 'brand-600', 'field']) expect(ratio(token(name), white), name).toBeGreaterThanOrEqual(3)
    expect(ratio(token('on-brand'), token('brand-600')), 'on-brand on brand-600').toBeGreaterThanOrEqual(4.5)
    expect(ratio(token('accent-ink'), token('accent-soft')), 'accent-ink on accent-soft').toBeGreaterThanOrEqual(4.5)
    expect(ratio(token('muted'), white)).toBeGreaterThan(6.5)
  })

  it('is one grey throughout, as on imdday: the headings stand out by size, and ink is only a link on hover', () => {
    const headings = [...html.matchAll(/<h2\b[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => ({ title: text(m[2]), cls: m[1].split(' ') }))
    expect(headings.map((h) => h.title)).toEqual(['Learn', 'You', SITE_NAME])
    for (const { title, cls } of headings) {
      expect(cls, title).toEqual(expect.arrayContaining(['text-medium', 'text-muted']))
      expect(cls, title).not.toContain('text-ink')
    }
    // no element sets the near-black ink outright (the Tangent block's region and Coming soon lines did)
    const inked = [...html.matchAll(/class="([^"]*)"/g)].filter((m) => m[1].split(' ').includes('text-ink'))
    expect(inked.map((m) => m[1])).toEqual([])
    expect(html).toContain('hover:text-ink')
    for (const line of [REGION_LINE, ...(getCourse(DEFAULT_COURSE_SLUG)?.comingSoon?.length ? ['Coming soon: '] : [])]) {
      const cls = [...html.matchAll(/<p class="([^"]*)">([^<]*)/g)].find((m) => text(m[2]).startsWith(line))?.[1]
      expect(cls, line).toBe('leading-snug')
    }
  })

  it('has no em dashes', () => {
    expect(pageText).not.toContain('—')
  })

  it('puts every column’s first line on one text line, with 44 px rows whose wrapped labels only add lines below', () => {
    // the first line's top: half of (44 px less a line) under the row's top, in a one-line row and a
    // wrapped one alike (it was centred, so a wrapped "Save progress across devices" started 4 px higher)
    const firstLine = 'py-[calc((2.75rem_-_1lh)_/_2)]'
    const rows = [...html.matchAll(/<li class="flex items-baseline">[\s\S]*?<(a|button)\b[^>]*class="([^"]*)"/g)].map((m) => ({ tag: m[1], cls: m[2].split(' ') }))
    expect(rows.length).toBeGreaterThanOrEqual(6)
    for (const { tag, cls } of rows) {
      expect(cls).toEqual(expect.arrayContaining(['inline-flex', 'min-h-11', 'items-start', firstLine]))
      // (the report button brings its own link look first; the footer's classes follow it)
      if (tag === 'a') expect(cls.filter((c) => c === 'items-center' || /^py-\d/.test(c))).toEqual([])
    }
    // Tangent's text (beside Learn and You from 1280 px) starts with the same space above its first
    // line, measured in its own line height
    const tangent = /<section [^>]*>[\s\S]*?<\/h2><div class="([^"]*)"/.exec(html)?.[1].split(' ') ?? []
    expect(tangent).toEqual(expect.arrayContaining(['pt-[calc((2.75rem_-_1lh)_/_2)]', 'leading-snug']))
  })
})
